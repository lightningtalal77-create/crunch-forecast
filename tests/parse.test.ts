import { describe, expect, it } from "vitest";
import { findDate, parseIcs, parseSyllabusLocally } from "../src/engine/parse";
import { exportIcs, extensionDraft, soundsLikeCrisis } from "../src/engine/outputs";
import { DEFAULT_SETTINGS } from "../src/engine/demo";

const ref = "2026-12-14";

describe("dates in text", () => {
  it("reads common formats and picks the upcoming year", () => {
    expect(findDate("Midterm on March 3", ref)?.date).toBe("2027-03-03");
    expect(findDate("Essay due Dec 20th", ref)?.date).toBe("2026-12-20");
    expect(findDate("Quiz 2027-01-08", ref)?.date).toBe("2027-01-08");
    expect(findDate("Lab 1/12", ref)?.date).toBe("2027-01-12");
    expect(findDate("Lab 25/1/2027", ref)?.date).toBe("2027-01-25");
    expect(findDate("3rd of February", ref)?.date).toBe("2027-02-03");
    expect(findDate("Feb 30", ref)).toBeNull();
  });
});

describe("offline syllabus reader", () => {
  const text = `BIO 110 – Spring schedule
Week 1 (Jan 12): Intro, no class work
Jan 20 – Quiz 1 (5%)
Wed, Feb 4: Lab report: enzymes (10%)
Feb 18 — Midterm exam (25%)
Mar 9 - Final project presentation 15%`;
  const drafts = parseSyllabusLocally(text, ref);
  it("finds dated items, kinds and weights", () => {
    expect(drafts.map((d) => [d.due, d.kind, d.weight])).toEqual([
      ["2027-01-12", "assignment", null],
      ["2027-01-20", "quiz", 5],
      ["2027-02-04", "lab", 10],
      ["2027-02-18", "exam", 25],
      ["2027-03-09", "project", 15],
    ]);
    expect(drafts[0]!.include).toBe(false);
    expect(drafts[1]!.title).toBe("Quiz 1");
    expect(drafts[0]!.course).toBe("BIO 110");
  });
});

describe("calendar files", () => {
  it("imports Canvas-style events and skips past ones", () => {
    const ics = [
      "BEGIN:VCALENDAR",
      "BEGIN:VEVENT",
      "DTSTART;VALUE=DATE:20270115",
      "SUMMARY:Essay 2: Argument [ENGL 101]",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "DTSTART:20270120T235900Z",
      "SUMMARY:Midterm Exam [CHEM 1",
      " 20]",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "DTSTART:20250101T100000Z",
      "SUMMARY:Old thing",
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const drafts = parseIcs(ics, ref);
    expect(drafts).toHaveLength(2);
    expect(drafts[0]).toMatchObject({ title: "Essay 2: Argument", course: "ENGL 101", kind: "essay", due: "2027-01-15" });
    expect(drafts[1]).toMatchObject({ course: "CHEM 120", kind: "exam" });
  });

  it("exports valid, escaped events that respect the sleep cutoff", () => {
    const tasks = [{ id: "a", title: "Essay, part; one", course: "", kind: "essay" as const, due: "2026-12-20", weight: null, hours: 10, doneHours: 0, source: "manual" as const }];
    const ics = exportIcs([{ taskId: "a", date: "2026-12-15", hours: 9 }], tasks, { ...DEFAULT_SETTINGS, startHour: 16, cutoffHour: 22 }, ref);
    expect(ics).toContain(String.raw`SUMMARY:Essay prep: Essay\, part\; one`);
    expect(ics).toContain("DTSTART:20261215T160000");
    expect(ics).toContain("DTEND:20261215T220000");
    for (const line of ics.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});

describe("extension request", () => {
  it("names the other deadlines and proposes the new date", () => {
    const tasks = [
      { id: "a", title: "Chem midterm", course: "Chem", kind: "exam" as const, due: "2027-01-05", weight: 25, hours: 12, doneHours: 0, source: "demo" as const },
      { id: "b", title: "History talk", course: "History", kind: "presentation" as const, due: "2027-01-08", weight: 15, hours: 6, doneHours: 0, source: "demo" as const },
    ];
    const draft = extensionDraft({ id: "s", name: "Storm Ada", start: "2027-01-02", end: "2027-01-07", maxHp: 10, hp: 3, taskIds: ["a", "b"], peak: "storm" }, tasks, tasks[1]!, "2027-01-11", "Sam");
    expect(draft.subject).toContain("History talk");
    expect(draft.body).toContain("Chem midterm (Chem), due Tue Jan 5");
    expect(draft.body).toContain("Mon Jan 11");
    expect(draft.body).toContain("Sam");
  });
});

describe("worries", () => {
  it("spots crisis language without flagging ordinary stress", () => {
    expect(soundsLikeCrisis("I want to die")).toBe(true);
    expect(soundsLikeCrisis("thinking about hurting myself")).toBe(true);
    expect(soundsLikeCrisis("this chem midterm is going to be so hard, I'm dying")).toBe(false);
  });
});
