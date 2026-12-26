import { useEffect, useRef, type ReactNode } from "react";
import type { Game } from "../game/game";
import { useStore } from "../game/store";
import { MuteButton } from "./Menu";

/** wait: milliseconds before the first button takes focus, so a key mashed in a fight cannot press it. */
function Dialog({ label, className = "", wait = 0, children }: { label: string; className?: string; wait?: number; children: ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const focus = () => box.current?.querySelector<HTMLElement>("[data-first]")?.focus({ preventScroll: true });
    if (!wait) { focus(); return; }
    const id = setTimeout(focus, wait);
    return () => clearTimeout(id);
  }, [wait]);
  // Keep Tab inside while the round waits behind the dialog.
  const keep = (e: React.KeyboardEvent) => {
    if (e.key !== "Tab" || !box.current) return;
    const all = [...box.current.querySelectorAll<HTMLElement>("button:not(:disabled)")], i = all.indexOf(document.activeElement as HTMLElement);
    e.preventDefault(); all[(i + (e.shiftKey ? -1 : 1) + all.length) % all.length]?.focus();
  };
  return <div className={`veil ${className}`}><div ref={box} className="panel dialog" role="dialog" aria-modal="true" aria-label={label} onKeyDown={keep}>{children}</div></div>;
}

export function TalkBox({ game }: { game: Game }) {
  const { talk, touch } = useStore();
  if (!talk) return null;
  return (
    <Dialog label={`${talk.name} is talking`} className="low">
      <h2>{talk.name}</h2>
      <p className="speech">{talk.text}</p>
      <div className="row">
        {talk.accept && <button type="button" data-first className="button primary" onClick={() => game.answer(true)}>{!touch && <kbd>E</kbd>}{talk.accept}</button>}
        <button type="button" data-first={talk.accept ? undefined : true} className={`button ${talk.accept ? "" : "primary"}`} onClick={() => game.answer(false)}>{talk.decline}</button>
      </div>
    </Dialog>
  );
}

const KEYS: [string, string][] = [["Move", "WASD or arrows"], ["Strike", "Space or click"], ["Roll", "Shift"], ["Talk, light", "E"], ["Switch weapon", "Q or 1 to 4"], ["Look around", "Drag, or Z and X"], ["Mute", "M"], ["Pause", "P or Esc"]];
const TOUCH: [string, string][] = [["Move", "Drag on the left side"], ["Look around", "Drag on the right side"], ["Strike", "Sword button, hold to repeat"], ["Roll", "Round arrow button"], ["Switch weapon", "Small weapon button"], ["Talk, light", "Orange button"]];

export function Paused({ game }: { game: Game }) {
  const { touch, levelName } = useStore();
  return (
    <Dialog label="Game paused">
      <div className="menu-head"><h2>Paused in {levelName}</h2><MuteButton game={game} /></div>
      <dl className="keys">{(touch ? TOUCH : KEYS).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <div className="row">
        <button type="button" data-first className="button primary" onClick={() => game.resume()}>Resume game</button>
        <button type="button" className="button" onClick={() => game.restart()}>Restart</button>
        <button type="button" className="button" onClick={() => game.toMenu()}>Leave to menu</button>
      </div>
    </Dialog>
  );
}

export function End({ game }: { game: Game }) {
  const { result: r } = useStore();
  if (!r) return null;
  const n = (v: number) => v.toLocaleString("en");
  return (
    <Dialog label={r.won ? "You won" : "Round over"} wait={700}>
      <h2 className="big">{r.won ? "The island glows" : "The dark won"}</h2>
      <p>{r.reason}</p>
      <dl className="tally">
        <div className="wide"><dt>{r.isBest ? "New best score" : "Score"}</dt><dd>{n(r.score)}</dd></div>
        <div><dt>Coins</dt><dd>{r.coins}<small>/{r.coinsTotal}</small></dd></div>
        <div><dt>Tasks</dt><dd>{r.tasks}<small>/{r.tasksTotal}</small></dd></div>
        <div><dt>Best</dt><dd>{n(r.best)}</dd></div>
      </dl>
      <div className="row">
        {r.nextId && <button type="button" data-first className="button primary" onClick={() => void game.start(r.nextId as string)}>Play next island</button>}
        <button type="button" data-first={r.nextId ? undefined : true} className={`button ${r.nextId ? "" : "primary"}`} onClick={() => game.restart()}>Play again</button>
        <button type="button" className="button" onClick={() => game.toMenu()}>Go to menu</button>
      </div>
    </Dialog>
  );
}
