import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent, type ReactNode } from "react";
import { CONSTELLATIONS, dealPairs, landing, pick, type FriendId } from "../engine/cooldown";
import { Animal, AnimalShape, Mandarin } from "./Animals";

/**
 * Six small games, one per friend. Every one is unhurried: no clock, no lives, and a miss costs nothing.
 * `say` updates the line under the scene; `onDone` ends the game.
 */
export interface GameProps {
  /** 0 to 3: how long the game runs */
  level: number;
  say: (text: string) => void;
  onDone: () => void;
}

interface Point {
  x: number;
  y: number;
}

/** Calls `step` every frame with the seconds since the last one. */
function useFrames(step: (dt: number) => void): void {
  const latest = useRef(step);
  latest.current = step;
  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    const loop = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
      last = now;
      latest.current(dt);
      frame = requestAnimationFrame(loop);
    };
    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  }, []);
}

/** Ends the game once, after a moment to enjoy the result. */
function useFinish(done: boolean, onDone: () => void, wait = 1500): void {
  const latest = useRef(onDone);
  latest.current = onDone;
  useEffect(() => {
    if (!done) return;
    const timer = setTimeout(() => latest.current(), wait);
    return () => clearTimeout(timer);
  }, [done, wait]);
}

/* ------------------------- Mochi: balance mandarins ------------------------- */

const TOP = 34; // where the next mandarin swings
const HEAD = 236;
const GAP = 27;

function Stack({ level, say, onDone }: GameProps) {
  const goal = 4 + Math.min(level, 2);
  const [pile, setPile] = useState<number[]>([]);
  const fruit = useRef({ falling: false, missed: false, time: 0, x: 200, y: TOP, speed: 0 });
  const [, draw] = useState(0);
  const done = pile.length >= goal;
  useFinish(done, onDone, 1900);

  useFrames((dt) => {
    if (done) return;
    const f = fruit.current;
    if (!f.falling) {
      f.time += dt;
      f.x = 200 + Math.sin(f.time * (1.25 + level * 0.12)) * 118;
    } else {
      f.speed += 620 * dt;
      f.y += f.speed * dt;
      if (f.missed) f.x += (f.x < 200 ? -1 : 1) * 50 * dt;
      if (!f.missed && f.y >= HEAD - pile.length * GAP) {
        const result = landing(f.x - (pile[pile.length - 1] ?? 200));
        if (result === "missed") {
          f.missed = true;
          say("That one rolled away. There are plenty more.");
        } else {
          const count = pile.length + 1;
          setPile([...pile, f.x]);
          say(count >= goal ? "Perfectly balanced. Mochi is very proud."
            : result === "centered" ? `Right in the middle. ${goal - count} to go.` : `${count} up. ${goal - count} to go.`);
          fruit.current = { falling: false, missed: false, time: Math.random() * 6, x: 200, y: TOP, speed: 0 };
        }
      } else if (f.y > 420) {
        fruit.current = { falling: false, missed: false, time: f.time, x: 200, y: TOP, speed: 0 };
      }
    }
    draw((n) => n + 1);
  });

  const f = fruit.current;
  const drop = () => {
    fruit.current.falling = true;
  };
  return (
    <button
      className="stage stage-stack" aria-label={`Drop a mandarin. ${pile.length} of ${goal} balanced`}
      onPointerDown={(e) => {
        if (e.button === 0) drop();
      }}
      // Pointers drop on press, for good timing. This is for keyboards and screen readers.
      onClick={(e) => {
        if (e.detail === 0) drop();
      }}
    >
      <svg viewBox="0 0 400 400" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
        <ellipse cx="200" cy="391" rx="98" ry="8" fill="#16213a" opacity="0.25" />
        <g transform="translate(80 190) scale(1.5)"><AnimalShape species="capybara" bare feeling={done ? "ticklish" : "awake"} sleepy={0.3} /></g>
        <g className={done ? "" : "wobble"} style={{ transformOrigin: "200px 246px" }}>
          {pile.map((x, i) => <Mandarin key={i} x={x} y={HEAD - i * GAP} r={15} />)}
        </g>
        {!done && <Mandarin x={f.x} y={f.y} r={15} />}
      </svg>
    </button>
  );
}

