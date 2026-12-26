import { useEffect, useRef, useState } from "react";
import { Game } from "../game/game";
import { store, useStore } from "../game/store";
import { End, Paused, TalkBox } from "./Dialogs";
import { Hud } from "./Hud";
import { Menu } from "./Menu";

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [game, setGame] = useState<Game | null>(null);
  const [broken, setBroken] = useState(false);
  const { phase } = useStore();
  useEffect(() => {
    if (!canvas.current) return;
    try {
      const g = new Game(canvas.current);
      if (import.meta.env.MODE === "test") Object.assign(window, { kindlemoor: g, __state: store.get, __set: store.set, __phase: () => store.get().phase });
      void g.loadIndex();
      setGame(g);
    } catch (error) { console.error(error); setBroken(true); }
  }, []);
  const inRound = phase === "play" || phase === "talk" || phase === "paused" || phase === "end";
  return (
    <>
      <canvas ref={canvas} className="scene" role="img" aria-label="The island of Kindlemoor in 3D" />
      {broken && <main className="panel dialog"><h1 className="title">Kindlemoor</h1><p>This game draws in 3D, and this browser has WebGL turned off. Turn on hardware acceleration in the browser settings, then reload the page.</p></main>}
      {game && phase === "menu" && <Menu game={game} />}
      {phase === "loading" && <p className="loading" role="status">Building the island…</p>}
      {game && inRound && <Hud game={game} />}
      {game && phase === "talk" && <TalkBox game={game} />}
      {game && phase === "paused" && <Paused game={game} />}
      {game && phase === "end" && <End game={game} />}
    </>
  );
}
