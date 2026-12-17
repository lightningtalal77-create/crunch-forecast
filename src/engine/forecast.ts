import { addDays, diffDays, range, weekday, type ISODate } from "../lib/dates";
import type { Block, DayForecast, Settings, Storm, Task, TaskKind, Weather } from "./types";

/**
 * How many days before the deadline the work for each kind of task really happens,
 * and how much time it takes by default (before scaling by grade weight).
 */
export const KIND_PROFILE: Record<TaskKind, { window: number; baseHours: number; label: string }> = {
  exam: { window: 7, baseHours: 8, label: "Exam" },
  quiz: { window: 3, baseHours: 2, label: "Quiz" },
  essay: { window: 10, baseHours: 8, label: "Essay" },
  project: { window: 14, baseHours: 12, label: "Project" },
  presentation: { window: 7, baseHours: 5, label: "Presentation" },
  lab: { window: 4, baseHours: 3, label: "Lab report" },
  assignment: { window: 5, baseHours: 4, label: "Assignment" },
  reading: { window: 3, baseHours: 2, label: "Reading" },
};

/** Balanced plans may start prep up to this many times the natural window ahead. */
const MAX_LEAD_FACTOR = 2;
const CHUNK = 0.5;

export function roundHalf(n: number): number {
  return Math.round(n * 2) / 2;
}

/** Default effort estimate from the kind of task and its share of the grade. */
export function estimateHours(kind: TaskKind, weight: number | null): number {
  const base = KIND_PROFILE[kind].baseHours;
  const factor = weight == null ? 1 : Math.min(2.2, Math.max(0.6, 0.6 + weight / 25));
  return Math.max(0.5, roundHalf(base * factor));
}

export function remaining(task: Task): number {
  return Math.max(0, roundHalf(task.hours - task.doneHours));
}

export function capacityOn(date: ISODate, settings: Settings): number {
  const wd = weekday(date);
  if (settings.restDay === wd) return 0;
  return settings.capacity[wd] ?? 0;
}

export function weatherFor(load: number, capacity: number, isRestDay: boolean): Weather {
  if (load <= 0.001) return isRestDay || capacity === 0 ? "rest" : "clear";
  if (capacity <= 0) return "hurricane";
  const r = load / capacity;
  if (r < 0.5) return "clear";
  if (r < 0.8) return "cloudy";
  if (r <= 1.0001) return "rain";
  if (r <= 1.5) return "storm";
  return "hurricane";
}

export const WEATHER_ORDER: Weather[] = ["rest", "clear", "cloudy", "rain", "storm", "hurricane"];

export const WEATHER_LABEL: Record<Weather, string> = {
  rest: "Rest day",
  clear: "Clear",
  cloudy: "Cloudy",
  rain: "Rain",
  storm: "Storm",
  hurricane: "Hurricane",
};

export interface EngineInput {
  tasks: Task[];
  settings: Settings;
  today: ISODate;
  /** Hours already logged per date (today's logged study uses up today's capacity). */
  used?: Record<ISODate, number>;
  /** date -> task ids skipped that day */
  skips?: Record<ISODate, string[]>;
}

/** The last day prep for a task can happen: the day before it is due (or today, if it is due today). */
function lastPrepDay(task: Task, today: ISODate): ISODate | null {
  const d = diffDays(today, task.due);
  if (d < 0) return null; // already past
  if (d === 0) return today;
  return addDays(task.due, -1);
}

function activeTasks(tasks: Task[], today: ISODate): Task[] {
  return tasks.filter((t) => remaining(t) > 0 && diffDays(today, t.due) >= 0);
}

/**
 * The "natural" plan: how students typically work, with effort piling up in the last days
 * before each deadline (weights grow quadratically toward the due date).
 */
export function naturalPlan(input: EngineInput): Block[] {
  const { today, skips = {} } = input;
  const blocks: Block[] = [];
  for (const task of activeTasks(input.tasks, today)) {
    const last = lastPrepDay(task, today);
    if (!last) continue;
    const window = KIND_PROFILE[task.kind].window;
    const first = maxDate(today, addDays(task.due, -window));
    const days = range(first, diffDays(first, last) + 1).filter(
      (d) => !(skips[d]?.includes(task.id)),
    );
    const usable = days.length ? days : [last];
    const weights = usable.map((d) => {
      const k = diffDays(d, task.due); // 1 = day before
      return Math.pow(Math.max(1, window - k + 1), 2);
    });
    distribute(task.id, remaining(task), usable, weights, blocks);
  }
  return mergeBlocks(blocks);
}

