import { memo, type ReactNode } from "react";

export const SPECIES = ["capybara", "bunny", "fox", "duckling", "sheep", "hedgehog"] as const;
export type Species = (typeof SPECIES)[number];
export type Feeling = "awake" | "ticklish" | "asleep";

/** All six share one face, so they read as one family and fall asleep the same way. */
function Eyes({ y, gap, sleepy, feeling, color = "#2b2433" }: { y: number; gap: number; sleepy: number; feeling: Feeling; color?: string }) {
  return (
    <g>
      {[80 - gap, 80 + gap].map((x) =>
        feeling === "awake" ? (
          <g key={x} transform={`translate(${x} ${y}) scale(1 ${Math.max(0.16, 1 - sleepy * 0.9)})`}>
            <ellipse rx="4.800" ry="5.800" fill={color} />
            <circle cx="1.600" cy="-2" r="1.700" fill="#fff" />
          </g>
        ) : (
          <path
            key={x} transform={`translate(${x} ${y})`}
            d={feeling === "asleep" ? "M-6-1q6 6 12 0" : "M-6 3q6-8 12 0"}
            fill="none" stroke={color} strokeWidth="2.600" strokeLinecap="round"
          />
        ),
      )}
    </g>
  );
}

function Cheeks({ y, gap, color = "#f58fa0" }: { y: number; gap: number; color?: string }) {
  return (
    <g fill={color} opacity="0.55">
      <ellipse cx={80 - gap} cy={y} rx="6" ry="3.800" />
      <ellipse cx={80 + gap} cy={y} rx="6" ry="3.800" />
    </g>
  );
}

const Smile = ({ y, color = "#2b2433" }: { y: number; color?: string }) => (
  <path d={`M74 ${y}q3 4 6 0q3 4 6 0`} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
);

