import { useRef, useState } from "react";
import { estimateHours, KIND_PROFILE } from "../engine/forecast";
import { parseIcs, type Draft } from "../engine/parse";
import { TASK_KINDS, type Task, type TaskKind } from "../engine/types";
import { readFile, readSyllabus } from "../lib/api";
import { addDays, formatShort, isISODate } from "../lib/dates";
import { Dialog } from "./Dialog";

const MAX_TEXT = 60_000;

function sampleSyllabus(today: string): string {
  const d = (n: number) => formatShort(addDays(today, n));
  return `PSYC 101: Introduction to Psychology

Grading and schedule
${d(6)}: Quiz 1, chapters 1 to 3 (5%)
${d(12)}: Reflection paper on memory (15%)
${d(20)}: Midterm exam (25%)
${d(29)}: Group research project (20%)`;
}

export function ImportDialog({
  today, onAdd, onManual, onClose,
}: {
  today: string;
  onAdd: (tasks: Task[]) => void;
  onManual: () => void;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [course, setCourse] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [drafts, setDrafts] = useState<Draft[] | null>(null);
  const [note, setNote] = useState("");
  const [source, setSource] = useState<Task["source"]>("syllabus");
  const file = useRef<HTMLInputElement>(null);

  const read = async (value: string) => {
    if (!value.trim()) return setError("Paste some text first, or choose a file.");
    if (value.length > MAX_TEXT) {
      return setError("That's too long to read at once. Paste only the schedule or grading part.");
    }
    setError("");
    setBusy(true);
    const result = await readSyllabus(value, course, today);
    setBusy(false);
    if (!result.drafts.length) {
      return setError("No upcoming dates found. Check that the text includes dates like “Mar 3”, or add a deadline by hand.");
    }
    setSource("syllabus");
    setNote(
      result.by === "ai"
        ? "Claude read your syllabus. Check the dates before adding them."
        : "Claude isn't available right now, so the built-in reader found these. Check them a little more carefully.",
    );
    setDrafts(result.drafts);
  };

  const choose = async (f: File | undefined) => {
    if (!f) return;
    setError("");
    setBusy(true);
    try {
      const result = await readFile(f);
      if (result.type === "text") {
        setText(result.text.slice(0, MAX_TEXT + 1));
        await read(result.text);
      } else {
        const found = parseIcs(result.text, today);
        if (!found.length) setError("That calendar has no upcoming events.");
        else {
          setSource("calendar");
          setNote("These came from your calendar. Events that don't look like schoolwork start unticked.");
          setDrafts(found);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "That file couldn't be read.");
    } finally {
      setBusy(false);
      if (file.current) file.current.value = "";
    }
  };

  if (drafts) {
    const patch = (key: string, change: Partial<Draft>) =>
      setDrafts((list) => list!.map((d) => (d.key === key ? { ...d, ...change } : d)));
    const chosen = drafts.filter((d) => d.include);
    const valid = chosen.length > 0 && chosen.every((d) => d.title.trim() && isISODate(d.due) && d.due >= today);
    return (
      <Dialog title="Check your deadlines" onClose={onClose} size="wide">
        <p>{note}</p>
        <ul className="drafts">
          {drafts.map((d) => (
            <li key={d.key} className={d.include ? "draft" : "draft is-off"}>
              <input type="checkbox" checked={d.include} aria-label={`Include ${d.title}`} onChange={(e) => patch(d.key, { include: e.target.checked })} />
              <label className="d-title"><span>Title</span><input value={d.title} maxLength={140} onChange={(e) => patch(d.key, { title: e.target.value })} /></label>
              <label><span>Course</span><input value={d.course} maxLength={60} onChange={(e) => patch(d.key, { course: e.target.value })} /></label>
              <label>
                <span>Type</span>
                <select
                  value={d.kind}
                  onChange={(e) => {
                    const kind = e.target.value as TaskKind;
                    patch(d.key, { kind, hours: estimateHours(kind, d.weight) });
                  }}
                >
                  {TASK_KINDS.map((k) => <option key={k} value={k}>{KIND_PROFILE[k].label}</option>)}
                </select>
              </label>
              <label><span>Due</span><input type="date" min={today} value={d.due} onChange={(e) => patch(d.key, { due: e.target.value })} /></label>
              <label className="d-hours">
                <span>Hours</span>
                <input
                  key={d.kind} type="number" min={0.5} max={80} step={0.5} defaultValue={d.hours}
                  onChange={(e) => {
                    const n = Math.round(Number(e.target.value) * 2) / 2;
                    if (n >= 0.5 && n <= 80) patch(d.key, { hours: n });
                  }}
                  onBlur={(e) => {
                    e.target.value = String(d.hours);
                  }}
                />
              </label>
              {d.confidence === "low" && <p className="check">Not sure about this one. Is it a deadline?</p>}
            </li>
          ))}
        </ul>
        <div className="dialog-actions">
          <button
            className="btn btn-ink"
            disabled={!valid}
            onClick={() =>
              onAdd(
                chosen.map((d) => ({
                  id: crypto.randomUUID(),
                  title: d.title.trim(),
                  course: d.course.trim(),
                  kind: d.kind,
                  due: d.due,
                  weight: d.weight,
                  hours: d.hours,
                  doneHours: 0,
                  source,
                })),
              )
            }
          >
            Add {chosen.length} {chosen.length === 1 ? "deadline" : "deadlines"}
          </button>
          <button className="btn btn-quiet" onClick={() => setDrafts(null)}>Go back</button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog title="Add deadlines" onClose={onClose}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          void read(text);
        }}
      >
        <label>
          Paste a syllabus or schedule
          <textarea rows={8} value={text} disabled={busy} onChange={(e) => setText(e.target.value)} placeholder="Paste the part with dates and grades" />
        </label>
        <label>Course name, if the text doesn't say it<input value={course} maxLength={60} disabled={busy} onChange={(e) => setCourse(e.target.value)} /></label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="dialog-actions">
          <button className="btn btn-ink" type="submit" disabled={busy} aria-live="polite">{busy ? "Reading…" : "Find deadlines"}</button>
          <button className="btn" type="button" disabled={busy} onClick={() => file.current?.click()}>Choose a file</button>
          <button className="btn btn-quiet" type="button" disabled={busy} onClick={() => setText(sampleSyllabus(today))}>Use a sample</button>
          <button className="btn btn-quiet" type="button" disabled={busy} onClick={onManual}>Type one in</button>
        </div>
        <input ref={file} type="file" hidden accept=".pdf,.ics,.txt,.md" onChange={(e) => void choose(e.target.files?.[0])} />
        <p className="small">
          Files can be a PDF, or a calendar export (.ics) from Canvas, Google Calendar or Outlook. Syllabus text is sent to
          Claude to find the dates, and this app doesn't keep a copy. Calendar files never leave your browser.
        </p>
      </form>
    </Dialog>
  );
}
