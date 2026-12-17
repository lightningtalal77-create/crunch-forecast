import { describe, expect, it } from "vitest";
import { addDays, diffDays, weekday } from "../src/lib/dates";
import { demoTasks, DEFAULT_SETTINGS } from "../src/engine/demo";
import {
  balancedPlan, buildForecast, capacityOn, detectStorms, estimateHours, horizonFor, naturalPlan, remaining, weatherFor,
} from "../src/engine/forecast";
import { findExtension, totalOverflow } from "../src/engine/forecast";
import { studyReward } from "../src/engine/game";
import type { Task } from "../src/engine/types";

const today = "2026-12-14";
const sum = (xs: { hours: number }[]) => xs.reduce((s, b) => s + b.hours, 0);

function task(over: Partial<Task>): Task {
  return { id: "t", title: "T", course: "", kind: "exam", due: addDays(today, 10), weight: null, hours: 8, doneHours: 0, source: "manual", ...over };
}

describe("plans", () => {
  const tasks = demoTasks(today);
  const input = { tasks, settings: DEFAULT_SETTINGS, today };

  for (const [name, plan] of [["natural", naturalPlan], ["balanced", balancedPlan]] as const) {
    it(`${name}: keeps every remaining hour, nothing lost or invented`, () => {
      const blocks = plan(input);
      for (const t of tasks) expect(sum(blocks.filter((b) => b.taskId === t.id))).toBeCloseTo(remaining(t));
    });
    it(`${name}: never schedules before today or on/after the due date`, () => {
      for (const b of plan(input)) {
        const t = tasks.find((x) => x.id === b.taskId)!;
        expect(diffDays(today, b.date)).toBeGreaterThanOrEqual(0);
        expect(b.date < t.due).toBe(true);
      }
    });
  }

  it("balanced: protects the rest day when there is room elsewhere", () => {
    for (const b of balancedPlan(input)) expect(weekday(b.date)).not.toBe(DEFAULT_SETTINGS.restDay);
  });

  it("balanced: peak pressure is never worse than the natural plan", () => {
    const days = horizonFor(tasks, today);
    const peak = (f: ReturnType<typeof buildForecast>) => Math.max(...f.map((d) => (d.capacity ? d.load / d.capacity : d.load ? 99 : 0)));
    expect(peak(buildForecast(balancedPlan(input), input, days))).toBeLessThanOrEqual(peak(buildForecast(naturalPlan(input), input, days)));
  });

  it("balanced: stays within capacity when the total work fits", () => {
    const light = { ...input, tasks: [task({ id: "a", hours: 6 }), task({ id: "b", kind: "essay", hours: 6, due: addDays(today, 12) })] };
    for (const d of buildForecast(balancedPlan(light), light, 28)) expect(d.load).toBeLessThanOrEqual(d.capacity + 1e-9);
  });

  it("respects a skipped task on a given day", () => {
    const t = task({ id: "a", hours: 4, due: addDays(today, 3) });
    const skips = { [today]: ["a"] };
    expect(balancedPlan({ ...input, tasks: [t], skips }).some((b) => b.date === today)).toBe(false);
  });

  it("logged study uses up that day's capacity", () => {
    const f = buildForecast([], { ...input, used: { [today]: 2 } }, 1);
    expect(f[0]!.capacity).toBe(Math.max(0, capacityOn(today, DEFAULT_SETTINGS) - 2));
  });

  it("ignores finished and past tasks", () => {
    const done = task({ id: "d", doneHours: 8 });
    const past = task({ id: "p", due: addDays(today, -2) });
    expect(balancedPlan({ ...input, tasks: [done, past] })).toEqual([]);
    expect(naturalPlan({ ...input, tasks: [done, past] })).toEqual([]);
  });

  it("a task due today is planned for today", () => {
    const t = task({ id: "x", hours: 1, due: today });
    expect(balancedPlan({ ...input, tasks: [t] })).toEqual([{ taskId: "x", date: today, hours: 1 }]);
  });
});

