import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { EnemyKind, Goods, Look, ThemeId, WeaponId } from "./types";

type V3 = [number, number, number];
type Piece = [geo: THREE.BufferGeometry, color: string, at?: V3, turn?: V3, scale?: V3];

/** Joins coloured primitives into one flat-shaded geometry: one draw call per body part. */
export function bake(pieces: Piece[]): THREE.BufferGeometry {
  const c = new THREE.Color(), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const parts = pieces.map(([geo, color, at = [0, 0, 0], turn = [0, 0, 0], scale = [1, 1, 1]]) => {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const k of Object.keys(g.attributes)) if (k !== "position") g.deleteAttribute(k);
    g.applyMatrix4(m.compose(new THREE.Vector3(...at), q.setFromEuler(e.set(...turn)), new THREE.Vector3(...scale)));
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    c.set(color);
    for (let i = 0; i < n; i++) c.toArray(col, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    geo.dispose();
    return g;
  });
  const out = mergeGeometries(parts);
  out.computeVertexNormals();
  parts.forEach((p) => p.dispose());
  return out;
}
const cache = new Map<string, THREE.BufferGeometry>();
export function once(key: string, make: () => THREE.BufferGeometry) {
  let g = cache.get(key);
  if (!g) cache.set(key, (g = make()));
  return g;
}
export const paint = () => new THREE.MeshLambertMaterial({ vertexColors: true });
export const matte = paint();
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cone = (r: number, h: number, n = 6) => new THREE.ConeGeometry(r, h, n);
const cyl = (a: number, b: number, h: number, n = 7, open = false) => new THREE.CylinderGeometry(a, b, h, n, 1, open);
const ico = (r: number, d = 0) => new THREE.IcosahedronGeometry(r, d);
const dod = (r: number) => new THREE.DodecahedronGeometry(r, 0);
const oct = (r: number) => new THREE.OctahedronGeometry(r, 0);

export interface Figure {
  root: THREE.Group; body: THREE.Group; head: THREE.Mesh; armL: THREE.Mesh; armR: THREE.Mesh; legL: THREE.Mesh; legR: THREE.Mesh;
  hand: THREE.Group; mat: THREE.MeshLambertMaterial;
}
function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, at: V3 = [0, 0, 0], shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...at); m.castShadow = shadow;
  return m;
}

const SKIN = ["#e9b48a", "#b97a52", "#8a5638", "#f0c7a0", "#d39a6c"];
const LOOKS: Record<Look, { coat: string; trim: string; legs: string; skin: string; hair: string; size: number }> = {
  farmer: { coat: "#5f8f5a", trim: "#f0d080", legs: "#6a4c3a", skin: SKIN[0], hair: "#8c4a2a", size: 1 },
  smith: { coat: "#8a4a3a", trim: "#3d3440", legs: "#4a4452", skin: SKIN[2], hair: "#2b2026", size: 1.12 },
  child: { coat: "#e0a83a", trim: "#c4503a", legs: "#4f6f86", skin: SKIN[4], hair: "#3a2430", size: 0.74 },
  elder: { coat: "#6f6a96", trim: "#e6dcc8", legs: "#54506a", skin: SKIN[3], hair: "#f2ece0", size: 0.94 },
  sailor: { coat: "#3f7f96", trim: "#f4eadb", legs: "#34405a", skin: SKIN[1], hair: "#e6b04a", size: 1.02 },
};