export function Mandarin({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${r / 12})`}>
      <circle r="12" fill="#ff9c38" />
      <circle cx="-4" cy="-4" r="3" fill="#ffc27d" />
      <path d="M0-11q3-9 12-8-1 8-12 8z" fill="#3f9350" />
    </g>
  );
}

type Draw = (sleepy: number, feeling: Feeling, bare?: boolean) => ReactNode;

const DRAW: Record<Species, Draw> = {
  capybara: (sleepy, feeling, bare) => (
    <>
      <path d="M18 134q-6-58 62-58t62 58z" fill="#a8744b" />
      <path d="M40 134q0-12 14-12t14 12zM92 134q0-12 14-12t14 12z" fill="#8a5c3a" />
      <g className="head">
        <ellipse cx="51" cy="44" rx="8" ry="9" fill="#8a5c3a" />
        <ellipse cx="109" cy="44" rx="8" ry="9" fill="#8a5c3a" />
        <rect x="45" y="36" width="70" height="76" rx="30" fill="#b98457" />
        <rect x="53" y="74" width="54" height="40" rx="19" fill="#9a6a44" />
        <path d="M71 84q3-3 5 0M84 84q3-3 5 0" stroke="#4b3020" strokeWidth="2.600" strokeLinecap="round" fill="none" />
        <Smile y={96} color="#4b3020" />
        <Eyes y={62} gap={21} sleepy={sleepy} feeling={feeling} />
        {!bare && <Mandarin x={80} y={26} r={12} />}
      </g>
    </>
  ),
  bunny: (sleepy, feeling) => (
    <>
      <circle cx="126" cy="118" r="11" fill="#fff" />
      <path d="M32 134q-4-50 48-50t48 50z" fill="#f1e8ee" />
      <path d="M50 134q0-11 12-11t12 11zM86 134q0-11 12-11t12 11z" fill="#fff" />
      <g className="head">
        {[-1, 1].map((side) => (
          <g key={side} className="ear" style={{ transform: `rotate(${side * (10 + sleepy * 62)}deg)`, transformOrigin: `${80 + side * 15}px 56px` }}>
            <ellipse cx={80 + side * 15} cy="30" rx="10" ry="29" fill="#f1e8ee" />
            <ellipse cx={80 + side * 15} cy="32" rx="5" ry="20" fill="#f7b9c6" />
          </g>
        ))}
        <ellipse cx="80" cy="77" rx="36" ry="31" fill="#fbf6f8" />
        <Cheeks y={87} gap={23} />
        <path d="M76 82h8l-4 5z" fill="#e87d93" />
        <Smile y={89} />
        <Eyes y={75} gap={17} sleepy={sleepy} feeling={feeling} />
      </g>
    </>
  ),
  fox: (sleepy, feeling) => (
    <>
      <path d="M112 132q42 2 38-30-3-20-18-20 4 22-20 26z" fill="#e8783a" />
      <path d="M132 82q15 0 18 20 1 7-1 13-12-2-15-15-1-8-2-18z" fill="#fff4e8" />
      <path d="M34 134q-2-48 46-48t46 48z" fill="#e8783a" />
      <path d="M60 134q0-34 20-34t20 34z" fill="#fff4e8" />
      <g className="head">
        <path d="M42 64l0-36q0-6 6-3l24 16zM118 64l0-36q0-6-6-3l-24 16z" fill="#e8783a" />
        <path d="M49 50l0-15 13 9zM111 50l0-15-13 9z" fill="#5b2c20" />
        <path d="M80 36c28 0 42 17 41 33-1 20-24 36-41 36s-40-16-41-36c-1-16 13-33 41-33z" fill="#f08a48" />
        <path d="M39.500 70q22-4 40.500 18 18.500-22 40.500-18c-2 20-24 35-40.500 35s-38.500-15-40.500-35z" fill="#fff4e8" />
        <ellipse cx="80" cy="89" rx="5.500" ry="4" fill="#3a2230" />
        <Smile y={95} />
        <Eyes y={70} gap={19} sleepy={sleepy} feeling={feeling} />
      </g>
    </>
  ),
  duckling: (sleepy, feeling) => (
    <>
      <path d="M60 134h16l-8-10zM84 134h16l-8-10z" fill="#f0903a" />
      <path d="M30 104q4 26 50 26t50-26q6-14 0-22-8 10-22 6-28-8-56 0-14 4-22-6-6 8 0 22z" fill="#ffd45c" />
      <path d="M34 96q16 0 20 22-18 0-20-22zM126 96q-16 0-20 22 18 0 20-22z" fill="#f5bb3a" />
      <g className="head">
        <path d="M78 30q-8-10-2-17 2 6 5 8 1-8 9-9-5 8-4 18z" fill="#f5bb3a" />
        <circle cx="80" cy="64" r="36" fill="#ffdf78" />
        <Cheeks y={75} gap={23} color="#ff9d6b" />
        <path d="M66 74q14-11 28 0-3 11-14 11t-14-11z" fill="#f0903a" />
        <path d="M67 75q13 5 26 0" fill="none" stroke="#b85f1c" strokeWidth="2" strokeLinecap="round" />
        <Eyes y={61} gap={18} sleepy={sleepy} feeling={feeling} />
      </g>
    </>
  ),
  sheep: (sleepy, feeling) => (
    <>
      <path d="M52 112h13v22h-13zM95 112h13v22H95z" fill="#4c4560" />
      <g fill="#fffaf2">
        {[[42, 96, 22], [60, 80, 22], [80, 74, 24], [100, 80, 22], [118, 96, 22], [58, 110, 21], [80, 112, 23], [102, 110, 21], [80, 94, 28]].map(
          ([x, y, r], i) => <circle key={i} cx={x} cy={y} r={r} />,
        )}
      </g>
      <g className="head">
        <path d="M54 62q-18-4-22 8 10 8 24 4zM106 62q18-4 22 8-10 8-24 4z" fill="#5b5372" />
        <ellipse cx="80" cy="76" rx="27" ry="30" fill="#6b6284" />
        <g fill="#fffaf2">
          <circle cx="62" cy="48" r="12" /><circle cx="80" cy="42" r="14" /><circle cx="98" cy="48" r="12" />
        </g>
        <Cheeks y={85} gap={17} />
        <path d="M76 85h8l-4 4z" fill="#2b2433" />
        <Smile y={91} />
        <Eyes y={73} gap={13} sleepy={sleepy} feeling={feeling} color="#17121f" />
      </g>
    </>
  ),
  hedgehog: (sleepy, feeling) => (
    <>
      <path
        d="M16 126l8-13-11-5 14-9-8-11 16-4-4-14 16 2 1-14 14 7 7-13 11 11 11-11 7 13 14-7 1 14 16-2-4 14 16 4-8 11 14 9-11 5 8 13-12 8H28z"
        fill="#7a5845" stroke="#7a5845" strokeWidth="5" strokeLinejoin="round"
      />
      <path d="M44 72l5 9M62 62l4 10M98 62l-4 10M116 72l-5 9M32 96l9 4M128 96l-9 4" stroke="#a07b62" strokeWidth="3.500" strokeLinecap="round" />
      <g className="head">
        <circle cx="50" cy="82" r="9" fill="#c99b78" />
        <circle cx="110" cy="82" r="9" fill="#c99b78" />
        <path d="M80 72c24 0 40 18 40 40 0 14-14 22-40 22s-40-8-40-22c0-22 16-40 40-40z" fill="#f6dfc4" />
        <Cheeks y={113} gap={25} />
        <ellipse cx="80" cy="106" rx="6.500" ry="5" fill="#3a2a2a" />
        <Smile y={114} />
        <Eyes y={98} gap={19} sleepy={sleepy} feeling={feeling} />
      </g>
    </>
  ),
};

/** Just the drawing, for use inside another SVG. It sits in a 160 by 140 box. */
export function AnimalShape({ species, sleepy = 0, feeling = "awake", bare }: { species: Species; sleepy?: number; feeling?: Feeling; bare?: boolean }) {
  return <g className="body">{DRAW[species](sleepy, feeling, bare)}</g>;
}

export const Animal = memo(function Animal({ species, sleepy, feeling }: { species: Species; sleepy: number; feeling: Feeling }) {
  return (
    <svg className={`animal is-${feeling}`} viewBox="0 0 160 140" aria-hidden="true">
      <ellipse cx="80" cy="134" rx="62" ry="5" fill="#16213a" opacity="0.22" />
      <g className="body">{DRAW[species](feeling === "asleep" ? 1 : sleepy, feeling)}</g>
    </svg>
  );
});
