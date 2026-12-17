import { useSyncExternalStore } from "react";

/** Use only recordings that are public domain or otherwise licensed for this, and credit them in the README. */
const TRACK = "/music/gymnopedie-no-1.mp3";
export const TRACK_CREDIT = "Satie, Gymnopédie No. 1, played by Robin Alciatore";
/** The recording is quiet: it peaks at 0.34 of full scale, so this much boost still can't clip. */
export const TRACK_PEAK = 0.34;
const BOOST = 2.5;
/** Seconds of silence before the first note. */
const LEAD_IN = 1.6;
const VOLUME_KEY = "crunch-forecast:music-volume";
const DEFAULT_VOLUME = 0.6;

interface Snapshot {
  on: boolean;
  volume: number;
}

function savedVolume(): number {
  try {
    const raw = localStorage.getItem(VOLUME_KEY);
    const value = raw === null ? NaN : Number(raw);
    return value >= 0 && value <= 1 ? value : DEFAULT_VOLUME;
  } catch {
    return DEFAULT_VOLUME;
  }
}

interface Player {
  audio: HTMLAudioElement;
  context: AudioContext;
  tone: BiquadFilterNode;
  loudness: GainNode;
}

let snapshot: Snapshot = { on: false, volume: savedVolume() };
let player: Player | null = null;
let night = 0;
let pausing: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: Partial<Snapshot>): void {
  snapshot = { ...snapshot, ...next };
  listeners.forEach((fn) => fn());
}

/** How loud and how bright the piano is. Night runs from 0 (dusk) to 1 (everyone's asleep). */
export function mix(volume: number, atNight: number): { gain: number; cutoff: number } {
  return {
    // Ears hear loudness on a curve, so the slider does too.
    gain: BOOST * volume ** 2 * (1 - 0.4 * atNight),
    cutoff: 12000 * (1200 / 12000) ** atNight,
  };
}

function glide(param: AudioParam, to: number, seconds: number): void {
  // setTargetAtTime is about 95% of the way there after three time constants.
  param.setTargetAtTime(to, player!.context.currentTime, seconds / 3);
}

function remix(seconds: number): void {
  if (!player || !snapshot.on) return;
  const { gain, cutoff } = mix(snapshot.volume, night);
  glide(player.loudness.gain, gain, seconds);
  glide(player.tone.frequency, cutoff, seconds);
}

function build(): Player {
  // Through Web Audio rather than audio.volume, which iPhones ignore.
  const audio = new Audio(TRACK);
  audio.loop = true;
  audio.currentTime = LEAD_IN;
  const context = new AudioContext();
  const tone = new BiquadFilterNode(context, { type: "lowpass", frequency: mix(1, night).cutoff, Q: 0.5 });
  const loudness = new GainNode(context, { gain: 0 });
  context.createMediaElementSource(audio).connect(tone).connect(loudness).connect(context.destination);
  // Unplugged headphones or a media key can pause it too, so follow the real state.
  audio.addEventListener("pause", () => audio.paused && set({ on: false }));
  return { audio, context, tone, loudness };
}

/** Only the Music button calls toggle(). Nothing in the app starts sound by itself. */
export const music = {
  isOn: () => snapshot.on,
  toggle(): void {
    if (snapshot.on) return music.fadeOut(0.5);
    clearTimeout(pausing);
    player ??= build();
    set({ on: true });
    void player.context.resume();
    player.audio.play().catch(() => set({ on: false }));
    remix(3);
  },
  fadeOut(seconds: number): void {
    if (!player || !snapshot.on) return;
    glide(player.loudness.gain, 0, seconds);
    set({ on: false });
    pausing = setTimeout(() => player?.audio.pause(), seconds * 1000);
  },
  setVolume(volume: number): void {
    set({ volume });
    remix(0.15);
    try {
      localStorage.setItem(VOLUME_KEY, String(volume));
    } catch {
      /* ignore */
    }
  },
  /** The piano gets softer and warmer as the animals fall asleep. */
  setNight(value: number): void {
    night = value;
    remix(5);
  },
};

export function useMusic(): Snapshot {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => void listeners.delete(fn);
    },
    () => snapshot,
  );
}