function figure(kind: "hero" | Look): Figure {
  const hero = kind === "hero", p = hero ? { coat: "#1f7a78", trim: "#f0672c", legs: "#4a3148", skin: SKIN[0], hair: "#5a2a3a", size: 1 } : LOOKS[kind];
  const mat = paint(), root = new THREE.Group(), body = new THREE.Group();
  root.add(body);
  body.add(mesh(once(`${kind}-torso`, () => bake([
    [cyl(0.24, 0.44, 0.78, 7), p.coat, [0, 0.86, 0]], [cyl(0.4, 0.46, 0.12, 7), p.trim, [0, 0.56, 0]], [cyl(0.31, 0.35, 0.16, 7), p.trim, [0, 1.2, 0]],
    ...(hero ? ([[box(0.34, 0.62, 0.08), p.trim, [0, 0.94, -0.36], [0.22, 0, 0]], [cyl(0.13, 0.13, 0.26, 6), "#7a4a2e", [0.3, 0.72, -0.2]]] as Piece[]) : []),
    ...(kind === "smith" || kind === "farmer" ? ([[box(0.42, 0.5, 0.06), p.trim, [0, 0.78, 0.37], [-0.2, 0, 0]]] as Piece[]) : []),
  ])), mat));
  const hat: Piece[] = hero ? [
    [cyl(0.62, 0.66, 0.07, 8), "#3a2440", [0, 0.36, 0]], [cyl(0.27, 0.36, 0.3, 8), "#3a2440", [0, 0.52, 0]], [cyl(0.37, 0.38, 0.08, 8), "#f0672c", [0, 0.42, 0]], [cyl(0.09, 0.11, 0.26, 6), "#fff0cf", [0, 0.78, 0]],
  ] : kind === "farmer" ? [[cyl(0.55, 0.58, 0.06, 8), "#e6c169", [0, 0.34, 0]], [cone(0.34, 0.34, 7), "#d8ae52", [0, 0.52, 0]]]
    : kind === "sailor" ? [[cyl(0.36, 0.32, 0.18, 7), "#f4eadb", [0, 0.4, 0]], [box(0.4, 0.05, 0.26), "#34405a", [0, 0.34, 0.28]]]
    : kind === "elder" ? [[dod(0.24), p.hair, [0, -0.2, 0.24], [0, 0, 0], [0.9, 1.4, 0.6]], [ico(0.36), p.hair, [0, 0.16, -0.06]]]
    : kind === "child" ? [[cone(0.36, 0.5, 6), "#c4503a", [0, 0.44, -0.04], [-0.25, 0, 0]], [ico(0.1), "#fff0cf", [0, 0.68, -0.12]]]
    : [[ico(0.36), p.hair, [0, 0.14, -0.08]], [dod(0.2), p.hair, [0, -0.18, 0.2], [0, 0, 0], [1.2, 0.9, 0.7]]];
  const head = mesh(once(`${kind}-head`, () => bake([
    [ico(0.36, 1), p.skin], [ico(0.35), p.hair, [0, 0.08, -0.1]], [box(0.06, 0.1, 0.05), "#2b1a2e", [0.13, 0.03, 0.33]], [box(0.06, 0.1, 0.05), "#2b1a2e", [-0.13, 0.03, 0.33]], ...hat,
  ])), mat, [0, 1.58, 0]);
  body.add(head);
  const arm = once(`${kind}-arm`, () => bake([[cyl(0.1, 0.12, 0.46, 5), p.coat, [0, -0.2, 0]], [ico(0.13), p.skin, [0, -0.48, 0]]]));
  const leg = once(`${kind}-leg`, () => bake([[cyl(0.13, 0.12, 0.4, 5), p.legs, [0, -0.2, 0]], [box(0.22, 0.16, 0.34), "#3b2430", [0, -0.42, 0.05]]]));
  const armL = mesh(arm, mat, [0.38, 1.14, 0]), armR = mesh(arm, mat, [-0.38, 1.14, 0]);
  const legL = mesh(leg, mat, [0.17, 0.5, 0]), legR = mesh(leg, mat, [-0.17, 0.5, 0]);
  const hand = new THREE.Group(); hand.position.set(0, -0.5, 0.05); armR.add(hand);
  body.add(armL, armR); root.add(legL, legR); root.scale.setScalar(p.size);
  return { root, body, head, armL, armR, legL, legR, hand, mat };
}
export const makeHero = () => figure("hero");
export const makePerson = (look: Look) => figure(look);

