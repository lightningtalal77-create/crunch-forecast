import { z } from "zod";
import { isISODate } from "../lib/dates.js";

export const TASK_KINDS = [
  "exam",
  "quiz",
  "essay",
  "project",
  "presentation",
  "lab",
  "assignment",
  "reading",
] as const;
export type TaskKind = (typeof TASK_KINDS)[number];

const isoDate = z.string().refine(isISODate, "Expected a YYYY-MM-DD date");

export const TaskSchema = z.object({
  id: z.string().min(1).max(64),
  title: z.string().min(1).max(140),
  course: z.string().max(60),
  kind: z.enum(TASK_KINDS),
  due: isoDate,
  weight: z.number().min(0).max(100).nullable(),
  hours: z.number().min(0.5).max(80),
  doneHours: z.number().min(0).max(80),
  source: z.enum(["demo", "syllabus", "calendar", "manual"]),
});
export type Task = z.infer<typeof TaskSchema>;

export const SettingsSchema = z.object({
  /** Free study hours per weekday, Sunday first. */
  capacity: z.array(z.number().min(0).max(12)).length(7),
  /** Protected rest day (0 = Sunday), or null for none. */
  restDay: z.number().int().min(0).max(6).nullable(),
  /** Hour study blocks may start (24h clock). */
  startHour: z.number().int().min(5).max(22),
  /** Sleep guard: no study block may end after this hour. */
  cutoffHour: z.number().int().min(6).max(24),
});
export type Settings = z.infer<typeof SettingsSchema>;

export const LedgerEntrySchema = z.object({
  id: z.string(),
  date: isoDate,
  amount: z.number(),
  reason: z.string().max(140),
  /** Hours of study this entry logged, if any (lets us undo exactly). */
  hours: z.number().optional(),
  taskId: z.string().optional(),
  kind: z.enum(["study", "storm", "rest", "breath", "worry", "writing", "cooldown", "setup"]),
});
export type LedgerEntry = z.infer<typeof LedgerEntrySchema>;

export const GameSchema = z.object({
  ledger: z.array(LedgerEntrySchema).max(2000),
  clearedStorms: z.array(z.string()).max(500),
});
export type Game = z.infer<typeof GameSchema>;

export const AppStateSchema = z.object({
  version: z.literal(1),
  onboarded: z.boolean(),
  planApplied: z.boolean(),
  tasks: z.array(TaskSchema).max(300),
  settings: SettingsSchema,
  game: GameSchema,
  /** date -> task ids the student chose to skip that day */
  skips: z.record(z.string(), z.array(z.string()).max(100)),
  /** Gifts from cool-down sessions. Saves from before this existed load with an empty shelf. */
  keepsakes: z.array(z.string().max(20)).max(50).default([]),
});
export type AppState = z.infer<typeof AppStateSchema>;

export type Weather = "rest" | "clear" | "cloudy" | "rain" | "storm" | "hurricane";

export interface DayForecast {
  date: string;
  capacity: number;
  load: number;
  /** load / capacity; Infinity when there is load but no capacity */
  ratio: number;
  weather: Weather;
  /** hours per task id */
  parts: Record<string, number>;
}

export interface Storm {
  id: string;
  name: string;
  start: string;
  end: string;
  /** Hours over capacity in the natural (do-it-later) forecast */
  maxHp: number;
  /** Hours over capacity in the forecast currently shown */
  hp: number;
  taskIds: string[];
  peak: Weather;
}

export interface Block {
  taskId: string;
  date: string;
  hours: number;
}