/* --------------------------- Clover: match flowers --------------------------- */

const PETALS = [
  { color: "#ff8fa8", petals: 5, name: "pink rose" },
  { color: "#ffd45c", petals: 8, name: "yellow daisy" },
  { color: "#9fc3ff", petals: 4, name: "blue speedwell" },
  { color: "#ffffff", petals: 6, name: "white anemone" },
  { color: "#d7a8ff", petals: 3, name: "purple trillium" },
  { color: "#ffab6b", petals: 10, name: "orange marigold" },
] as const;

/** Each flower has its own petal count, so pairs don't depend on seeing color. */
function Flower({ kind }: { kind: number }) {
  const { color, petals } = PETALS[kind]!;
  const width = petals <= 4 ? 10 : petals >= 8 ? 5.5 : 8.5;
  return (
    <svg viewBox="-32 -32 64 64" aria-hidden="true">
      {Array.from({ length: petals }, (_, i) => (
        <ellipse key={i} cy="-15" rx={width} ry="13" fill={color} transform={`rotate(${(360 / petals) * i})`} />
      ))}
      <circle r="7.5" fill="#7a4a1e" />
    </svg>
  );
}

function Match({ level, say, onDone }: GameProps) {
  const pairs = 3 + level;
  const [cards] = useState(() => dealPairs(pairs));
  const [open, setOpen] = useState<number[]>([]);
  const [found, setFound] = useState<number[]>([]);
  const done = found.length === pairs;
  useFinish(done, onDone);
  useEffect(() => {
    if (open.length < 2) return;
    const timer = setTimeout(() => setOpen([]), 1100);
    return () => clearTimeout(timer);
  }, [open]);

  const flip = (i: number) => {
    if (found.includes(cards[i]!) || open.includes(i)) return;
    // Tapping a third bud closes the first two right away, so quick players never wait.
    const now = open.length >= 2 ? [i] : [...open, i];
    setOpen(now);
    if (now.length < 2) return;
    const [a, b] = [cards[now[0]!]!, cards[now[1]!]!];
    if (a !== b) return say("Not a pair. Clover will remember where they were.");
    setFound([...found, a]);
    setOpen([]);
    say(found.length + 1 === pairs ? "Every flower found its friend." : `Two ${PETALS[a]!.name}s.`);
  };
  return (
    <div className="stage stage-match">
      <div className={`buds buds-${pairs}`}>
        {cards.map((kind, i) => {
          const matched = found.includes(kind);
          const up = matched || open.includes(i);
          return (
            <button
              key={i} className={`bud ${up ? "is-open" : ""} ${matched ? "is-found" : ""}`} onClick={() => flip(i)}
              aria-label={`Flower ${i + 1}: ${up ? PETALS[kind]!.name : "closed"}${matched ? ", matched" : ""}`}
            >
              {up ? <Flower kind={kind} /> : (
                <svg viewBox="-32 -32 64 64" aria-hidden="true">
                  <path d="M0-19q15 14 0 32-15-18 0-32z" fill="#a9d68f" />
                  <path d="M0 13v13M0 22q-12 0-14-10 12-1 14 10zM0 22q12 0 14-10-12-1-14 10z" stroke="#4f9a5d" strokeWidth="2.5" fill="#4f9a5d" />
                </svg>
              )}
            </button>
          );
        })}
      </div>
      <div className="onlooker"><Animal species="bunny" sleepy={0.25} feeling={done ? "ticklish" : "awake"} /></div>
    </div>
  );
}

/* -------------------------- Juniper: gather fireflies -------------------------- */