const glow = new Map<string, THREE.MeshBasicMaterial>();
export function glowing(color: string) {
  let m = glow.get(color);
  if (!m) glow.set(color, (m = new THREE.MeshBasicMaterial({ color })));
  return m;
}
export const flameGeo = () => once("flame", () => bake([[oct(0.5), "#ffb02e", [0, 0.5, 0], [0, 0, 0], [0.8, 1.7, 0.8]], [oct(0.34), "#fff2b8", [0, 0.36, 0], [0, 0.6, 0], [0.8, 1.5, 0.8]], [oct(0.3), "#f0672c", [0.2, 0.3, 0.1], [0, 0, -0.3], [0.8, 1.5, 0.8]], [oct(0.3), "#f0672c", [-0.2, 0.26, -0.1], [0, 0, 0.3], [0.8, 1.4, 0.8]]]));
export const flameMat = new THREE.MeshBasicMaterial({ vertexColors: true });

export function makeWeapon(id: WeaponId): THREE.Mesh {
  const geo = once(`weapon-${id}`, () => ({
    staff: () => bake([[cyl(0.05, 0.06, 1.7, 5), "#7a4a2e", [0, 0, 0.45], [Math.PI / 2, 0, 0]], [cyl(0.14, 0.09, 0.2, 6), "#d9a441", [0, 0, 1.3], [Math.PI / 2, 0, 0]], [oct(0.15), "#ffcf5a", [0, 0, 1.5]]]),
    blade: () => bake([[box(0.07, 0.24, 1.25), "#e8f0f2", [0, 0, 0.95]], [cone(0.13, 0.3, 4), "#e8f0f2", [0, 0, 1.7], [Math.PI / 2, 0.78, 0], [0.4, 1, 1]], [box(0.12, 0.5, 0.1), "#d9a441", [0, 0, 0.28]], [cyl(0.05, 0.05, 0.4, 5), "#5a2a3a", [0, 0, 0.05], [Math.PI / 2, 0, 0]]]),
    maul: () => bake([[cyl(0.06, 0.07, 1.7, 5), "#5d4037", [0, 0, 0.5], [Math.PI / 2, 0, 0]], [box(0.62, 0.95, 0.6), "#6d7c93", [0, 0, 1.4]], [box(0.66, 0.2, 0.64), "#f0672c", [0, 0, 1.4]]]),
    sling: () => bake([[cyl(0.05, 0.06, 0.5, 5), "#7a4a2e", [0, 0, 0.1], [Math.PI / 2, 0, 0]], [cyl(0.04, 0.05, 0.46, 5), "#7a4a2e", [0, 0.16, 0.42], [1.05, 0, 0]], [cyl(0.04, 0.05, 0.46, 5), "#7a4a2e", [0, -0.16, 0.42], [2.09, 0, 0]], [oct(0.14), "#ff8a3c", [0, 0, 0.6]]]),
  })[id]());
  return mesh(geo, matte);
}

