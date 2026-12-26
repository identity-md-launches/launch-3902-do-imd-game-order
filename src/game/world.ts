import * as THREE from "three";
import { CELL, createTerrain, padsOf, randomFrom, smooth, makeNoise } from "../shared/terrain.mjs";
import { flameGeo, flameMat, matte, once, plants, props } from "./models";
import { themes, type Sky, type Theme } from "./themes";
import type { Level, Spot } from "./types";

type Ground = Pick<Level, "seed" | "size" | "hills" | "theme" | "spawn" | "hearth" | "beacons" | "camps" | "people" | "chests">;
interface Solid extends Spot { r: number }
export interface Fire { group: THREE.Group; flame: THREE.Mesh; beam: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; lit: boolean; glow: number; x: number; y: number; z: number; scale: number }

const beamGeo = () => once("beam", () => {
  const g = new THREE.CylinderGeometry(1.5, 0.6, 46, 8, 1, true).toNonIndexed();
  const p = g.attributes.position, col = new Float32Array(p.count * 4).fill(1);
  for (let i = 0; i < p.count; i++) col[i * 4 + 3] = p.getY(i) > 0 ? 0 : 0.55;
  g.setAttribute("color", new THREE.BufferAttribute(col, 4));
  return g.translate(0, 23, 0);
});
const LIT = new THREE.Color("#ffb347"), COLD = new THREE.Color("#7a4ad0");

/** Everything in a level that never moves: land, water, sky, plants, buildings and the fires. */
export class World {
  group = new THREE.Group();
  land: ReturnType<typeof createTerrain>;
  theme: Theme;
  /** "hearth", and "beacon:<id>" for each beacon, so no id from a level file can take the place of the hearth. */
  fires = new Map<string, Fire>();
  sun = new THREE.DirectionalLight("#fff", 3);
  private fill = new THREE.HemisphereLight("#fff", "#888", 1.5);
  private sky: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  private sea: THREE.Mesh;
  private wave = { value: 0 };
  private solids = new Map<string, Solid[]>();
  private crowns = new Map<string, (Solid & { from: number; to: number })[]>();
  /** Dims the beam of the great hearth, so it never hides the warden. */
  hushed = false;
  private owned: { dispose(): void }[] = [];
  private horizon = new THREE.Color();
  private az = 0.9;
  private keep: { x: number; z: number; r: number }[];

  constructor(readonly level: Ground, coins: Spot[], dense = 1, open: { x: number; z: number; r: number }[] = []) {
    this.theme = themes[level.theme];
    this.land = createTerrain(level);
    this.keep = [...padsOf(level).map((p) => ({ x: p.x, z: p.z, r: p.r + 0.6 })), ...coins.map((c) => ({ ...c, r: 2 })), ...open];
    const roads = this.markRoads();
    this.group.add(this.buildLand(roads));
    this.sea = this.buildSea(); this.sky = this.buildSky();
    this.group.add(this.sea, this.sky, this.sun, this.sun.target, this.fill);
    this.buildPlaces();
    this.scatter(roads, dense);
    this.sun.castShadow = true; this.sun.shadow.mapSize.set(1024, 1024);
    const cam = this.sun.shadow.camera; cam.left = cam.bottom = -30; cam.right = cam.top = 30; cam.near = 1; cam.far = 130;
    this.sun.shadow.bias = -0.0008; this.sun.shadow.normalBias = 0.05;
    this.group.traverse((o) => { if (o !== this.sky && o !== this.sea && !(o instanceof THREE.Mesh && o.userData.moves)) { o.updateMatrix(); } });
  }

  /** Marks the grid points under the walking routes, so the drawn roads really lead somewhere. */
  private markRoads() {
    const { land, level } = this, W = land.width, road = new Uint8Array(W * W), walk = land.walkFrom(level.spawn);
    for (const to of [...level.beacons, level.hearth, ...level.people]) for (const p of walk.path(to.x, to.z)) {
      const i = Math.round((p.x - land.origin) / CELL), j = Math.round((p.z - land.origin) / CELL);
      road[j * W + i] = 1; road[j * W + i + 1] = Math.max(road[j * W + i + 1], 1);
    }
    return road;
  }

