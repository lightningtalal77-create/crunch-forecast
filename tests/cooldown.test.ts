import { describe, expect, it } from "vitest";
import { CONSTELLATIONS, dealPairs, FRIENDS, KEEPSAKES, landing, levelFor, nextKeepsake, tonight } from "../src/engine/cooldown";
import { emptyState } from "../src/engine/demo";
import { AppStateSchema } from "../src/engine/types";

describe("cool-down", () => {
  it("wakes three different friends, and not always the same three", () => {
    const nights = Array.from({ length: 80 }, () => tonight());
    for (const n of nights) expect(new Set(n).size).toBe(3);
    expect(new Set(nights.flat()).size).toBe(FRIENDS.length);
    expect(new Set(nights.map((n) => [...n].sort().join())).size).toBeGreaterThan(5);
  });

  it("gives every keepsake once, then stops", () => {
    const owned: string[] = [];
    for (let gift = nextKeepsake(owned); gift; gift = nextKeepsake(owned)) owned.push(gift);
    expect(new Set(owned).size).toBe(KEEPSAKES.length);
    expect(owned).toHaveLength(KEEPSAKES.length);
  });

  it("deals exact pairs at every level", () => {
    for (let level = 0; level <= 3; level++) {
      const cards = dealPairs(3 + level);
      expect(cards).toHaveLength((3 + level) * 2);
      for (const c of cards) expect(cards.filter((x) => x === c)).toHaveLength(2);
    }
    expect([levelFor(0), levelFor(50)]).toEqual([0, 3]);
  });

  it("keeps stars far enough apart to tap", () => {
    for (const { name, stars } of CONSTELLATIONS) {
      stars.forEach(([x, y], i) => {
        for (const [a, b] of stars.slice(i + 1)) expect(Math.hypot(x - a, y - b), name).toBeGreaterThan(15);
      });
    }
  });

  it("is forgiving about where a mandarin lands", () => {
    expect([landing(0), landing(-18), landing(40)]).toEqual(["centered", "resting", "missed"]);
  });

  it("loads saves made before keepsakes existed", () => {
    const { keepsakes: _unused, ...old } = emptyState();
    expect(AppStateSchema.parse(old).keepsakes).toEqual([]);
  });
});
