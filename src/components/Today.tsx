import { canClaimRest, canSkip, type Derived } from "../engine/actions";
import { hasEntry, RULES } from "../engine/game";
import { capacityOn, KIND_PROFILE } from "../engine/forecast";
import { formatHours, ifThen } from "../engine/outputs";
import type { AppState } from "../engine/types";
import { relativeDay } from "../lib/dates";
import { Sunbeam } from "./Icons";
import { Why } from "./Why";

export function Today({
  state, derived, today, onDone, onSkip, onFocus, onRest, onCoolDown,
}: {
  state: AppState;
  derived: Derived;
  today: string;
  onDone: (taskId: string, hours: number) => void;
  onSkip: (taskId: string) => void;
  onFocus: (taskId: string, hours: number) => void;
  onRest: () => void;
  onCoolDown: () => void;
}) {
  const blocks = derived.planBlocks.filter((b) => b.date === today);
  const done = state.game.ledger.filter((e) => e.kind === "study" && e.date === today);
  const restDay = capacityOn(today, state.settings) === 0;
  const next = derived.planBlocks.find((b) => b.date > today);
  const nextTask = next && state.tasks.find((t) => t.id === next.taskId);
  return (
    <section className="today" aria-labelledby="today-title">
      <h2 id="today-title">Today</h2>
      {done.length > 0 && (
        <ul className="done-list">
          {done.map((e) => (
            <li key={e.id}>
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M5 12.500l4.500 4.500L19 7.500" /></svg>
              {e.reason}, {formatHours(e.hours ?? 0)}
            </li>
          ))}
        </ul>
      )}
      {blocks.map((b, i) => {
        const task = state.tasks.find((t) => t.id === b.taskId);
        if (!task) return null;
        return (
          <article className="block" key={b.taskId}>
            <div className="block-main">
              <h3>{task.title}</h3>
              <p className="small">
                {[task.course, KIND_PROFILE[task.kind].label].filter(Boolean).join(", ")}, due {relativeDay(task.due, today)}
              </p>
              <p className="ifthen">{ifThen(b, task, state.settings, today, i)}</p>
            </div>
            <span className="block-hours">{formatHours(b.hours)}</span>
            <div className="block-actions">
              <button className="btn btn-ink" onClick={() => onDone(task.id, b.hours)}>Done</button>
              <button className="btn" onClick={() => onFocus(task.id, b.hours)}>Start a timer</button>
              {canSkip(task, today) && (
                <button className="btn btn-quiet" onClick={() => onSkip(task.id)}>Not today</button>
              )}
            </div>
          </article>
        );
      })}
      {blocks.length === 0 && (
        <div className="empty">
          <p>
            {restDay
              ? "This is a rest day. Your plan already accounts for it."
              : done.length
                ? "That's everything for today. The rest of the day is yours."
                : "Nothing planned for today."}
            {nextTask && next && ` Next up is ${nextTask.title}, ${relativeDay(next.date, today)}.`}
          </p>
          {canClaimRest(state, derived, today) && (
            <button className="btn btn-sun" onClick={onRest}>
              I'm resting today <span className="plus">+{RULES.rest} <Sunbeam size={16} /></span>
            </button>
          )}
          {done.length > 0 && <button className="btn" onClick={onCoolDown}>Start a cool-down</button>}
          {hasEntry(state.game, "rest", today) && <p className="small">Rest day taken. It counts as progress.</p>}
        </div>
      )}
      {(state.skips[today]?.length ?? 0) > 0 && (
        <div>
          <p className="small">You moved some work to another day. That's planning, not failing.</p>
          <Why topic="forgive" />
        </div>
      )}
      {blocks.length > 0 && <Why topic="ifThen" />}
    </section>
  );
}