export interface Beast { root: THREE.Group; body: THREE.Group; limbs: THREE.Mesh[]; mat: THREE.MeshLambertMaterial; height: number }
export function makeBeast(kind: EnemyKind | "warden", theme: ThemeId): Beast {
  const mat = paint(), root = new THREE.Group(), body = new THREE.Group(), limbs: THREE.Mesh[] = [];
  root.add(body);
  const eyes = glowing(theme === "frost" ? "#9ff5ff" : "#ffd84a");
  const pair = (r: number, x: number, y: number, z: number) => once(`eyes-${r}-${x}-${y}-${z}`, () => bake([[oct(r), "#fff", [x, y, z], [0, 0, 0.5], [1, 1.4, 0.6]], [oct(r), "#fff", [-x, y, z], [0, 0, -0.5], [1, 1.4, 0.6]]]));
  if (kind === "murk") {
    body.add(mesh(once("murk", () => bake([[ico(0.72, 1), "#5a3a86", [0, 0.62, 0], [0, 0, 0], [1, 0.86, 1]], [cone(0.17, 0.5, 5), "#c9b2e8", [0.36, 1.24, 0], [0, 0, -0.45]], [cone(0.17, 0.5, 5), "#c9b2e8", [-0.36, 1.24, 0], [0, 0, 0.45]], [cone(0.3, 0.5, 5), "#46296e", [0, 0.4, -0.7], [-1.3, 0, 0]]])), mat));
    body.add(mesh(pair(0.12, 0.24, 0.74, 0.62), eyes, [0, 0, 0], false));
    return { root, body, limbs, mat, height: 1.6 };
  }
  if (kind === "thornback") {
    const spikes: Piece[] = [[-0.55, 0.95], [-0.15, 1.2], [0.3, 1.15]].flatMap(([z, h]) => [-0.34, 0, 0.34].map((x): Piece => [cone(0.15, 0.6, 5), "#f08a5a", [x, h - Math.abs(x) * 0.5, z], [-0.5, 0, -x * 1.6]]));
    body.add(mesh(once("thornback", () => bake([[dod(0.78), "#6b3560", [0, 0.72, 0], [0, 0.3, 0], [0.9, 0.74, 1.3]], [dod(0.42), "#8a4a78", [0, 0.6, 1.0], [0, 0, 0], [0.95, 0.85, 1.05]], [cone(0.1, 0.5, 5), "#f7e6c4", [0.26, 0.58, 1.4], [1.3, 0, 0.2]], [cone(0.1, 0.5, 5), "#f7e6c4", [-0.26, 0.58, 1.4], [1.3, 0, -0.2]], ...spikes])), mat));
    body.add(mesh(pair(0.1, 0.22, 0.8, 1.32), eyes, [0, 0, 0], false));
    const leg = once("thornback-leg", () => bake([[cyl(0.14, 0.1, 0.46, 5), "#46264a", [0, -0.2, 0]]]));
    for (const [x, z] of [[0.45, 0.6], [-0.45, 0.6], [0.45, -0.6], [-0.45, -0.6]]) { const l = mesh(leg, mat, [x, 0.42, z]); limbs.push(l); root.add(l); }
    return { root, body, limbs, mat, height: 1.7 };
  }
  if (kind === "mothling") {
    body.add(mesh(once("mothling", () => bake([[oct(0.42), "#7a5aa8", [0, 0, 0], [0.3, 0, 0], [0.85, 1.5, 0.85]], [ico(0.28), "#c9b2e8", [0, 0.56, 0.1]], [cone(0.05, 0.5, 4), "#f7e6c4", [0.16, 0.94, 0.12], [0.2, 0, -0.5]], [cone(0.05, 0.5, 4), "#f7e6c4", [-0.16, 0.94, 0.12], [0.2, 0, 0.5]]])), mat));
    body.add(mesh(pair(0.09, 0.12, 0.6, 0.34), eyes, [0, 0, 0], false));
    const wing = once("mothling-wing", () => { const g = bake([[oct(0.6), "#e07ab0", [0.72, 0.2, 0], [0, 0, 0.5], [1.2, 0.08, 0.8]], [oct(0.4), "#8a4a98", [0.5, -0.25, 0], [0, 0, -0.5], [1.1, 0.08, 0.8]]]); return g; });
    for (const s of [1, -1]) { const w = mesh(wing, mat); w.rotation.y = s > 0 ? 0 : Math.PI; limbs.push(w); body.add(w); }
    return { root, body, limbs, mat, height: 1.4 };
  }
  const [rock, light, spark] = ({ heather: ["#6f7a52", "#9aa35c", "#ffb02e"], frost: ["#6f8fb4", "#d8ecf8", "#9ff5ff"], ember: ["#4a3440", "#7a4a48", "#ff6a2c"] } as const)[theme];
  body.add(mesh(once(`warden-${theme}`, () => bake([
    [dod(1.35), rock, [0, 2.5, 0], [0.2, 0.5, 0], [1.15, 1.05, 0.9]], [dod(0.95), light, [0, 1.35, 0], [0, 0.2, 0], [1, 0.8, 0.85]], [dod(0.72), light, [0, 3.95, 0.25], [0.3, 0.1, 0]],
    [dod(0.75), rock, [1.4, 3.1, 0]], [dod(0.75), rock, [-1.4, 3.1, 0]], ...[-0.5, 0, 0.5].map((x): Piece => [cone(0.2, 0.9, 5), "#c9b2e8", [x, 4.75 - Math.abs(x) * 0.5, 0.1], [0, 0, -x]]),
    [cyl(0.42, 0.5, 1.0, 6), rock, [0.6, 0.45, 0]], [cyl(0.42, 0.5, 1.0, 6), rock, [-0.6, 0.45, 0]],
  ])), mat));
  body.add(mesh(once("warden-face", () => bake([[oct(0.42), "#fff", [0, 2.55, 1.15], [0, 0, 0], [1, 1.3, 0.5]], [oct(0.16), "#fff", [0.27, 4.0, 0.9], [0, 0, 0.4], [1.2, 0.8, 0.6]], [oct(0.16), "#fff", [-0.27, 4.0, 0.9], [0, 0, -0.4], [1.2, 0.8, 0.6]]])), glowing(spark), [0, 0, 0], false));
  const armG = once(`warden-arm-${theme}`, () => bake([[cyl(0.32, 0.4, 1.3, 6), rock, [0, -0.7, 0]], [dod(0.66), light, [0, -1.65, 0.1]]]));
  for (const x of [1.75, -1.75]) { const a = mesh(armG, mat, [x, 3.0, 0]); limbs.push(a); body.add(a); }
  return { root, body, limbs, mat, height: 5.2 };
}

