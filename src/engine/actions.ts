import { diffDays, formatShort, type ISODate } from "../lib/dates";
import {
  balancedPlan, buildForecast, capacityOn, detectStorms, horizonFor, naturalPlan, remaining, roundHalf, totalOverflow,
  type EngineInput,
} from "./forecast";
import { award, hasEntry, RULES, studiedOn, studyReward, type StudyReward } from "./game";
import type { AppState, Block, DayForecast, Storm, Task } from "./types";

export interface Derived {
  input: EngineInput;
  natural: DayForecast[];
  plan: DayForecast[];
  planBlocks: Block[];
  /** Storms measured against the natural forecast (hp = maxHp) */
  stormsBefore: Storm[];
  /** The same storms measured against the balanced plan */
  stormsAfter: Storm[];
}

/** Everything the screens show is computed from the saved state, so it can't drift out of sync. */
export function derive(state: AppState, today: ISODate): Derived {
  const input: EngineInput = {
    tasks: state.tasks,
    settings: state.settings,
    today,
    used: { [today]: studiedOn(state.game, today) },
    skips: state.skips,
  };
  const days = horizonFor(state.tasks, today);
  // "If you wait" ignores today's progress and skips: it is the do-it-later baseline.
  const baseline: EngineInput = { tasks: state.tasks, settings: state.settings, today };
  const natural = buildForecast(naturalPlan(baseline), baseline, days);
  const planBlocks = balancedPlan(input);
  const plan = buildForecast(planBlocks, input, days);
  return {
    input,
    natural,
    plan,
    planBlocks,
    stormsBefore: detectStorms(natural, natural),
    stormsAfter: detectStorms(natural, plan),
  };
}

/** Pays out each storm once, the first time the active plan truly fits it. */
export function settleStorms(state: AppState, today: ISODate): AppState {
  if (!state.planApplied) return state;
  const cleared = derive(state, today).stormsAfter.filter(
    (s) => s.hp === 0 && !state.game.clearedStorms.includes(s.id),
  );
  if (!cleared.length) return state;
  let game = { ...state.game, clearedStorms: [...state.game.clearedStorms, ...cleared.map((s) => s.id)].slice(-500) };
  for (const s of cleared) {
    game = award(game, { date: today, amount: RULES.stormCleared, reason: `Cleared ${s.name}`, kind: "storm" });
  }
  return { ...state, game };
}

export function applyPlan(state: AppState, today: ISODate): AppState {
  return settleStorms({ ...state, planApplied: true }, today);
}

export function logStudy(
  state: AppState,
  taskId: string,
  hours: number,
  today: ISODate,
): { state: AppState; reward: StudyReward } | null {
  const task = state.tasks.find((t) => t.id === taskId);
  if (!task) return null;
  const logged = Math.min(roundHalf(hours), remaining(task));
  if (logged <= 0) return null;
  const reward = studyReward(task, today, logged, studiedOn(state.game, today), capacityOn(today, state.settings));
  const tasks = state.tasks.map((t) => (t.id === taskId ? { ...t, doneHours: roundHalf(t.doneHours + logged) } : t));
  const game = award(state.game, {
    date: today, amount: reward.amount, reason: task.title, hours: logged, taskId, kind: "study",
  });
  return { state: settleStorms({ ...state, tasks, game }, today), reward };
}

export function skipToday(state: AppState, taskId: string, today: ISODate): AppState {
  const kept = Object.fromEntries(Object.entries(state.skips).filter(([d]) => d >= today));
  return { ...state, skips: { ...kept, [today]: [...new Set([...(kept[today] ?? []), taskId])] } };
}

/** When the only day left is today, skipping can't move the work anywhere. */
export function canSkip(task: Task, today: ISODate): boolean {
  return diffDays(today, task.due) > 1;
}

export function saveTask(state: AppState, task: Task, today: ISODate): AppState {
  const exists = state.tasks.some((t) => t.id === task.id);
  const tasks = exists ? state.tasks.map((t) => (t.id === task.id ? task : t)) : [...state.tasks, task];
  return settleStorms({ ...state, tasks: tasks.slice(0, 300) }, today);
}

export function addTasks(state: AppState, added: Task[], today: ISODate): AppState {
  return settleStorms({ ...state, tasks: [...state.tasks, ...added].slice(0, 300) }, today);
}

export function removeTask(state: AppState, id: string): AppState {
  return { ...state, tasks: state.tasks.filter((t) => t.id !== id) };
}

export function canClaimRest(state: AppState, d: Derived, today: ISODate): boolean {
  if (!state.tasks.length || hasEntry(state.game, "rest", today) || studiedOn(state.game, today) > 0) return false;
  if (capacityOn(today, state.settings) === 0) return true;
  return state.planApplied && !state.skips[today]?.length && !d.planBlocks.some((b) => b.date === today);
}

const ONCE = {
  rest: { amount: RULES.rest, reason: "Took a rest day" },
  breath: { amount: RULES.breath, reason: "Breathing break" },
  worry: { amount: RULES.worry, reason: "Turned a worry into a plan" },
  writing: { amount: RULES.writing, reason: "Wrote out exam worries" },
  cooldown: { amount: RULES.cooldown, reason: "Cool-down session" },
} as const;

/** Wellbeing rewards pay once a day, so they can't turn into another thing to grind. */
export function rewardOnce(state: AppState, kind: keyof typeof ONCE, today: ISODate): AppState {
  if (hasEntry(state.game, kind, today)) return state;
  return { ...state, game: award(state.game, { date: today, kind, ...ONCE[kind] }) };
}

/** One sentence for the top of the screen, written the way a forecaster would say it. */
export function headline(state: AppState, d: Derived): { title: string; detail: string } {
  if (!state.tasks.some((t) => remaining(t) > 0 && t.due >= d.input.today)) {
    return {
      title: "No weather to report yet.",
      detail: "Add your deadlines and your forecast appears here.",
    };
  }
  const last = d.plan[d.plan.length - 1]!.date;
  if (!state.planApplied) {
    const worst = [...d.stormsBefore].sort((a, b) => b.maxHp - a.maxHp)[0];
    if (!worst && totalOverflow(d.natural) > 0) {
      return { title: "Light rain ahead.", detail: "No storms, but a day or two runs over your free time if you leave work late." };
    }
    if (!worst) {
      return { title: `Clear skies through ${formatShort(last)}.`, detail: "Your work fits, even if you leave it late." };
    }
    const away = diffDays(d.input.today, worst.start);
    return {
      title: `${worst.name} ${away <= 0 ? "is here" : away === 1 ? "hits tomorrow" : `hits in ${away} days`}.`,
      detail: `If you leave work to the last few days, you'll need ${fmt(worst.maxHp)} more hours than you have. You can still move it.`,
    };
  }
  const left = d.stormsAfter.filter((s) => s.hp > 0);
  if (!left.length) {
    return {
      title: `No storms through ${formatShort(last)}.`,
      detail: "There are still some full days, but every hour of work now fits in your free time.",
    };
  }
  const worst = [...left].sort((a, b) => b.hp - a.hp)[0]!;
  const others = left.length - 1;
  return {
    title: `${worst.name} is down to ${fmt(worst.hp)} ${worst.hp === 1 ? "hour" : "hours"}${others ? `, with ${others} more behind it` : ""}.`,
    detail: "Your plan uses the free time you have before those deadlines, and the rest can't fit. That isn't a failing. It's a reason to ask for more time.",
  };
}

function fmt(n: number): string {
  return String(roundHalf(n));
}