describe("weather and storms", () => {
  it("maps pressure to weather levels", () => {
    expect(weatherFor(0, 0, true)).toBe("rest");
    expect(weatherFor(1, 4, false)).toBe("clear");
    expect(weatherFor(2.5, 4, false)).toBe("cloudy");
    expect(weatherFor(4, 4, false)).toBe("rain");
    expect(weatherFor(5, 4, false)).toBe("storm");
    expect(weatherFor(7, 4, false)).toBe("hurricane");
    expect(weatherFor(1, 0, false)).toBe("hurricane");
  });

  it("storms have stable ids and names across recomputes", () => {
    const tasks = demoTasks(today);
    const input = { tasks, settings: DEFAULT_SETTINGS, today };
    const nat = buildForecast(naturalPlan(input), input, 40);
    const a = detectStorms(nat, nat);
    const b = detectStorms(nat, buildForecast(balancedPlan(input), input, 40));
    expect(a.map((s) => s.id)).toEqual(b.map((s) => s.id));
    expect(a.map((s) => s.name)).toEqual(b.map((s) => s.name));
    for (const s of b) expect(s.hp).toBeLessThanOrEqual(s.maxHp);
  });
});

describe("estimates and rewards", () => {
  it("scales effort with grade weight within sane bounds", () => {
    expect(estimateHours("exam", null)).toBe(8);
    expect(estimateHours("exam", 30)).toBeGreaterThan(estimateHours("exam", 10));
    expect(estimateHours("quiz", 100)).toBeLessThanOrEqual(4.5);
  });

  it("early work earns more; hours past capacity earn nothing", () => {
    const t = task({ due: addDays(today, 10) });
    expect(studyReward(t, today, 2, 0, 3)).toMatchObject({ amount: 30, early: true, overCapacity: 0 });
    expect(studyReward(t, addDays(today, 9), 2, 0, 3)).toMatchObject({ amount: 20, early: false });
    expect(studyReward(t, today, 2, 2, 3)).toMatchObject({ amount: 15, overCapacity: 1 });
    expect(studyReward(t, today, 2, 5, 3).amount).toBe(0);
  });
});

describe("the plan is provably the best possible", () => {
  // Small seeded generator so failures are reproducible.
  function rng(seed: number) {
    return () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };
  }
  const kinds = ["exam", "quiz", "essay", "project", "lab"] as const;

  it("leaves exactly the unavoidable overload on 300 random semesters", () => {
    const rand = rng(7);
    for (let n = 0; n < 300; n++) {
      const tasks = Array.from({ length: 1 + Math.floor(rand() * 8) }, (_, i) =>
        task({
          id: `r${i}`,
          kind: kinds[Math.floor(rand() * kinds.length)]!,
          due: addDays(today, 2 + Math.floor(rand() * 25)),
          hours: 0.5 + Math.floor(rand() * 30) / 2,
        }),
      );
      const settings = { ...DEFAULT_SETTINGS, capacity: DEFAULT_SETTINGS.capacity.map(() => Math.floor(rand() * 8) / 2) };
      const input = { tasks, settings, today };
      const got = totalOverflow(buildForecast(balancedPlan(input), input, horizonFor(tasks, today)));
      // Independent bound: work due by D minus free time before D, at its worst D.
      let bound = 0;
      for (const t of tasks) {
        const work = tasks.filter((x) => x.due <= t.due).reduce((s, x) => s + x.hours, 0);
        let free = 0;
        for (let d = today; d < t.due; d = addDays(d, 1)) free += capacityOn(d, settings);
        bound = Math.max(bound, work - free);
      }
      expect(got).toBeCloseTo(bound);
      for (const t of tasks)
        expect(sum(balancedPlan(input).filter((b) => b.taskId === t.id))).toBeCloseTo(t.hours);
    }
  });

  it("storm HP accounts for every overloaded hour in the plan", () => {
    for (let i = 0; i < 7; i++) {
      const start = addDays(today, i);
      const tasks = demoTasks(start);
      const input = { tasks, settings: DEFAULT_SETTINGS, today: start };
      const days = horizonFor(tasks, start);
      const plan = buildForecast(balancedPlan(input), input, days);
      const storms = detectStorms(buildForecast(naturalPlan(input), input, days), plan);
      expect(storms.reduce((s, x) => s + x.hp, 0)).toBeCloseTo(totalOverflow(plan));
    }
  });

  it("finds a short extension that clears the demo storm", () => {
    for (let i = 0; i < 7; i++) {
      const start = addDays(today, i);
      const tasks = demoTasks(start);
      const ext = findExtension({ tasks, settings: DEFAULT_SETTINGS, today: start }, tasks.map((t) => t.id));
      if (process.env.SHOW) console.log("EXT", start, ext);
      expect(ext?.leftover).toBe(0);
      expect(tasks.find((t) => t.id === ext?.taskId)?.kind).not.toBe("exam");
    }
  });
});