export function goodsGeo(g: Goods) {
  return once(`goods-${g}`, () => ({
    glowcap: () => bake([[cyl(0.1, 0.14, 0.4, 6), "#fff0cf", [0, 0.2, 0]], [cone(0.4, 0.36, 7), "#4ad0c0", [0, 0.54, 0]], [cyl(0.4, 0.3, 0.06, 7), "#d8fff4", [0, 0.36, 0]]]),
    feather: () => bake([[oct(0.4), "#ff8a3c", [0, 0.5, 0], [0, 0, 0.3], [0.45, 1.5, 0.12]], [oct(0.2), "#ffe08a", [-0.12, 0.85, 0], [0, 0, 0.3], [0.5, 1.4, 0.16]], [cyl(0.03, 0.03, 0.5, 4), "#fff0cf", [0.15, 0.05, 0], [0, 0, 0.3]]]),
    cog: () => bake([[cyl(0.36, 0.36, 0.16, 8), "#e0a83a", [0, 0.5, 0], [Math.PI / 2, 0, 0]], ...Array.from({ length: 6 }, (_, i): Piece => [box(0.18, 0.18, 0.15), "#c98a2a", [Math.cos(i * 1.047) * 0.42, 0.5 + Math.sin(i * 1.047) * 0.42, 0], [0, 0, i * 1.047]])]),
    berry: () => bake([[ico(0.24), "#e8425a", [0.14, 0.32, 0]], [ico(0.24), "#ff6a7a", [-0.16, 0.34, 0.08]], [ico(0.22), "#d02f4a", [0, 0.52, -0.06]], [cone(0.2, 0.2, 5), "#3f8a56", [0, 0.76, 0]]]),
    shell: () => bake([[cone(0.42, 0.6, 7), "#ffd9c4", [0, 0.44, 0], [0.5, 0, 0.3], [1, 1, 0.55]], [cone(0.26, 0.4, 7), "#f0906a", [0, 0.5, 0.14], [0.5, 0, 0.3], [1, 1, 0.5]]]),
  })[g]());
}

