import * as THREE from "three";
import { checkLevel, COIN_REACH, coinSpots, taskCount } from "../shared/level-rules.mjs";
import { WALK_SPEED } from "../shared/terrain.mjs";
import { arcade } from "./arcade";
import { Sound } from "./audio";
import { Enemy, type Arena, type Kind } from "./enemies";
import { Fx } from "./fx";
import { Input, type Action } from "./input";
import { flameGeo, flameMat, glowing, goodsGeo, makeHero, makePerson, makeWeapon, matte, once, bake, props, type Figure } from "./models";
import { store, type GoalLine, type Toast } from "./store";
import type { EnemyKind, Errand, ItemId, Level, LevelRow, Person, Spot, ThemeId, WeaponId } from "./types";
import { slashGeo, World } from "./world";

const WEAPONS: Record<WeaponId, { name: string; dmg: number; reach: number; arc: number; wait: number; push: number }> = {
  staff: { name: "Wick staff", dmg: 1, reach: 2.7, arc: 1.15, wait: 0.4, push: 9 },
  blade: { name: "Dawn blade", dmg: 2, reach: 2.9, arc: 1.3, wait: 0.36, push: 8 },
  sling: { name: "Spark sling", dmg: 1.5, reach: 24, arc: 0.8, wait: 0.5, push: 5 },
  maul: { name: "Kiln maul", dmg: 4, reach: 3.7, arc: 3.2, wait: 0.85, push: 15 },
};
export const weaponName = (w: WeaponId) => WEAPONS[w].name;
const ITEMS: Record<ItemId, { title: string; text: string }> = {
  blade: { title: "Dawn blade", text: "Twice the bite of your staff." }, sling: { title: "Spark sling", text: "Hits from far away." }, maul: { title: "Kiln maul", text: "Slow, but it strikes all around you." },
  charm: { title: "Heart charm", text: "One more heart, and you are healed." }, boots: { title: "Swift boots", text: "You run faster." }, oil: { title: "Lamp oil", text: "30 more seconds of daylight." }, pie: { title: "Warm pie", text: "Heals three hearts." },
};
const GOODS = { glowcap: "glowcaps", feather: "feathers", cog: "cogs", berry: "berries", shell: "shells" };
const SCORE = { coin: 10, beacon: 300, errand: 300, second: 2, heart: 50 };
const STEPS = [2, 1.5, 1.25, 1, 0.8, 0.65];
const calmMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

interface Npc { data: Person; fig: Figure; y: number; gem: THREE.Mesh; state: "open" | "active" | "done" | "none"; got: number; clock: number; things: { x: number; y: number; z: number; mesh: THREE.Object3D; taken: boolean }[] }
interface Shot { x: number; y: number; z: number; vx: number; vz: number; life: number; mine: boolean; mesh: THREE.Mesh }
interface Mark { x: number; y: number; z: number; kind: "beacon" | "errand" | "hearth" }

