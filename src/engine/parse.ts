import { addDays, diffDays, fromDate, isISODate, MONTHS, type ISODate } from "../lib/dates";
import { estimateHours } from "./forecast";
import type { TaskKind } from "./types";

/** A deadline found by an importer, waiting for the student to confirm it. */
export interface Draft {
  key: string;
  title: string;
  course: string;
  kind: TaskKind;
  due: ISODate;
  weight: number | null;
  hours: number;
  include: boolean;
  confidence: "high" | "low";
}

const KIND_RULES: [RegExp, TaskKind][] = [
  [/\b(final exams?|midterms?|exams?|tests?|finals?(?!\s+(project|paper|essay|presentation|report|draft)))\b/i, "exam"],
  [/\bquiz(zes)?\b/i, "quiz"],
  [/\b(essay|paper|thesis|report draft|research paper|reflection)\b/i, "essay"],
  [/\b(project|capstone|portfolio|prototype)\b/i, "project"],
  [/\b(presentation|pitch|speech|poster|demo day)\b/i, "presentation"],
  [/\blab\b/i, "lab"],
  [/\b(read(ing)?|chapters?|ch\.)\b/i, "reading"],
  [/\b(homework|hw|assignment|problem set|pset|worksheet|exercise|due|submission|deadline)\b/i, "assignment"],
];

export function classifyKind(text: string): { kind: TaskKind; matched: boolean } {
  for (const [re, kind] of KIND_RULES) if (re.test(text)) return { kind, matched: true };
  return { kind: "assignment", matched: false };
}

export function findWeight(text: string): number | null {
  const m = /(\d{1,2}(?:\.\d+)?)\s?%/.exec(text);
  if (!m) return null;
  const n = Number(m[1]);
  return n > 0 && n <= 100 ? n : null;
}

const COURSE_RE = /\b([A-Z]{2,5}[ -]?\d{2,4}[A-Z]?)\b/;

/** Picks the year that puts a month/day closest to (and preferably after) the reference date. */
function inferYear(month: number, day: number, ref: ISODate): ISODate | null {
  const refYear = Number(ref.slice(0, 4));
  for (const y of [refYear, refYear + 1]) {
    const iso = `${y}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    if (isISODate(iso) && diffDays(ref, iso) >= -30) return iso;
  }
  return null;
}

function build(y: number, m: number, d: number): ISODate | null {
  const iso = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
  return isISODate(iso) ? iso : null;
}

const MONTH_NAMES = Object.keys(MONTHS).sort((a, b) => b.length - a.length).join("|");
const DATE_PATTERNS: { re: RegExp; read: (m: RegExpExecArray, ref: ISODate) => ISODate | null }[] = [
  {
    re: /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/,
    read: (m) => build(Number(m[1]), Number(m[2]), Number(m[3])),
  },
  {
    // March 3, Mar 3rd, Mar. 3 2027
    re: new RegExp(`\\b(${MONTH_NAMES})\\.?\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?\\b`, "i"),
    read: (m, ref) => {
      const month = MONTHS[m[1]!.toLowerCase()]!;
      const day = Number(m[2]);
      return m[3] ? build(Number(m[3]), month, day) : inferYear(month, day, ref);
    },
  },
  {
    // 3 March, 3rd of March 2027
    re: new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?\\s+(?:of\\s+)?(${MONTH_NAMES})\\.?(?:,?\\s+(\\d{4}))?\\b`, "i"),
    read: (m, ref) => {
      const month = MONTHS[m[2]!.toLowerCase()]!;
      const day = Number(m[1]);
      return m[3] ? build(Number(m[3]), month, day) : inferYear(month, day, ref);
    },
  },
  {
    // 3/14, 3/14/27, 14/3/2027 (day-first only when the first number can't be a month)
    re: /\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/,
    read: (m, ref) => {
      let a = Number(m[1]);
      let b = Number(m[2]);
      if (a > 12 && b <= 12) [a, b] = [b, a];
      if (!m[3]) return inferYear(a, b, ref);
      const y = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
      return build(y, a, b);
    },
  },
];

export function findDate(text: string, ref: ISODate): { date: ISODate; match: string } | null {
  for (const p of DATE_PATTERNS) {
    const m = p.re.exec(text);
    if (m) {
      const date = p.read(m, ref);
      if (date) return { date, match: m[0] };
    }
  }
  return null;
}