  private buildLand(road: Uint8Array) {
    const { land, theme, level } = this, W = land.width, H = land.heights, noise = makeNoise(level.seed + 5), rnd = randomFrom(level.seed + 3);
    const pos: number[] = [], col: number[] = [], c = new THREE.Color(), tmp = new THREE.Color();
    const pick = (l: string[]) => l[Math.floor(rnd() * l.length)];
    const tri = (a: number, b: number, d: number) => {
      const v = [a, b, d].map((k) => { const i = k % W; return [land.origin + i * CELL, H[k], land.origin + ((k - i) / W) * CELL]; });
      const h = (v[0][1] + v[1][1] + v[2][1]) / 3;
      if (h < -5.2) return;
      const ux = v[1][0] - v[0][0], uy = v[1][1] - v[0][1], uz = v[1][2] - v[0][2], wx = v[2][0] - v[0][0], wy = v[2][1] - v[0][1], wz = v[2][2] - v[0][2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx, flat = Math.abs(ny) / Math.hypot(nx, ny, nz);
      const mx = (v[0][0] + v[1][0] + v[2][0]) / 3, mz = (v[0][2] + v[1][2] + v[2][2]) / 3;
      if (h < 0.35) c.set(theme.seabed).lerp(tmp.set(theme.sand), smooth(-1.6, 0.1, h));
      else if (flat < 0.72) c.set(pick(theme.rock));
      else if (road[a] + road[b] + road[d] >= 2) c.set(theme.road);
      else if (h < 0.95 + noise(mx / 9, mz / 9) * 0.5) c.set(theme.sand);
      else if (h > 11 + noise(mx / 12, mz / 12) * 4) c.set(theme.high);
      else c.set(noise(mx / 21, mz / 21) + noise(mx / 6, mz / 6) * 0.35 > 0.16 ? pick(theme.patch) : pick(theme.grass));
      c.offsetHSL(0, 0, (rnd() - 0.5) * 0.028);
      for (const p of v) { pos.push(p[0], p[1], p[2]); col.push(c.r, c.g, c.b); }
    };
    for (let j = 0; j < land.cells; j++) for (let i = 0; i < land.cells; i++) {
      const k = j * W + i;
      if ((i + j) & 1) { tri(k, k + W, k + 1); tri(k + W + 1, k + 1, k + W); } else { tri(k, k + W + 1, k + 1); tri(k, k + W, k + W + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals(); this.owned.push(g);
    const m = new THREE.Mesh(g, matte); m.receiveShadow = true;
    return m;
  }

  private buildSea() {
    const g = new THREE.PlaneGeometry(620, 620, 88, 88).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshLambertMaterial({ color: this.theme.water, flatShading: true, transparent: true, opacity: 0.82 });
    mat.onBeforeCompile = (s) => {
      s.uniforms.uTime = this.wave;
      s.vertexShader = "uniform float uTime;\n" + s.vertexShader.replace("#include <begin_vertex>", "vec3 transformed = position; transformed.y += sin(position.x * .31 + uTime * 1.1) * .16 + cos(position.z * .37 + uTime * .9 + position.x * .12) * .17 - .12;");
    };
    this.owned.push(g, mat);
    return new THREE.Mesh(g, mat);
  }

  private buildSky() {
    const g = new THREE.SphereGeometry(230, 20, 14);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false,
      uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, sunColor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, stars: { value: 0 } },
      vertexShader: "varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: `varying vec3 d; uniform vec3 top; uniform vec3 low; uniform vec3 sunColor; uniform vec3 sunDir; uniform float stars;
        float hash(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72))) * 43758.55); }
        void main(){ vec3 n = normalize(d); float h = clamp(n.y * 1.9 + .04, 0., 1.); vec3 c = mix(low, top, pow(h, .72));
          float s = dot(n, normalize(sunDir)); c += sunColor * (.28 * pow(max(s, 0.), 14.)); c = mix(c, sunColor * 1.15, smoothstep(.9945, .9955, s));
          vec3 cell = floor(n * 70.); float tw = step(.9965, hash(cell)) * smoothstep(.05, .35, n.y); c += tw * stars * .8;
          gl_FragColor = vec4(c, 1.); #include <colorspace_fragment>
        }`.replace("#include", "\n#include"),
    });
    this.owned.push(g, mat);
    const m = new THREE.Mesh(g, mat); m.renderOrder = -10; m.frustumCulled = false;
    return m;
  }

  private put(geo: THREE.BufferGeometry, x: number, z: number, yaw = 0, scale = 1, r = 0, sink = 0) {
    const m = new THREE.Mesh(geo, matte);
    m.position.set(x, this.land.height(x, z) - sink, z); m.rotation.y = yaw; m.scale.setScalar(scale); m.castShadow = m.receiveShadow = true;
    this.group.add(m);
    if (r) this.block(x, z, r);
    return m;
  }
  private block(x: number, z: number, r: number) {
    const x0 = Math.floor((x - r) / 8), x1 = Math.floor((x + r) / 8), z0 = Math.floor((z - r) / 8), z1 = Math.floor((z + r) / 8);
    for (let i = x0; i <= x1; i++) for (let j = z0; j <= z1; j++) { const k = `${i},${j}`; const l = this.solids.get(k) ?? []; l.push({ x, z, r }); this.solids.set(k, l); }
  }

  /** Remembers a tree crown or roof the camera must not enter. */
  private crown(x: number, z: number, r: number, from: number, to: number) { const k = `${Math.floor(x / 8)},${Math.floor(z / 8)}`; const l = this.crowns.get(k) ?? []; l.push({ x, z, r, from, to }); this.crowns.set(k, l); }
  /** How much of the way from a to b is free of crowns and roofs, 0.4 to 1. */
  clearView(a: THREE.Vector3, b: THREE.Vector3) {
    for (let k = 0.35; k <= 1.001; k += 0.05) {
      const x = a.x + (b.x - a.x) * k, y = a.y + (b.y - a.y) * k, z = a.z + (b.z - a.z) * k, i = Math.floor(x / 8), j = Math.floor(z / 8);
      for (let p = i - 1; p <= i + 1; p++) for (let q = j - 1; q <= j + 1; q++) for (const c of this.crowns.get(`${p},${q}`) ?? []) if (y > c.from && y < c.to && (c.x - x) ** 2 + (c.z - z) ** 2 < c.r * c.r) return Math.max(0.4, k - 0.08);
    }
    return 1;
  }

  private addFire(id: string, x: number, z: number, lift: number, scale: number) {
    const y = this.land.height(x, z) + lift, group = new THREE.Group();
    const flame = new THREE.Mesh(flameGeo(), flameMat); flame.userData.moves = true;
    const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
    const beam = new THREE.Mesh(beamGeo(), mat); beam.scale.set(scale, 1, scale);
    group.position.set(x, y, z); group.add(flame, beam); this.group.add(group); this.owned.push(mat);
    this.fires.set(id, { group, flame, beam, lit: false, glow: 0, x, y, z, scale });
  }

  private buildPlaces() {
    const { level, land } = this;
    for (const b of level.beacons) { this.put(props.beacon(), b.x, b.z, Math.atan2(level.spawn.x - b.x, level.spawn.z - b.z), 1, 1.9); { const y = land.height(b.x, b.z); this.crown(b.x, b.z, 2, y, y + 6); } this.addFire(`beacon:${b.id}`, b.x, b.z, 4.8, 1.25); }
    const h = level.hearth;
    this.put(props.hearth(), h.x, h.z, 0, 1, 3.4); this.addFire("hearth", h.x, h.z, 2.2, 2.6);
    for (let i = 0; i < 6; i++) { const a = (i / 6) * 6.283 + 0.5; const x = h.x + Math.cos(a) * 13.5, z = h.z + Math.sin(a) * 13.5; if (land.walkable(x, z)) this.put(props.pillar(), x, z, a, 0.8, 0.8, 1.6); }
    for (const c of level.camps) for (const a of [0.4, 2.6, 4.6]) this.put(props.tent(), c.x + Math.cos(a) * 4.6, c.z + Math.sin(a) * 4.6, a, 0.9, 1.4, 0.1);
    // Three houses round the start, wherever they are furthest from people and roads.
    const s = level.spawn, walk = land.walkFrom(s);
    const lines = [...level.beacons, level.hearth, ...level.people].flatMap((t) => walk.path(t.x, t.z).slice(0, 8));
    const taken: Spot[] = [...level.people, ...level.chests, ...lines, s];
    for (let n = 0; n < 3; n++) {
      let best: Spot | null = null, bd = 4;
      for (let k = 0; k < 32; k++) { const a = (k / 32) * 6.283, p = { x: s.x + Math.cos(a) * 10.5, z: s.z + Math.sin(a) * 10.5 }; const d = Math.min(...taken.map((t) => Math.hypot(t.x - p.x, t.z - p.z))); if (d > bd && land.height(p.x, p.z) > 0.8) { bd = d; best = p; } }
      if (!best) break;
      this.put(props.house(n + level.seed), best.x, best.z, Math.atan2(s.x - best.x, s.z - best.z), 1, 2.3); taken.push(best); { const y = land.height(best.x, best.z); this.crown(best.x, best.z, 3, y, y + 4.6); }
    }
  }

  private scatter(road: Uint8Array, dense: number) {
    const { land, theme, level } = this, rnd = randomFrom(level.seed + 99), noise = makeNoise(level.seed + 8), R = level.size + 6, area = (R * R) / 9000;
    const nearRoad = (x: number, z: number, n: number) => {
      const i = Math.round((x - land.origin) / CELL), j = Math.round((z - land.origin) / CELL);
      for (let a = -n; a <= n; a++) for (let b = -n; b <= n; b++) if (road[(j + b) * land.width + i + a]) return true;
      return false;
    };
    const clear = (x: number, z: number, r: number) => this.keep.every((k) => (k.x - x) ** 2 + (k.z - z) ** 2 > (k.r + r) ** 2);
    const lay = (geo: THREE.BufferGeometry, tint: string[], count: number, o: { low: number; high?: number; size: [number, number]; r?: number; road?: number; room: number; clump?: number; shadow?: boolean; steep?: boolean; crown?: number }) => {
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), c = new THREE.Color(), all: [THREE.Matrix4, string][] = [];
      for (let t = 0; t < count * 14 && all.length < count; t++) {
        const a = rnd() * 6.283, d = Math.sqrt(rnd()) * R, x = Math.cos(a) * d, z = Math.sin(a) * d, y = land.height(x, z);
        if (y < o.low || y > (o.high ?? 99) || (!o.steep && land.slope(x, z) > 0.85)) continue;
        if (o.clump !== undefined && noise(x / 19, z / 19) < o.clump && rnd() > 0.12) continue;
        if ((o.road !== undefined && nearRoad(x, z, o.road)) || !clear(x, z, o.room)) continue;
        const s = o.size[0] + rnd() * (o.size[1] - o.size[0]);
        all.push([m4.clone().compose(new THREE.Vector3(x, y - 0.12 * s, z), q.setFromAxisAngle(up, rnd() * 6.283).clone(), new THREE.Vector3(s, s * (0.88 + rnd() * 0.26), s)), tint[Math.floor(rnd() * tint.length)]]);
        if (o.crown) this.crown(x, z, o.crown * s + 0.35, y + 0.5 * s, y + 4.4 * s);
        if (o.r) { this.block(x, z, o.r * s); this.keep.push({ x, z, r: 1.2 * s }); }
      }
      if (!all.length) return;
      const mesh = new THREE.InstancedMesh(geo, matte, all.length);
      all.forEach(([m, t], i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.set(t)); });
      mesh.castShadow = o.shadow ?? false; mesh.receiveShadow = false; mesh.computeBoundingSphere();
      this.group.add(mesh); this.owned.push(mesh);
    };
    const trees = 250 * area * dense;
    lay(plants.round(), theme.leaves, trees * theme.mix.round, { low: 1.1, size: [0.8, 1.45], r: 0.42, crown: 1.4, road: 1, room: 0.8, clump: -0.05, shadow: true });
    lay(plants.pine(), theme.pine, trees * theme.mix.pine, { low: 1.2, size: [0.8, 1.6], r: 0.4, crown: 1.2, road: 1, room: 0.8, clump: 0.02, shadow: true });
    lay(plants.bare(), [theme.bare], trees * theme.mix.bare, { low: 0.9, size: [0.8, 1.3], r: 0.36, road: 1, room: 0.8, shadow: true });
    lay(plants.rock(), theme.stone, 95 * area * dense, { low: -0.9, size: [0.5, 1.7], r: 0.95, road: 1, room: 1.2, shadow: true });
    lay(plants.rock(), theme.stone, 160 * area * dense, { low: -0.4, size: [0.14, 0.34], road: 0, room: -1 });
    lay(plants.tuft(), theme.tuft, 1100 * area * dense, { low: 0.9, size: [0.7, 1.5], road: 0, room: -8, steep: true });
    lay(plants.bloom(), theme.bloom, 330 * area * dense, { low: 1.0, size: [0.8, 1.4], road: 0, room: -8, clump: 0.05 });
  }

  /** Where a body of radius r may stand after trying to reach (x, z) from (fx, fz). */
  slide(fx: number, fz: number, x: number, z: number, r: number): Spot {
    const list = this.solids.get(`${Math.floor(x / 8)},${Math.floor(z / 8)}`);
    if (list) for (let n = 0; n < 2; n++) for (const s of list) {
      const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz), m = s.r + r;
      if (d < m && d > 0.001) { x = s.x + (dx / d) * m; z = s.z + (dz / d) * m; }
    }
    const { land } = this;
    if (land.walkable(x, z)) return { x, z };
    // Already on a bad spot: any step toward better ground is allowed, so nothing stays stuck.
    if (!land.walkable(fx, fz) && land.height(x, z) >= land.height(fx, fz) - 0.02 && land.height(fx, fz) < 0) return { x, z };
    if (!land.walkable(fx, fz) && land.height(fx, fz) >= 0 && land.slope(x, z) <= land.slope(fx, fz) + 0.02) return { x, z };
    if (land.walkable(x, fz)) return { x, z: fz };
    if (land.walkable(fx, z)) return { x: fx, z };
    const dx = x - fx, dz = z - fz;
    for (const a of [0.6, -0.6, 1.1, -1.1]) { const nx = fx + dx * Math.cos(a) - dz * Math.sin(a), nz = fz + dx * Math.sin(a) + dz * Math.cos(a); if (land.walkable(nx, nz)) return { x: nx, z: nz }; }
    return { x: fx, z: fz };
  }

  light(id: string, lit: boolean, instant = false) { const f = this.fires.get(id); if (f) { f.lit = lit; if (instant) f.glow = lit ? 1 : 0; } }

  private sample(f: number): Sky & { stars: number } {
    const at = [0, 0.22, 0.55, 1], s = this.theme.sky;
    let i = 0; while (i < 2 && f > at[i + 1]) i++;
    const k = smooth(0, 1, (f - at[i]) / (at[i + 1] - at[i])), a = s[i], b = s[i + 1], mix = (p: string, q: string) => `#${new THREE.Color(p).lerp(new THREE.Color(q), k).getHexString()}`, n = (p: number, q: number) => p + (q - p) * k;
    return { top: mix(a.top, b.top), low: mix(a.low, b.low), sun: mix(a.sun, b.sun), power: n(a.power, b.power), fill: mix(a.fill, b.fill), ground: mix(a.ground, b.ground), fillPower: n(a.fillPower, b.fillPower), stars: 1 - smooth(0.05, 0.3, f) };
  }

  /** @param part daylight left, 1 full day to 0 night */
  update(dt: number, time: number, part: number, focus: THREE.Vector3, eye: THREE.Vector3, scene: THREE.Scene) {
    this.wave.value = time;
    const k = this.sample(Math.min(1, Math.max(0, part))), el = 0.1 + part * 0.85, dir = new THREE.Vector3(Math.cos(this.az) * Math.cos(el), Math.sin(el), Math.sin(this.az) * Math.cos(el));
    this.sun.color.set(k.sun); this.sun.intensity = k.power; this.fill.color.set(k.fill); this.fill.groundColor.set(k.ground); this.fill.intensity = k.fillPower;
    // Snap the shadow camera to whole steps so edges do not crawl while walking.
    const sx = Math.round(focus.x / 2) * 2, sz = Math.round(focus.z / 2) * 2, high = new THREE.Vector3(dir.x, Math.max(0.42, dir.y), dir.z).normalize();
    this.sun.target.position.set(sx, focus.y, sz); this.sun.position.set(sx + high.x * 60, focus.y + high.y * 60, sz + high.z * 60);
    const u = this.sky.material.uniforms;
    u.top.value.set(k.top); u.low.value.set(k.low); u.sunColor.value.set(k.sun); u.sunDir.value.copy(dir); u.stars.value = k.stars;
    this.sky.position.copy(eye); this.horizon.set(k.low);
    if (scene.fog instanceof THREE.Fog) scene.fog.color.copy(this.horizon);
    for (const [id, f] of this.fires) {
      f.glow += ((f.lit ? 1 : 0) - f.glow) * Math.min(1, dt * 2.5);
      const flick = 1 + Math.sin(time * 11 + f.x) * 0.08 + Math.sin(time * 17 + f.z) * 0.06;
      f.flame.visible = f.glow > 0.02; f.flame.scale.setScalar(f.scale * f.glow * flick); f.flame.rotation.y = time * 1.6;
      f.beam.material.color.copy(COLD).lerp(LIT, f.glow); f.beam.material.opacity = f.lit ? 0.9 : id === "hearth" && this.hushed ? 0.12 : 0.62;
    }
  }
  dispose() { this.owned.forEach((o) => o.dispose()); this.sun.shadow.map?.dispose(); this.group.removeFromParent(); }
}

export const slashGeo = () => once("slash", () => {
  const g = new THREE.RingGeometry(0.45, 1, 14, 1, Math.PI / 2 - 1.05, 2.1).rotateX(Math.PI / 2);
  return g;
});