/**
 * The balanced plan: earliest-deadline-first water filling. Each half-hour of remaining
 * work goes to the day in its allowed window with the lowest resulting pressure, so prep
 * gets pulled forward into calm days and spread out (spaced practice) instead of crammed.
 * Never schedules work after the day before a deadline, never on the rest day unless
 * there is no other option, and never on a day the student skipped for that task.
 */
export function balancedPlan(input: EngineInput): Block[] {
  const { today, settings, used = {}, skips = {} } = input;
  const tasks = activeTasks(input.tasks, today).sort(
    (a, b) => diffDays(b.due, a.due) || a.id.localeCompare(b.id),
  );
  const load = new Map<ISODate, number>();
  const cap = (d: ISODate) => Math.max(0, capacityOn(d, settings) - (used[d] ?? 0));
  const blocks: Block[] = [];

  for (const task of tasks) {
    const last = lastPrepDay(task, today);
    if (!last) continue;
    const lead = KIND_PROFILE[task.kind].window * MAX_LEAD_FACTOR;
    const first = maxDate(today, addDays(task.due, -lead));
    const allDays = range(first, diffDays(first, last) + 1).filter(
      (d) => !(skips[d]?.includes(task.id)),
    );
    let candidates = allDays.filter((d) => cap(d) > 0);
    if (!candidates.length) candidates = allDays.length ? allDays : [last];

    let left = remaining(task);
    while (left > 0.001) {
      const chunk = Math.min(CHUNK, left);
      let best = candidates[0]!;
      let bestScore = Infinity;
      for (const d of candidates) {
        const c = cap(d);
        const l = (load.get(d) ?? 0) + chunk;
        // Pressure after placing; days without capacity are a last resort.
        const score = c > 0 ? l / c : 1000 + l;
        // Ties go to the later day, so prep stays close enough to the deadline to stick.
        if (score < bestScore - 1e-9 || (Math.abs(score - bestScore) < 1e-9 && d > best)) {
          bestScore = score;
          best = d;
        }
      }
      load.set(best, (load.get(best) ?? 0) + chunk);
      blocks.push({ taskId: task.id, date: best, hours: chunk });
      left = roundHalf(left - chunk);
    }
  }
  return relieveOverflow(mergeBlocks(blocks), tasks, cap, today, skips);
}

/**
 * Water filling is greedy, so it can leave a day overloaded while free time sits elsewhere.
 * This pass finds augmenting paths (as in max-flow): move half an hour from an overloaded
 * day to another allowed day, possibly pushing other work along a chain, until it lands in
 * free time. When no path is left, the remaining overload is the true minimum, so "this
 * can't fit even if you start today" is a fact and not a guess.
 */
function relieveOverflow(
  blocks: Block[],
  tasks: Task[],
  cap: (d: ISODate) => number,
  today: ISODate,
  skips: Record<ISODate, string[]>,
): Block[] {
  const plan = new Map<ISODate, Map<string, number>>();
  for (const b of blocks) {
    const day = plan.get(b.date) ?? new Map<string, number>();
    day.set(b.taskId, (day.get(b.taskId) ?? 0) + b.hours);
    plan.set(b.date, day);
  }
  const loadOn = (d: ISODate) => [...(plan.get(d)?.values() ?? [])].reduce((s, h) => s + h, 0);
  const allowed = new Map<string, ISODate[]>();
  for (const t of tasks) {
    const last = lastPrepDay(t, today);
    if (!last) continue;
    allowed.set(
      t.id,
      range(today, diffDays(today, last) + 1).filter((d) => cap(d) > 0 && !skips[d]?.includes(t.id)),
    );
  }
  const shift = (from: ISODate, to: ISODate, id: string) => {
    const a = plan.get(from)!;
    const left = (a.get(id) ?? 0) - CHUNK;
    if (left > 0.001) a.set(id, left);
    else a.delete(id);
    const b = plan.get(to) ?? new Map<string, number>();
    b.set(id, (b.get(id) ?? 0) + CHUNK);
    plan.set(to, b);
  };

  for (const source of [...plan.keys()].sort()) {
    while (loadOn(source) > cap(source) + 0.001) {
      const parent = new Map<ISODate, { from: ISODate; id: string } | null>([[source, null]]);
      const queue: ISODate[] = [source];
      let target: ISODate | null = null;
      while (queue.length && !target) {
        const day = queue.shift()!;
        for (const id of plan.get(day)?.keys() ?? []) {
          // Latest free day first, so work stays close to its deadline.
          for (const next of [...(allowed.get(id) ?? [])].reverse()) {
            if (parent.has(next)) continue;
            parent.set(next, { from: day, id });
            if (loadOn(next) + CHUNK <= cap(next) + 0.001) {
              target = next;
              break;
            }
            queue.push(next);
          }
          if (target) break;
        }
      }
      if (!target) break;
      for (let at = target; ; ) {
        const step = parent.get(at);
        if (!step) break;
        shift(step.from, at, step.id);
        at = step.from;
      }
    }
  }
  const out: Block[] = [];
  for (const [date, day] of plan) for (const [taskId, hours] of day) out.push({ taskId, date, hours });
  return mergeBlocks(out);
}

