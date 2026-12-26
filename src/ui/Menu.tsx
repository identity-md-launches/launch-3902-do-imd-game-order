import { useState } from "react";
import type { Game } from "../game/game";
import { useStore } from "../game/store";
import { Icon } from "./icons";

export function MuteButton({ game }: { game: Game }) {
  const { muted } = useStore();
  return <button type="button" className="icon-button" aria-pressed={muted} aria-label="Mute sound" onClick={() => game.toggleMute()}><Icon name={muted ? "mute" : "sound"} /></button>;
}

export function Menu({ game }: { game: Game }) {
  const { levels, selected, skipped, best, error, notice } = useStore();
  const [busy, setBusy] = useState(false);
  const row = levels.find((l) => l.id === selected);
  const stuck = !!error || (levels.length > 0 && levels.every((l) => skipped.includes(l.id)));
  const reload = async () => { setBusy(true); await game.reloadLevels(); setBusy(false); };
  return (
    <main className="menu">
      <header className="menu-head"><h1 className="title">Kindlemoor</h1><MuteButton game={game} /></header>
      <p className="lead">Light every beacon, then defeat the warden before night falls.</p>
      {/* Not a form: a sandboxed frame without allow-forms blocks every submit, and with it Start. */}
      <div className="menu-form">
        {error ? <p role="alert" className="notice">{error}</p> : (
          <fieldset className="levels" onKeyDown={(e) => { if (e.key === "Enter" && !e.repeat) { e.preventDefault(); void game.start(); } }}>
            <legend>Choose an island</legend>
            {levels.map((l) => (
              <label key={l.id} className="level">
                <input type="radio" name="level" value={l.id} checked={l.id === selected} disabled={skipped.includes(l.id)} onChange={() => game.select(l.id)} />
                <span className="level-name">{l.name}</span>
                <span className="level-meta">
                  <span className="pips" role="img" aria-label={`Difficulty ${l.difficulty} of 5`}>{[1, 2, 3, 4, 5].map((n) => <i key={n} data-on={n <= l.difficulty} />)}</span>
                  <span>{skipped.includes(l.id) ? "Not playable" : best[l.id] ? `Best ${best[l.id].toLocaleString("en")}` : "No score yet"}</span>
                </span>
              </label>
            ))}
          </fieldset>
        )}
        <p className={notice ? "summary notice" : "summary"} role="status">{notice || row?.summary}</p>
        {stuck || busy
          ? <button type="button" className="button primary" aria-disabled={busy} onClick={() => { if (!busy) void reload(); }}>{busy ? "Loading levels…" : "Reload levels"}</button>
          : <button type="button" className="button primary" disabled={!row || skipped.includes(row.id)} onClick={() => void game.start()}>Start game</button>}
      </div>
    </main>
  );
}