function Fireflies({ level, say, onDone }: GameProps) {
  const count = 6 + level;
  const flies = useMemo(
    () => Array.from({ length: count }, (_, i) => ({
      x: 12 + (i * 76) / (count - 1), y: 14 + Math.random() * 38, phase: Math.random() * 6, pace: 0.35 + Math.random() * 0.3,
    })),
    [count],
  );
  const [caught, setCaught] = useState<number[]>([]);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const time = useRef(0);
  const done = caught.length === count;
  useFinish(done, onDone, 1900);
  useFrames((dt) => {
    time.current += dt;
    flies.forEach((f, i) => {
      const el = refs.current[i];
      if (!el || caught.includes(i)) return;
      const t = time.current * f.pace + f.phase;
      el.style.left = `${f.x + Math.sin(t * 1.3) * 5 + Math.sin(t * 0.6) * 3}%`;
      el.style.top = `${f.y + Math.cos(t) * 8}%`;
    });
  });
  const glow = caught.length / count;
  const gather = (i: number) => {
    const el = refs.current[i];
    if (!el || caught.includes(i)) return;
    el.style.left = "60%";
    el.style.top = "80%";
    const next = [...caught, i];
    setCaught(next);
    say(next.length === count ? "That's bright enough to dream by." : `${next.length} in the lantern. ${count - next.length} still wandering.`);
  };
  return (
    <div className="stage stage-flies" style={{ "--glow": glow } as CSSProperties}>
      <div className="lantern-group">
        <div className="onlooker"><Animal species="fox" sleepy={0.2 + glow * 0.5} feeling="awake" /></div>
        <svg className="lantern" viewBox="0 0 80 110" aria-hidden="true">
          <circle cx="40" cy="62" r={30 + glow * 45} fill="#ffd97a" opacity={glow * 0.3} />
          <path d="M28 22q12-22 24 0" fill="none" stroke="#e9d9b5" strokeWidth="4" />
          <rect x="16" y="22" width="48" height="10" rx="4" fill="#e9d9b5" />
          <rect x="20" y="32" width="40" height="60" rx="8" fill="#fff3cf" opacity={0.22 + glow * 0.5} />
          <rect x="16" y="90" width="48" height="11" rx="4" fill="#e9d9b5" />
          {caught.map((i, n) => <circle key={i} cx={29 + (n % 3) * 11} cy={82 - Math.floor(n / 3) * 16} r="4.5" fill="#ffb020" />)}
        </svg>
      </div>
      {flies.map((_, i) => (
        <button
          key={i} className={`fly ${caught.includes(i) ? "is-caught" : ""}`} tabIndex={caught.includes(i) ? -1 : 0}
          ref={(el) => {
            refs.current[i] = el;
          }}
          aria-label={`Firefly ${i + 1}`} aria-hidden={caught.includes(i)}
          // They move, so catch on press rather than waiting for the release.
          onPointerDown={(e) => {
            if (e.button === 0) gather(i);
          }}
          onClick={() => gather(i)}
        ><i /></button>
      ))}
    </div>
  );
}

/* --------------------------- Pip: lead the ducklings --------------------------- */

interface Pond {
  w: number;
  h: number;
  pip: Point;
  target: Point;
  left: boolean;
  trail: Point[];
  lost: Point[];
  line: number;
  home: boolean;
}

/** Lily pads: percent across, percent down, size, turn */
const PADS = [[9, 14, 84, 20], [17, 30, 52, 200], [88, 12, 64, 130], [6, 84, 70, 300], [42, 60, 50, 80], [93, 52, 46, 10]] as const;

