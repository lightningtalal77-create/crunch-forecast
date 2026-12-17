import { useState } from "react";
import type { Settings } from "../engine/types";
import { WEEKDAY_LONG } from "../lib/dates";
import { Dialog } from "./Dialog";

const ORDER = [1, 2, 3, 4, 5, 6, 0];
const hour = (h: number) => (h === 24 ? "Midnight" : h === 12 ? "Noon" : `${h % 12 || 12} ${h >= 12 ? "pm" : "am"}`);

export function SettingsDialog({
  settings, firstRun, onSave, onReset, onClose,
}: {
  settings: Settings;
  firstRun: boolean;
  onSave: (s: Settings) => void;
  onReset: () => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<Settings>({ ...settings, capacity: [...settings.capacity] });
  const [confirming, setConfirming] = useState(false);
  const longest = Math.min(12, draft.cutoffHour - draft.startHour);
  const change = (next: Partial<Settings>) => {
    const merged = { ...draft, ...next };
    // Study time can never spill past the sleep cutoff.
    const max = Math.min(12, merged.cutoffHour - merged.startHour);
    setDraft({ ...merged, capacity: merged.capacity.map((c) => Math.min(c, max)) });
  };
  const empty = draft.capacity.every((c, i) => c === 0 || i === draft.restDay);
  return (
    <Dialog title={firstRun ? "How much time do you really have?" : "Your free time"} onClose={onClose}>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!empty) onSave(draft);
        }}
      >
        <p>Hours you could study on a normal week, after classes, work, family and sport. Be honest, not ambitious.</p>
        <div className="capacity">
          {ORDER.map((d) => {
            const rest = draft.restDay === d;
            return (
              <label key={d} className={rest ? "is-rest" : ""}>
                <span>{WEEKDAY_LONG[d]}</span>
                <input
                  type="range" min={0} max={longest} step={0.5} disabled={rest} value={rest ? 0 : draft.capacity[d]}
                  aria-valuetext={rest ? "Rest day" : `${draft.capacity[d]} hours`}
                  onChange={(e) => change({ capacity: draft.capacity.map((c, i) => (i === d ? Number(e.target.value) : c)) })}
                />
                <b>{rest ? "Rest" : `${draft.capacity[d]}h`}</b>
              </label>
            );
          })}
        </div>
        <div className="form-row">
          <label>
            Rest day
            <select value={draft.restDay ?? ""} onChange={(e) => change({ restDay: e.target.value === "" ? null : Number(e.target.value) })}>
              {ORDER.map((d) => <option key={d} value={d}>{WEEKDAY_LONG[d]}</option>)}
              <option value="">None</option>
            </select>
          </label>
          <label>
            Start studying at
            <select value={draft.startHour} onChange={(e) => change({ startHour: Number(e.target.value), cutoffHour: Math.max(draft.cutoffHour, Number(e.target.value) + 1) })}>
              {Array.from({ length: 18 }, (_, i) => i + 5).map((h) => <option key={h} value={h}>{hour(h)}</option>)}
            </select>
          </label>
          <label>
            Stop by
            <select value={draft.cutoffHour} onChange={(e) => change({ cutoffHour: Number(e.target.value) })}>
              {Array.from({ length: 24 - draft.startHour }, (_, i) => i + draft.startHour + 1).map((h) => <option key={h} value={h}>{hour(h)}</option>)}
            </select>
          </label>
        </div>
        <p className="small">Nothing is ever planned past your stop time, so your sleep stays yours.</p>
        {empty && <p className="error" role="alert">Give at least one day some study time so there's somewhere to put your work.</p>}
        <div className="dialog-actions">
          <button className="btn btn-ink" type="submit" disabled={empty}>{firstRun ? "Next: add deadlines" : "Save free time"}</button>
          {!firstRun && (confirming
            ? <button className="btn btn-danger" type="button" onClick={onReset}>Yes, erase everything</button>
            : <button className="btn btn-quiet" type="button" onClick={() => setConfirming(true)}>Erase my data</button>)}
        </div>
        {confirming && <p className="error" role="alert">This deletes your deadlines, plan and island from this browser. It can't be undone.</p>}
      </form>
    </Dialog>
  );
}
