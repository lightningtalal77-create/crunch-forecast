import { useState } from "react";
import { estimateHours, KIND_PROFILE, remaining, roundHalf } from "../engine/forecast";
import { TASK_KINDS, type Task, type TaskKind } from "../engine/types";
import { isISODate } from "../lib/dates";
import { Dialog } from "./Dialog";

/** Adds a deadline when `task` is null, otherwise edits it. */
export function TaskDialog({
  task, today, defaultDue, onSave, onRemove, onClose,
}: {
  task: Task | null;
  today: string;
  defaultDue: string;
  onSave: (task: Task) => void;
  onRemove: (task: Task) => void;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [course, setCourse] = useState(task?.course ?? "");
  const [kind, setKind] = useState<TaskKind>(task?.kind ?? "assignment");
  const [due, setDue] = useState(task?.due ?? defaultDue);
  const [hours, setHours] = useState(task?.hours ?? estimateHours("assignment", null));
  const [touched, setTouched] = useState(Boolean(task));
  const valid = title.trim() && isISODate(due) && (task || due >= today);
  const save = (finished = false) => {
    if (!valid) return;
    onSave({
      id: task?.id ?? crypto.randomUUID(),
      title: title.trim().slice(0, 140),
      course: course.trim().slice(0, 60),
      kind,
      due,
      weight: task?.weight ?? null,
      hours,
      doneHours: finished ? hours : Math.min(task?.doneHours ?? 0, hours),
      source: task?.source ?? "manual",
    });
  };
  return (
    <Dialog title={task ? "Edit deadline" : "Add a deadline"} onClose={onClose}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <label>What's due?<input value={title} maxLength={140} required autoFocus={!task} onChange={(e) => setTitle(e.target.value)} /></label>
        <div className="form-row">
          <label>Course<input value={course} maxLength={60} onChange={(e) => setCourse(e.target.value)} /></label>
          <label>
            Type
            <select
              value={kind}
              onChange={(e) => {
                const k = e.target.value as TaskKind;
                setKind(k);
                if (!touched) setHours(estimateHours(k, null));
              }}
            >
              {TASK_KINDS.map((k) => <option key={k} value={k}>{KIND_PROFILE[k].label}</option>)}
            </select>
          </label>
          <label>Due date<input type="date" value={due} min={task ? undefined : today} required onChange={(e) => setDue(e.target.value)} /></label>
        </div>
        <label>
          <span className="range-label">Total work <b>{hours}h</b></span>
          <input
            type="range" min={0.5} max={Math.max(40, hours)} step={0.5} value={hours}
            onChange={(e) => {
              setTouched(true);
              setHours(roundHalf(Number(e.target.value)));
            }}
          />
          <span className="small">Most people guess low. If you're unsure, add a bit.</span>
        </label>
        <div className="dialog-actions">
          <button className="btn btn-ink" type="submit" disabled={!valid}>{task ? "Save changes" : "Add deadline"}</button>
          {task && remaining(task) > 0 && <button className="btn" type="button" onClick={() => save(true)}>Mark finished</button>}
          {task && <button className="btn btn-quiet" type="button" onClick={() => onRemove(task)}>Remove</button>}
        </div>
      </form>
    </Dialog>
  );
}
