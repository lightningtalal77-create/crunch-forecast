import { useEffect, useRef, useState } from "react";
import type { Derived } from "../engine/actions";
import { formatHours, soundsLikeCrisis, type WorryPlan } from "../engine/outputs";
import type { AppState, Task } from "../engine/types";
import { planWorries } from "../lib/api";
import { Dialog } from "./Dialog";
import { MusicButton } from "./MusicButton";
import { Why } from "./Why";

/** Seconds since the component mounted, based on the clock so background tabs don't drift. */
function useElapsed(running: boolean): number {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!running) return;
    const start = Date.now() - elapsed * 1000;
    const timer = setInterval(() => setElapsed((Date.now() - start) / 1000), 200);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- resumes from the paused value
  }, [running]);
  return elapsed;
}

function clock(seconds: number): string {
  const s = Math.max(0, Math.ceil(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const tail = `${String(m).padStart(h ? 2 : 1, "0")}:${String(s % 60).padStart(2, "0")}`;
  return h ? `${h}:${tail}` : tail;
}

/* ------------------------------- Breathing ------------------------------- */

const CYCLE = 10;
const CYCLES = 6;

export function BreathDialog({ onFinish, onClose }: { onFinish: () => void; onClose: () => void }) {
  const [started, setStarted] = useState(false);
  const elapsed = useElapsed(started);
  const finished = elapsed >= CYCLE * CYCLES;
  const reported = useRef(false);
  useEffect(() => {
    if (finished && !reported.current) {
      reported.current = true;
      onFinish();
    }
  }, [finished, onFinish]);
  const t = elapsed % CYCLE;
  const phase = !started || finished ? "idle" : t < 2.5 ? "in" : t < 3.5 ? "top" : "out";
  const cue = finished
    ? "Nicely done."
    : { idle: "In through the nose, a second sip of air, then a long breath out.", in: "Breathe in", top: "A little more", out: "And slowly out" }[phase];
  const left = CYCLES - Math.floor(elapsed / CYCLE);
  return (
    <Dialog title="One minute of breathing" onClose={onClose} tone="sky">
      <div className="breath">
        <div className={`breath-cloud phase-${phase}`} aria-hidden="true">
          <svg viewBox="0 0 400 190"><path d="M70 165a50 50 0 0 1-6-99.600A78 78 0 0 1 205 49a60 60 0 0 1 92 34 42 42 0 0 1 36 82z" /></svg>
        </div>
        <p className="breath-cue" aria-live="polite">{cue}</p>
        <p className="small">
          {finished ? "Carry that into the next thing." : started ? `${left} ${left === 1 ? "breath" : "breaths"} left` : "Six slow breaths. Stop whenever you like."}
        </p>
        {finished
          ? <button className="btn btn-sun" onClick={onClose}>Back to my forecast</button>
          : !started && <button className="btn btn-sun" onClick={() => setStarted(true)}>Start</button>}
        <Why topic="breath" />
      </div>
    </Dialog>
  );
}

/* ------------------------------ Worry to plan ------------------------------ */

export function Worries({
  state, derived, today, onPlanned, onBreathe, onWrite,
}: {
  state: AppState;
  derived: Derived;
  today: string;
  onPlanned: () => void;
  onBreathe: () => void;
  onWrite: () => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [plans, setPlans] = useState<WorryPlan[]>([]);
  const [crisis, setCrisis] = useState(false);
  const submit = async () => {
    const value = text.trim();
    if (value.length < 3) return;
    setPlans([]);
    // Someone in crisis needs a person. Say so immediately, and send nothing anywhere.
    if (soundsLikeCrisis(value)) return setCrisis(true);
    setCrisis(false);
    setBusy(true);
    const result = await planWorries(value, state.tasks, derived.planBlocks, state.settings, today);
    setBusy(false);
    setPlans(result.plans);
    if (result.plans.length) onPlanned();
  };
  return (
    <section className="worries" aria-labelledby="worry-title">
      <h2 id="worry-title">What's on your mind?</h2>
      <form
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <label>
          <span className="small">Write it messily. Each worry comes back as one small plan.</span>
          <textarea
            rows={3} maxLength={2000} value={text} disabled={busy}
            placeholder="I haven't started the chemistry midterm and I'm so behind"
            onChange={(e) => setText(e.target.value)}
          />
        </label>
        <button className="btn btn-ink" disabled={busy || text.trim().length < 3}>{busy ? "Making a plan…" : "Turn it into a plan"}</button>
      </form>
      {crisis && (
        <div className="support" role="alert">
          <p><b>This sounds really heavy, and you don't have to carry it alone.</b></p>
          <p>
            Please talk to someone now: an adult you trust, a school counselor, or a helpline. You can find a free one in your
            country at <a href="https://findahelpline.com" target="_blank" rel="noreferrer noopener">findahelpline.com</a>.
            If you're in danger right now, call your local emergency number.
          </p>
          <p>Your deadlines can wait.</p>
        </div>
      )}
      <ul className="plans" aria-live="polite">
        {plans.map((p, i) => (
          <li key={i}>
            <span className="small">{p.worry}</span>
            <p>{p.plan}</p>
          </li>
        ))}
      </ul>
      {plans.length > 0 && <Why topic="worry" />}
      <div className="calm-links">
        <button className="btn" onClick={onBreathe}>Breathe for a minute</button>
        <button className="btn" onClick={onWrite}>Write before an exam</button>
      </div>
    </section>
  );
}

/* ----------------------------- Pre-exam writing ----------------------------- */

const WRITE_SECONDS = 600;

export function WritingDialog({ onFinish, onClose }: { onFinish: () => void; onClose: () => void }) {
  const [text, setText] = useState("");
  const [started, setStarted] = useState(false);
  const [gone, setGone] = useState(false);
  const elapsed = useElapsed(started && !gone);
  return (
    <Dialog title={gone ? "It's gone" : "Put the worry on paper"} onClose={onClose}>
      {gone ? (
        <div className="form">
          <p>Nothing you wrote was saved. You've already done the hard part by saying it. Go show what you know.</p>
          <div className="dialog-actions"><button className="btn btn-sun" onClick={onClose}>Back to my forecast</button></div>
        </div>
      ) : (
        <div className="form">
          <p>Just before an exam, write down exactly how you feel about it for up to ten minutes. Don't worry about spelling. It's never saved or sent, and it disappears when you finish.</p>
          <label>
            <span className="range-label">How do you feel about this exam? <b>{clock(WRITE_SECONDS - elapsed)}</b></span>
            <textarea
              rows={9} value={text} autoFocus
              onChange={(e) => {
                setStarted(true);
                setText(e.target.value);
              }}
            />
          </label>
          {elapsed >= WRITE_SECONDS && <p role="status">That's ten minutes. Finish your sentence, then let it go.</p>}
          <div className="dialog-actions">
            <button
              className="btn btn-ink" disabled={text.trim().length < 20}
              onClick={() => {
                setText("");
                setGone(true);
                onFinish();
              }}
            >
              Let it go
            </button>
          </div>
          <Why topic="writing" />
        </div>
      )}
    </Dialog>
  );
}

/* ------------------------------- Focus timer ------------------------------- */

const BREAK_EVERY = 50 * 60;
const BREAK_SECONDS = 40;

export function FocusDialog({
  task, hours, onLog, onClose,
}: {
  task: Task;
  hours: number;
  onLog: (hours: number) => void;
  onClose: () => void;
}) {
  const [paused, setPaused] = useState(false);
  const [onBreak, setOnBreak] = useState(false);
  const breaksTaken = useRef(0);
  const elapsed = useElapsed(!paused && !onBreak);
  const total = hours * 3600;
  const done = elapsed >= total;
  useEffect(() => {
    const due = Math.floor(elapsed / BREAK_EVERY);
    if (due > breaksTaken.current && !done) {
      breaksTaken.current = due;
      setOnBreak(true);
    }
  }, [elapsed, done]);
  if (onBreak) return <GreenBreak onEnd={() => setOnBreak(false)} />;
  // Stopping early still counts, in whole half hours.
  const partial = Math.min(hours, Math.floor(elapsed / 1800) / 2);
  return (
    <Dialog title={task.title} onClose={onClose} tone="sky">
      <div className="focus">
        <p className="timer" role="timer">{clock(total - elapsed)}</p>
        <p>{done ? "That's the whole block. Well done." : paused ? "Paused. Take your time." : "Phone away. Just this one thing."}</p>
        <div className="dialog-actions">
          <button className="btn btn-sun" onClick={() => onLog(hours)}>I finished this block</button>
          {!done && <button className="btn" onClick={() => setPaused(!paused)}>{paused ? "Resume" : "Pause"}</button>}
          {!done && <button className="btn" onClick={() => setOnBreak(true)}>Take a green break</button>}
          {!done && partial > 0 && <button className="btn" onClick={() => onLog(partial)}>Stop and log {formatHours(partial)}</button>}
        </div>
        <MusicButton />
        <p className="small">You'll get a 40-second green break every 50 minutes.</p>
      </div>
    </Dialog>
  );
}

function GreenBreak({ onEnd }: { onEnd: () => void }) {
  const elapsed = useElapsed(true);
  const ended = useRef(false);
  useEffect(() => {
    if (elapsed >= BREAK_SECONDS && !ended.current) {
      ended.current = true;
      onEnd();
    }
  }, [elapsed, onEnd]);
  return (
    <Dialog title="Look at something green" onClose={onEnd} tone="sky" size="wide">
      <Meadow />
      <p>Rest your eyes here for {clock(BREAK_SECONDS - elapsed)}. A window with a tree in it is even better.</p>
      <div className="dialog-actions"><button className="btn" onClick={onEnd}>Back to work</button></div>
      <Why topic="nature" />
    </Dialog>
  );
}

function Meadow() {
  const blades = Array.from({ length: 70 }, (_, i) => ({
    x: (i * 61) % 600, h: 34 + ((i * 37) % 46), d: ((i * 13) % 30) / 10, flower: i % 6 === 0,
  }));
  return (
    <svg className="meadow" viewBox="0 0 600 260" role="img" aria-label="A green meadow moving in the wind">
      <rect width="600" height="260" fill="#bfe6f5" />
      <path d="M0 150q150-70 300-18t300-22v150H0z" fill="#7fbf7a" />
      <path d="M0 190q170-50 330-14t270-10v94H0z" fill="#5aa65b" />
      {blades.map((b, i) => (
        <g key={i} className="blade" style={{ animationDelay: `-${b.d}s`, transformOrigin: `${b.x}px 260px` }}>
          <path d={`M${b.x} 260q4-${b.h / 2} 0-${b.h + 20}`} stroke={i % 2 ? "#2f7d3c" : "#418f47"} strokeWidth="4" fill="none" strokeLinecap="round" />
          {b.flower && <circle cx={b.x} cy={238 - b.h} r="6" fill={i % 12 ? "#fff3b8" : "#f4a3b8"} />}
        </g>
      ))}
    </svg>
  );
}
