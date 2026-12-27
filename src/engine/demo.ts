import { addDays, weekday, type ISODate } from "../lib/dates";
import { estimateHours } from "./forecast";
import type { AppState, Settings, Task, TaskKind } from "./types";

export const DEFAULT_SETTINGS: Settings = {
  // Sun, Mon, Tue, Wed, Thu, Fri, Sat
  capacity: [3, 3, 3, 3, 3, 2, 4],
  restDay: 6,
  startHour: 16,
  cutoffHour: 22,
};

export function emptyState(): AppState {
  return {
    version: 1,
    onboarded: false,
    planApplied: false,
    tasks: [],
    settings: { ...DEFAULT_SETTINGS, capacity: [...DEFAULT_SETTINGS.capacity] },
    game: { ledger: [], clearedStorms: [] },
    skips: {},
    keepsakes: [],
  };
}

type Seed = [title: string, course: string, kind: TaskKind, offset: number, weight: number | null];

/**
 * A realistic semester stretch: a calm first week, then midterms, an essay and a
 * documentary all landing within four days, then a project and an oral exam.
 * Dates are relative to today, so the demo always looks live.
 */
const SEEDS: Seed[] = [
  ["Problem set 6", "Calculus", "assignment", 3, 5],
  ["Reading response: Ch. 9", "World History", "reading", 5, null],
  ["Enzyme lab report", "Biology", "lab", 8, 10],
  ["Chemistry midterm", "Chemistry", "exam", 16, 10],
  ["Calculus midterm", "Calculus", "exam", 17, 10],
  ["Persuasive essay", "English", "essay", 18, 10],
  ["Revolution documentary", "World History", "project", 19, 20],
  ["Spanish oral exam", "Spanish", "exam", 26, 5],
  ["Weather-app project", "Computer Science", "project", 31, 15],
];

export function demoTasks(today: ISODate): Task[] {
  // Starting on a Sunday gives an extra weekday of free time, so the last deadline of the
  // crunch lands a day sooner to keep the same story.
  const shift = (title: string) => (weekday(today) === 0 && title === "Revolution documentary" ? 1 : 0);
  return SEEDS.map(([title, course, kind, offset, weight], i) => ({
    id: `demo-${i + 1}`,
    title,
    course,
    kind,
    due: addDays(today, offset - shift(title)),
    weight,
    hours: estimateHours(kind, weight),
    doneHours: 0,
    source: "demo" as const,
  }));
}
