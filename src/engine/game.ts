import { diffDays, type ISODate } from "../lib/dates";
import type { Game, LedgerEntry, Task } from "./types";

/**
 * Sunbeams: the app's only currency. The rules reward starting early and resting,
 * never raw hours. Study past your capacity for the day earns nothing.
 */
export const RULES = {
  perHour: 10,
  earlyMultiplier: 1.5,
  earlyDays: 3,
  stormCleared: 50,
  rest: 30,
  breath: 5,
  worry: 10,
  writing: 15,
  cooldown: 10,
} as const;

export interface IslandStage {
  at: number;
  name: string;
  line: string;
}

export const ISLAND_STAGES: IslandStage[] = [
  { at: 0, name: "Sandbar", line: "A small patch of sand. Calm days grow it." },
  { at: 40, name: "First palm", line: "Something is growing out here." },
  { at: 100, name: "Fishing hut", line: "A place to sit and watch the weather." },
  { at: 180, name: "Lighthouse", line: "You can see storms coming from here." },
  { at: 280, name: "Rope bridge", line: "Linking the island to a second sandbar." },
  { at: 400, name: "Garden", line: "Rest days made this grow." },
  { at: 550, name: "Windmill", line: "Steady work, turning slowly." },
  { at: 750, name: "Observatory", line: "Forecaster level: you see weeks ahead." },
];

export function total(game: Game): number {
  return game.ledger.reduce((s, e) => s + e.amount, 0);
}

export function stageIndex(points: number): number {
  let idx = 0;
  ISLAND_STAGES.forEach((s, i) => {
    if (points >= s.at) idx = i;
  });
  return idx;
}

export function nextStage(points: number): IslandStage | null {
  return ISLAND_STAGES[stageIndex(points) + 1] ?? null;
}

/** Study hours already logged on a date. */
export function studiedOn(game: Game, date: ISODate): number {
  return game.ledger
    .filter((e) => e.kind === "study" && e.date === date)
    .reduce((s, e) => s + (e.hours ?? 0), 0);
}

export function hasEntry(game: Game, kind: LedgerEntry["kind"], date: ISODate, taskId?: string): boolean {
  return game.ledger.some(
    (e) => e.kind === kind && e.date === date && (taskId === undefined || e.taskId === taskId),
  );
}

export interface StudyReward {
  amount: number;
  early: boolean;
  /** Hours that fell past today's capacity and earned nothing. */
  overCapacity: number;
}

export function studyReward(
  task: Task,
  date: ISODate,
  hours: number,
  alreadyStudied: number,
  capacity: number,
): StudyReward {
  const room = Math.max(0, capacity - alreadyStudied);
  const counted = Math.min(hours, room);
  const early = diffDays(date, task.due) >= RULES.earlyDays;
  const amount = Math.round(counted * RULES.perHour * (early ? RULES.earlyMultiplier : 1));
  return { amount, early, overCapacity: Math.max(0, hours - counted) };
}

let counter = 0;
export function entryId(): string {
  counter = (counter + 1) % 1_000_000;
  return `${Date.now().toString(36)}-${counter.toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function award(game: Game, entry: Omit<LedgerEntry, "id">): Game {
  return { ...game, ledger: [...game.ledger, { ...entry, id: entryId() }].slice(-2000) };
}
