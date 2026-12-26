import * as THREE from "three";
import type { Fx } from "./fx";
import type { Sound } from "./audio";
import { makeBeast, type Beast } from "./models";
import type { EnemyKind, Spot, ThemeId } from "./types";
import type { World } from "./world";

export type Kind = EnemyKind | "warden";
export interface Arena {
  world: World; fx: Fx; sound: Sound; difficulty: number; busy: number;
  hero: { x: number; y: number; z: number; safe: boolean; alive: boolean };
  hurt(x: number, z: number): void;
  orb(x: number, y: number, z: number, dx: number, dz: number, speed: number): void;
  wave(x: number, z: number, reach: number, speed: number): void;
  call(kind: EnemyKind, x: number, z: number, group: string): void;
  shake(n: number): void;
}
const BASE: Record<Kind, { hp: number; speed: number; r: number; score: number; sight: number }> = {
  murk: { hp: 3, speed: 4.3, r: 0.7, score: 20, sight: 15 }, thornback: { hp: 6, speed: 3.6, r: 1.0, score: 40, sight: 16 },
  mothling: { hp: 3, speed: 4.0, r: 0.6, score: 30, sight: 18 }, warden: { hp: 40, speed: 3.0, r: 2.0, score: 500, sight: 60 },
};
const HOT = new THREE.Color("#ff5a1f"), WHITE = new THREE.Color("#ffffff"), BLACK = new THREE.Color("#000000");

/** One gloom creature. Every attack has a visible wind-up, so a watchful player can dodge it. */
export class Enemy {
  hp: number; maxHp: number; r: number; score: number; y = 0; yaw = Math.random() * 6; dead = false; awake = false;
  private state: "idle" | "chase" | "wind" | "act" | "rest" = "idle";
  private t = Math.random() * 2; private life = Math.random() * 9; private flash = 0; private dx = 0; private dz = 1; private push = { x: 0, z: 0 };
  private move: "slam" | "fan" = "slam"; private calls = 0; private struck = false; private goal: Spot; private beast: Beast; private shown = 0;
  constructor(readonly kind: Kind, public x: number, public z: number, readonly group: string, readonly home: Spot, theme: ThemeId, difficulty: number, hp?: number) {
    const b = BASE[kind];
    this.maxHp = this.hp = hp ?? Math.round(b.hp * (1 + (difficulty - 1) * 0.22)); this.r = b.r; this.score = b.score;
    this.goal = { x, z }; this.beast = makeBeast(kind, theme); if (kind === "warden") this.beast.root.scale.setScalar(1.12);
  }
  get root() { return this.beast.root; }
  get height() { return this.beast.height; }
  get attacking() { return this.state === "wind" || this.state === "act"; }

  hit(dmg: number, fromX: number, fromZ: number, force: number) {
    this.hp -= dmg; this.flash = 1; this.awake = true;
    const d = Math.hypot(this.x - fromX, this.z - fromZ) || 1, k = this.kind === "warden" ? 0 : this.kind === "thornback" && this.state === "act" ? 0.2 : 1;
    this.push.x = ((this.x - fromX) / d) * force * k; this.push.z = ((this.z - fromZ) / d) * force * k;
    if (this.kind !== "warden" && this.kind !== "thornback" && this.state === "wind") { this.state = "rest"; this.t = 0.45; }
    if (this.state === "idle") this.state = "chase";
    if (this.hp <= 0) this.dead = true;
  }