export const props = {
  beacon: () => once("beacon", () => bake([
    [cyl(1.3, 1.8, 1.0, 8), "#8a7f8c", [0, 0.4, 0]], [cyl(0.85, 1.15, 3.4, 8), "#b5a9ac", [0, 2.4, 0]], [cyl(1.02, 1.02, 0.22, 8), "#8a7f8c", [0, 3.0, 0]], [cyl(1.3, 0.8, 0.6, 8), "#6a5f72", [0, 4.3, 0]], [cyl(1.36, 1.36, 0.16, 8), "#d9a441", [0, 4.62, 0]],
    [cyl(0.13, 0.13, 1.5, 5), "#6a4030", [0.1, 4.75, 0], [0, 0.4, 1.4]], [cyl(0.13, 0.13, 1.5, 5), "#7a4a2e", [-0.1, 4.85, 0], [1.4, 0.4, 0.3]], [box(0.7, 1.1, 0.3), "#5a3a44", [0, 1.3, 1.08], [-0.08, 0, 0]],
  ])),
  hearth: () => once("hearth", () => bake([
    [cyl(4.2, 4.8, 0.5, 10), "#8a7f8c", [0, 0.1, 0]], [cyl(2.4, 2.9, 0.9, 10), "#a99ca4", [0, 0.6, 0]], [cyl(2.7, 1.9, 1.0, 10), "#5a4a60", [0, 1.5, 0]], [cyl(2.8, 2.8, 0.2, 10), "#d9a441", [0, 2.0, 0]],
    ...[0, 1, 2, 3].map((i): Piece => [cyl(0.2, 0.2, 2.6, 5), "#7a4a2e", [0, 2.2, 0], [1.35, i * 0.8, 0]]),
  ])),
  pillar: () => once("pillar", () => bake([[cyl(0.55, 0.8, 4.2, 6), "#a99ca4", [0, 1.9, 0]], [box(1.5, 0.4, 1.5), "#8a7f8c", [0, 4.1, 0]], [oct(0.4), "#d9a441", [0, 4.7, 0]]])),
  house: (i: number) => once(`house-${i}`, () => bake([
    [box(3.4, 2.2, 3.0), ["#ecd9b8", "#d9c0a0", "#e6cfc0"][i % 3], [0, 1.0, 0]], [cyl(0.02, 2.9, 2.0, 4), ["#a8432f", "#6f4a7a", "#2f7a78"][i % 3], [0, 3.05, 0], [0, Math.PI / 4, 0], [1, 1, 0.92]], [box(0.8, 1.4, 0.12), "#5a3428", [0.4, 0.6, 1.52]],
    [box(0.62, 0.62, 0.1), "#ffd27a", [-0.95, 1.2, 1.52]], [box(0.1, 0.62, 0.62), "#ffd27a", [1.72, 1.2, 0]], [box(0.55, 1.3, 0.55), "#7d6a78", [-0.9, 3.4, -0.5]],
  ])),
  tent: () => once("tent", () => bake([[cone(1.7, 1.9, 5), "#46296e", [0, 0.85, 0]], [cone(0.5, 1.1, 4), "#1c1030", [0, 0.5, 1.15], [-0.6, 0, 0]], [cyl(0.05, 0.05, 1.2, 4), "#c9b2e8", [0, 2.0, 0]], [oct(0.22), "#e07ab0", [0, 2.6, 0]]])),
  chest: () => once("chest", () => bake([[box(1.1, 0.6, 0.76), "#8a4f2e", [0, 0.3, 0]], [box(1.16, 0.12, 0.82), "#d9a441", [0, 0.1, 0]], [box(0.22, 0.26, 0.1), "#ffd84a", [0, 0.5, 0.42]]])),
  lid: () => once("lid", () => bake([[cyl(0.4, 0.4, 1.12, 8), "#a8623a", [0, 0, 0.38], [0, 0, Math.PI / 2], [0.7, 1, 1]], [box(0.18, 0.34, 0.84), "#d9a441", [0, 0.12, 0.38]]])),
  coin: () => once("coin", () => bake([[cyl(0.42, 0.42, 0.12, 8), "#ffc62e", [0, 0, 0], [Math.PI / 2, 0, 0]], [cyl(0.31, 0.31, 0.15, 8), "#ffe27a", [0, 0, 0], [Math.PI / 2, 0, 0]], [oct(0.17), "#e07a1a", [0, -0.02, 0], [0, 0, 0], [0.8, 1.3, 0.62]]])),
  gate: () => once("gate", () => bake([[cyl(0.34, 0.5, 1.7, 5), "#e6dcc8", [1.7, 0.75, 0]], [cyl(0.34, 0.5, 1.7, 5), "#e6dcc8", [-1.7, 0.75, 0]], [oct(0.36), "#2fc4b8", [1.7, 2.0, 0]], [oct(0.36), "#2fc4b8", [-1.7, 2.0, 0]]])),
  ember: () => once("ember", () => bake([[oct(0.24), "#ff5a5a", [0.13, 0.12, 0]], [oct(0.24), "#ff5a5a", [-0.13, 0.12, 0]], [oct(0.28), "#ff5a5a", [0, -0.04, 0]]])),
  parcel: () => once("parcel", () => bake([[box(0.5, 0.42, 0.4), "#d8a86a"], [box(0.52, 0.1, 0.42), "#c4503a"], [box(0.1, 0.44, 0.42), "#c4503a"]])),
  gem: () => once("gem", () => bake([[oct(0.3), "#2fc4b8", [0, 0, 0], [0, 0, 0], [0.8, 1.35, 0.8]]])),
};

