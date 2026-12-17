import { diffDays, formatDay, relativeDay, WEEKDAY_LONG, type ISODate } from "../lib/dates";
import { KIND_PROFILE } from "./forecast";
import type { Block, Settings, Storm, Task } from "./types";

/* ----------------------------- If-then plans ----------------------------- */

function hourLabel(h: number): string {
  const hour = Math.floor(h) % 24;
  const suffix = hour >= 12 ? "pm" : "am";
  const twelve = hour % 12 === 0 ? 12 : hour % 12;
  return `${twelve}${suffix}`;
}

export function formatHours(h: number): string {
  if (h === 0.5) return "30 min";
  return Number.isInteger(h) ? `${h}h` : `${Math.floor(h)}h ${Math.round((h % 1) * 60)}m`;
}

/**
 * An implementation intention ("If X, then I will Y"), which makes follow-through
 * more likely than a plain to-do (Gollwitzer & Sheeran, 2006).
 */
const ACTION_CUES = [
  "If I've put my phone in another room",
  "If I've refilled my water and sat back down",
  "If I've closed every other tab",
  "If I've stretched for a minute",
];

export function ifThen(block: Block, task: Task, settings: Settings, today: ISODate, order = 0): string {
  const step = `then I'll spend ${formatHours(block.hours)} ${firstStep(task, block)}.`;
  const rel = relativeDay(block.date, today);
  if (rel === "today") {
    // A cue that has already passed can't trigger anything, so late in the day use an action cue.
    const passed = new Date().getHours() >= settings.startHour;
    return passed || order > 0
      ? `${ACTION_CUES[order % ACTION_CUES.length]}, ${step}`
      : `If it's ${hourLabel(settings.startHour)} today, ${step}`;
  }
  return `If it's ${hourLabel(settings.startHour)} ${rel === "tomorrow" ? rel : `on ${rel}`}, ${step}`;
}

function firstStep(task: Task, block: Block): string {
  const daysOut = diffDays(block.date, task.due);
  const t = task.title;
  switch (task.kind) {
    case "exam":
    case "quiz":
      return daysOut > 3 ? `making a one-page summary for ${t}` : `doing practice questions for ${t}`;
    case "essay":
      return daysOut > 5 ? `outlining ${t}` : `drafting ${t}`;
    case "project":
      return daysOut > 7 ? `breaking ${t} into steps` : `building the next piece of ${t}`;
    case "presentation":
      return daysOut > 3 ? `writing the slides for ${t}` : `rehearsing ${t} out loud`;
    case "reading":
      return `reading for ${t}`;
    default:
      return `working on ${t}`;
  }
}

/* --------------------------- Calendar export --------------------------- */

function escapeIcs(text: string): string {
  return text.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** Folds lines to 75 octets as RFC 5545 requires. */
function fold(line: string): string {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let current = "";
  let size = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (size + n > (out.length ? 74 : 75)) {
      out.push(current);
      current = "";
      size = 0;
    }
    current += ch;
    size += n;
  }
  out.push(current);
  return out.join("\r\n ");
}

function stamp(date: ISODate, minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${date.replace(/-/g, "")}T${String(h).padStart(2, "0")}${String(m).padStart(2, "0")}00`;
}

export function exportIcs(blocks: Block[], tasks: Task[], settings: Settings, today: ISODate): string {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const now = new Date();
  const dtstamp = `${now.toISOString().replace(/[-:]/g, "").split(".")[0]}Z`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Crunch Forecast//Study plan//EN",
    "CALSCALE:GREGORIAN",
    "X-WR-CALNAME:Crunch Forecast study plan",
  ];
  const cursor = new Map<ISODate, number>();
  const limit = settings.cutoffHour * 60;
  const nowMinutes = Math.ceil((now.getHours() * 60 + now.getMinutes()) / 30) * 30;
  for (const b of blocks) {
    const task = byId.get(b.taskId);
    if (!task || diffDays(today, b.date) < 0) continue;
    const first = settings.startHour * 60;
    const start = cursor.get(b.date) ?? (b.date === today ? Math.max(first, nowMinutes) : first);
    // Nothing past the sleep cutoff.
    const end = Math.min(limit, start + Math.round(b.hours * 60));
    if (end <= start) continue;
    cursor.set(b.date, end);
    const fitted = { ...b, hours: (end - start) / 60 };
    const desc =
      `${ifThen(fitted, task, settings, today)}\n` +
      `Due ${formatDay(task.due)}.\n` +
      `Every 50 minutes, take a 40-second look at something green: short nature breaks restore attention.`;
    lines.push(
      "BEGIN:VEVENT",
      `UID:${b.date}-${task.id}@crunch-forecast`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART:${stamp(b.date, start)}`,
      `DTEND:${stamp(b.date, end)}`,
      fold(`SUMMARY:${escapeIcs(`${KIND_PROFILE[task.kind].label} prep: ${task.title}`)}`),
      fold(`DESCRIPTION:${escapeIcs(desc)}`),
      "END:VEVENT",
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n") + "\r\n";
}

