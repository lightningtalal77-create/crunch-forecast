import type { Weather } from "../engine/types";

const CLOUD = "M7 18h10.5a4 4 0 0 0 .6-7.95A6 6 0 0 0 6.6 9.2 4.45 4.45 0 0 0 7 18z";

/** Each level has its own shape, so the forecast never relies on color alone. */
export function WeatherIcon({ kind, size = 24 }: { kind: Weather; size?: number }) {
  return (
    <svg className={`wx wx-${kind}`} width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      {kind === "clear" && <Sun cx={12} cy={12} r={4.6} rays />}
      {kind === "rest" && <path className="moon" d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z" />}
      {kind === "cloudy" && (
        <>
          <Sun cx={16} cy={8} r={4} />
          <path className="cloud" d={CLOUD} transform="translate(-1 2)" />
        </>
      )}
      {kind === "rain" && (
        <>
          <path className="cloud" d={CLOUD} transform="translate(0 -3)" />
          <path className="drop" d="M8 17.5l-1 3M12.5 17.5l-1 3M17 17.5l-1 3" />
        </>
      )}
      {kind === "storm" && (
        <>
          <path className="cloud dark" d={CLOUD} transform="translate(0 -3)" />
          <path className="bolt" d="M13 11.5l-4 5.8h2.8L10.6 22l4.8-6.4h-2.9z" />
        </>
      )}
      {kind === "hurricane" && (
        <>
          <path className="swirl" d="M12 3.2c5.2-1.6 8.6.2 9 .6-2.2 0-3.4.9-4 1.7A8.6 8.6 0 0 1 12 20.8c-5.200 1.6-8.600-.2-9-.6 2.200 0 3.400-.9 4-1.700A8.600 8.600 0 0 1 12 3.200z" />
          <circle className="eye" cx="12" cy="12" r="2.700" />
        </>
      )}
    </svg>
  );
}

function Sun({ cx, cy, r, rays }: { cx: number; cy: number; r: number; rays?: boolean }) {
  return (
    <g className="sun">
      <circle cx={cx} cy={cy} r={r} />
      {rays &&
        Array.from({ length: 8 }, (_, i) => {
          const a = (i * Math.PI) / 4;
          return (
            <line
              key={i}
              x1={cx + Math.cos(a) * (r + 2)}
              y1={cy + Math.sin(a) * (r + 2)}
              x2={cx + Math.cos(a) * (r + 4.4)}
              y2={cy + Math.sin(a) * (r + 4.4)}
            />
          );
        })}
    </g>
  );
}

export function Sunbeam({ size = 18 }: { size?: number }) {
  return (
    <svg className="wx wx-clear" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <Sun cx={12} cy={12} r={5} rays />
    </svg>
  );
}