function Parade({ level, say, onDone }: GameProps) {
  const count = 4 + level;
  const stage = useRef<HTMLDivElement>(null);
  const game = useRef<Pond | null>(null);
  const [, draw] = useState(0);
  const [home, setHome] = useState(false);
  useFinish(home, onDone, 1700);

  useEffect(() => {
    const el = stage.current!;
    const { clientWidth: w, clientHeight: h } = el;
    const start = { x: w * 0.45, y: h * 0.82 };
    // One duckling per column, so they're spread out on any screen.
    const lost = Array.from({ length: count }, (_, i) => ({
      x: w * (0.1 + (0.8 * (i + 0.5)) / count), y: h * (0.18 + Math.random() * 0.42),
    }));
    game.current = { w, h, pip: start, target: start, left: false, trail: [start], lost, line: 0, home: false };
    el.focus({ preventScroll: true });
  }, [count]);

  useFrames((dt) => {
    const g = game.current;
    if (!g) return;
    const dx = g.target.x - g.pip.x;
    const dy = g.target.y - g.pip.y;
    const away = Math.hypot(dx, dy);
    if (away > 2) {
      const move = Math.min(away, Math.min(190, away * 2.4) * dt);
      g.pip = { x: g.pip.x + (dx / away) * move, y: g.pip.y + (dy / away) * move };
      if (Math.abs(dx) > 6) g.left = dx < 0;
      const last = g.trail[0]!;
      if (Math.hypot(g.pip.x - last.x, g.pip.y - last.y) > 4) g.trail = [g.pip, ...g.trail].slice(0, 120);
    }
    const found = g.lost.filter((p) => Math.hypot(p.x - g.pip.x, p.y - g.pip.y) < 44);
    if (found.length) {
      g.lost = g.lost.filter((p) => !found.includes(p));
      g.line += found.length;
      say(g.lost.length ? `${g.line} in line. ${g.lost.length} still exploring.` : "That's everyone. Now lead them to the nest.");
    }
    if (!g.home && !g.lost.length && Math.hypot(g.pip.x - g.w * 0.86, g.pip.y - g.h * 0.84) < 60) {
      g.home = true;
      say("All home, and all counted.");
      setHome(true);
    }
    draw((n) => n + 1);
  });

  const steer = (e: PointerEvent<HTMLDivElement>) => {
    const g = game.current;
    if (!g || g.home) return;
    const box = e.currentTarget.getBoundingClientRect();
    g.target = { x: e.clientX - box.left, y: e.clientY - box.top };
  };
  const g = game.current;
  return (
    <div
      ref={stage} className="stage stage-pond" tabIndex={0} role="application"
      aria-label="A pond. Move Pip with the mouse, a finger or the arrow keys to gather the ducklings"
      onPointerDown={steer} onPointerMove={steer}
      onKeyDown={(e) => {
        const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
        if (!step || !g || g.home) return;
        e.preventDefault();
        g.target = {
          x: Math.min(g.w - 20, Math.max(20, g.pip.x + step[0]! * 90)),
          y: Math.min(g.h - 20, Math.max(20, g.pip.y + step[1]! * 90)),
        };
      }}
    >
      {PADS.map(([x, y, size, turn], i) => (
        <svg key={i} className="pad" viewBox="-30 -30 60 60" aria-hidden="true" style={{ left: `${x}%`, top: `${y}%`, width: size, rotate: `${turn}deg` }}>
          <path d="M0 0L26-8A27 27 0 1 0 26 8z" fill={i % 2 ? "#4f9a6b" : "#3f8a62"} />
          <path d="M0 0L-24 0M0 0L-15-18M0 0L-15 18M0 0L4-25M0 0L4 25" stroke="#79bd8b" strokeWidth="1.5" />
          {i % 2 === 0 && [0, 60, 120, 180, 240, 300].map((r) => <ellipse key={r} cx="-9" cy="-11" rx="3.6" ry="8" fill="#ffc9d8" transform={`rotate(${r} -9 -4)`} />)}
        </svg>
      ))}
      <svg className={`nest ${g && !g.lost.length ? "is-ready" : ""}`} viewBox="0 0 120 70" aria-hidden="true">
        <ellipse cx="60" cy="42" rx="56" ry="24" fill="#8a6238" />
        <ellipse cx="60" cy="36" rx="44" ry="16" fill="#5f4020" />
        <path d="M8 46q52 26 104 0M12 54q48 20 96-2" stroke="#b98b55" strokeWidth="3" strokeLinecap="round" fill="none" />
      </svg>
      {g?.lost.map((p) => <Duck key={p.x} at={p} size={44} lost />)}
      {g && Array.from({ length: g.line }, (_, i) => {
        const at = g.trail[Math.min(g.trail.length - 1, (i + 1) * 9)]!;
        return <Duck key={`line-${i}`} at={at} size={44} left={at.x > g.pip.x} />;
      })}
      {g && <Duck at={g.pip} size={74} left={g.left} lead />}
    </div>
  );
}

