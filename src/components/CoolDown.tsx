import { useCallback, useEffect, useRef, useState } from "react";
import { FRIENDS, KEEPSAKES, levelFor, nextKeepsake, tonight, type FriendId } from "../engine/cooldown";
import { RULES } from "../engine/game";
import { music, useMusic } from "../lib/music";
import { Animal } from "./Animals";
import { Dialog } from "./Dialog";
import { GAMES } from "./games";
import { Sunbeam } from "./Icons";
import { Keepsake, Shelf } from "./Keepsakes";
import { MusicButton } from "./MusicButton";
import { Why } from "./Why";

const nameOf = (id: FriendId) => FRIENDS.find((f) => f.id === id)!.name;

export function CoolDownDialog({
  keepsakes, paid, onFinish, onClose,
}: {
  keepsakes: readonly string[];
  paid: boolean;
  onFinish: (gift: string | null) => void;
  onClose: () => void;
}) {
  // Fixed for the whole visit, so a new keepsake doesn't change a game halfway through.
  const [level] = useState(() => levelFor(keepsakes.length));
  const [firstToday] = useState(!paid);
  const [awake, setAwake] = useState<FriendId[]>(() => tonight());
  const [settled, setSettled] = useState<FriendId[]>([]);
  const [playing, setPlaying] = useState<FriendId | null>(null);
  const [gift, setGift] = useState<string | null>(null);
  const [line, setLine] = useState("Three friends can't sleep tonight. Who would you like to help first?");
  const rewarded = useRef(false);
  const night = settled.length / awake.length;
  const everyone = settled.length === awake.length;
  const metAll = awake.length === FRIENDS.length;
  const { on: musicOn } = useMusic();
  useEffect(() => music.setNight(night), [night]);
  useEffect(() => {
    // Music that was already playing carries on afterwards. Music started in here fades out with the visit.
    const carryOn = music.isOn();
    return () => {
      music.setNight(0);
      if (!carryOn) music.fadeOut(3);
    };
  }, []);
  const say = useCallback((text: string) => setLine(text), []);

  const play = (id: FriendId) => {
    setPlaying(id);
    setLine(GAMES[id].how);
  };
  const finish = () => {
    if (!playing || settled.includes(playing)) return;
    const now = [...settled, playing];
    setSettled(now);
    setPlaying(null);
    if (now.length < awake.length) return setLine(`${nameOf(playing)} is asleep. Who's next?`);
    setLine("Everyone's asleep. Breathe with them: in as they rise, out as they settle.");
    // One keepsake per visit, so staying for the second half is just for fun.
    if (rewarded.current) return;
    rewarded.current = true;
    const found = nextKeepsake(keepsakes);
    setGift(found);
    onFinish(found);
  };
  const stayUp = () => {
    setAwake(FRIENDS.map((f) => f.id));
    setGift(null);
    setLine("The others heard you were here. Three more to settle.");
  };

  const Play = playing ? GAMES[playing].Play : null;
  return (
    <Dialog title={playing ? GAMES[playing].title : "Cool-down session"} onClose={onClose} tone="sky" size="wide">
      <div className={`cooldown ${musicOn ? "has-music" : ""}`}>
        <div className="glade">
          <div className="night" style={{ opacity: playing ? Math.max(0.85, night) : 0.12 + night * 0.88 }} aria-hidden="true">
            <i className="stars" />
            <i className="moon-disc" style={{ transform: `translateY(${(1 - night) * 130}px)`, opacity: playing ? 0 : 1 }} />
          </div>
          <svg
            className={`hills ${playing ? "is-low" : ""}`} viewBox="0 0 900 260" preserveAspectRatio="none" aria-hidden="true"
            style={{ filter: `brightness(${1 - (playing ? Math.max(0.6, night) : night) * 0.5})` }}
          >
            <path d="M0 70q220-90 460-20t440-30v240H0z" fill="#5d8f78" />
            <path d="M0 130q260-60 480-10t420-20v160H0z" fill="#47785f" />
          </svg>
          {Play ? (
            <Play key={playing} level={level} say={say} onDone={finish} />
          ) : (
            <div className="friends">
              {FRIENDS.map((f) =>
                awake.includes(f.id) && !settled.includes(f.id) ? (
                  <button key={f.id} className="friend is-up" onClick={() => play(f.id)}>
                    <Animal species={f.id} sleepy={0.1} feeling="awake" />
                    <span className="wish"><b>{f.name}</b> {f.wish}</span>
                  </button>
                ) : (
                  <div key={f.id} className="friend" role="img" aria-label={`${f.name} the ${f.id}, asleep`}>
                    <Animal species={f.id} sleepy={1} feeling="asleep" />
                    <span className="zzz" aria-hidden="true"><i>z</i><i>z</i><i>z</i></span>
                  </div>
                ),
              )}
            </div>
          )}
        </div>
        <p className="glade-line" aria-live="polite">{line}</p>
        {everyone && gift && (
          <div className="gift">
            <Keepsake id={gift} size={64} />
            <p>They left you something for your shelf: <b>{KEEPSAKES.find((k) => k.id === gift)?.name}</b>.</p>
          </div>
        )}
        <div className="glade-foot">
          {playing && <button className="btn" onClick={finish}>Just tuck {nameOf(playing)} in</button>}
          {everyone && (
            <>
              <button className="btn btn-sun" onClick={onClose}>Back to my forecast</button>
              {!metAll && <button className="btn" onClick={stayUp}>Play with the other three</button>}
              {firstToday && <span className="plus">+{RULES.cooldown} <Sunbeam size={18} /></span>}
            </>
          )}
          <MusicButton credit />
        </div>
        {!playing && <Why topic="animals" />}
      </div>
    </Dialog>
  );
}

/** The invitation on the main page, with the shelf of keepsakes. */
export function CoolDownCard({ keepsakes, onStart }: { keepsakes: readonly string[]; onStart: () => void }) {
  return (
    <section className="cool-card" aria-labelledby="cool-title">
      <div className="cool-scene" aria-hidden="true">
        {(["fox", "capybara", "bunny"] as const).map((s) => <Animal key={s} species={s} sleepy={0.45} feeling="awake" />)}
      </div>
      <div className="cool-copy">
        <h2 id="cool-title">Cool-down session</h2>
        <p>Three animals can't sleep. Each needs something different, and there's no way to lose.</p>
        <button className="btn btn-sun" onClick={onStart}>Start a cool-down</button>
        <Shelf owned={keepsakes} />
      </div>
    </section>
  );
}