/** Hours that don't fit into free time across a whole forecast. */
export function totalOverflow(days: DayForecast[]): number {
  return roundHalf(days.reduce((s, d) => s + Math.max(0, d.load - d.capacity), 0));
}

export interface Extension {
  taskId: string;
  days: number;
  newDue: ISODate;
  /** Hours still over capacity if this extension is granted */
  leftover: number;
}

/**
 * The smallest single extension that would relieve the overload. Movable work is tried
 * before exams, since teachers can rarely move an exam for one student.
 */
export function findExtension(input: EngineInput, taskIds: string[]): Extension | null {
  const isExam = (t: Task) => t.kind === "exam" || t.kind === "quiz";
  const candidates = activeTasks(input.tasks, input.today)
    .filter((t) => taskIds.includes(t.id))
    .sort((a, b) => Number(isExam(a)) - Number(isExam(b)));
  let best: Extension | null = null;
  for (const t of candidates) {
    if (best && best.leftover === 0 && isExam(t)) break;
    for (let days = 1; days <= 7; days++) {
      const newDue = addDays(t.due, days);
      const next = { ...input, tasks: input.tasks.map((x) => (x.id === t.id ? { ...x, due: newDue } : x)) };
      const leftover = totalOverflow(buildForecast(balancedPlan(next), next, horizonFor(next.tasks, input.today)));
      if (!best || leftover < best.leftover || (leftover === best.leftover && days < best.days)) {
        best = { taskId: t.id, days, newDue, leftover };
      }
      if (leftover === 0) break;
    }
  }
  return best;
}

export function buildForecast(
  blocks: Block[],
  input: EngineInput,
  days: number,
): DayForecast[] {
  const { today, settings, used = {} } = input;
  const byDate = new Map<ISODate, Block[]>();
  for (const b of blocks) {
    const list = byDate.get(b.date) ?? [];
    list.push(b);
    byDate.set(b.date, list);
  }
  return range(today, days).map((date) => {
    const capacity = Math.max(0, capacityOn(date, settings) - (used[date] ?? 0));
    const parts: Record<string, number> = {};
    let load = 0;
    for (const b of byDate.get(date) ?? []) {
      parts[b.taskId] = (parts[b.taskId] ?? 0) + b.hours;
      load += b.hours;
    }
    load = roundHalf(load);
    const isRest = settings.restDay === weekday(date);
    return {
      date,
      capacity,
      load,
      ratio: capacity > 0 ? load / capacity : load > 0 ? Infinity : 0,
      weather: weatherFor(load, capacity, isRest),
      parts,
    };
  });
}

const STORM_NAMES = [
  "Ada", "Basil", "Cleo", "Dmitri", "Esme", "Farid", "Greta", "Hugo", "Ines", "Jonah",
  "Kiri", "Lucan", "Mira", "Nikolai", "Odile", "Priya", "Quinn", "Rafa", "Suki", "Tomas",
  "Uma", "Viktor", "Wren", "Xiomara", "Yusuf", "Zara",
];

function hashName(seed: string): string {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return STORM_NAMES[Math.abs(h) % STORM_NAMES.length]!;
}

/**
 * Storms are runs of over-capacity days in the natural forecast (a one-day gap still
 * counts as the same storm). Each storm's HP is the hours over capacity; `hp` is measured
 * against whichever forecast is currently shown, so clearing the storm drains it.
 */
