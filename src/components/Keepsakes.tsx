import type { ReactNode } from "react";
import { KEEPSAKES, type KeepsakeId } from "../engine/cooldown";
import { Mandarin } from "./Animals";

const ART: Record<KeepsakeId, ReactNode> = {
  shell: (
    <>
      <path d="M20 5c9 0 15 8 15 16 0 9-7 14-15 14S5 30 5 21C5 13 11 5 20 5z" fill="#f7c9b0" />
      <path d="M20 22a3 3 0 1 1-3-3c5-1 9 3 8 8-1 4-7 6-11 3" fill="none" stroke="#c47a5a" strokeWidth="2.4" strokeLinecap="round" />
    </>
  ),
  feather: (
    <>
      <path d="M31 5C15 7 7 17 9 31 23 32 33 22 31 5z" fill="#a9c9f5" />
      <path d="M6 35L27 10M13 26l-1-7M17 22h8M20 18v-7" stroke="#4d72ab" strokeWidth="2" strokeLinecap="round" fill="none" />
    </>
  ),
  acorn: (
    <>
      <path d="M9 17h22q0 13-11 19Q9 30 9 17z" fill="#d39a55" />
      <path d="M6 17q0-9 14-9t14 9q0 3-3 3H9q-3 0-3-3z" fill="#7b5433" />
      <path d="M20 8V3" stroke="#7b5433" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  clover: (
    <>
      <path d="M20 20q4 8 3 16" stroke="#3d8a4d" strokeWidth="3" fill="none" strokeLinecap="round" />
      <g fill="#5cb36b">
        <circle cx="13" cy="12" r="7" /><circle cx="27" cy="12" r="7" /><circle cx="13" cy="24" r="7" /><circle cx="27" cy="24" r="7" />
      </g>
    </>
  ),
  boat: (
    <>
      <path d="M4 22h32l-7 11H11z" fill="#eef4ff" />
      <path d="M20 5l10 17H10z" fill="#c8dcfb" />
      <path d="M20 5v17" stroke="#7d9ccb" strokeWidth="1.6" />
    </>
  ),
  lantern: (
    <>
      <path d="M13 9q7-9 14 0" fill="none" stroke="#8a6a35" strokeWidth="2.6" />
      <rect x="10" y="9" width="20" height="4" rx="2" fill="#8a6a35" />
      <rect x="12" y="13" width="16" height="18" rx="4" fill="#ffd97a" />
      <rect x="10" y="31" width="20" height="5" rx="2" fill="#8a6a35" />
    </>
  ),
  mandarin: <Mandarin x={20} y={23} r={13} />,
  star: <path d="M20 3l5 11 12 2-9 8 3 12-11-6-11 6 3-12-9-8 12-2z" fill="#ffc53d" stroke="#e09a12" strokeWidth="1.5" strokeLinejoin="round" />,
  seaglass: <path d="M8 14q4-9 14-8t12 11q0 12-10 16T7 27q-3-6 1-13z" fill="#7fd1c0" stroke="#4aa292" strokeWidth="1.5" />,
};

export function Keepsake({ id, size = 40 }: { id: string; size?: number }) {
  const art = ART[id as KeepsakeId];
  return art ? <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">{art}</svg> : null;
}

export function Shelf({ owned }: { owned: readonly string[] }) {
  const count = KEEPSAKES.filter((k) => owned.includes(k.id)).length;
  return (
    <div className="shelf-wrap">
      <ul className="shelf" aria-label="Keepsakes">
        {KEEPSAKES.map((k) => {
          const has = owned.includes(k.id);
          return (
            <li key={k.id} title={has ? k.name : undefined} className={has ? "" : "is-empty"}>
              {has && <Keepsake id={k.id} size={34} />}
              <span className="sr-only">{has ? k.name : "Not found yet"}</span>
            </li>
          );
        })}
      </ul>
      <p className="small">
        {count === 0 ? "They leave you a keepsake after each session."
          : count === KEEPSAKES.length ? "Your shelf is full. They still like it when you visit."
            : `${count} of ${KEEPSAKES.length} keepsakes`}
      </p>
    </div>
  );
}
