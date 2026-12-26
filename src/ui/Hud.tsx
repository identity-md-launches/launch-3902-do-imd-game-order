import { useRef, type MouseEvent, type PointerEvent } from "react";
import { weaponName, type Game } from "../game/game";
import type { Action } from "../game/input";
import { useStore } from "../game/store";
import { Icon, type IconName } from "./icons";
import { MuteButton } from "./Menu";

const clockText = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function Counts({ className = "" }: { className?: string }) {
  const s = useStore();
  return (
    <dl className={`counts ${className}`}>
      <div className="count coin"><dt><Icon name="coin" size={20} /><span className="sr">Coins</span></dt><dd>{s.coins}<small>/{s.coinsTotal}</small></dd></div>
      <div className="count task"><dt><Icon name="task" size={20} /><span className="sr">Tasks</span></dt><dd>{s.tasks}<small>/{s.tasksTotal}</small></dd></div>
      <div className="count score"><dt>Score</dt><dd>{s.score.toLocaleString("en")}</dd></div>
    </dl>
  );
}

function TouchPad({ game }: { game: Game }) {
  const s = useStore();
  const press = (a: Action, hold = false) => ({
    onPointerDown: (e: PointerEvent) => { e.preventDefault(); game.input.press(a); if (hold) game.input.attackHeld = true; },
    onPointerUp: () => { if (hold) game.input.attackHeld = false; }, onPointerCancel: () => { if (hold) game.input.attackHeld = false; }, onPointerLeave: () => { if (hold) game.input.attackHeld = false; },
    onClick: (e: MouseEvent) => { if (!e.detail) game.input.press(a); }, // a keyboard or a screen reader, which send no pointer
  });
  const pad = (a: Action, icon: IconName, label: string, cls: string, hold = false) => <button type="button" className={`pad ${cls}`} aria-label={label} {...press(a, hold)}><Icon name={icon} size={cls === "strike" ? 34 : 26} /></button>;
  return (
    <>
      <div className="stick" data-live="0" ref={(el) => { game.input.stickEl = el; }} aria-hidden="true"><i /></div>
      <div className="pads">
        {s.weapons.length > 1 && pad("swap", s.weapon, `Switch weapon, holding ${weaponName(s.weapon)}`, "swap")}
        {pad("roll", "roll", "Roll", "dodge")}
        {pad("attack", "blade", "Strike", "strike", true)}
      </div>
    </>
  );
}

export function Hud({ game }: { game: Game }) {
  const s = useStore(), map = useRef<HTMLCanvasElement>(null), talking = s.phase !== "play", locked = s.prompt.startsWith("!");
  return (
    // A click with the mouse or a finger gives the keys back to the game. A key press on a button keeps its focus.
    <div className="hud" inert={talking} data-phase={s.phase} data-touch={s.touch} onClick={(e) => { if (e.detail) (document.activeElement as HTMLElement | null)?.blur(); }}>
      <div key={s.hurtAt} className={s.hurtAt ? "hurt" : ""} aria-hidden="true" />
      <div className="marks" aria-hidden="true" ref={(el) => { game.markersEl = el; }} />
      <section className="status" aria-label="Your round">
        <div className="hearts" role="img" aria-label={`${s.hearts} of ${s.maxHearts} hearts`}>{Array.from({ length: s.maxHearts }, (_, i) => <span key={i} data-on={i < s.hearts}><Icon name="heart" size={20} /></span>)}</div>
        <div className="day" data-low={s.seconds <= 30} role="timer" aria-label={`${s.seconds} seconds of daylight left`}>
          <Icon name="sun" size={20} /><span className="bar"><i style={{ transform: `scaleX(${s.dayPart})` }} /></span><span className="num">{clockText(s.seconds)}</span>
        </div>
        <Counts />
        <ul className="goals">{s.goals.map((g) => <li key={g.key} data-main={!!g.main}>{g.text}</li>)}</ul>
      </section>
      <div className="corner">
        <div className="corner-buttons"><MuteButton game={game} /><button type="button" className="icon-button" aria-label="Pause game" onClick={() => game.pause()}><Icon name="pause" /></button></div>
        <canvas className="map" role="img" aria-label="Island map" ref={(el) => { (map as { current: HTMLCanvasElement | null }).current = el; game.mapEl = el; }} />
      </div>
      <div className="middle">
        {s.boss && <div className="boss" role="img" aria-label={`${s.boss.name}, ${Math.round(s.boss.part * 100)} percent health`}><span>{s.boss.name}</span><span className="bar"><i style={{ transform: `scaleX(${s.boss.part})` }} /></span></div>}
        {s.clock && <div className="clock" data-low={s.clock.seconds <= 5}>{s.clock.label} <b className="num">{s.clock.seconds}</b></div>}
        <div className="toasts" role="status">{s.toast && <div key={s.toast.id} className="toast" data-kind={s.toast.kind}><b>{s.toast.title}</b>{s.toast.text && <span>{s.toast.text}</span>}</div>}</div>
      </div>
      <div className="foot">
        {s.prompt ? (locked ? <p className="hint">{s.prompt.slice(1)}</p> : <button type="button" className="button primary prompt" onClick={() => game.input.press("use")}>{!s.touch && <kbd>E</kbd>}{s.prompt}</button>) : s.hint && <p className="hint">{s.hint}</p>}
      </div>
      {!s.touch && (
        <ul className="slots" aria-label="Weapons">{s.weapons.map((w, i) => <li key={w}><button type="button" className="slot" aria-pressed={w === s.weapon} onClick={() => game.hold(w)}><kbd>{i + 1}</kbd><Icon name={w} size={26} /><span className="sr">{weaponName(w)}</span></button></li>)}</ul>
      )}
      {s.touch && !talking && <TouchPad game={game} />}
    </div>
  );
}
