import { describe, expect, it } from "vitest";
import { addDays } from "../src/lib/dates";
import { demoTasks, DEFAULT_SETTINGS } from "../src/engine/demo";
import { balancedPlan, buildForecast, detectStorms, horizonFor, naturalPlan } from "../src/engine/forecast";

describe("demo semester tells the story on any weekday", () => {
  for (let i = 0; i < 7; i++) {
    const today = addDays("2026-12-14", i);
    it(`starting ${today}`, () => {
      const tasks = demoTasks(today);
      const input = { tasks, settings: DEFAULT_SETTINGS, today };
      const days = horizonFor(tasks, today);
      const nat = buildForecast(naturalPlan(input), input, days);
      const bal = buildForecast(balancedPlan(input), input, days);
      const before = detectStorms(nat, nat);
      const after = detectStorms(nat, bal);
      if (process.env.SHOW) console.log(today, before.map((s) => `${s.name} ${s.start}..${s.end} hp${s.maxHp}`), after.map((s) => s.hp));
      expect(before.length).toBeGreaterThanOrEqual(2);
      expect(after.filter((s) => s.hp === 0).length).toBeGreaterThanOrEqual(1);
      expect(after.some((s) => s.hp > 0)).toBe(true);
    });
  }
});
