import type { CSSProperties } from "react";
import type { Storm, Task } from "../engine/types";
import { formatRange } from "../lib/dates";
import { WeatherIcon } from "./Icons";

export function Storms({
  storms, tasks, planned, onExtension,
}: {
  storms: Storm[];
  tasks: Task[];
  planned: boolean;
  onExtension: (storm: Storm) => void;
}) {
  if (!storms.length) return null;
  return (
    <section className="storms" aria-labelledby="storms-title">
      <h2 id="storms-title">Storms ahead</h2>
      <ul>
        {storms.map((s) => {
          const cleared = s.hp === 0;
          const names = s.taskIds.slice(0, 4).map((id) => tasks.find((t) => t.id === id)?.title).filter(Boolean);
          return (
            <li key={s.id} className={cleared ? "storm is-cleared" : "storm"}>
              <WeatherIcon kind={cleared ? "clear" : s.peak} size={40} />
              <div>
                <h3>{s.name}</h3>
                <p className="small">{formatRange(s.start, s.end)}: {names.join(", ")}</p>
                <div
                  className="hp"
                  role="img"
                  aria-label={cleared ? `${s.name} cleared` : `${s.hp} of ${s.maxHp} overloaded hours left`}
                >
                  <span style={{ "--hp": Math.min(1, s.hp / s.maxHp) } as CSSProperties} />
                </div>
                <p className="small hp-label">
                  {cleared ? "Cleared. Every hour fits." : `${s.hp} ${s.hp === 1 ? "hour" : "hours"} over your free time`}
                </p>
                {planned && !cleared && (
                  <button className="btn" onClick={() => onExtension(s)}>Write an extension request</button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
