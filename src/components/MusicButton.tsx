import { music, TRACK_CREDIT, useMusic } from "../lib/music";

/** Music never starts by itself. The volume slider appears once it's playing. */
export function MusicButton({ className = "", credit = false }: { className?: string; credit?: boolean }) {
  const { on, volume } = useMusic();
  return (
    <span className={`music ${on ? "is-on" : ""}`}>
      <button className={`btn ${className}`} aria-pressed={on} onClick={() => music.toggle()}>
        <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <path d="M9 18V6l10-2v12" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinejoin="round" />
          <circle cx="6.500" cy="18" r="2.800" fill="currentColor" />
          <circle cx="16.500" cy="16" r="2.800" fill="currentColor" />
        </svg>
        Music
      </button>
      {on && (
        <input
          type="range" min={0} max={1} step={0.05} value={volume} aria-label="Music volume"
          onChange={(e) => music.setVolume(Number(e.target.value))}
        />
      )}
      {on && credit && <small>{TRACK_CREDIT}</small>}
    </span>
  );
}
