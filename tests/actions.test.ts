import { describe, expect, it } from "vitest";
import { applyPlan, canClaimRest, derive, logStudy, rewardOnce, saveTask, skipToday } from "../src/engine/actions";
import { demoTasks, emptyState } from "../src/engine/demo";
import { findExtension } from "../src/engine/forecast";
import { total } from "../src/engine/game";
import { AppStateSchema } from "../src/engine/types";

const today = "2026-12-15";
const start = () => ({ ...emptyState(), onboarded: true, tasks: demoTasks(today) });

describe("sunbeams can't be farmed", () => {
  it("pays each storm once, however often the plan is applied", () => {
    const once = applyPlan(start(), today);
    expect(total(once.game)).toBe(50);
    expect(total(applyPlan(once, today).game)).toBe(50);
  });

  it("pays wellbeing rewards once a day", () => {
    const a = rewardOnce(start(), "breath", today);
    expect(rewardOnce(a, "breath", today)).toBe(a);
    expect(total(rewardOnce(a, "breath", "2026-12-16").game)).toBe(10);
  });

  it("pays nothing for study past the day's capacity", () => {
    const a = logStudy(start(), "demo-7", 3, today)!;
    expect(a.reward.amount).toBe(45);
    expect(logStudy(a.state, "demo-7", 2, today)!.reward).toMatchObject({ amount: 0, overCapacity: 2 });
  });

  it("never logs more hours than a task has left", () => {
    const a = logStudy(start(), "demo-1", 50, today)!;
    expect(a.state.tasks[0]!.doneHours).toBe(3);
    expect(logStudy(a.state, "demo-1", 1, today)).toBeNull();
  });

  it("doesn't pay for resting on a day with study planned or logged", () => {
    const s = applyPlan(start(), today);
    expect(canClaimRest(s, derive(s, today), today)).toBe(false);
    const rest = { ...s, settings: { ...s.settings, restDay: 2 } };
    expect(canClaimRest(rest, derive(rest, today), today)).toBe(true);
  });
});

describe("the demo story, end to end", () => {
  it("plans, skips kindly, then clears the last storm with one extension", () => {
    let s = applyPlan(start(), today);
    const first = derive(s, today).planBlocks.find((b) => b.date === today)!;
    s = skipToday(s, first.taskId, today);
    expect(derive(s, today).planBlocks.some((b) => b.date === today && b.taskId === first.taskId)).toBe(false);

    s = applyPlan(start(), today);
    const d = derive(s, today);
    const storm = d.stormsAfter.find((x) => x.hp > 0)!;
    const ext = findExtension(d.input, storm.taskIds)!;
    s = saveTask(s, { ...s.tasks.find((t) => t.id === ext.taskId)!, due: ext.newDue }, today);
    expect(derive(s, today).stormsAfter.every((x) => x.hp === 0)).toBe(true);
    expect(total(s.game)).toBe(100);
    expect(AppStateSchema.safeParse(JSON.parse(JSON.stringify(s))).success).toBe(true);
  });
});