export function detectStorms(natural: DayForecast[], shown: DayForecast[]): Storm[] {
  const storms: Storm[] = [];
  let i = 0;
  while (i < natural.length) {
    if (natural[i]!.ratio <= 1) {
      i++;
      continue;
    }
    let j = i;
    while (
      j + 1 < natural.length &&
      (natural[j + 1]!.ratio > 1 || (j + 2 < natural.length && natural[j + 2]!.ratio > 1))
    ) {
      j++;
    }
    const days = natural.slice(i, j + 1);
    const overflow = days.reduce((s, d) => s + Math.max(0, d.load - d.capacity), 0);
    if (overflow < 2) {
      // An hour or so over is a busy day, not a storm.
      i = j + 1;
      continue;
    }
    const shownDays = shown.slice(i, j + 1);
    const contribution = new Map<string, number>();
    for (const d of days) {
      for (const [id, h] of Object.entries(d.parts)) {
        contribution.set(id, (contribution.get(id) ?? 0) + h);
      }
    }
    const taskIds = [...contribution.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
    const over = (list: DayForecast[]) =>
      roundHalf(list.reduce((s, d) => s + Math.max(0, d.load - d.capacity), 0));
    const peak = days.reduce<Weather>(
      (p, d) => (WEATHER_ORDER.indexOf(d.weather) > WEATHER_ORDER.indexOf(p) ? d.weather : p),
      "clear",
    );
    let id = `storm:${taskIds[0] ?? days[0]!.date}`;
    if (storms.some((s) => s.id === id)) id = `${id}:${days[0]!.date}`;
    storms.push({
      id,
      name: `Storm ${hashName(id)}`,
      start: days[0]!.date,
      end: days[days.length - 1]!.date,
      maxHp: over(days),
      hp: over(shownDays),
      taskIds,
      peak,
    });
    i = j + 1;
  }
  if (shown !== natural) attributeDisplaced(storms, shown);
  return storms;
}

/**
 * A plan can push overload onto days outside the original storm. That overload still
 * belongs to the storm, so a storm only counts as cleared when its hours truly fit.
 */
function attributeDisplaced(storms: Storm[], shown: DayForecast[]): void {
  for (const day of shown) {
    const over = Math.max(0, day.load - day.capacity);
    if (over <= 0 || storms.some((s) => day.date >= s.start && day.date <= s.end)) continue;
    let owner: Storm | null = null;
    let most = 0;
    for (const s of storms) {
      const shared = s.taskIds.reduce((h, id) => h + (day.parts[id] ?? 0), 0);
      if (shared > most) {
        owner = s;
        most = shared;
      }
    }
    if (owner) {
      owner.hp = roundHalf(owner.hp + over);
      continue;
    }
    const taskIds = Object.entries(day.parts).sort((a, b) => b[1] - a[1]).map(([id]) => id);
    const id = `storm:${taskIds[0] ?? day.date}:${day.date}`;
    storms.push({
      id, name: `Storm ${hashName(id)}`, start: day.date, end: day.date,
      maxHp: over, hp: over, taskIds, peak: day.weather,
    });
  }
  storms.sort((a, b) => (a.start < b.start ? -1 : 1));
}

function distribute(taskId: string, hours: number, days: ISODate[], weights: number[], out: Block[]) {
  const total = weights.reduce((s, w) => s + w, 0);
  let assigned = 0;
  const raw = days.map((d, i) => ({ d, h: (hours * weights[i]!) / total }));
  // Round to half hours while preserving the total exactly.
  const rounded = raw.map((r) => ({ d: r.d, h: Math.floor(r.h * 2) / 2, rest: r.h * 2 - Math.floor(r.h * 2) }));
  assigned = rounded.reduce((s, r) => s + r.h, 0);
  let missing = Math.round((hours - assigned) * 2);
  const order = [...rounded].sort((a, b) => b.rest - a.rest || (a.d < b.d ? 1 : -1));
  for (const r of order) {
    if (missing <= 0) break;
    r.h += 0.5;
    missing--;
  }
  for (const r of rounded) if (r.h > 0) out.push({ taskId, date: r.d, hours: r.h });
}

function mergeBlocks(blocks: Block[]): Block[] {
  const map = new Map<string, Block>();
  for (const b of blocks) {
    const key = `${b.date}|${b.taskId}`;
    const existing = map.get(key);
    if (existing) existing.hours = roundHalf(existing.hours + b.hours);
    else map.set(key, { ...b });
  }
  return [...map.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

function maxDate(a: ISODate, b: ISODate): ISODate {
  return a > b ? a : b;
}

/** How many days the forecast needs to cover every remaining deadline (min 28). */
export function horizonFor(tasks: Task[], today: ISODate): number {
  const last = tasks.reduce((m, t) => Math.max(m, diffDays(today, t.due)), 0);
  return Math.min(120, Math.max(28, last + 1));
}