function Duck({ at, size, left, lead, lost }: { at: Point; size: number; left?: boolean; lead?: boolean; lost?: boolean }) {
  return (
    <svg
      className={`duck ${lost ? "is-lost" : ""}`} viewBox="0 0 100 90" width={size} aria-hidden="true"
      style={{ transform: `translate(${at.x - size / 2}px, ${at.y - size / 2}px) scaleX(${left ? -1 : 1})` }}
    >
      <ellipse cx="48" cy="78" rx="42" ry="7" fill="#fff" opacity="0.28" />
      <g className="float">
        <path d="M8 46q10 8 22 4 18-8 40 2 18 10 8 22-10 8-32 8Q10 82 8 46z" fill={lead ? "#ffd45c" : "#ffe694"} />
        <path d="M30 60q14-8 26 2-10 12-26-2z" fill="#f5bb3a" />
        <circle cx="68" cy="34" r="20" fill={lead ? "#ffdf78" : "#fff0b4"} />
        <path d="M85 34l14 4-13 6z" fill="#f0903a" />
        <circle cx="74" cy="30" r="3.6" fill="#2b2433" />
        {lead && <path d="M64 15q-6-8 0-13 2 5 5 6 1-5 6-5-4 6-3 12z" fill="#f5bb3a" />}
      </g>
    </svg>
  );
}

/* ------------------------- Nimbus: brush out the leaves ------------------------- */

const TOO_FAST = 1300; // pixels a second
const LEAVES: [number, number][] = [[27, 64], [40, 44], [63, 45], [76, 63], [37, 81], [64, 82], [50, 92], [20, 78], [81, 79]];

function Brush({ level, say, onDone }: GameProps) {
  const spots = useMemo(
    () => LEAVES.slice(0, 5 + level).map(([x, y]) => ({ x, y, turn: Math.random() * 360, red: Math.random() > 0.5 })),
    [level],
  );
  const [left, setLeft] = useState<number[]>(() => spots.map(() => 1));
  const strokes = useRef(left);
  const last = useRef<(Point & { t: number; speed: number }) | null>(null);
  const [tickled, setTickled] = useState(false);
  const [brush, setBrush] = useState<Point | null>(null);
  const remaining = left.filter((l) => l > 0).length;
  const done = remaining === 0;
  useFinish(done, onDone);

  const loosen = useCallback((index: number, amount: number) => {
    const before = strokes.current[index]!;
    if (before <= 0) return;
    strokes.current = strokes.current.map((v, i) => (i === index ? Math.max(0, v - amount) : v));
    setLeft(strokes.current);
    if (strokes.current[index]! > 0) return;
    const more = strokes.current.filter((v) => v > 0).length;
    say(more ? `Off it floats. ${more} more.` : "So soft. Like a cloud again.");
  }, [say]);

  const move = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const at = { x: e.clientX - box.left, y: e.clientY - box.top };
    setBrush(at);
    const p = last.current;
    if (!p || done) return;
    const moved = Math.hypot(at.x - p.x, at.y - p.y);
    const speed = p.speed + (moved / (Math.max(4, e.timeStamp - p.t) / 1000) - p.speed) * 0.25;
    last.current = { ...at, t: e.timeStamp, speed };
    const fast = speed > TOO_FAST;
    if (fast !== tickled) {
      setTickled(fast);
      say(fast ? "That tickles! Slower strokes, please." : "Much better. Just like that.");
    }
    if (fast) return;
    const wool = e.currentTarget.querySelector(".fleece")!.getBoundingClientRect();
    spots.forEach((s, i) => {
      const sx = wool.left - box.left + (wool.width * s.x) / 100;
      const sy = wool.top - box.top + (wool.height * s.y) / 100;
      if (Math.hypot(sx - at.x, sy - at.y) < 40) loosen(i, moved / 190);
    });
  };
  const stop = () => {
    last.current = null;
    setTickled(false);
  };
  return (
    <div
      className="stage stage-brush"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        const box = e.currentTarget.getBoundingClientRect();
        last.current = { x: e.clientX - box.left, y: e.clientY - box.top, t: e.timeStamp, speed: 0 };
      }}
      onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onPointerLeave={() => setBrush(null)}
    >
      <div className="fleece">
        <Animal species="sheep" sleepy={0.8 - 0.6 * (remaining / spots.length)} feeling={tickled || done ? "ticklish" : "awake"} />
        {spots.map((s, i) => {
          const off = left[i]! <= 0;
          return (
            <button
              key={i} className={`leaf ${off ? "is-off" : ""}`} aria-label={`Leaf ${i + 1}`} tabIndex={off ? -1 : 0} aria-hidden={off}
              style={{ left: `${s.x}%`, top: `${s.y}%`, opacity: off ? 0 : 0.45 + left[i]! * 0.55 }}
              // With a pointer you brush. From a keyboard or screen reader, pressing a leaf picks it off.
              onClick={(e) => {
                if (e.detail === 0) loosen(i, 1);
              }}
            >
              <svg viewBox="-16 -16 32 32" aria-hidden="true" style={{ rotate: `${s.turn}deg` }}>
                <path d="M0-14q13 12 0 26-13-14 0-26z" fill={s.red ? "#d9603b" : "#d99a2b"} />
                <path d="M0-10v24" stroke="#7a3b1c" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
          );
        })}
      </div>
      {brush && (
        <svg className="brush" viewBox="0 0 70 60" width="70" aria-hidden="true" style={{ transform: `translate(${brush.x - 16}px, ${brush.y - 20}px)` }}>
          <path d="M6 26h26v9H6z" fill="#fff4e0" />
          <rect x="3" y="13" width="32" height="14" rx="6" fill="#b5713d" />
          <path d="M33 18l30-12" stroke="#b5713d" strokeWidth="8" strokeLinecap="round" />
        </svg>
      )}
    </div>
  );
}