export class Game implements Arena {
  world!: World; fx = new Fx(); sound = new Sound(); difficulty = 1; busy = 0;
  hero = { x: 0, y: 0, z: 0, safe: false, alive: true };
  input: Input;
  markersEl: HTMLElement | null = null; mapEl: HTMLCanvasElement | null = null;
  readonly scene = new THREE.Scene();
  private renderer: THREE.WebGLRenderer; private camera = new THREE.PerspectiveCamera(52, 1, 0.3, 330);
  private actors = new THREE.Group(); private fig = makeHero(); private flame = new THREE.Mesh(flameGeo(), flameMat); private lamp = new THREE.PointLight("#ffae5c", 0, 20, 1.6);
  private weapons = {} as Record<WeaponId, THREE.Mesh>; private parcel = new THREE.Mesh(props.parcel(), matte);
  private slash = new THREE.Mesh(slashGeo(), new THREE.MeshBasicMaterial({ color: "#fff0c0", transparent: true, side: THREE.DoubleSide, depthWrite: false }));
  private coinMesh: THREE.InstancedMesh | null = null; private levels = new Map<string, Level>(); private level: Level | null = null; private menuTheme: ThemeId | "" = "";
  coins: { x: number; y: number; z: number; taken: boolean; pull: number }[] = [];
  foes: Enemy[] = []; people: Npc[] = []; private shots: Shot[] = []; private waves: { x: number; z: number; r: number; reach: number; speed: number; hit: boolean }[] = [];
  private chests: { x: number; z: number; item: ItemId; open: boolean; lid: THREE.Mesh }[] = []; private drops: { x: number; y: number; z: number; mesh: THREE.Mesh; life: number }[] = [];
  private gates: THREE.Mesh[] = [];
  lit = new Set<string>(); private open = false; private bossState: "asleep" | "awake" | "beaten" = "asleep";
  private vx = 0; private vz = 0; private face = 0; private camYaw = 0; private pitch = 0.44; private lookedAt = -9; private speed = WALK_SPEED;
  private hp = 5; private invul = 0; private roll = { t: 0, wait: 0, x: 0, z: 1 }; private swing = { t: 1, len: 0.3, wait: 0, side: 1, struck: true };
  private left = 0; private part = 1; private time = 0; private ending = 0; private endWon = false; private roamAt = 12; private warned = 0; private toastId = 0; private toastAt = 0; private stopFor = 0; private jolt = 0; private hintStep = 0; private stats = { coins: 0, tasks: 0, score: 0 };
  private last = 0; private slow = { sum: 0, n: 0, max: 0, step: 0 }; private cache: RequestCache = "default"; private mapBase: HTMLCanvasElement | null = null; private mapAt = 0; private camAt = new THREE.Vector3(); private camNear = 1; private camTo = new THREE.Vector3(); private use: { label: string; run: () => void } | null = null; private token = 0;
  private hot = new THREE.Color("#c23a2a"); private none = new THREE.Color("#000");

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: devicePixelRatio < 2, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true; this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.scene.fog = new THREE.Fog("#fff", 48, 150);
    this.scene.add(this.actors, this.fx.group, this.lamp);
    this.flame.position.set(0, 0.88, 0); this.flame.scale.setScalar(0.42); this.fig.head.add(this.flame);
    for (const id of Object.keys(WEAPONS) as WeaponId[]) { const w = makeWeapon(id); w.visible = id === "staff"; this.weapons[id] = w; this.fig.hand.add(w); }
    this.parcel.position.set(0, 1.0, -0.5); this.parcel.visible = false; this.fig.body.add(this.parcel);
    this.slash.visible = false; this.scene.add(this.slash);
    this.input = new Input(canvas); this.input.onAction = (a) => this.act(a); this.input.onSlot = (n) => { const w = store.get().weapons[n]; if (w) this.hold(w); };
    this.sound.setMuted(store.get().muted);
    this.slow.step = STEPS.findIndex((s) => s <= Math.min(2, devicePixelRatio)); if (this.slow.step < 0) this.slow.step = 0;
    this.resize(); addEventListener("resize", this.resize);
    document.addEventListener("visibilitychange", () => { this.freshBudget(); if (document.hidden) this.pause(); });
    // Reloading or leaving the page ends the round too. If the browser brings the page back, it opens on the menu.
    addEventListener("pagehide", () => { this.finish(); this.token++; });
    addEventListener("pageshow", (e) => { if (e.persisted && store.get().phase !== "menu") this.toMenu(); });
    addEventListener("blur", () => this.pause());
    canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.pause(); });
    this.setMenu("heather"); this.renderer.setAnimationLoop(this.frame);
  }

  // ---------- levels and phases ----------
  /** After a failure: forgets the levels that did not load and asks the server again, past the browser's cache. */
  async reloadLevels() { this.cache = "reload"; await this.loadIndex(); }
  async loadIndex() {
    try {
      const raw: unknown = await (await fetch("levels/index.json", { cache: this.cache })).json();
      const rows: LevelRow[] = (Array.isArray(raw) ? raw : []).map((r) => (typeof r === "string" ? { id: r } : r)).filter((r) => r && /^[a-z0-9][a-z0-9-]{0,39}$/.test(r.id)).map((r) => ({
        id: r.id, name: typeof r.name === "string" ? r.name : r.id.replace(/-/g, " "), summary: typeof r.summary === "string" ? r.summary : "", difficulty: Math.min(5, Math.max(1, Number(r.difficulty) || 1)), theme: ["heather", "frost", "ember"].includes(r.theme) ? r.theme : "heather",
      }));
      if (!rows.length) throw new Error("empty");
      store.set({ levels: rows, selected: rows[0].id, skipped: [], error: "", notice: "" });
    } catch { store.set({ error: "Unable to load the level list. Check your connection, then reload the levels.", notice: "" }); }
  }
  select(id: string) { const row = store.get().levels.find((l) => l.id === id); if (row) { store.set({ selected: id, notice: "" }); if (store.get().phase === "menu") this.setMenu(row.theme); } }

  private setMenu(theme: ThemeId) {
    if (this.menuTheme === theme) return;
    const spots = { spawn: { x: -8, z: 12 }, hearth: { x: 26, z: -20 } };
    this.clearRound(); this.menuTheme = theme; this.level = null;
    this.world?.dispose();
    this.world = new World({ seed: 24, size: 62, hills: 0.5, theme, ...spots, hearth: { ...spots.hearth, name: "", warden: "", health: 1 }, beacons: [{ id: "a", name: "", x: 0, z: 0, guards: [], bonus: 0 }], camps: [], people: [], chests: [] }, [], 1.15, [{ x: 13, z: 11, r: 15 }, { x: 19, z: 17, r: 13 }]);
    this.world.light("beacon:a", true, true); this.world.light("hearth", false, true);
    this.scene.add(this.world.group); this.actors.add(this.fig.root); this.lamp.intensity = 0;
    this.hero.x = -4.6; this.hero.z = 3.6; this.hero.y = this.world.land.height(-4.6, 3.6); this.face = 0.6; this.fig.root.visible = true;
  }

  async start(id = store.get().selected) {
    this.sound.unlock(); this.finish(); // a round that is still open ends first, so start and end always pair up
    const token = ++this.token;
    store.set({ phase: "loading", notice: "", result: null, talk: null });
    const { levels } = store.get(); let i = Math.max(0, levels.findIndex((l) => l.id === id)); const skipped = [...store.get().skipped]; let notice = "";
    for (let n = 0; n < levels.length; n++, i = (i + 1) % levels.length) {
      const row = levels[i];
      if (skipped.includes(row.id)) continue;
      let level = this.levels.get(row.id);
      if (!level) {
        try { const data = await (await fetch(`levels/${row.id}.json`, { cache: this.cache })).json(); const bad = checkLevel(data, row.id); if (bad.length) throw new Error(bad.join("; ")); level = data as Level; this.levels.set(row.id, level); }
        catch (error) { console.warn(`Skipped level ${row.id}:`, error); skipped.push(row.id); notice = `${row.name} did not pass the level check, so it was skipped.`; }
      }
      if (token !== this.token) return;
      if (level && this.level !== level) { await new Promise((r) => setTimeout(r, 40)); if (token !== this.token) return; } // lets the loading line show before the island is built
      if (level) { store.set({ skipped, selected: row.id }); this.begin(level); if (notice) this.toast({ title: "Level skipped", text: notice, kind: "warn" }); return; }
    }
    store.set({ phase: "menu", skipped, notice: "No level could be loaded. Check your connection, then reload the levels." });
  }

  private begin(level: Level) {
    this.clearRound();
    if (this.level !== level) { this.world.dispose(); this.menuTheme = ""; this.level = level; this.world = new World(level, coinSpots(level)); this.scene.add(this.world.group); this.mapBase = null; }
    const { land } = this.world; this.difficulty = level.difficulty;
    this.world.hushed = false; for (const id of this.world.fires.keys()) this.world.light(id, false, true);
    this.coins = coinSpots(level).map((c) => ({ x: c.x, z: c.z, y: Math.max(0, land.height(c.x, c.z)) + 0.85, taken: false, pull: 0 }));
    this.coinMesh = new THREE.InstancedMesh(props.coin(), matte, this.coins.length); this.coinMesh.frustumCulled = false; this.coinMesh.castShadow = true; this.actors.add(this.coinMesh);
    for (const b of level.beacons) this.guard(b.guards, b, `beacon:${b.id}`);
    for (const c of level.camps) this.guard(c.guards, c, `camp:${c.id}`);
    for (const c of level.chests) {
      const g = new THREE.Group(), lid = new THREE.Mesh(props.lid(), matte), box = new THREE.Mesh(props.chest(), matte);
      box.castShadow = lid.castShadow = true; lid.position.set(0, 0.6, -0.38); g.add(box, lid); g.position.set(c.x, land.height(c.x, c.z), c.z); g.rotation.y = Math.atan2(level.spawn.x - c.x, level.spawn.z - c.z); this.actors.add(g);
      this.chests.push({ ...c, open: false, lid });
    }
    for (const p of level.people) {
      const fig = makePerson(p.look), y = land.height(p.x, p.z), gem = new THREE.Mesh(props.gem(), matte); fig.root.position.set(p.x, y, p.z); gem.visible = !!p.errand; this.actors.add(fig.root, gem);
      this.people.push({ data: p, fig, y, gem, state: p.errand ? "open" : "none", got: 0, clock: 0, things: [] });
    }
    Object.assign(this.hero, { x: level.spawn.x, z: level.spawn.z, y: land.height(level.spawn.x, level.spawn.z), safe: false, alive: true });
    this.actors.add(this.fig.root); this.fig.root.visible = true; this.parcel.visible = false;
    this.hp = level.hearts; this.speed = WALK_SPEED; this.left = level.daylight; this.part = 1; this.invul = 2; this.vx = this.vz = 0; this.bossState = "asleep"; this.lit.clear(); this.ending = 0; this.roamAt = 16; this.warned = 0; this.hintStep = 0; this.time = 0;
    this.stats = { coins: 0, tasks: 0, score: 0 }; this.roll = { t: 0, wait: 0, x: 0, z: 1 }; this.swing = { t: 1, len: 0.3, wait: 0, side: 1, struck: true };
    const first = this.nearestBeacon(); this.face = this.camYaw = first ? Math.atan2(first.x - this.hero.x, first.z - this.hero.z) : 0; this.pitch = 0.44; this.camAt.set(0, -999, 0);
    this.freshBudget(); this.input.reset(); this.input.take("attack"); this.input.take("roll"); (document.activeElement as HTMLElement | null)?.blur?.();
    store.set({ phase: "play", levelName: level.name, maxHearts: level.hearts, hearts: this.hp, coins: 0, tasks: 0, score: 0, coinsTotal: this.coins.length, tasksTotal: taskCount(level), weapons: ["staff"], toast: null, boss: null, clock: null, prompt: "", talk: null, result: null, hint: "", seconds: level.daylight, dayPart: 1 });
    this.hold("staff", true); this.sound.playing = true; this.sound.tension = 0; this.open = true; arcade.start(); this.report();
    this.toast({ title: level.name, text: "Follow the violet beams to the cold beacons.", kind: "info" });
  }
  private guard(list: { type: EnemyKind; count: number }[], at: Spot, group: string) {
    let k = 0; const n = list.reduce((s, g) => s + g.count, 0);
    for (const g of list) for (let i = 0; i < g.count; i++, k++) { const a = (k / n) * 6.283 + 0.7, r = 3.4; this.call(g.type, at.x + Math.cos(a) * r, at.z + Math.sin(a) * r, group, at); }
  }
  call(kind: EnemyKind, x: number, z: number, group: string, home: Spot = { x, z }) { if (!this.world.land.walkable(x, z)) { x = home.x; z = home.z; } this.spawn(kind, x, z, group, home); }
  private spawn(kind: Kind, x: number, z: number, group: string, home: Spot, hp?: number) {
    const e = new Enemy(kind, x, z, group, { x: home.x, z: home.z }, this.level?.theme ?? "heather", this.difficulty, hp); this.foes.push(e); this.actors.add(e.root); return e;
  }
  private clearRound() {
    this.foes.forEach((e) => e.dispose()); this.people.forEach((p) => p.fig.mat.dispose()); this.coinMesh?.dispose(); this.coinMesh = null;
    this.foes = []; this.people = []; this.coins = []; this.chests = []; this.drops = []; this.shots = []; this.waves = []; this.gates = [];
    this.actors.clear(); this.fx.clear(); this.slash.visible = false; this.use = null; this.jolt = 0;
  }
  private finish() { if (this.open) { this.open = false; arcade.end(); } }
  restart() { void this.start(store.get().selected); }
  toMenu() {
    this.finish(); this.token++; this.sound.playing = false; store.set({ phase: "menu", talk: null, toast: null, result: null, boss: null, notice: "" });
    this.setMenu(store.get().levels.find((l) => l.id === store.get().selected)?.theme ?? "heather");
  }
  pause() { if (store.get().phase === "play" && !this.ending) { this.input.reset(); this.sound.playing = false; store.set({ phase: "paused" }); } }
  resume() { if (store.get().phase === "paused") { this.sound.unlock(); this.input.reset(); this.sound.playing = true; store.set({ phase: "play" }); } }
  toggleMute() { this.sound.unlock(); const m = !store.get().muted; store.setMuted(m); this.sound.setMuted(m); }

  private act(a: Action) {
    const { phase } = store.get();
    if (a === "mute") this.toggleMute();
    else if (a === "pause") { if (phase === "play") this.pause(); else if (phase === "paused") this.resume(); else if (phase === "talk") this.answer(false); }
    else if (a === "restart" && (phase === "paused" || phase === "end")) this.restart();
    else if (a === "use") { if (phase === "play" && !this.ending) this.use?.run(); else if (phase === "talk") this.answer(true); }
    else if (a === "swap" && phase === "play") { const { weapons, weapon } = store.get(); this.hold(weapons[(weapons.indexOf(weapon) + 1) % weapons.length]); }
  }
  hold(w: WeaponId, quiet = false) {
    if (!quiet && store.get().weapon === w) return;
    for (const id of Object.keys(this.weapons) as WeaponId[]) this.weapons[id].visible = id === w;
    store.set({ weapon: w }); if (!quiet) this.sound.play("tap");
  }
  private toast(t: Omit<Toast, "id">) { this.toastAt = this.time + (t.kind === "task" ? 3.6 : 3.2); store.set({ toast: { ...t, id: ++this.toastId } }); }
  shake(n: number) { if (!calmMotion()) this.jolt = Math.max(this.jolt, n); }

  // ---------- rewards ----------
  private task(title: string, text: string, points: number) {
    this.stats.tasks++; this.stats.score += points; arcade.task(); this.sound.play("task"); this.toast({ title, text, kind: "task" });
    this.fx.burst(this.hero.x, this.hero.y + 1.6, this.hero.z, "#ffd84a", 26, 7, { life: 1 }); this.report();
  }
  private give(item: ItemId, note = true) {
    if (item === "blade" || item === "sling" || item === "maul") {
      const { weapons } = store.get();
      if (weapons.includes(item)) { this.left += 20; if (note) this.toast({ title: "Spare parts", text: `You have the ${ITEMS[item].title} already: 20 more seconds of daylight.`, kind: "item" }); return; }
      store.set({ weapons: [...weapons, item] }); this.hold(item, true);
    } else if (item === "charm") { const max = Math.min(10, store.get().maxHearts + 1); store.set({ maxHearts: max }); this.hp = max; }
    else if (item === "pie") this.hp = Math.min(store.get().maxHearts, this.hp + 3);
    else if (item === "boots") this.speed = WALK_SPEED * 1.2; else this.left += 30;
    if (note) this.toast({ ...ITEMS[item], kind: "item" });
  }
  private complete(n: Npc) {
    const e = n.data.errand as Errand; n.state = "done"; n.clock = 0; n.gem.visible = false; this.left += e.bonus; if (e.type === "deliver") this.parcel.visible = false; this.clearGates();
    if (e.reward) this.give(e.reward, false);
    this.task(`Errand done: ${e.title}`, e.reward ? `You got: ${ITEMS[e.reward].title}. ${ITEMS[e.reward].text}` : `${e.bonus} more seconds of daylight.`, SCORE.errand);
  }
  private busyErrands() { return this.people.filter((p) => p.state === "active"); }
  private ready(n: Npc) { const e = n.data.errand; return !!e && n.state === "active" && ((e.type === "gather" && n.got >= e.spots.length) || (e.type === "hunt" && !this.count(`camp:${e.camp}`))); }
  private count(group: string) { let n = 0; for (const f of this.foes) if (f.group === group && !f.dead) n++; return n; }

  private talkTo(n: Npc) {
    const e = n.data.errand, name = n.data.name; this.sound.play("talk"); n.fig.root.rotation.y = Math.atan2(this.hero.x - n.data.x, this.hero.z - n.data.z);
    const parcelFrom = this.people.find((p) => p.state === "active" && p.data.errand?.type === "deliver" && p.data.errand.to === n.data.id);
    const say = (text: string, accept?: string, run: (() => void) | null = null, decline = "Close") => { this.answerRun = run; this.input.reset(); store.set({ phase: "talk", talk: { name, text, accept, decline } }); };
    if (parcelFrom) { const d = parcelFrom.data.errand as Errand; this.complete(parcelFrom); say(d.thanks); return; }
    if (!e || n.state === "none" || n.state === "done") { say(n.state === "done" && e ? e.thanks : n.data.greeting); return; }
    if (this.ready(n)) { this.complete(n); say(e.thanks); return; }
    if (n.state === "active") { say(e.type === "gather" ? `${e.title}: ${n.got} of ${e.spots.length} so far. The teal markers show the rest.` : e.type === "hunt" ? `${e.title}: the teal marker shows the camp.` : `${e.title}: hurry, the clock is running!`); return; }
    if (this.busyErrands().length >= 2) { say("You already carry two errands. Finish one, then come back to me."); return; }
    const timed = e.type === "race" || e.type === "deliver";
    if (timed && this.busyErrands().some((p) => p.clock > 0)) { say("You are racing a clock already. Come back when it stops."); return; }
    say(e.ask, "Accept errand", () => this.accept(n), "Not now");
  }
  private answerRun: (() => void) | null = null;
  answer(yes: boolean) {
    if (store.get().phase !== "talk") return;
    const run = this.answerRun; this.answerRun = null; this.sound.play("tap"); this.input.reset(); store.set({ phase: "play", talk: null }); (document.activeElement as HTMLElement | null)?.blur?.(); if (yes) run?.();
  }
  private accept(n: Npc) {
    const e = n.data.errand as Errand, { land } = this.world; n.state = "active"; n.got = 0;
    if (e.type === "gather") n.things = e.spots.map((s) => { const g = new THREE.Group(), m = new THREE.Mesh(goodsGeo(e.item), matte); m.scale.setScalar(1.35); m.castShadow = true; g.add(m); const y = land.height(s.x, s.z); g.position.set(s.x, y, s.z); this.actors.add(g); return { x: s.x, y, z: s.z, mesh: g, taken: false }; });
    else if (e.type === "race") {
      n.clock = e.seconds; this.gates = e.gates.map((s, i) => { const m = new THREE.Mesh(props.gate(), matte), from = e.gates[i - 1] ?? n.data; m.position.set(s.x, land.height(s.x, s.z), s.z); m.rotation.y = Math.atan2(s.x - from.x, s.z - from.z); m.castShadow = true; this.actors.add(m); return m; });
    } else if (e.type === "deliver") { n.clock = e.seconds; this.parcel.visible = true; }
    else if (this.ready(n)) { this.complete(n); return; }
    this.toast({ title: e.title, text: "Follow the teal markers.", kind: "info" });
  }
  private clearGates() { this.gates.forEach((g) => g.removeFromParent()); this.gates = []; }

  // ---------- Arena, used by the enemies ----------
  hurt(x: number, z: number) {
    if (this.hero.safe || this.invul > 0 || this.ending || !this.hero.alive) return;
    this.hp--; this.invul = 1.15; this.stopFor = 0.06; this.shake(0.4); this.sound.play("hurt"); this.fx.burst(this.hero.x, this.hero.y + 1.2, this.hero.z, "#ff5a5a", 12, 6);
    const d = Math.hypot(this.hero.x - x, this.hero.z - z) || 1; this.vx = ((this.hero.x - x) / d) * 13; this.vz = ((this.hero.z - z) / d) * 13;
    store.set({ hearts: Math.max(0, this.hp), hurtAt: ++this.toastId });
    if (this.hp <= 0) this.over(false, "Your flame went out.");
  }
  private orbGeo = once("orb", () => bake([[new THREE.IcosahedronGeometry(0.34), "#ffffff"]])); private sparkGeo = once("spark", () => bake([[new THREE.OctahedronGeometry(0.26), "#ffffff", [0, 0, 0], [0, 0, 0], [0.7, 0.7, 1.8]]]));
  orb(x: number, y: number, z: number, dx: number, dz: number, speed: number) { this.shoot(x, y, z, dx * speed, dz * speed, false, 3.2); }
  private shoot(x: number, y: number, z: number, vx: number, vz: number, mine: boolean, life: number) { const mesh = new THREE.Mesh(mine ? this.sparkGeo : this.orbGeo, glowing(mine ? "#ffb02e" : "#e85ad0")); mesh.rotation.y = Math.atan2(vx, vz); mesh.position.set(x, y, z); this.actors.add(mesh); this.shots.push({ x, y, z, vx, vz, life, mine, mesh }); }
  wave(x: number, z: number, reach: number, speed: number) { this.waves.push({ x, z, r: 0.5, reach, speed, hit: false }); this.fx.ring(x, this.world.land.height(x, z), z, "#ff8a3c", 0.5, reach, reach / speed); this.fx.burst(x, this.world.land.height(x, z) + 0.3, z, "#d8c0a8", 22, 9); }

  private over(won: boolean, reason: string) {
    if (this.ending) return;
    this.ending = won ? 3.4 : 1.7; this.endWon = won; this.endReason = reason; this.use = null; store.set({ prompt: "", clock: null });
    if (won) { this.stats.score += Math.ceil(this.left) * SCORE.second + this.hp * SCORE.heart; } else { this.hero.alive = false; this.sound.playing = false; this.sound.play("lose"); this.fx.burst(this.hero.x, this.hero.y + 2.4, this.hero.z, "#8a7f9c", 14, 3, { float: true, life: 1.4 }); }
  }
  private endReason = "";
  private showEnd() {
    this.finish(); this.sound.playing = false; const s = store.get(), id = this.level?.id ?? "", isBest = store.saveBest(id, this.stats.score);
    const at = s.levels.findIndex((l) => l.id === id), next = s.levels.slice(at + 1).find((l) => !s.skipped.includes(l.id));
    store.set({ phase: "end", boss: null, toast: null, prompt: "", hint: "", result: { won: this.endWon, reason: this.endReason, score: this.stats.score, best: store.get().best[id] ?? this.stats.score, isBest, coins: this.stats.coins, coinsTotal: this.coins.length, tasks: this.stats.tasks, tasksTotal: s.tasksTotal, nextId: this.endWon && next ? next.id : null } });
  }

  // ---------- one step of play ----------
  update(dt: number) {
    if (this.stopFor > 0) { this.stopFor -= dt; dt *= 0.12; }
    this.time += dt;
    const h = this.hero, { land } = this.world, level = this.level as Level;
    this.busy = this.foes.reduce((n, f) => n + (f.attacking && f.kind !== "warden" ? 1 : 0), 0);
    if (this.ending) { this.ending -= dt; if (this.ending <= 0) { this.showEnd(); return; } }
    else if (this.bossState !== "beaten") {
      this.left -= dt;
      for (const [at, n] of [[60, 1], [20, 2]] as const) if (this.left < at && this.warned < n) { this.warned = n; this.sound.play("warn"); this.toast({ title: `${at} seconds of daylight left`, text: "Light a beacon to push the night back.", kind: "warn" }); } 
      if (this.left > 75) this.warned = 0;
      if (this.left <= 0) { this.left = 0; this.over(false, "Night fell before the great hearth was lit."); }
    }
    this.part += (Math.min(1, this.left / level.daylight) - this.part) * Math.min(1, dt * 0.9);

    this.moveHero(dt); this.fight(dt);
    for (const f of this.foes) { const far = Math.hypot(f.x - h.x, f.z - h.z); f.root.visible = far < 95; if (far < 60 || f.kind === "warden") f.update(dt, this); }
    // Bodies push each other apart so a pack never becomes one blob.
    for (let i = 0; i < this.foes.length; i++) for (let j = i + 1; j < this.foes.length; j++) { const a = this.foes[i], b = this.foes[j], dx = b.x - a.x, dz = b.z - a.z, m = a.r + b.r, d2 = dx * dx + dz * dz; if (d2 < m * m && d2 > 0.0001) { const d = Math.sqrt(d2), k = ((m - d) / d) * 0.25; a.x -= dx * k; a.z -= dz * k; b.x += dx * k; b.z += dz * k; } }
    for (const f of this.foes) if (f.dead) { this.fell(f); if (this.bossState === "beaten") break; }
    if (this.foes.some((f) => f.dead)) this.foes = this.foes.filter((f) => !f.dead);
    this.flyShots(dt); this.collect(dt); this.errands(dt); this.roamers(dt); this.fx.update(dt);
    this.findUse(); this.report();
    if (this.toastAt && this.time > this.toastAt) { this.toastAt = 0; store.set({ toast: null }); }
    const threat = this.foes.some((f) => f.awake && Math.hypot(f.x - h.x, f.z - h.z) < 18); this.sound.tension += ((threat ? 1 : 0) - this.sound.tension) * Math.min(1, dt * 2);
    h.y = Math.max(-0.35, land.height(h.x, h.z));
  }

  private moveHero(dt: number) {
    const h = this.hero, look = this.input.takeLook(dt), m = h.alive ? this.input.move() : { x: 0, y: 0 };
    if (look.x || look.y) this.lookedAt = this.time;
    this.camYaw -= look.x; this.pitch = Math.min(1.05, Math.max(0.16, this.pitch + look.y));
    const fx = Math.sin(this.camYaw), fz = Math.cos(this.camYaw), wx = fx * m.y - fz * m.x, wz = fz * m.y + fx * m.x, mag = Math.hypot(wx, wz);
    this.roll.wait -= dt; this.invul -= dt;
    if (h.alive && this.input.take("roll") && this.roll.wait <= 0) { const a = mag > 0.1 ? Math.atan2(wx, wz) : this.face; this.roll = { t: 0.34, wait: 0.8, x: Math.sin(a), z: Math.cos(a) }; this.face = a; this.sound.play("roll"); this.fx.burst(h.x, h.y + 0.2, h.z, "#e6d8c0", 6, 3); if (this.hintStep === 2) this.hintStep = 3; }
    const rolling = this.roll.t > 0; h.safe = rolling;
    if (rolling) { this.roll.t -= dt; this.vx = this.roll.x * 17; this.vz = this.roll.z * 17; if (this.roll.t <= 0) { this.vx *= 0.4; this.vz *= 0.4; } }
    else {
      const wade = h.y < 0.1 ? 0.72 : 1, sp = this.speed * wade * (this.swing.t < 0.7 && store.get().weapon !== "sling" ? 0.6 : 1), k = Math.min(1, dt * (this.invul > 0.95 ? 4 : 13));
      this.vx += (wx * sp - this.vx) * k; this.vz += (wz * sp - this.vz) * k;
      if (mag > 0.1 && this.swing.t >= 1) { let d = Math.atan2(wx, wz) - this.face; d = Math.atan2(Math.sin(d), Math.cos(d)); this.face += d * Math.min(1, dt * 14); }
      if (mag > 0.2 && this.time - this.lookedAt > 1.2) this.camYaw += Math.sin(Math.atan2(wx, wz) - this.camYaw) * dt * 1.25 * mag;
      if (mag > 0.5 && this.hintStep === 0 && this.time > 1.5) this.hintStep = 1;
    }
    const p = this.world.slide(h.x, h.z, h.x + this.vx * dt, h.z + this.vz * dt, 0.42);
    for (const n of this.people) { const dx = p.x - n.data.x, dz = p.z - n.data.z, d = Math.hypot(dx, dz); if (d < 0.9 && d > 0.01) { p.x = n.data.x + (dx / d) * 0.9; p.z = n.data.z + (dz / d) * 0.9; } }
    h.x = p.x; h.z = p.z;
  }

  private aim(reach: number, arc: number) {
    let best: Enemy | null = null, bs = 1e9; const h = this.hero;
    for (const f of this.foes) { const dx = f.x - h.x, dz = f.z - h.z, d = Math.hypot(dx, dz) - f.r; if (d > reach) continue; const a = Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - this.face), Math.cos(Math.atan2(dx, dz) - this.face))); const s = d + a * (arc < 1 ? 5 : 1.4); if (s < bs) { bs = s; best = f; } }
    return best;
  }
  private fight(dt: number) {
    const h = this.hero, id = store.get().weapon, w = WEAPONS[id], s = this.swing; s.wait -= dt; s.t = Math.min(1, s.t + dt / s.len);
    if (h.alive && !this.ending && s.wait <= 0 && this.roll.t <= 0 && (this.input.take("attack") || this.input.attackHeld)) {
      const t = this.aim(id === "sling" ? w.reach : w.reach + 1.6, w.arc); if (t) this.face = Math.atan2(t.x - h.x, t.z - h.z);
      this.swing = { t: 0, len: id === "maul" ? 0.5 : 0.28, wait: w.wait, side: -s.side, struck: false };
      if (id === "sling") { this.swing.struck = true; this.sound.play("spark"); this.shoot(h.x + Math.sin(this.face) * 0.7, h.y + 1.15, h.z + Math.cos(this.face) * 0.7, Math.sin(this.face) * 25, Math.cos(this.face) * 25, true, 1); }
      else { this.sound.play(id === "maul" ? "heavy" : "swing"); if (t && Math.hypot(t.x - h.x, t.z - h.z) > w.reach * 0.7) { this.vx += Math.sin(this.face) * 7; this.vz += Math.cos(this.face) * 7; } }
      if (this.hintStep === 1) this.hintStep = 2;
    }
    if (!this.swing.struck && this.swing.t > (id === "maul" ? 0.5 : 0.22)) {
      this.swing.struck = true; let hit = false;
      for (const f of this.foes) { const dx = f.x - h.x, dz = f.z - h.z, d = Math.hypot(dx, dz); if (d - f.r > w.reach) continue; const a = Math.atan2(Math.sin(Math.atan2(dx, dz) - this.face), Math.cos(Math.atan2(dx, dz) - this.face)); if (Math.abs(a) < w.arc || d < f.r + 0.6) { this.strike(f, w.dmg, w.push); hit = true; } }
      if (id === "maul") { const x = h.x + Math.sin(this.face), z = h.z + Math.cos(this.face); this.fx.ring(x, h.y, z, "#ffb347", 0.6, w.reach, 0.3); this.fx.burst(x, h.y + 0.2, z, "#d8c0a8", 10, 5); this.shake(0.22); }
      if (hit) { this.stopFor = id === "maul" ? 0.08 : 0.045; this.shake(0.12); }
    }
  }
  private strike(f: Enemy, dmg: number, push: number) { f.hit(dmg, this.hero.x, this.hero.z, push); this.sound.play("hit"); this.fx.burst(f.x, f.y + f.height * 0.5, f.z, "#fff0c0", 7, 6, { life: 0.35 }); for (const o of this.foes) if (o.group === f.group) o.awake = true; }

  private fell(f: Enemy) {
    this.stats.score += f.score; this.sound.play("pop"); this.fx.burst(f.x, f.y + 0.8, f.z, "#8a5ac8", 18, 6, { life: 0.8 }); this.fx.burst(f.x, f.y + 0.8, f.z, "#ffd84a", 6, 4, { float: true, life: 0.9 }); f.dispose();
    if (f.kind === "warden") {
      this.bossState = "beaten"; this.world.light("hearth", true); for (const o of this.foes) if (o !== f && !o.dead) { this.fx.burst(o.x, o.y + 0.6, o.z, "#8a5ac8", 8, 4, { float: true }); o.dispose(); o.dead = true; }
      this.foes = []; this.left = Math.max(this.left, 1); this.sound.play("win"); this.sound.play("light"); this.shake(0.7); this.fx.burst(f.x, f.y + 2, f.z, "#ffb347", 60, 12, { life: 1.4, size: 1.6 }); store.set({ boss: null });
      this.task("The great hearth burns again", `${f.score ? (this.level?.hearth.warden ?? "The warden") : ""} is beaten and the island is safe.`, 0); this.over(true, "The great hearth burns and the night has gone."); return;
    }
    if (Math.random() < (this.hp < store.get().maxHearts ? 0.42 : 0.08)) { const mesh = new THREE.Mesh(props.ember(), matte); this.actors.add(mesh); this.drops.push({ x: f.x, z: f.z, y: Math.max(0, this.world.land.height(f.x, f.z)) + 0.7, mesh, life: 16 }); }
    const b = this.level?.beacons.find((q) => `beacon:${q.id}` === f.group); if (b && !this.count(f.group)) this.toast({ title: `${b.name} is free`, text: "Go to the tower and light it.", kind: "info" });
  }
  private flyShots(dt: number) {
    const h = this.hero;
    this.shots = this.shots.filter((s) => {
      s.x += s.vx * dt; s.z += s.vz * dt; s.life -= dt; const g = this.world.land.height(s.x, s.z); let gone = s.life <= 0;
      if (s.mine || s.y < g + 0.9) s.y += (Math.max(g + 1.1, s.mine ? -9 : g + 1.1) - s.y) * Math.min(1, dt * 7);
      if (g > s.y + 0.4) gone = true;
      if (s.mine) { for (const f of this.foes) if (!f.dead && Math.hypot(f.x - s.x, f.z - s.z) < f.r + 0.5) { this.strike(f, WEAPONS.sling.dmg, WEAPONS.sling.push); gone = true; break; } }
      else if (Math.hypot(h.x - s.x, h.z - s.z) < 0.75 && !h.safe) { this.hurt(s.x - s.vx, s.z - s.vz); gone = true; }
      s.mesh.position.set(s.x, s.y, s.z); if (!s.mine) s.mesh.rotation.x += dt * 6;
      if (gone) { s.mesh.removeFromParent(); this.fx.burst(s.x, s.y, s.z, s.mine ? "#ffb02e" : "#e85ad0", 5, 3, { life: 0.3 }); }
      return !gone;
    });
    this.waves = this.waves.filter((w) => { w.r += w.speed * dt; if (!w.hit && Math.abs(Math.hypot(h.x - w.x, h.z - w.z) - w.r) < 0.75) { if (!h.safe) this.hurt(w.x, w.z); w.hit = true; } return w.r < w.reach; });
  }
  private collect(dt: number) {
    const h = this.hero, canTake = h.alive;
    for (const c of this.coins) if (!c.taken) {
      const d = Math.hypot(c.x - h.x, c.z - h.z);
      if (canTake && (d < COIN_REACH || c.pull)) { c.pull = Math.min(1, c.pull + dt * 5); const k = Math.min(1, dt * (6 + c.pull * 16)); c.x += (h.x - c.x) * k; c.z += (h.z - c.z) * k; c.y += (h.y + 1 - c.y) * k; }
      if (canTake && d < 0.8) { c.taken = true; this.stats.coins++; this.stats.score += SCORE.coin; arcade.coin(); this.sound.play("coin"); this.fx.burst(c.x, c.y, c.z, "#ffd84a", 9, 4, { life: 0.5, size: 0.8 }); }
    }
    for (const c of this.chests) if (!c.open && canTake && Math.hypot(c.x - h.x, c.z - h.z) < 2.1) { c.open = true; this.sound.play("chest"); this.fx.burst(c.x, h.y + 1, c.z, "#ffd84a", 18, 5, { life: 0.9 }); this.give(c.item); }
    this.drops = this.drops.filter((d) => { d.life -= dt; const near = Math.hypot(d.x - h.x, d.z - h.z), got = canTake && near < 1.3 && this.hp < store.get().maxHearts; if (got) { this.hp++; this.sound.play("pick"); this.fx.burst(d.x, d.y, d.z, "#ff5a5a", 8, 4); } if (got || d.life <= 0) { d.mesh.removeFromParent(); return false; } d.mesh.position.set(d.x, d.y + Math.sin(this.time * 4) * 0.12, d.z); d.mesh.rotation.y += dt * 2; d.mesh.visible = d.life > 4 || Math.sin(this.time * 18) > 0; return true; });
  }
  private errands(dt: number) {
    const h = this.hero; if (this.ending) return;
    for (const n of this.people) {
      const e = n.data.errand; if (!e || n.state !== "active") continue;
      if (e.type === "gather") for (const t of n.things) if (!t.taken && Math.hypot(t.x - h.x, t.z - h.z) < 1.7) { t.taken = true; t.mesh.removeFromParent(); n.got++; this.sound.play("pick"); this.fx.burst(t.x, t.y + 0.8, t.z, "#4ad0c0", 12, 4); this.toast({ title: `${n.got} of ${e.spots.length} ${GOODS[e.item]}`, text: n.got === e.spots.length ? `Bring them to ${n.data.name}.` : undefined, kind: "info" }); }
      if (e.type === "hunt" && this.ready(n)) this.complete(n);
      if (e.type === "race" && n.state === "active") {
        const g = e.gates[n.got];
        this.gates.forEach((m, i) => { m.visible = i >= n.got && i <= n.got + 1; m.scale.setScalar(i === n.got ? 1.1 + Math.sin(this.time * 6) * 0.06 : 0.6); });
        if (Math.hypot(g.x - h.x, g.z - h.z) < 2.6) { this.fx.burst(g.x, h.y + 1.4, g.z, "#4ad0c0", 16, 5); this.sound.play("gate"); if (++n.got === e.gates.length) { this.complete(n); continue; } }
      }
      if (n.clock > 0) { n.clock -= dt; if (n.clock <= 0) { n.clock = 0; n.state = "open"; n.got = 0; this.parcel.visible = false; this.clearGates(); this.sound.play("warn"); this.toast({ title: "Out of time", text: `Talk to ${n.data.name} to try again.`, kind: "warn" }); } }
    }
  }
  /** The gloom that wanders the moor. It grows with every lit beacon and as the sun sinks. */
  private roamers(dt: number) {
    if (this.ending || this.bossState !== "asleep") return;
    const h = this.hero, tier = this.lit.size + (1 - Math.min(1, this.left / (this.level?.daylight ?? 1))) * 2.5 + this.difficulty * 0.6; this.roamAt -= dt;
    for (const f of this.foes) if (f.group === "roam" && Math.hypot(f.x - h.x, f.z - h.z) > 58) { f.dispose(); f.dead = true; f.score = 0; }
    this.foes = this.foes.filter((f) => !(f.dead && f.score === 0));
    if (this.roamAt > 0 || this.count("roam") >= Math.min(5, 1 + Math.floor(tier * 0.55))) return;
    this.roamAt = Math.max(6, 14 - tier * 1.2);
    const calm = [this.level!.spawn, ...this.people.map((p) => p.data)];
    for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283, r = 24 + Math.random() * 8, x = h.x + Math.cos(a) * r, z = h.z + Math.sin(a) * r; if (!this.world.land.walkable(x, z) || calm.some((c) => Math.hypot(c.x - x, c.z - z) < 13)) continue; const roll = Math.random() * tier; this.call(roll > 3 ? "thornback" : roll > 1.7 ? "mothling" : "murk", x, z, "roam"); return; }
  }

  private nearestBeacon() { let best = null, bd = 1e9; for (const b of this.level?.beacons ?? []) if (!this.lit.has(b.id)) { const d = Math.hypot(b.x - this.hero.x, b.z - this.hero.z); if (d < bd) { bd = d; best = b; } } return best; }
  private findUse() {
    this.use = null; if (this.ending || !this.level) { store.set({ prompt: "" }); return; }
    const h = this.hero, near = (p: Spot, r: number) => Math.hypot(p.x - h.x, p.z - h.z) < r;
    const n = this.people.filter((p) => near(p.data, 3.4)).sort((a, b) => Math.hypot(a.data.x - h.x, a.data.z - h.z) - Math.hypot(b.data.x - h.x, b.data.z - h.z))[0]; let label = "";
    if (n) this.use = { label: `Talk to ${n.data.name}`, run: () => this.talkTo(n) };
    const b = this.level.beacons.find((q) => !this.lit.has(q.id) && near(q, 4.6));
    if (b) { const left = this.count(`beacon:${b.id}`); if (left) label = left === 1 ? "1 guard left at this beacon" : `${left} guards left at this beacon`; else this.use = { label: "Light the beacon", run: () => this.ignite(b) }; }
    if (this.bossState === "asleep" && near(this.level.hearth, 8)) { if (this.lit.size === this.level.beacons.length) this.use = { label: "Wake the warden", run: () => this.wake() }; else label = "Light every beacon to wake the hearth"; }
    store.set({ prompt: this.use ? this.use.label : label ? `!${label}` : "" });
  }
  private ignite(b: Level["beacons"][number]) {
    if (this.lit.has(b.id) || this.count(`beacon:${b.id}`)) return;
    this.lit.add(b.id); this.world.light(`beacon:${b.id}`, true); this.left += b.bonus; this.hp = Math.min(store.get().maxHearts, this.hp + 2); this.sound.play("light"); this.shake(0.3);
    const y = this.world.land.height(b.x, b.z) + 5; this.fx.burst(b.x, y, b.z, "#ffb347", 40, 9, { life: 1.2, size: 1.4 }); this.fx.ring(b.x, this.hero.y, b.z, "#ffb347", 1.5, 16, 0.9);
    const left = (this.level?.beacons.length ?? 0) - this.lit.size;
    this.task(`${b.name} is lit`, left ? `${b.bonus} more seconds of daylight. ${left} ${left === 1 ? "beacon" : "beacons"} to go.` : `Now wake the warden at ${this.level?.hearth.name}. Beating it ends the round, so finish your errands first.`, SCORE.beacon);
  }
  private wake() {
    const l = this.level as Level, h = l.hearth, dx = this.hero.x - h.x, dz = this.hero.z - h.z, d = Math.hypot(dx, dz) || 1; this.bossState = "awake"; this.world.hushed = true; this.use = null; this.sound.play("wake"); this.shake(0.6);
    for (const f of this.foes) if (f.group === "roam") { f.dispose(); f.dead = true; f.score = 0; } this.foes = this.foes.filter((f) => !f.dead);
    let at = { x: h.x - (dx / d) * 8, z: h.z - (dz / d) * 8 }; if (!this.world.land.walkable(at.x, at.z)) at = { x: h.x + (dz / d) * 8, z: h.z - (dx / d) * 8 };
    const e = this.spawn("warden", at.x, at.z, "boss", h, h.health); e.awake = true; this.left = Math.max(this.left, 60); this.invul = 1.5;
    this.fx.burst(at.x, this.world.land.height(at.x, at.z) + 1, at.z, "#d8c0a8", 40, 9, { life: 1.1, size: 1.5 }); this.toast({ title: `${h.warden} wakes`, text: "Roll through the shock rings, then strike.", kind: "warn" });
  }

  // ---------- what the interface shows ----------
  private report() {
    const l = this.level; if (!l) return; const goals: GoalLine[] = [], total = l.beacons.length, boss = this.foes.find((f) => f.kind === "warden");
    goals.push({ key: "main", main: true, text: this.bossState === "awake" ? `Beat ${l.hearth.warden.replace(/^The /, "the ")}` : this.lit.size < total ? `Light the beacons: ${this.lit.size} of ${total}` : this.bossState === "beaten" ? "The island is safe" : `Wake the warden at ${l.hearth.name}` });
    let clock: { label: string; seconds: number } | null = null;
    for (const n of this.busyErrands()) {
      const e = n.data.errand as Errand; let text = e.title;
      if (e.type === "gather") text = n.got >= e.spots.length ? `Bring the ${GOODS[e.item]} to ${n.data.name}` : `${e.title}: ${n.got} of ${e.spots.length}`;
      else if (e.type === "hunt") text = `${e.title}: ${this.count(`camp:${e.camp}`)} left`;
      else if (e.type === "race") text = `${e.title}: ${n.got} of ${e.gates.length}`; else text = `Bring the parcel to ${this.people.find((p) => p.data.id === e.to)?.data.name}`;
      if (n.clock > 0) clock = { label: e.type === "race" ? "Stone run" : "Delivery", seconds: Math.ceil(n.clock) };
      goals.push({ key: n.data.id, text });
    }
    const t = store.get().touch, hint = this.ending ? "" : this.hintStep === 0 ? (t ? "Drag on the left side to move" : "Move with WASD or the arrow keys") : this.hintStep === 1 ? (t ? "Tap the sword button to strike" : "Press Space or click to strike") : this.hintStep === 2 ? (t ? "Tap the roll button to dodge" : "Press Shift to roll through attacks") : this.hintStep === 3 && this.time < 45 ? (t ? "Drag on the right side to look around" : "Drag the mouse to look around") : "";
    store.set({ hearts: Math.max(0, this.hp), coins: this.stats.coins, tasks: this.stats.tasks, score: this.stats.score, seconds: Math.ceil(this.left), dayPart: Math.round(Math.min(1, this.left / l.daylight) * 100) / 100, goals, clock, hint, boss: boss ? { name: l.hearth.warden, part: Math.max(0, Math.round((boss.hp / boss.maxHp) * 100) / 100) } : null });
  }
  marks(): Mark[] {
    const l = this.level, out: Mark[] = [], { land } = this.world; if (!l) return out;
    const add = (p: Spot, kind: Mark["kind"], up: number) => out.push({ x: p.x, z: p.z, y: land.height(p.x, p.z) + up, kind });
    const b = this.nearestBeacon(); if (b) add(b, "beacon", 7.5); else if (this.bossState === "asleep") add(l.hearth, "hearth", 6);
    for (const n of this.busyErrands()) {
      const e = n.data.errand as Errand;
      if (this.ready(n)) add(n.data, "errand", 3.2); else if (e.type === "gather") { const t = n.things.filter((q) => !q.taken).sort((p, q) => Math.hypot(p.x - this.hero.x, p.z - this.hero.z) - Math.hypot(q.x - this.hero.x, q.z - this.hero.z))[0]; if (t) add(t, "errand", 1.8); }
      else if (e.type === "hunt") { const c = l.camps.find((q) => q.id === e.camp); if (c) add(c, "errand", 3); } else if (e.type === "race") add(e.gates[n.got], "errand", 3.2); else { const p = this.people.find((q) => q.data.id === e.to); if (p) add(p.data, "errand", 3.2); }
    }
    return out;
  }
  private drawMarks() {
    const el = this.markersEl; if (!el) return; const list = store.get().phase === "play" ? this.marks() : [], w = this.canvas.clientWidth, hgt = this.canvas.clientHeight, v = new THREE.Vector3(), touch = store.get().touch;
    // Panels a marker must not hide under. The messages in the middle count only while there is one.
    const panels = list.length ? [...el.parentElement!.querySelectorAll(".status, .corner, .middle > :not(.toasts), .toast")].map((p) => p.getBoundingClientRect()) : [];
    const sideways = w >= 480 && hgt <= 480, narrow = w < 700 && !sideways; // as in styles.css
    while (el.children.length < list.length) { const d = document.createElement("div"); d.className = "mark"; d.append(document.createElement("i"), document.createElement("span")); el.append(d); }
    [...el.children].forEach((node, i) => {
      const d = node as HTMLElement, m = list[i], far = m ? Math.hypot(m.x - this.hero.x, m.z - this.hero.z) : 0; if (!m || far < 7) { d.style.display = "none"; return; }
      v.set(m.x, m.y, m.z).project(this.camera); let x = v.x, y = v.y; const behind = v.z > 1;
      if (behind) { x = -x; y = -1; }
      // Keep the marker in the free middle of the screen, clear of the counters and buttons.
      const padX = 44 / w, top = 1 - (narrow ? 420 : 190) / hgt, low = -1 + (narrow ? 460 : touch ? 350 : 260) / hgt; if (behind) x = x > 0 ? 1 : -1; x = Math.max(-1 + padX * 2, Math.min(1 - padX * 2, x)); y = Math.max(Math.min(low, top), Math.min(top, y));
      // The gem and its distance take 26 px to each side, 7 px up and 48 px down. Under a panel, the marker moves 8 px below it.
      const px = ((x + 1) / 2) * w; let py = ((1 - y) / 2) * hgt; const from = py;
      for (const r of panels) if (px + 26 > r.left && px - 26 < r.right && py + 48 > r.top && py - 7 < r.bottom) py = r.bottom + 15;
      if (py > from && touch && narrow) py = Math.max(from, Math.min(py, hgt - 176 - 56)); // but stays above the thumb controls
      d.style.display = ""; d.dataset.kind = m.kind; d.style.transform = `translate(${px}px, ${py}px)`; const t = `${Math.round(far)} m`; if (d.lastElementChild!.textContent !== t) d.lastElementChild!.textContent = t;
    });
  }
  private drawMap() {
    const el = this.mapEl, l = this.level; if (!el || !l) return; const { land } = this.world, S = 224, k = S / (l.size * 2.24); if (el.width !== S) el.width = el.height = S;
    if (!this.mapBase) {
      const b = (this.mapBase = document.createElement("canvas")); b.width = b.height = 112; const g = b.getContext("2d")!, img = g.createImageData(112, 112), th = this.world.theme, c = new THREE.Color();
      for (let j = 0; j < 112; j++) for (let i = 0; i < 112; i++) { const x = ((i * 2 + 1 - 112) / k), z = ((j * 2 + 1 - 112) / k), h = land.height(x, z); c.set(h < -0.3 ? th.water : h < 1 ? th.sand : land.slope(x, z) > 1.1 ? th.rock[0] : h > 9 ? th.high : th.grass[0]); if (h > 1) c.offsetHSL(0, 0, Math.min(0.12, h * 0.008)); const p = (j * 112 + i) * 4; const s = c.getHex(); img.data[p] = s >> 16; img.data[p + 1] = (s >> 8) & 255; img.data[p + 2] = s & 255; img.data[p + 3] = 255; }
      g.putImageData(img, 0, 0);
    }
    const g = el.getContext("2d")!, at = (p: Spot): [number, number] => [S / 2 + p.x * k, S / 2 + p.z * k]; g.imageSmoothingEnabled = false; g.drawImage(this.mapBase, 0, 0, S, S); g.lineWidth = 3; g.strokeStyle = "#2a1836";
    const dot = (p: Spot, r: number, fill: string, shape: "o" | "d") => { const [x, y] = at(p); g.beginPath(); if (shape === "o") g.arc(x, y, r, 0, 7); else { g.moveTo(x, y - r * 1.3); g.lineTo(x + r, y); g.lineTo(x, y + r * 1.3); g.lineTo(x - r, y); g.closePath(); } g.fillStyle = fill; g.fill(); g.stroke(); };
    for (const p of this.people) if (p.state === "open") dot(p.data, 6, "#2fc4b8", "o");
    dot(l.hearth, 12, this.bossState === "beaten" ? "#ffb347" : "#fff3dc", "o"); for (const b of l.beacons) dot(b, 10, this.lit.has(b.id) ? "#ffb347" : "#7a4ad0", "o");
    for (const m of this.marks()) if (m.kind === "errand") dot(m, 10, "#2fc4b8", "d");
    const [x, y] = at(this.hero); g.save(); g.translate(x, y); g.rotate(Math.PI - this.face); g.beginPath(); g.moveTo(0, -13); g.lineTo(9, 10); g.lineTo(0, 5); g.lineTo(-9, 10); g.closePath(); g.fillStyle = "#fff3dc"; g.fill(); g.stroke(); g.restore();
  }

  // ---------- drawing ----------
  private pose(t: number, moving: number) {
    const f = this.fig, h = this.hero, s = this.swing, w = store.get().weapon, roll = this.roll.t > 0, k = Math.min(1, moving / 5), step = Math.sin(t * 13) * 0.85 * k;
    f.root.position.set(h.x, h.y + (roll ? 0.1 : 0), h.z); f.root.rotation.set(0, this.face, 0); f.body.position.y = Math.abs(Math.cos(t * 13)) * 0.07 * k + Math.sin(t * 2.2) * 0.012; f.body.rotation.set(0.12 * k, 0, 0);
    f.legL.rotation.x = step; f.legR.rotation.x = -step; f.armL.rotation.set(-step * 0.8, 0, 0.12); f.armR.rotation.set(-0.55 + step * 0.3, 0, -0.12); f.hand.rotation.x = -0.35;
    if (s.t < 1) { const e = 1 - (1 - s.t) ** 3; if (w === "maul") { f.armR.rotation.x = s.t < 0.5 ? -2.9 * Math.min(1, s.t * 3) : -0.4; f.body.rotation.x = s.t < 0.5 ? -0.15 : 0.35; } else if (w === "sling") f.armR.rotation.x = -1.5 + (1 - e) * -0.4; else { f.armR.rotation.x = -1.35; f.hand.rotation.x = 1.3; f.body.rotation.y = s.side * (1.25 - e * 2.5); } }
    if (roll) { const p = 1 - this.roll.t / 0.34; f.root.rotation.set(0, this.face, 0); f.body.rotation.x = p * 6.283; f.body.position.y = Math.sin(p * Math.PI) * 0.5; f.legL.rotation.x = f.legR.rotation.x = -1.3; }
    if (!h.alive) { const p = Math.min(1, (1.7 - Math.max(0, this.ending)) * 2.4); f.body.rotation.x = -1.4 * p; f.body.position.y = -0.35 * p; f.legL.rotation.x = f.legR.rotation.x = -0.3; }
    this.flame.visible = h.alive; this.flame.scale.setScalar((0.24 + 0.24 * (store.get().phase === "menu" ? 1 : this.hp / Math.max(1, store.get().maxHearts))) * (1 + Math.sin(t * 12) * 0.1));
    f.mat.emissive.copy(this.none); if (this.invul > 0 && this.time > 2.2 && Math.sin(t * 34) > 0) f.mat.emissive.lerp(this.hot, 0.7);
    const show = s.t < 0.62 && w !== "sling" && w !== "maul"; this.slash.visible = show; if (show) { this.slash.position.set(h.x, h.y + 0.95, h.z); this.slash.rotation.y = this.face; this.slash.scale.set(WEAPONS[w].reach * 1.05 * s.side, 1, WEAPONS[w].reach * 1.05); this.slash.material.opacity = 0.75 * (1 - s.t / 0.62); }
  }
  private place = new THREE.Object3D();
  private dress(t: number) {
    const o = this.place; if (this.coinMesh) { this.coins.forEach((c, i) => { o.position.set(c.x, c.y + (c.taken ? 0 : Math.sin(t * 2.6 + i) * 0.1), c.z); o.rotation.set(0, t * 2.4 + i * 0.5, 0); o.scale.setScalar(c.taken ? 0 : 1); o.updateMatrix(); this.coinMesh!.setMatrixAt(i, o.matrix); }); this.coinMesh.instanceMatrix.needsUpdate = true; }
    for (const n of this.people) { const { fig, data } = n, d = Math.hypot(data.x - this.hero.x, data.z - this.hero.z), yaw = d < 9 ? Math.atan2(this.hero.x - data.x, this.hero.z - data.z) : fig.root.rotation.y; fig.root.rotation.y += Math.atan2(Math.sin(yaw - fig.root.rotation.y), Math.cos(yaw - fig.root.rotation.y)) * 0.1; const b = Math.sin(t * 2 + data.x); fig.body.position.y = b * 0.02; fig.armL.rotation.set(b * 0.08, 0, 0.12); fig.armR.rotation.set(n.state === "open" && d < 14 ? -2.7 + Math.sin(t * 7) * 0.3 : -b * 0.08, 0, -0.12); n.gem.position.set(data.x, n.y + 3.15 * fig.root.scale.y + Math.sin(t * 3) * 0.1, data.z); n.gem.rotation.y = t * 2; n.gem.visible = n.state === "open" || this.ready(n); for (const q of n.things) if (!q.taken) { q.mesh.rotation.y = t * 1.6; q.mesh.position.y = q.y + 0.35 + Math.sin(t * 3 + q.x) * 0.12; } }
    for (const c of this.chests) c.lid.rotation.x += ((c.open ? -1.9 : 0) - c.lid.rotation.x) * 0.12;
  }
  render(dt: number) {
    const { phase } = store.get(), t = performance.now() / 1000, menu = phase === "menu" || (phase === "loading" && !this.level), h = this.hero;
    this.pose(t, phase === "play" ? Math.hypot(this.vx, this.vz) : 0); this.dress(t);
    const tall = this.camera.aspect < 0.85;
    if (menu) {
      // The lit tower sits beside the menu on wide screens and above it on tall ones.
      const a = calmMotion() ? 0.85 : 0.85 + Math.sin(t * 0.09) * 0.3, r = tall ? 24 : 21, y = this.world.land.height(0, 0);
      this.camAt.set(Math.sin(a) * r, y + 6.4, Math.cos(a) * r); this.camAt.y = Math.max(this.camAt.y, this.world.land.height(this.camAt.x, this.camAt.z) + 2.5); this.camera.position.copy(this.camAt);
      this.camTo.set(0, y + 3.4, 0); this.camera.lookAt(this.camTo); const w = this.canvas.clientWidth || 1, hh = this.canvas.clientHeight || 1; if (tall) this.camera.setViewOffset(w, hh, 0, hh * 0.27, w, hh); else this.camera.setViewOffset(w, hh, -Math.min(w * 0.2, 250), 0, w, hh); this.part = 0.56;
    } else {
      this.camera.clearViewOffset(); const r = (tall ? 12.5 : 11) * (this.bossState === "awake" ? 1.25 : 1), cp = Math.cos(this.pitch), want = new THREE.Vector3(h.x - Math.sin(this.camYaw) * r * cp, h.y + 1.6 + Math.sin(this.pitch) * r, h.z - Math.cos(this.camYaw) * r * cp);
      const { land } = this.world; for (const k of [1, 0.7, 0.4]) want.y = Math.max(want.y, land.height(h.x + (want.x - h.x) * k, h.z + (want.z - h.z) * k) + 1.3 * k); want.y = Math.max(want.y, 0.9);
      const near = this.world.clearView(this.camTo.set(h.x, h.y + 1.8, h.z), want); this.camNear += (near - this.camNear) * Math.min(1, dt * (near < this.camNear ? 12 : 3)); want.lerp(this.camTo, 1 - this.camNear);
      if (this.camAt.y < -900) this.camAt.copy(want); else this.camAt.lerp(want, 1 - Math.exp(-11 * dt));
      this.jolt = Math.max(0, this.jolt - dt * 1.8); const j = this.jolt * this.jolt; this.camera.position.set(this.camAt.x + (Math.random() - 0.5) * j * 2, this.camAt.y + (Math.random() - 0.5) * j * 2, this.camAt.z);
      this.camTo.set(h.x + Math.sin(this.camYaw) * 1.6, h.y + 1.7, h.z + Math.cos(this.camYaw) * 1.6); this.camera.lookAt(this.camTo);
      this.lamp.position.set(h.x, h.y + 2.8, h.z); this.lamp.intensity = Math.max(0, 1 - this.part * 1.7) * 34 * (h.alive ? 1 : 0);
    }
    this.world.update(dt, t, this.part, this.camTo, this.camera.position, this.scene); this.renderer.render(this.scene, this.camera);
    if (!menu) { this.drawMarks(); if (t - this.mapAt > 0.1) { this.mapAt = t; this.drawMap(); } }
  }
  private frame = (now: number) => {
    const raw = Math.min(0.25, (now - this.last) / 1000), dt = Math.min(0.05, raw); this.last = now; if (dt <= 0) return;
    if (store.get().phase === "play") this.update(dt); this.sound.tick(); this.render(dt); this.adapt(raw);
  };
  /** Lowers the drawing resolution, then drops shadows, when a device cannot keep up. */
  private adapt(raw: number) {
    const s = this.slow; if (document.hidden) return; raw = Math.min(0.25, raw); s.sum += raw; s.max = Math.max(s.max, raw); if (++s.n < 50 && s.sum < 1) return;
    const avg = (s.sum - s.max) / (s.n - 1); this.freshBudget(); // without the longest frame, so one hitch costs nothing
    if (avg > 0.0215) { if (s.step < STEPS.length - 1) { s.step++; this.resize(); } else if (this.renderer.shadowMap.enabled) { this.renderer.shadowMap.enabled = false; this.world.sun.castShadow = false; } }
  }
  private freshBudget() { this.slow.sum = this.slow.n = this.slow.max = 0; }
  private resize = () => {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight; this.renderer.setPixelRatio(Math.min(devicePixelRatio, STEPS[this.slow.step])); this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h; this.camera.fov = w / h < 0.85 ? 64 : 52; this.camera.updateProjectionMatrix();
  };
}
