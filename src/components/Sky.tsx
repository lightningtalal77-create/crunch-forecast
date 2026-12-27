import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { WEATHER_LABEL } from "../engine/forecast";
import { formatHours } from "../engine/outputs";
import type { DayForecast, Storm, Task } from "../engine/types";
import { formatDay, formatShort, toDate, WEEKDAY_SHORT, weekday } from "../lib/dates";
import { WeatherIcon } from "./Icons";

export type Mood = "storm" | "unsettled" | "clear";

export function SkyScene({ mood, children }: { mood: Mood; children: ReactNode }) {
  return (
    <section className={`sky sky-${mood}`} aria-label="Forecast">
      <div className="scene" aria-hidden="true">
        <div className="sun-disc" />
        <div className="rainfall" />
        <SceneCloud className="c1" />
        <SceneCloud className="c2" />
        <SceneCloud className="c3" />
      </div>
      <div className="sky-inner">{children}</div>
    </section>
  );
}

function SceneCloud({ className }: { className: string }) {
  return (
    <svg className={`scene-cloud ${className}`} viewBox="0 0 400 160">
      <path d="M70 150a50 50 0 0 1-6-99.600A78 78 0 0 1 205 34a60 60 0 0 1 92 34 42 42 0 0 1 36 82z" />
    </svg>
  );
}

const CHART_H = 168;

export function ForecastChart({
  days, scaleMax, storms, tasks, label, startAtStorm = false,
}: {
  days: DayForecast[];
  /** Shared by both views so switching between them is a fair comparison */
  scaleMax: number;
  storms: Storm[];
  tasks: Task[];
  label: string;
  /** On narrow screens, begin scrolled to the first storm instead of today */
  startAtStorm?: boolean;
}) {
  const [selected, setSelected] = useState<string | null>(null);
  const [cursor, setCursor] = useState(0);
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const px = (h: number) => Math.round((h / scaleMax) * CHART_H);
  const open = days.find((d) => d.date === selected) ?? null;
  const index = (date: string) => days.findIndex((d) => d.date === date);

  const scroller = useRef<HTMLDivElement>(null);
  const firstStorm = startAtStorm && storms[0] ? index(storms[0].start) : 0;
  useEffect(() => {
    const el = scroller.current;
    if (el && el.scrollWidth > el.clientWidth) el.scrollLeft = Math.max(0, firstStorm - 1) * (el.scrollWidth / days.length);
  }, [firstStorm, days.length]);

  const move = (to: number) => {
    const next = Math.max(0, Math.min(days.length - 1, to));
    setCursor(next);
    refs.current[next]?.focus();
  };

  return (
    <div className="chart-wrap">
      <div className="chart-scroll" ref={scroller}>
        <div
          className="chart"
          role="group"
          aria-label={`${label}. Use the left and right arrow keys to move between days.`}
          style={{ "--days": days.length, "--chart-h": `${CHART_H}px` } as CSSProperties}
        >
          {storms.map((s) => (
            <div
              key={s.id}
              className={`storm-tag ${s.hp === 0 ? "is-cleared" : ""}`}
              style={{ gridColumn: `${index(s.start) + 1} / ${index(s.end) + 2}` }}
            >
              <span>{s.name}</span>
            </div>
          ))}
          {days.map((d, i) => {
            const over = Math.max(0, d.load - d.capacity);
            const date = toDate(d.date);
            return (
              <button
                key={d.date}
                ref={(el) => {
                  refs.current[i] = el;
                }}
                className={`day day-${d.weather} ${weekday(d.date) === 1 && i > 0 ? "week-start" : ""}`}
                style={{ gridColumn: i + 1, "--i": i } as CSSProperties}
                tabIndex={i === Math.min(cursor, days.length - 1) ? 0 : -1}
                aria-pressed={selected === d.date}
                aria-label={`${i === 0 ? "Today, " : ""}${formatDay(d.date)}: ${WEATHER_LABEL[d.weather]}. ${formatHours(d.load)} of work, ${formatHours(d.capacity)} free.`}
                onClick={() => {
                  setCursor(i);
                  setSelected(selected === d.date ? null : d.date);
                }}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight") move(i + 1);
                  else if (e.key === "ArrowLeft") move(i - 1);
                  else if (e.key === "Home") move(0);
                  else if (e.key === "End") move(days.length - 1);
                  else return;
                  e.preventDefault();
                }}
              >
                <WeatherIcon kind={d.weather} />
                <span className="plot">
                  <span className="free" style={{ height: px(d.capacity) }} />
                  <span className="load" style={{ height: px(d.load - over) }} />
                  <span className="over" style={{ height: px(over), bottom: px(d.load - over) }} />
                </span>
                <span className="date" aria-hidden="true">
                  <span>{i === 0 ? "Today" : WEEKDAY_SHORT[weekday(d.date)]}</span>
                  <strong>{date.getDate() === 1 ? formatShort(d.date) : date.getDate()}</strong>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <ul className="legend">
        <li><i className="key key-load" />Work that fits</li>
        <li><i className="key key-over" />Work past your limit</li>
        <li><i className="key key-free" />Free time</li>
        <li className="legend-hint">Pick a day to see what's in it</li>
      </ul>
      {open && (
        <div className="day-detail" role="status">
          <WeatherIcon kind={open.weather} size={34} />
          <div>
            <strong>
              {formatDay(open.date)}: {WEATHER_LABEL[open.weather].toLowerCase()}
            </strong>
            <p>
              {open.load === 0
                ? open.capacity === 0 ? "No work, no study time. Rest." : `Nothing planned, ${formatHours(open.capacity)} free.`
                : `${formatHours(open.load)} of work, ${open.capacity === 0 ? "no study time" : `${formatHours(open.capacity)} free`}.`}
            </p>
            {open.load > 0 && (
              <ul>
                {Object.entries(open.parts).sort((a, b) => b[1] - a[1]).map(([id, h]) => (
                  <li key={id}>{tasks.find((t) => t.id === id)?.title ?? "Task"}, {formatHours(h)}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