/* ------------------------- Bramble: draw a constellation ------------------------- */

function Stars({ say, onDone }: GameProps) {
  const [shape] = useState(() => pick(CONSTELLATIONS));
  const [lit, setLit] = useState(0);
  const done = lit >= shape.stars.length;
  useFinish(done, onDone, 2600);
  const path = shape.stars.slice(0, lit).map(([x, y], i) => `${i ? "L" : "M"}${x} ${y}`).join("") + (done ? "Z" : "");
  const touch = (i: number) => {
    if (i < lit) return;
    if (i !== lit) return say(`Bramble is looking for star ${lit + 1}.`);
    setLit(lit + 1);
    say(lit + 1 === shape.stars.length ? `It's ${shape.name}. Bramble knew it.` : "What could it be?");
  };
  return (
    <div className="stage stage-stars">
      <div className={`sky-map ${done ? "is-done" : ""}`}>
        <svg viewBox="0 0 100 100" aria-hidden="true"><path d={path} /></svg>
        {shape.stars.map(([x, y], i) => (
          <button
            key={i} className={`star ${i < lit ? "is-lit" : ""} ${i === lit ? "is-next" : ""}`} style={{ left: `${x}%`, top: `${y}%` }}
            aria-label={`Star ${i + 1}${i < lit ? ", joined" : ""}`} onClick={() => touch(i)}
          >
            <svg viewBox="-12 -12 24 24" aria-hidden="true"><path d="M0-11l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" /></svg>
            {i >= lit && <b>{i + 1}</b>}
          </button>
        ))}
      </div>
      <div className="onlooker"><Animal species="hedgehog" sleepy={0.3} feeling={done ? "ticklish" : "awake"} /></div>
    </div>
  );
}

export const GAMES: Record<FriendId, { title: string; how: string; Play: (props: GameProps) => ReactNode }> = {
  capybara: { title: "Mandarins for Mochi", how: "Tap to drop each mandarin onto Mochi's head.", Play: Stack },
  bunny: { title: "Clover's flowers", how: "Open two buds at a time and find the pairs.", Play: Match },
  fox: { title: "A light for Juniper", how: "Tap the fireflies to guide them into the lantern.", Play: Fireflies },
  duckling: { title: "Pip's parade", how: "Swim Pip over to each duckling. They'll follow in a line.", Play: Parade },
  sheep: { title: "Brushing Nimbus", how: "Press and brush slowly over each leaf.", Play: Brush },
  hedgehog: { title: "Bramble's stars", how: "Join the stars in order to find the story.", Play: Stars },
};
