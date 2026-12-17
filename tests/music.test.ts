import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { mix, TRACK_PEAK } from "../src/lib/music";

describe("music", () => {
  it("gets softer and warmer as the animals fall asleep", () => {
    const steps = [0, 1 / 3, 2 / 3, 1].map((night) => mix(0.5, night));
    for (let i = 1; i < steps.length; i++) {
      expect(steps[i]!.gain).toBeLessThan(steps[i - 1]!.gain);
      expect(steps[i]!.cutoff).toBeLessThan(steps[i - 1]!.cutoff);
    }
    expect(steps[3]!.gain).toBeGreaterThan(0);
  });

  it("is silent at zero and never clips at full volume", () => {
    expect(mix(0, 0).gain).toBe(0);
    expect(mix(1, 0).gain * TRACK_PEAK).toBeLessThan(1);
  });

  it("ships with its recording", () => {
    expect(existsSync("public/music/gymnopedie-no-1.mp3")).toBe(true);
  });
});
