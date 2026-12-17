import { useCallback, useMemo, useState } from "react";
import { BreathDialog, FocusDialog, Worries, WritingDialog } from "./components/Calm";
import { CoolDownCard, CoolDownDialog } from "./components/CoolDown";
import { Deadlines } from "./components/Deadlines";
import { ExtensionDialog } from "./components/ExtensionDialog";
import { Sunbeam } from "./components/Icons";
import { ImportDialog } from "./components/ImportDialog";
import { Island } from "./components/Island";
import { MusicButton } from "./components/MusicButton";
import { SettingsDialog } from "./components/SettingsDialog";
import { ForecastChart, SkyScene, type Mood } from "./components/Sky";
import { Storms } from "./components/Storms";
import { TaskDialog } from "./components/TaskDialog";
import { Today } from "./components/Today";
import { Why } from "./components/Why";
import {
  addTasks, applyPlan, derive, headline, logStudy, removeTask, rewardOnce, saveTask, settleStorms, skipToday,
} from "./engine/actions";
import { demoTasks, emptyState } from "./engine/demo";
import { hasEntry, ISLAND_STAGES, RULES, stageIndex, total } from "./engine/game";
import { exportIcs } from "./engine/outputs";
import { defaultDue } from "./engine/parse";
import type { AppState, Storm, Task } from "./engine/types";
import { formatDay } from "./lib/dates";
import { useApp } from "./lib/useApp";

type Open =
  | { kind: "import" }
  | { kind: "settings"; firstRun: boolean }
  | { kind: "task"; task: Task | null }
  | { kind: "breath" }
  | { kind: "cooldown" }
  | { kind: "writing" }
  | { kind: "focus"; task: Task; hours: number }
  | { kind: "extension"; storm: Storm }
  | null;

