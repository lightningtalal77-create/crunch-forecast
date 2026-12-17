/**
 * Calendar-date helpers. Every date in the app is a local "YYYY-MM-DD" string.
 * We never parse those strings with `new Date("YYYY-MM-DD")`, which reads them as
 * UTC midnight and shifts the day for anyone west of Greenwich.
 */

export type ISODate = string;

const ISO_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isISODate(value: unknown): value is ISODate {
  if (typeof value !== "string") return false;
  const m = ISO_RE.exec(value);
  if (!m) return false;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(y, mo - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === mo - 1 && dt.getDate() === d;
}

export function toDate(iso: ISODate): Date {
  const m = ISO_RE.exec(iso);
  if (!m) throw new Error(`Invalid date: ${iso}`);
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12); // noon avoids DST edges
}

export function fromDate(d: Date): ISODate {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function today(): ISODate {
  return fromDate(new Date());
}

export function addDays(iso: ISODate, days: number): ISODate {
  const d = toDate(iso);
  d.setDate(d.getDate() + days);
  return fromDate(d);
}

/** Whole days from a to b (b - a). */
export function diffDays(a: ISODate, b: ISODate): number {
  return Math.round((toDate(b).getTime() - toDate(a).getTime()) / 86_400_000);
}

/** 0 = Sunday … 6 = Saturday */
export function weekday(iso: ISODate): number {
  return toDate(iso).getDay();
}

export function range(start: ISODate, days: number): ISODate[] {
  return Array.from({ length: days }, (_, i) => addDays(start, i));
}

/** Monday of the week containing iso. */
export function startOfWeek(iso: ISODate): ISODate {
  const wd = weekday(iso);
  return addDays(iso, wd === 0 ? -6 : 1 - wd);
}

export const WEEKDAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"] as const;
export const WEEKDAY_LONG = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;
const MONTH_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function formatShort(iso: ISODate): string {
  const d = toDate(iso);
  return `${MONTH_SHORT[d.getMonth()]} ${d.getDate()}`;
}

export function formatDay(iso: ISODate): string {
  return `${WEEKDAY_SHORT[weekday(iso)]} ${formatShort(iso)}`;
}

export function formatRange(a: ISODate, b: ISODate): string {
  if (a === b) return formatShort(a);
  const da = toDate(a);
  const db = toDate(b);
  if (da.getMonth() === db.getMonth()) return `${formatShort(a)}–${db.getDate()}`;
  return `${formatShort(a)} – ${formatShort(b)}`;
}

/** "today", "tomorrow", "in 5 days", "Thursday", … relative to ref. */
export function relativeDay(iso: ISODate, ref: ISODate): string {
  const n = diffDays(ref, iso);
  if (n === 0) return "today";
  if (n === 1) return "tomorrow";
  if (n === -1) return "yesterday";
  if (n > 1 && n < 7) return WEEKDAY_LONG[weekday(iso)] ?? formatShort(iso);
  if (n < 0) return `${-n} days ago`;
  return formatDay(iso);
}

export const MONTHS: Record<string, number> = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11,
  dec: 12, december: 12,
};