  update(dt: number, a: Arena) {
    const b = BASE[this.kind], h = a.hero, dx = h.x - this.x, dz = h.z - this.z, d = Math.hypot(dx, dz) || 0.001, boss = this.kind === "warden";
    const quick = 1 + (a.difficulty - 1) * 0.06, away = Math.hypot(this.x - this.home.x, this.z - this.home.z), roams = this.group === "roam";
    this.life += dt; this.t -= dt; this.shown = Math.min(1, this.shown + dt * 2.2);
    let vx = 0, vz = 0, turn = Math.atan2(dx, dz);
    const heroFar = Math.hypot(h.x - this.home.x, h.z - this.home.z) > (roams ? 999 : boss ? 34 : 27);
    if (this.state !== "act" && this.state !== "wind" && (!h.alive || (heroFar && !roams))) { this.state = "idle"; this.awake = false; }

    if (this.state === "idle") {
      const gx = this.goal.x - this.x, gz = this.goal.z - this.z, gd = Math.hypot(gx, gz);
      if (away > 9) this.goal = { ...this.home };
      if (gd > 0.6) { const s = away > 9 ? b.speed : 1.3; vx = (gx / gd) * s; vz = (gz / gd) * s; turn = Math.atan2(gx, gz); } else turn = this.yaw;
      if (this.t < 0) { this.t = 2 + Math.random() * 3; const r = Math.random() * 6.283; this.goal = { x: this.home.x + Math.cos(r) * 4.5, z: this.home.z + Math.sin(r) * 4.5 }; }
      if (h.alive && !heroFar && (d < b.sight || this.awake || roams)) { this.state = "chase"; this.awake = true; this.t = 0.5 + Math.random() * 0.6; }
    } else if (this.state === "chase") {
      const want = this.kind === "mothling" ? 9 : this.kind === "thornback" ? 6.5 : boss ? 4.6 : 2.6;
      const s = b.speed * quick;
      if (d > want) { vx = (dx / d) * s; vz = (dz / d) * s; }
      else if (this.kind === "mothling" && d < 6) { vx = (-dx / d) * s; vz = (-dz / d) * s; }
      else if (this.kind !== "murk") { const o = Math.sin(this.life * 0.7) > 0 ? 1 : -1; vx = (-dz / d) * s * 0.4 * o; vz = (dx / d) * s * 0.4 * o; }
      const reach = this.kind === "mothling" ? 14 : this.kind === "thornback" ? 10 : boss ? 17 : 3.5;
      if (this.t < 0 && d < reach && (boss || a.busy < 2)) {
        this.state = "wind"; this.struck = false; this.move = d < 7.5 ? "slam" : "fan"; a.busy++;
        this.t = { murk: 0.5, thornback: 0.75, mothling: 0.55, warden: this.hp < this.maxHp * 0.4 ? 0.75 : 0.95 }[this.kind] / quick;
        if (boss && this.calls < 2 && this.hp < this.maxHp * (this.calls ? 0.34 : 0.68)) {
          this.calls++; for (let i = 0; i < 2 + (a.difficulty > 2 ? 1 : 0); i++) { const r = Math.random() * 6.283; a.call(i ? "murk" : a.difficulty > 1 ? "mothling" : "murk", this.x + Math.cos(r) * 6, this.z + Math.sin(r) * 6, "boss"); }
        }
      }
    } else if (this.state === "wind") {
      this.dx = dx / d; this.dz = dz / d;
      if (this.t < 0) {
        this.state = "act";
        if (this.kind === "murk") this.t = 0.3; else if (this.kind === "thornback") { this.t = 0.95; a.sound.play("roll"); }
        else if (this.kind === "mothling") { this.t = 0.15; a.orb(this.x, this.y + 1.5, this.z, this.dx, this.dz, 8.5 * quick); a.sound.play("orb"); }
        else {
          this.t = 0.35;
          if (this.move === "slam") { a.wave(this.x, this.z, 13, 10.5 * quick); a.sound.play("slam"); a.shake(0.5); }
          else { const n = this.hp < this.maxHp * 0.5 ? 7 : 5; for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 0.26, c = Math.cos(o), s = Math.sin(o); a.orb(this.x + this.dx * 1.6, this.y + 1.6, this.z + this.dz * 1.6, this.dx * c - this.dz * s, this.dx * s + this.dz * c, 9 * quick); } a.sound.play("orb"); }
        }
      }
    } else if (this.state === "act") {
      turn = Math.atan2(this.dx, this.dz);
      if (this.kind === "murk" || this.kind === "thornback") {
        const s = this.kind === "murk" ? 10.5 : 13.5; vx = this.dx * s; vz = this.dz * s;
        if (!this.struck && d < this.r + 0.75) { this.struck = true; a.hurt(this.x, this.z); }
        if (this.kind === "thornback" && Math.random() < dt * 30) a.fx.burst(this.x, this.y + 0.2, this.z, "#d8c0a8", 1, 2);
      }
      if (this.t < 0) { this.state = "rest"; this.t = { murk: 0.75, thornback: 1.35, mothling: 0.9, warden: this.hp < this.maxHp * 0.4 ? 0.7 : 1.15 }[this.kind]; }
    } else if (this.t < 0) { this.state = "chase"; this.t = this.kind === "mothling" ? 0.9 : boss ? 0.45 : 0.35 + Math.random() * 0.5; }