export function App() {
  const { state, derived, today, toast, setToast, notify, commit } = useApp();
  const [open, setOpen] = useState<Open>(null);
  const [view, setView] = useState<"plan" | "wait">("plan");
  const preview = useMemo(() => derive({ ...emptyState(), tasks: demoTasks(today) }, today), [today]);
  const close = useCallback(() => setOpen(null), []);

  const points = total(state.game);
  const showPlan = state.planApplied && view === "plan";
  const days = showPlan ? derived.plan : derived.natural;
  const storms = showPlan ? derived.stormsAfter : derived.stormsBefore;
  const worst = storms.reduce((m, s) => Math.max(m, s.hp), 0);
  const mood: Mood = !state.onboarded || worst > 8 ? "storm" : worst > 0 ? "unsettled" : "clear";
  const scaleMax = Math.max(4, ...derived.natural.map((d) => Math.max(d.load, d.capacity)), ...derived.plan.map((d) => d.load));
  const message = headline(view === "wait" ? { ...state, planApplied: false } : state, derived);
  const hasWork = derived.planBlocks.length > 0;

  /** Commits a change and announces any new island piece along with it. */
  const change = useCallback(
    (next: AppState, text?: string, undoable = false) => {
      const before = total(state.game);
      const after = total(next.game);
      const grew = stageIndex(after) > stageIndex(before);
      const suffix = grew ? ` Your island grew: ${ISLAND_STAGES[stageIndex(after)]!.name.toLowerCase()}.` : "";
      commit(next, text ? { text: text + suffix, points: Math.max(0, after - before), undoable } : undefined);
    },
    [commit, state.game],
  );

  const clearStorms = () => {
    const next = applyPlan(state, today);
    const cleared = next.game.clearedStorms.length - state.game.clearedStorms.length;
    setView("plan");
    change(next, cleared > 0 ? `${cleared} ${cleared === 1 ? "storm" : "storms"} cleared.` : "Your work is spread out as early as it can go.");
  };

  const log = (taskId: string, hours: number) => {
    const result = logStudy(state, taskId, hours, today);
    if (!result) return;
    const { reward } = result;
    const text = reward.overCapacity > 0
      ? "Logged. You're past your limit for today, so rest is worth more now."
      : reward.early ? "Logged, and early too." : "Logged.";
    change(result.state, text, true);
  };

  const finishBreath = useCallback(() => {
    change(rewardOnce(state, "breath", today));
  }, [change, state, today]);

  const finishCoolDown = useCallback((gift: string | null) => {
    const next = rewardOnce(state, "cooldown", today);
    change(gift ? { ...next, keepsakes: [...next.keepsakes, gift] } : next);
  }, [change, state, today]);
  const openCoolDown = () => setOpen({ kind: "cooldown" });

  const download = () => {
    const ics = exportIcs(derived.planBlocks, state.tasks, state.settings, today);
    const left = derived.planBlocks.length - (ics.match(/BEGIN:VEVENT/g)?.length ?? 0);
    const blob = new Blob([ics], { type: "text/calendar" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "crunch-forecast.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(
      left > 0
        ? `Calendar file saved, without ${left} of today's blocks that no longer fit before your stop time.`
        : "Calendar file saved. Open it to add your study blocks.",
    );
  };

  return (
    <main className={state.onboarded ? "" : "first-run"}>
      <SkyScene mood={mood}>
        <header className="top">
          <span className="brand">Crunch Forecast</span>
          {!state.onboarded ? <MusicButton className="btn-glass" /> : (
            <nav aria-label="Main">
              <MusicButton className="btn-glass" />
              <a className="beams" href="#island" aria-label={`${points} sunbeams. Go to your island`}>
                <Sunbeam size={22} /><b key={points}>{points}</b>
              </a>
              <button className="btn btn-glass" onClick={() => setOpen({ kind: "settings", firstRun: false })}>Free time</button>
              <button className="btn btn-glass" onClick={() => setOpen({ kind: "import" })}>Add deadlines</button>
            </nav>
          )}
        </header>

        {!state.onboarded ? (
          <>
          <div className="welcome">
            <h1>See your worst week before it hits.</h1>
            <p>
              Three exams and an essay never land out of nowhere. Crunch Forecast turns your deadlines into a weather
              forecast, then moves the work so the storm never arrives.
            </p>
            <div className="hero-actions">
              <button
                className="btn btn-sun btn-big"
                onClick={() => commit({ ...emptyState(), onboarded: true, tasks: demoTasks(today) })}
              >
                Try a sample semester
              </button>
              <button className="btn btn-glass btn-big" onClick={() => setOpen({ kind: "settings", firstRun: true })}>
                Use my own deadlines
              </button>
            </div>
            <p className="small">Free, no account. Your plan stays in this browser.</p>
          </div>
          <div className="preview" inert aria-hidden="true">
            <ForecastChart
              days={preview.natural}
              scaleMax={Math.max(...preview.natural.map((d) => d.load))}
              storms={preview.stormsBefore}
              tasks={[]}
              label="Example forecast"
              startAtStorm
            />
          </div>
          </>
        ) : (
          <>
            <div className="headline">
              <div aria-live="polite">
                <h1>{message.title}</h1>
                <p>{message.detail}</p>
              </div>
              <div className="hero-actions">
                {!state.tasks.length && (
                  <button className="btn btn-sun btn-big" onClick={() => setOpen({ kind: "import" })}>Add deadlines</button>
                )}
                {!state.planApplied && hasWork && (
                  <>
                    <button className="btn btn-sun btn-big" onClick={clearStorms}>
                      {derived.stormsBefore.length ? "Clear the storm" : "Make my plan"}
                    </button>
                    {derived.stormsBefore.length > 0 && (
                      <button className="btn btn-glass btn-big" onClick={() => setOpen({ kind: "breath" })}>Breathe first</button>
                    )}
                  </>
                )}
                {state.planApplied && hasWork && (
                  <>
                    <div className="switch" role="group" aria-label="Compare forecasts">
                      <button aria-pressed={view === "plan"} onClick={() => setView("plan")}>Your plan</button>
                      <button aria-pressed={view === "wait"} onClick={() => setView("wait")}>If you wait</button>
                    </div>
                    <button className="btn btn-glass" onClick={download}>Save to calendar</button>
                  </>
                )}
              </div>
            </div>
            {state.tasks.length > 0 && (
              <ForecastChart
                days={days}
                scaleMax={scaleMax}
                storms={storms}
                tasks={state.tasks}
                startAtStorm={!showPlan}
                label={showPlan ? "Your planned forecast" : "Forecast if you leave work late"}
              />
            )}
          </>
        )}
      </SkyScene>

      {state.onboarded && (
        <div className="ground">
          <div className="col">
            {state.planApplied ? (
              <Today
                state={state}
                derived={derived}
                today={today}
                onDone={log}
                onSkip={(id) => {
                  change(
                    skipToday(state, id, today),
                    "That's okay. It's moved to another day, and nothing is lost.",
                    true,
                  );
                }}
                onFocus={(taskId, hours) => {
                  const task = state.tasks.find((t) => t.id === taskId);
                  if (task) setOpen({ kind: "focus", task, hours });
                }}
                onCoolDown={openCoolDown}
                onRest={() => change(rewardOnce(state, "rest", today), "Enjoy it. Rest counts as progress here.")}
              />
            ) : (
              hasWork && (
                <section className="today">
                  <h2>How to read this</h2>
                  <p>
                    Nobody studies for an exam on the day of the exam. This forecast puts the work where it really
                    happens: the days before. Pink is work that doesn't fit in your free time.
                  </p>
                  <p>Clear the storm and the same hours move into your calmer days.</p>
                  <Why topic="spacing" />
                </section>
              )
            )}
            <Deadlines
              tasks={state.tasks}
              today={today}
              onEdit={(task) => setOpen({ kind: "task", task })}
              onAdd={() => setOpen({ kind: "import" })}
            />
          </div>
          <div className="col">
            <Storms storms={storms} tasks={state.tasks} planned={showPlan} onExtension={(storm) => setOpen({ kind: "extension", storm })} />
            <Island points={points} />
            <CoolDownCard keepsakes={state.keepsakes} onStart={openCoolDown} />
            <Worries
              state={state}
              derived={derived}
              today={today}
              onPlanned={() => change(rewardOnce(state, "worry", today))}
              onBreathe={() => setOpen({ kind: "breath" })}
              onWrite={() => setOpen({ kind: "writing" })}
            />
          </div>
        </div>
      )}

      {open?.kind === "settings" && (
        <SettingsDialog
          settings={state.settings}
          firstRun={open.firstRun}
          onClose={close}
          onSave={(settings) => {
            if (open.firstRun) {
              commit({ ...emptyState(), onboarded: true, settings });
              setOpen({ kind: "import" });
            } else {
              change(settleStorms({ ...state, settings }, today), "Free time saved.", true);
              close();
            }
          }}
          onReset={() => {
            commit(emptyState());
            setView("plan");
            close();
          }}
        />
      )}
      {open?.kind === "import" && (
        <ImportDialog
          today={today}
          onClose={close}
          onManual={() => setOpen({ kind: "task", task: null })}
          onAdd={(tasks) => {
            change(addTasks(state, tasks, today), `${tasks.length} ${tasks.length === 1 ? "deadline" : "deadlines"} added.`, true);
            close();
          }}
        />
      )}
      {open?.kind === "task" && (
        <TaskDialog
          task={open.task}
          today={today}
          defaultDue={defaultDue(today)}
          onClose={close}
          onSave={(task) => {
            change(saveTask(state, task, today), open.task ? "Changes saved." : "Deadline added.", true);
            close();
          }}
          onRemove={(task) => {
            change(removeTask(state, task.id), `${task.title} removed.`, true);
            close();
          }}
        />
      )}
      {open?.kind === "extension" && (
        <ExtensionDialog
          storm={open.storm}
          input={derived.input}
          onClose={close}
          onGranted={(taskId, newDue) => {
            const task = state.tasks.find((t) => t.id === taskId);
            if (task) change(saveTask(state, { ...task, due: newDue }, today), `${task.title} is now due ${formatDay(newDue)}. Good on you for asking.`, true);
            close();
          }}
        />
      )}
      {open?.kind === "breath" && <BreathDialog onFinish={finishBreath} onClose={close} />}
      {open?.kind === "cooldown" && (
        <CoolDownDialog keepsakes={state.keepsakes} paid={hasEntry(state.game, "cooldown", today)} onFinish={finishCoolDown} onClose={close} />
      )}
      {open?.kind === "writing" && <WritingDialog onFinish={() => change(rewardOnce(state, "writing", today))} onClose={close} />}
      {open?.kind === "focus" && (
        <FocusDialog
          task={open.task}
          hours={open.hours}
          onClose={close}
          onLog={(hours) => {
            log(open.task.id, hours);
            close();
          }}
        />
      )}

      <div className="toasts" role="status">
        {toast && (
          <div className="toast" key={toast.id}>
            <span>{toast.text}</span>
            {toast.points ? <b className="plus">+{toast.points} <Sunbeam size={17} /></b> : null}
            {toast.undo && <button onClick={toast.undo}>Undo</button>}
            <button className="toast-x" aria-label="Dismiss" onClick={() => setToast(null)}>
              <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
        )}
      </div>
      {state.onboarded && <footer className="foot">Rest days pay {RULES.rest} sunbeams. Studying past your limit pays none.</footer>}
    </main>
  );
}