/* --------------------------- Extension request --------------------------- */

export interface EmailDraft {
  subject: string;
  body: string;
  taskId: string;
}

/**
 * For a storm that can't be cleared, drafts a short, honest extension request. Every claim
 * in it comes from the plan, and the proposed date is the smallest move that helps.
 */
export function extensionDraft(
  storm: Storm,
  tasks: Task[],
  target: Task,
  newDue: ISODate,
  studentName: string,
): EmailDraft {
  const others = storm.taskIds
    .map((id) => tasks.find((t) => t.id === id))
    .filter((t): t is Task => !!t && t.id !== target.id)
    .sort((a, b) => (a.due < b.due ? -1 : 1))
    .slice(0, 4);
  const list = others
    .map((t) => `- ${t.title}${t.course ? ` (${t.course})` : ""}, due ${formatDay(t.due)}`)
    .join("\n");
  const name = studentName.trim() || "[Your name]";
  const hours = Math.ceil(storm.hp);
  const body =
    `Hi [Teacher's name],\n\n` +
    `I'm planning ahead and I can see a problem coming. ${target.title} is due ${formatDay(target.due)}` +
    (list ? `, and around the same days I also have:\n\n${list}\n\n` : `.\n\n`) +
    `I've mapped out my study time from today and spread the work as early as I can, but it still needs about ` +
    `${hours} more hour${hours === 1 ? "" : "s"} than I have. Could I hand in ${target.title} on ${formatDay(newDue)} instead? ` +
    `That would give me time to do it properly.\n\n` +
    `I can share my plan if that helps. Thank you for considering it.\n\n` +
    `Best,\n${name}`;
  return { subject: `Extension request: ${target.title}`, body, taskId: target.id };
}

/* ------------------------------ Worry → Plan ------------------------------ */

export interface WorryPlan {
  worry: string;
  plan: string;
  taskId: string | null;
}

const STOP = new Set(["the", "and", "for", "with", "that", "this", "have", "about", "what", "when", "will", "from", "into", "my", "i'm", "im", "dont", "don't", "cant", "can't", "not"]);

function tokens(s: string): string[] {
  return s.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2 && !STOP.has(w));
}

/** Signs that a student needs a person, not a study plan. Checked before anything else. */
export function soundsLikeCrisis(text: string): boolean {
  return /\b(suicid\w*|kill(ing)? my ?self|end(ing)? (it all|my life)|want to die|wanna die|don'?t want to (be alive|live|be here)|(hurt|harm|cut|cutt)(ing)? my ?self|self[- ]?harm\w*)\b/i.test(text);
}

/**
 * Offline Worry → Plan. Turning an unfinished worry into a specific plan reduces how much
 * it intrudes on your thoughts (Masicampo & Baumeister, 2011). Each worry is matched to
 * a deadline and its next planned block; anything unmatched gets a "worry window" plan.
 */
export function planWorriesLocally(
  text: string,
  tasks: Task[],
  blocks: Block[],
  settings: Settings,
  today: ISODate,
): WorryPlan[] {
  const worries = text
    .split(/\r?\n|(?<=[.!?])\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length > 2)
    .slice(0, 8);
  return worries.map((worry) => {
    const words = new Set(tokens(worry));
    let best: Task | null = null;
    let bestScore = 0;
    for (const t of tasks) {
      const score = tokens(`${t.title} ${t.course} ${t.kind}`).filter((w) => words.has(w)).length;
      if (score > bestScore) {
        best = t;
        bestScore = score;
      }
    }
    if (/\b(sleep|tired|exhausted|burn(ed|t)? ?out|no time|everything|overwhelm)/i.test(worry) && !best) {
      const rest = settings.restDay != null ? WEEKDAY_LONG[settings.restDay] : "your next free evening";
      return {
        worry,
        plan: `If I start feeling like everything is due at once, then I'll open my forecast, look at just today's blocks, and protect ${rest} for rest.`,
        taskId: null,
      };
    }
    if (best) {
      const next = blocks.find((b) => b.taskId === best!.id && diffDays(today, b.date) >= 0);
      if (next) return { worry, plan: ifThen(next, best, settings, today), taskId: best.id };
      return {
        worry,
        plan: `If I open my notes today, then I'll spend 10 minutes writing down the first step for ${best.title}.`,
        taskId: best.id,
      };
    }
    // Worry window: a set time to think about it, always later than now.
    const windowHour = Math.max(settings.startHour - 1, 8);
    const day = new Date().getHours() >= windowHour ? "tomorrow" : "today";
    return {
      worry,
      plan: `If this worry comes back, then I'll write it down and give it 10 minutes at ${hourLabel(windowHour)} ${day}, not before.`,
      taskId: null,
    };
  });
}
