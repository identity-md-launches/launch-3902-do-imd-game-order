import { store } from "./store";

export type Action = "attack" | "roll" | "use" | "swap" | "pause" | "mute" | "restart";
const MOVE: Record<string, [number, number]> = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
};
const KEYS: Record<string, Action> = { Space: "attack", KeyJ: "attack", ShiftLeft: "roll", ShiftRight: "roll", KeyK: "roll", KeyE: "use", KeyQ: "swap", KeyP: "pause", Escape: "pause", KeyM: "mute", KeyR: "restart" };

/** Keyboard, mouse and touch become one move vector, one look delta and a few actions. */
export class Input {
  private held = new Set<string>();
  private stick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 };
  private look = { id: -1, x: 0, y: 0, far: 0, at: 0 };
  private lookX = 0; private lookY = 0;
  private queue = new Map<Action, number>();
  attackHeld = false;
  onAction: (a: Action) => void = () => undefined;
  onSlot: (n: number) => void = () => undefined;
  stickEl: HTMLElement | null = null;
  private off: (() => void)[] = [];

  constructor(canvas: HTMLElement) {
    const on = <T extends Event>(t: EventTarget, n: string, f: (e: T) => void, o?: AddEventListenerOptions) => {
      t.addEventListener(n, f as EventListener, o); this.off.push(() => t.removeEventListener(n, f as EventListener, o));
    };
    on<KeyboardEvent>(window, "keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      // A focused button or field keeps its own keys: Space presses it instead of swinging the weapon.
      const el = e.target instanceof Element ? e.target : null;
      if (el?.closest("input:not([type=radio]), textarea, select, [contenteditable]")) return;
      if (e.code === "Space" && el?.closest("button, input, a[href]")) return;
      const play = store.get().phase === "play";
      if (play && (MOVE[e.code] || e.code === "Space")) e.preventDefault();
      if (MOVE[e.code] || e.code === "KeyZ" || e.code === "KeyX") { this.held.add(e.code); return; }
      if (e.repeat) return;
      const slot = /^(?:Digit|Numpad)([1-4])$/.exec(e.code);
      if (slot && play) this.onSlot(Number(slot[1]) - 1);
      const a = KEYS[e.code];
      if (a === "attack" && play) this.attackHeld = true;
      if (a) this.press(a);
    });
    on<KeyboardEvent>(window, "keyup", (e) => { this.held.delete(e.code); if (KEYS[e.code] === "attack") this.attackHeld = false; });
    on(window, "blur", () => this.reset());
    on<PointerEvent>(canvas, "pointerdown", (e) => {
      if (store.get().phase !== "play") return;
      e.preventDefault();
      try { canvas.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
      if (e.pointerType === "touch") {
        store.set({ touch: true });
        if (e.clientX < innerWidth * 0.45 && this.stick.id < 0) { this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0 }; this.drawStick(); return; }
      } else if (e.button === 0) { this.attackHeld = true; this.press("attack"); }
      this.look = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, at: performance.now() };
    });
    on<PointerEvent>(canvas, "pointermove", (e) => {
      if (e.pointerId === this.stick.id) {
        const dx = e.clientX - this.stick.ox, dy = e.clientY - this.stick.oy, d = Math.hypot(dx, dy), m = Math.min(1, d / 52);
        if (d > 0) { this.stick.x = (dx / d) * m; this.stick.y = (-dy / d) * m; }
        this.drawStick();
      } else if (e.pointerId === this.look.id) {
        const dx = e.clientX - this.look.x, dy = e.clientY - this.look.y;
        this.look.x = e.clientX; this.look.y = e.clientY; this.look.far += Math.abs(dx) + Math.abs(dy);
        const k = e.pointerType === "touch" ? 0.0075 : 0.005;
        this.lookX += dx * k; this.lookY += dy * k;
        if (this.look.far > 12) this.attackHeld = false;
      }
    });
    const up = (e: PointerEvent) => {
      if (e.pointerId === this.stick.id) { this.stick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 }; this.drawStick(); }
      if (e.pointerId === this.look.id) {
        if (e.pointerType === "touch" && e.type === "pointerup" && this.look.far < 10 && performance.now() - this.look.at < 260) this.press("attack");
        this.look.id = -1; if (e.pointerType !== "touch") this.attackHeld = false;
      }
    };
    on<PointerEvent>(canvas, "pointerup", up); on<PointerEvent>(canvas, "pointercancel", up);
    on<Event>(canvas, "contextmenu", (e) => e.preventDefault());
    on<WheelEvent>(canvas, "wheel", (e) => { if (store.get().phase === "play") { e.preventDefault(); if (Math.abs(e.deltaY) > 20) this.press("swap"); } }, { passive: false });
  }
  press(a: Action) {
    if (a === "attack" || a === "roll" || a === "use") this.queue.set(a, performance.now());
    if (a !== "attack" && a !== "roll") this.onAction(a);
  }
  /** True once for a press made in the last moment, so an early tap still counts. */
  take(a: "attack" | "roll") {
    const at = this.queue.get(a);
    if (at === undefined || performance.now() - at > 220) return false;
    this.queue.delete(a); return true;
  }
  move() {
    let x = this.stick.x, y = this.stick.y;
    for (const k of this.held) { const m = MOVE[k]; if (m) { x += m[0]; y += m[1]; } }
    const d = Math.hypot(x, y);
    return d > 1 ? { x: x / d, y: y / d } : { x, y };
  }
  takeLook(dt: number) {
    let x = this.lookX; const y = this.lookY; this.lookX = this.lookY = 0;
    if (this.held.has("KeyZ")) x -= dt * 2.4;
    if (this.held.has("KeyX")) x += dt * 2.4;
    return { x, y };
  }
  private drawStick() {
    const el = this.stickEl; if (!el) return;
    const live = this.stick.id >= 0;
    el.dataset.live = live ? "1" : "0";
    if (live) { el.style.left = `${this.stick.ox}px`; el.style.top = `${this.stick.oy}px`; }
    else { el.style.left = ""; el.style.top = ""; }
    (el.firstElementChild as HTMLElement).style.transform = `translate(${this.stick.x * 34}px, ${-this.stick.y * 34}px)`;
  }
  reset() { this.held.clear(); this.attackHeld = false; this.queue.clear(); this.stick = { id: -1, ox: 0, oy: 0, x: 0, y: 0 }; this.look.id = -1; this.drawStick(); }
  dispose() { this.off.forEach((f) => f()); }
}
