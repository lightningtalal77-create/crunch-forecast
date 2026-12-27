import { ISLAND_STAGES, nextStage, RULES, stageIndex } from "../engine/game";
import { Sunbeam } from "./Icons";

/** The island only ever grows. Missing a day costs nothing. */
export function Island({ points }: { points: number }) {
  const stage = stageIndex(points);
  const current = ISLAND_STAGES[stage]!;
  const next = nextStage(points);
  const progress = next ? (points - current.at) / (next.at - current.at) : 1;
  const show = (n: number) => (stage >= n ? "piece is-built" : "piece");
  return (
    <section className="island" id="island" aria-labelledby="island-title">
      <svg viewBox="0 0 400 250" role="img" aria-label={`Your island. Latest addition: ${current.name}.`}>
        <rect width="400" height="250" className="i-sky" />
        <circle cx="330" cy="50" r="20" className="i-sun" />
        <rect y="172" width="400" height="78" className="i-sea" />
        <path className="i-wave" d="M20 222q14-8 28 0t28 0M270 234q14-8 28 0t28 0M180 240q10-6 20 0t20 0" />
        <ellipse cx="165" cy="194" rx={stage >= 5 ? 140 : stage >= 2 ? 122 : 98} ry="22" className="i-sand" />
        {stage >= 1 && <ellipse cx="160" cy="187" rx={stage >= 5 ? 112 : 82} ry="14" className="i-grass" />}
        <g className={show(7)}>
          <path d="M34 182v-26h34v26z" className="i-wall" />
          <path d="M31 157a20 20 0 0 1 40 0z" className="i-dome" />
          <path d="M50 148l14-13 5 5-13 13z" className="i-dark" />
        </g>
        <g className={show(6)}>
          <path d="M218 184l5-48h16l5 48z" className="i-wall" />
          <g className="blades"><path d="M231 136l-4-32h8zM231 136l32-4v8zM231 136l4 32h-8zM231 136l-32 4v-8z" className="i-red" /></g>
          <circle cx="231" cy="136" r="3.500" className="i-dark" />
        </g>
        <g className={show(3)}>
          <path d="M138 186l6-76h20l6 76z" className="i-wall" />
          <path d="M141.500 150h25l1.300 14h-27.600zM144 120h20l1 13h-22z" className="i-red" />
          <rect x="146" y="95" width="16" height="15" className="i-lamp" />
          <path d="M142 96l12-12 12 12z" className="i-dark" />
        </g>
        <g className={show(2)}>
          <path d="M176 186v-20h30v20z" className="i-hut" />
          <path d="M170 168l21-17 21 17z" className="i-red" />
          <rect x="187" y="173" width="9" height="13" className="i-dark" />
        </g>
        <g className={show(1)}>
          <path d="M104 187q1-32 13-52" className="i-trunk" />
          <path d="M117 135q-24-14-35 6 18-6 35-6zM117 135q22-18 36 0-19-3-36 0zM117 135q-8-24-28-19 18 5 28 19zM117 135q6-24 27-21-19 6-27 21z" className="i-leaf" />
        </g>
        <g className={show(5)}>
          {[84, 96, 126, 252, 264].map((x, i) => (
            <g key={x}>
              <path d={`M${x} 190v-9`} className="i-stem" />
              <circle cx={x} cy="179" r="4" className={i % 2 ? "i-sunf" : "i-red"} />
            </g>
          ))}
        </g>
        <g className={show(4)}>
          <ellipse cx="364" cy="196" rx="34" ry="11" className="i-sand" />
          <path d="M290 188q27 14 54 4" className="i-rope" />
          <path d="M290 176q27 14 54 4M290 174v15M317 183v13M344 178v15" className="i-rope" />
        </g>
      </svg>
      <div className="island-copy">
        <h2 id="island-title">{current.name}</h2>
        <p>{current.line}</p>
        <div className="meter" role="img" aria-label={next ? `${points} of ${next.at} sunbeams to ${next.name}` : "Island complete"}>
          <span style={{ transform: `scaleX(${Math.max(0.02, progress)})` }} />
        </div>
        <p className="small">
          {next ? `${next.at - points} more sunbeams until the ${next.name.toLowerCase()}` : "Your island is complete."}
        </p>
        <details className="why">
          <summary>How sunbeams work</summary>
          <ul className="rules">
            <li><span>Clear a storm</span><b>{RULES.stormCleared} <Sunbeam size={15} /></b></li>
            <li><span>Take a rest day</span><b>{RULES.rest} <Sunbeam size={15} /></b></li>
            <li><span>Study {RULES.earlyDays} or more days early</span><b>{RULES.perHour * RULES.earlyMultiplier}/h <Sunbeam size={15} /></b></li>
            <li><span>Study closer to the deadline</span><b>{RULES.perHour}/h <Sunbeam size={15} /></b></li>
            <li><span>Finish a cool-down, once a day</span><b>{RULES.cooldown} <Sunbeam size={15} /></b></li>
            <li><span>Study past your daily limit</span><b>0</b></li>
          </ul>
          <p>A rest day earns as much as two early hours. You can't lose sunbeams, and there are no streaks to break.</p>
        </details>
      </div>
    </section>
  );
}