/** Trees, rocks and ground plants. Tints come from the theme through instance colours. */
export const plants = {
  round: () => once("tree-round", () => bake([[cyl(0.16, 0.26, 1.7, 5), "#7a5a4a", [0, 0.75, 0]], [ico(1.25), "#ffffff", [0, 2.5, 0], [0.3, 0.2, 0], [1, 0.9, 1]], [ico(0.85), "#e2e2e2", [0.75, 1.95, 0.3]], [ico(0.75), "#f0f0f0", [-0.65, 3.1, -0.25]]])),
  pine: () => once("tree-pine", () => bake([[cyl(0.16, 0.24, 1.0, 5), "#6a4c42", [0, 0.4, 0]], [cone(1.35, 1.7, 7), "#d8d8d8", [0, 1.6, 0]], [cone(1.05, 1.5, 7), "#ececec", [0, 2.6, 0], [0, 0.4, 0]], [cone(0.7, 1.4, 7), "#ffffff", [0, 3.6, 0], [0, 0.8, 0]]])),
  bare: () => once("tree-bare", () => bake([[cyl(0.12, 0.3, 2.6, 5), "#ffffff", [0, 1.2, 0], [0, 0, 0.08]], [cyl(0.05, 0.13, 1.5, 4), "#e8e8e8", [0.5, 2.5, 0], [0, 0, -0.8]], [cyl(0.05, 0.12, 1.3, 4), "#e8e8e8", [-0.5, 2.3, 0.2], [0.3, 0, 0.9]], [cyl(0.04, 0.1, 1.2, 4), "#e8e8e8", [-0.05, 2.9, -0.3], [-0.5, 0, 0.1]]])),
  rock: () => once("rock", () => bake([[dod(0.9), "#ffffff", [0, 0.35, 0], [0.4, 0.2, 0], [1.1, 0.8, 0.95]], [dod(0.5), "#dcdcdc", [0.85, 0.15, 0.3]]])),
  tuft: () => once("tuft", () => bake([[cone(0.09, 0.62, 3), "#ffffff", [0, 0.28, 0]], [cone(0.08, 0.5, 3), "#dedede", [0.16, 0.2, 0.05], [0, 0, -0.4]], [cone(0.08, 0.5, 3), "#dedede", [-0.15, 0.2, 0.06], [0.2, 0, 0.45]]])),
  bloom: () => once("bloom", () => bake([[cyl(0.02, 0.03, 0.4, 3), "#5f7a4a", [0, 0.18, 0]], [oct(0.15), "#ffffff", [0, 0.46, 0]], [oct(0.11), "#f0f0f0", [0.16, 0.32, 0.06]], [oct(0.11), "#f0f0f0", [-0.13, 0.34, -0.06]]])),
};