    vx += this.push.x; vz += this.push.z; const ease = Math.exp(-7 * dt); this.push.x *= ease; this.push.z *= ease;
    const fx = this.x, fz = this.z;
    if (this.kind === "mothling") { const nx = this.x + vx * dt, nz = this.z + vz * dt; if (a.world.land.height(nx, nz) > -0.3) { this.x = nx; this.z = nz; } }
    else { const p = a.world.slide(this.x, this.z, this.x + vx * dt, this.z + vz * dt, boss ? 1.2 : this.r * 0.7); this.x = p.x; this.z = p.z; }
    const ground = a.world.land.height(this.x, this.z);
    this.y = this.kind === "mothling" ? Math.max(0, ground) + 0.9 + Math.sin(this.life * 2.6) * 0.22 : ground;
    let da = turn - this.yaw; da = Math.atan2(Math.sin(da), Math.cos(da)); if (this.state !== "rest") this.yaw += da * Math.min(1, dt * (boss ? 4 : 9));
    this.pose(dt, Math.hypot(this.x - fx, this.z - fz) / Math.max(dt, 0.001));
  }

  private pose(dt: number, speed: number) {
    const { root, body, limbs, mat } = this.beast, wind = this.state === "wind", grow = this.shown * (2 - this.shown);
    root.position.set(this.x, this.y - (this.kind === "warden" ? (1 - grow) * 5 : 0), this.z); root.rotation.y = this.yaw;
    if (this.kind !== "warden") root.scale.setScalar(Math.max(0.01, grow));
    this.flash = Math.max(0, this.flash - dt * 6);
    mat.emissive.copy(BLACK); if (wind) mat.emissive.lerp(HOT, 0.35 + Math.sin(this.life * 26) * 0.25); if (this.flash > 0) mat.emissive.lerp(WHITE, this.flash * 0.9);
    if (this.kind === "murk") { const hop = Math.abs(Math.sin(this.life * 7)) * Math.min(1, speed / 3); body.position.y = hop * 0.35; const sq = wind ? 0.7 : 1 + hop * 0.12; body.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq)); }
    else if (this.kind === "thornback") { body.position.z = wind ? -0.25 + Math.sin(this.life * 40) * 0.05 : 0; body.rotation.x = wind ? 0.16 : 0; limbs.forEach((l, i) => { l.rotation.x = Math.sin(this.life * (speed > 8 ? 26 : 11) + (i % 3 ? Math.PI : 0)) * Math.min(0.8, speed / 5); }); }
    else if (this.kind === "mothling") { const f = Math.sin(this.life * (wind ? 34 : 15)) * 0.7; limbs[0].rotation.z = f; limbs[1].rotation.z = f; body.rotation.x = wind ? -0.35 : 0.12; }
    else {
      const up = wind ? (this.move === "slam" ? -2.7 : -1.3) : this.state === "act" ? 0.5 : Math.sin(this.life * 2.4) * 0.16 * (1 + speed * 0.4);
      limbs.forEach((l, i) => { const goal = wind || this.state === "act" ? up : i ? -up : up; l.rotation.x += (goal - l.rotation.x) * Math.min(1, dt * 9); });
      body.position.y = Math.abs(Math.sin(this.life * 3)) * Math.min(1, speed / 3) * 0.18; body.rotation.x = this.state === "act" ? 0.2 : 0;
    }
  }
  dispose() { this.root.removeFromParent(); this.beast.mat.dispose(); }
}
