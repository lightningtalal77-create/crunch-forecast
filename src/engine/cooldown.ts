/** The cool-down's rules and content. Nothing here can be lost, failed or timed out. */
export const FRIENDS = [
  { id: "capybara", name: "Mochi", wish: "wants to balance mandarins" },
  { id: "bunny", name: "Clover", wish: "is looking for matching flowers" },
  { id: "fox", name: "Juniper", wish: "needs a night light" },
  { id: "duckling", name: "Pip", wish: "has lost the little ones" },
  { id: "sheep", name: "Nimbus", wish: "has leaves in her wool" },
  { id: "hedgehog", name: "Bramble", wish: "wants a story in the stars" },
] as const;
export type Friend = (typeof FRIENDS)[number];
export type FriendId = Friend["id"];

export const KEEPSAKES = [
  { id: "shell", name: "Spiral shell" },
  { id: "feather", name: "Soft feather" },
  { id: "acorn", name: "Lucky acorn" },
  { id: "clover", name: "Four-leaf clover" },
  { id: "boat", name: "Paper boat" },
  { id: "lantern", name: "Tiny lantern" },
  { id: "mandarin", name: "Mochi's mandarin" },
  { id: "star", name: "Fallen star" },
  { id: "seaglass", name: "Sea glass" },
] as const;
export type KeepsakeId = (typeof KEEPSAKES)[number]["id"];

type Random = () => number;

export function shuffle<T>(items: readonly T[], random: Random = Math.random): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

/** Three friends are up each night; the rest are already asleep. */
export function tonight(random: Random = Math.random): FriendId[] {
  return shuffle(FRIENDS.map((f) => f.id), random).slice(0, 3);
}

/** Games get a little longer as the shelf fills, and stop growing after six keepsakes. */
export function levelFor(keepsakes: number): number {
  return Math.min(3, Math.floor(keepsakes / 2));
}

/** A gift the player doesn't have yet, or null once the shelf is full. */
export function nextKeepsake(owned: readonly string[], random: Random = Math.random): KeepsakeId | null {
  return shuffle(KEEPSAKES.map((k) => k.id).filter((id) => !owned.includes(id)), random)[0] ?? null;
}

/** Flower cards as pairs, in random order. */
export function dealPairs(pairs: number, random: Random = Math.random): number[] {
  const kinds = shuffle([0, 1, 2, 3, 4, 5], random).slice(0, pairs);
  return shuffle([...kinds, ...kinds], random);
}

export interface Constellation {
  name: string;
  /** Percent across and down, in drawing order. The last star joins the first. */
  stars: [number, number][];
}

export const CONSTELLATIONS: Constellation[] = [
  { name: "the Sailboat", stars: [[48, 8], [76, 54], [93, 62], [74, 88], [28, 88], [8, 62], [48, 62]] },
  { name: "the Little House", stars: [[50, 9], [93, 46], [75, 48], [75, 88], [25, 88], [25, 48], [7, 46]] },
  { name: "the Kind Heart", stars: [[50, 90], [14, 52], [16, 22], [36, 12], [50, 32], [64, 12], [84, 22], [86, 52]] },
  { name: "the Sleepy Whale", stars: [[7, 52], [26, 28], [54, 26], [72, 46], [84, 18], [95, 46], [78, 68], [48, 82], [18, 76]] },
  { name: "the Crescent", stars: [[64, 8], [34, 18], [17, 46], [30, 76], [58, 92], [86, 82], [58, 68], [44, 46], [48, 26]] },
  { name: "the Night Cat", stars: [[18, 10], [38, 30], [62, 30], [82, 10], [88, 52], [72, 82], [50, 93], [28, 82], [12, 52]] },
];

export const pick = <T>(items: readonly T[], random: Random = Math.random): T => items[Math.floor(random() * items.length)]!;

/** How a dropped mandarin lands, given how far it is from the one below. */
export function landing(offset: number): "centered" | "resting" | "missed" {
  const d = Math.abs(offset);
  return d <= 5 ? "centered" : d <= 19 ? "resting" : "missed";
}
