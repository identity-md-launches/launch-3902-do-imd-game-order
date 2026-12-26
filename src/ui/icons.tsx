import type { ReactNode } from "react";
import type { WeaponId } from "../game/types";
// One hand-drawn set: 24 px grid, 2 px strokes, straight low poly corners, currentColor.
const art = {
  heart: <path fill="currentColor" d="M12 21 3 12V6l4-3 5 3 5-3 4 3v6z" />,
  sun: <><path fill="currentColor" stroke="none" d="M12 7l4 2 1 4-3 4h-4l-3-4 1-4z" /><path d="M12 2v2M12 20v2M3 12h1M20 12h1M5 5l1 1M18 18l1 1M19 5l-1 1M6 18l-1 1" /></>,
  coin: <><path fill="currentColor" d="M8 3h8l5 5v8l-5 5H8l-5-5V8z" /><path fill="none" stroke="#2a1836" d="M12 7l3 5-3 5-3-5z" /></>,
  task: <><path d="M5 22V3" /><path fill="currentColor" d="M5 4h14l-4 4 4 4H5z" /></>,
  pause: <path strokeWidth="3" d="M8 5v14M16 5v14" />,
  sound: <><path fill="currentColor" d="M4 9h4l5-5v16l-5-5H4z" /><path d="M17 8l2 4-2 4" /></>,
  mute: <><path fill="currentColor" d="M4 9h4l5-5v16l-5-5H4z" /><path d="M17 9l5 6M22 9l-5 6" /></>,
  roll: <path d="M20 12l-3 6-6 2-6-4-1-6 4-5 6-1 4 3M20 3l-1 5h-5" />,
  use: <path d="M4 5h16v11h-9l-5 4v-4H4zM8 9h8M8 12h5" />,
  staff: <><path d="M5 21L15 9" /><path fill="currentColor" d="M17 2l3 4-1 4-4 0-1-4z" /></>,
  blade: <><path fill="currentColor" d="M20 3l-1 6-9 8-3-3 8-10z" /><path d="M5 12l7 7M7 17l-4 4" /></>,
  sling: <><path d="M12 22v-9M12 13L5 8V3M12 13l7-5V3" /><path d="M5 4l7 4 7-4" /></>,
  maul: <><path d="M5 21L13 11" /><path fill="currentColor" d="M10 5l5-3 6 7-4 4z" /></>,
} satisfies Record<string, ReactNode>;
export type IconName = keyof typeof art;
export function Icon({ name, size = 22 }: { name: IconName | WeaponId; size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">{art[name]}</svg>;
}
