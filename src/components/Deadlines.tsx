import { KIND_PROFILE, remaining } from "../engine/forecast";
import { formatHours } from "../engine/outputs";
import type { Task } from "../engine/types";
import { formatDay } from "../lib/dates";

export function Deadlines({
  tasks, today, onEdit, onAdd,
}: {
  tasks: Task[];
  today: string;
  onEdit: (task: Task) => void;
  onAdd: () => void;
}) {
  const sorted = [...tasks].sort((a, b) => (a.due < b.due ? -1 : 1));
  const open = sorted.filter((t) => remaining(t) > 0 && t.due >= today);
  const closed = sorted.filter((t) => remaining(t) === 0 || t.due < today);
  return (
    <section className="deadlines" aria-labelledby="deadlines-title">
      <div className="section-head">
        <h2 id="deadlines-title">Deadlines</h2>
        <button className="btn" onClick={onAdd}>Add deadlines</button>
      </div>
      {open.length === 0 && <p>No deadlines ahead. Add a syllabus to see your next few weeks.</p>}
      <ul className="task-list">{open.map((t) => <Row key={t.id} task={t} onEdit={onEdit} />)}</ul>
      {closed.length > 0 && (
        <details className="closed">
          <summary>Finished and past ({closed.length})</summary>
          <ul className="task-list">{closed.map((t) => <Row key={t.id} task={t} onEdit={onEdit} />)}</ul>
        </details>
      )}
    </section>
  );
}

function Row({ task, onEdit }: { task: Task; onEdit: (t: Task) => void }) {
  const left = remaining(task);
  return (
    <li>
      <button className="task" onClick={() => onEdit(task)} aria-label={`Edit ${task.title}`}>
        <span className="task-date">{formatDay(task.due)}</span>
        <span className="task-name">
          <strong>{task.title}</strong>
          <span className="small">{[task.course, KIND_PROFILE[task.kind].label].filter(Boolean).join(", ")}</span>
        </span>
        <span className="task-left">{left === 0 ? "Finished" : `${formatHours(left)} left`}</span>
        <span className="task-bar" aria-hidden="true"><i style={{ transform: `scaleX(${Math.min(1, task.doneHours / task.hours)})` }} /></span>
      </button>
    </li>
  );
}