const WEEKDAY_RE = /\b(mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(day|nesday|sday|urday)?\b\.?,?/gi;

function cleanTitle(line: string, dateText: string): string {
  return line
    .replace(dateText, " ")
    .replace(WEEKDAY_RE, " ")
    .replace(/\(?\d{1,2}(?:\.\d+)?\s?%\)?/g, " ")
    .replace(/^[\s\-–—•*·>|:#\d.)]+/, "")
    .replace(/\b(week\s*\d+|wk\s*\d+)\b/gi, " ")
    .replace(/\b(due|on|by)\s*[:\-–—]?\s*$/i, " ")
    .replace(/[\s\-–—:|,]+$/g, "")
    .replace(/^[\s\-–—:|,]+/g, "")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, 100);
}

/**
 * Offline syllabus reader. Used when the AI reader is unavailable; it finds lines that
 * contain a date, guesses the kind of task from keywords, and marks anything it is
 * unsure about so the student can check it.
 */
export function parseSyllabusLocally(text: string, ref: ISODate, courseHint = ""): Draft[] {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).slice(0, 2000);
  const courseFromText = COURSE_RE.exec(text.slice(0, 600))?.[1] ?? "";
  const course = (courseHint || courseFromText).slice(0, 60);
  const drafts: Draft[] = [];
  const seen = new Set<string>();
  for (const line of lines) {
    const found = findDate(line, ref);
    if (!found) continue;
    if (diffDays(ref, found.date) < 0 || diffDays(ref, found.date) > 240) continue;
    const title = cleanTitle(line, found.match);
    if (title.length < 3) continue;
    const { kind, matched } = classifyKind(title);
    const weight = findWeight(line);
    const key = `${found.date}|${title.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    drafts.push({
      key,
      title,
      course,
      kind,
      due: found.date,
      weight,
      hours: estimateHours(kind, weight),
      include: matched,
      confidence: matched ? "high" : "low",
    });
  }
  return drafts;
}

/* ---------------------------- Calendar (.ics) ---------------------------- */

function unescapeIcs(v: string): string {
  return v.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();
}

function icsDate(value: string, params: string): ISODate | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})?(Z)?)?$/.exec(value.trim());
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (m[4] && m[7] && !/TZID=/i.test(params)) {
    // UTC timestamp: convert to the student's local calendar day.
    const utc = new Date(Date.UTC(y, mo - 1, d, Number(m[4]), Number(m[5])));
    return fromDate(utc);
  }
  return build(y, mo, d);
}

export function parseIcs(text: string, ref: ISODate): Draft[] {
  const unfolded = text.replace(/\r?\n[ \t]/g, "");
  const blocks = unfolded.match(/BEGIN:(VEVENT|VTODO)[\s\S]*?END:(VEVENT|VTODO)/g) ?? [];
  const drafts: Draft[] = [];
  const seen = new Set<string>();
  for (const block of blocks.slice(0, 3000)) {
    const props = new Map<string, { params: string; value: string }>();
    for (const line of block.split(/\r?\n/)) {
      const m = /^([A-Z-]+)((?:;[^:]*)?):(.*)$/.exec(line);
      if (m && !props.has(m[1]!)) props.set(m[1]!, { params: m[2] ?? "", value: m[3] ?? "" });
    }
    const summary = unescapeIcs(props.get("SUMMARY")?.value ?? "");
    const when = props.get("DUE") ?? props.get("DTSTART");
    if (!summary || !when) continue;
    const due = icsDate(when.value, when.params);
    if (!due || diffDays(ref, due) < 0 || diffDays(ref, due) > 240) continue;
    const bracket = /\[([^\]]{1,60})\]\s*$/.exec(summary);
    const category = unescapeIcs(props.get("CATEGORIES")?.value ?? "").split(",")[0] ?? "";
    const course = (bracket?.[1] ?? COURSE_RE.exec(summary)?.[1] ?? category).slice(0, 60);
    const title = (bracket ? summary.slice(0, bracket.index) : summary).trim().slice(0, 100) || summary.slice(0, 100);
    const description = unescapeIcs(props.get("DESCRIPTION")?.value ?? "");
    const { kind, matched } = classifyKind(`${title} ${description.slice(0, 200)}`);
    const weight = findWeight(`${title} ${description.slice(0, 300)}`);
    const key = `${due}|${title.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);
    drafts.push({
      key,
      title,
      course,
      kind,
      due,
      weight,
      hours: estimateHours(kind, weight),
      include: matched,
      confidence: matched ? "high" : "low",
    });
  }
  return drafts.sort((a, b) => (a.due < b.due ? -1 : 1));
}

export function defaultDue(ref: ISODate): ISODate {
  return addDays(ref, 14);
}
