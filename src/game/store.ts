import { useSyncExternalStore } from "react";
import type { LevelRow, WeaponId } from "./types";

export type Phase = "menu" | "loading" | "play" | "talk" | "paused" | "end";
export interface Talk { name: string; text: string; accept?: string; decline: string }
export interface Toast { id: number; title: string; text?: string; kind: "task" | "item" | "info" | "warn" }
export interface GoalLine { key: string; text: string; main?: boolean }
export interface Result {
  won: boolean; reason: string; score: number; best: number; isBest: boolean;
  coins: number; coinsTotal: number; tasks: number; tasksTotal: number; nextId: string | null;
}
export interface State {
  phase: Phase; levels: LevelRow[]; selected: string; skipped: string[]; error: string; notice: string;
  best: Record<string, number>; muted: boolean; touch: boolean;
  levelName: string; hearts: number; maxHearts: number; coins: number; coinsTotal: number; tasks: number; tasksTotal: number;
  score: number; seconds: number; dayPart: number; weapon: WeaponId; weapons: WeaponId[];
  goals: GoalLine[]; prompt: string; toast: Toast | null; boss: { name: string; part: number } | null; clock: { label: string; seconds: number } | null;
  talk: Talk | null; result: Result | null; hint: string; hurtAt: number;
}

const BEST = "kindlemoor.best.v1", MUTE = "kindlemoor.muted";
// Storage can be blocked inside a frame. The game then keeps scores for this visit only.
function read(key: string): string | null { try { return localStorage.getItem(key); } catch { return null; } }
function write(key: string, value: string) { try { localStorage.setItem(key, value); } catch { /* blocked */ } }
function readBest(): Record<string, number> {
  try {
    const raw: unknown = JSON.parse(read(BEST) ?? "{}");
    if (raw && typeof raw === "object") return Object.fromEntries(Object.entries(raw).filter(([, v]) => typeof v === "number" && Number.isFinite(v))) as Record<string, number>;
  } catch { /* damaged entry, start again */ }
  return {};
}

let state: State = {
  phase: "menu", levels: [], selected: "", skipped: [], error: "", notice: "", best: readBest(), muted: read(MUTE) === "1",
  touch: typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches,
  levelName: "", hearts: 0, maxHearts: 0, coins: 0, coinsTotal: 0, tasks: 0, tasksTotal: 0, score: 0, seconds: 0, dayPart: 1,
  weapon: "staff", weapons: ["staff"], goals: [], prompt: "", toast: null, boss: null, clock: null, talk: null, result: null, hint: "", hurtAt: 0,
};
const listeners = new Set<() => void>();
const same = (a: unknown, b: unknown) => Object.is(a, b) || (typeof a === "object" && typeof b === "object" && a !== null && b !== null && JSON.stringify(a) === JSON.stringify(b));

export const store = {
  get: () => state,
  set(part: Partial<State>) {
    const changed = (Object.keys(part) as (keyof State)[]).filter((k) => !same(state[k], part[k]));
    if (!changed.length) return;
    state = { ...state, ...Object.fromEntries(changed.map((k) => [k, part[k]])) };
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) { listeners.add(l); return () => { listeners.delete(l); }; },
  saveBest(id: string, score: number): boolean {
    if (score <= (state.best[id] ?? 0)) return false;
    const best = { ...state.best, [id]: score };
    store.set({ best });
    write(BEST, JSON.stringify(best));
    return true;
  },
  setMuted(muted: boolean) { store.set({ muted }); write(MUTE, muted ? "1" : "0"); },
};
export const useStore = () => useSyncExternalStore(store.subscribe, store.get);
