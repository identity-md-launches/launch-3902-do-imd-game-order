// The island itself, as plain maths. The game draws it and tools/validate-level.mjs walks it, so
// a level that passes the tool is walkable in the game. No DOM and no three.js in here.

export const CELL = 2.4;
export const WALK_SPEED = 7.8;
export const DEEP = -0.45;
export const STEEP = 1.15;

/** Small seeded random generator: same seed, same island. @param {number} seed */
export function randomFrom(seed) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** @param {number} a @param {number} b @param {number} v */
export function smooth(a, b, v) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/** 2D gradient noise, about -0.8 to 0.8. @param {number} seed */
export function makeNoise(seed) {
  const rnd = randomFrom(seed + 17);
  const gx = new Float32Array(256), gz = new Float32Array(256), perm = new Uint8Array(512);
  const order = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (let i = 0; i < 256; i++) {
    const a = rnd() * Math.PI * 2;
    gx[i] = Math.cos(a); gz[i] = Math.sin(a);
    perm[i] = perm[i + 256] = order[i];
  }
  /** @param {number} x @param {number} z */
  return (x, z) => {
    const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi;
    const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
    const g = (/** @type {number} */ ix, /** @type {number} */ iz) => {
      const h = perm[perm[(xi + ix) & 255] + ((zi + iz) & 255)];
      return gx[h] * (fx - ix) + gz[h] * (fz - iz);
    };
    const a = g(0, 0) + (g(1, 0) - g(0, 0)) * u, b = g(0, 1) + (g(1, 1) - g(0, 1)) * u;
    return (a + (b - a) * v) * 1.5;
  };
}

/**
 * Everything in a level that needs level ground under it.
 * @param {any} level @returns {{x:number,z:number,r:number}[]}
 */
export function padsOf(level) {
  const pads = [{ ...level.spawn, r: 13 }, { ...level.hearth, r: 15 }];
  for (const b of level.beacons ?? []) pads.push({ x: b.x, z: b.z, r: 7 });
  for (const c of level.camps ?? []) pads.push({ x: c.x, z: c.z, r: 6 });
  for (const p of level.people ?? []) pads.push({ x: p.x, z: p.z, r: 3 });
  for (const c of level.chests ?? []) pads.push({ x: c.x, z: c.z, r: 2 });
  return pads;
}

/**
 * Builds the height grid and the walking helpers for one level.
 * @param {any} level needs seed, size, hills, spawn, hearth and optionally beacons, camps, people, chests
 */
export function createTerrain(level) {
  const R = level.size, hills = level.hills;
  const noise = makeNoise(level.seed);
  const shape = (/** @type {number} */ x, /** @type {number} */ z) => {
    const d = Math.hypot(x, z) / R + noise(x / 46 + 9.3, z / 46 - 4.1) * 0.17 + noise(x / 17, z / 17) * 0.04;
    const shore = 1 - smooth(0.8, 1.03, d), inland = 1 - smooth(0.6, 0.94, d);
    const roll = noise(x / 36 + 3, z / 36 + 50) * 0.75 + noise(x / 15 - 20, z / 15) * 0.25;
    const ridge = Math.max(0, noise(x / 50 + 31.7, z / 50 + 77.2) - 0.1);
    return -5.5 + shore * 7.6 + inland * (0.8 + roll * 3.4 * (0.4 + hills) + ridge * ridge * 74 * hills);
  };
  const pads = padsOf(level).map((p) => ({ ...p, h: Math.max(1.5, Math.min(9, shape(p.x, p.z))) }));
  const half = Math.ceil((R + 28) / CELL), N = half * 2, W = N + 1, ORIGIN = -half * CELL;
  const heights = new Float32Array(W * W);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x = ORIGIN + i * CELL, z = ORIGIN + j * CELL;
    let h = shape(x, z);
    for (const p of pads) {
      const w = 1 - smooth(p.r, p.r * 2 + 3, Math.hypot(x - p.x, z - p.z));
      if (w > 0) h += (p.h - h) * w;
    }
    heights[j * W + i] = h;
  }

  /** Exact height of the drawn triangle under a point. @param {number} x @param {number} z */
  const height = (x, z) => {
    const fx = (x - ORIGIN) / CELL, fz = (z - ORIGIN) / CELL;
    const i = Math.floor(fx), j = Math.floor(fz);
    if (i < 0 || j < 0 || i >= N || j >= N) return -6;
    const u = fx - i, v = fz - j, k = j * W + i;
    const a = heights[k], b = heights[k + 1], c = heights[k + W], d = heights[k + W + 1];
    if ((i + j) & 1) return u + v < 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
    return u > v ? a + (b - a) * u + (d - b) * v : a + (d - c) * u + (c - a) * v;
  };
  /** @param {number} x @param {number} z */
  const slope = (x, z) => Math.hypot(height(x + 0.8, z) - height(x - 0.8, z), height(x, z + 0.8) - height(x, z - 0.8)) / 1.6;
  /** @param {number} x @param {number} z */
  const walkable = (x, z) => height(x, z) > DEEP && slope(x, z) < STEEP;

  // Walking distances from one point to everywhere (Dijkstra on the height grid).
  const open = new Uint8Array(W * W);
  for (let j = 1; j < N; j++) for (let i = 1; i < N; i++) {
    // A cell is open only with a little margin, so a route never needs a pixel-perfect step.
    const x = ORIGIN + i * CELL, z = ORIGIN + j * CELL;
    open[j * W + i] = height(x, z) > DEEP + 0.2 && slope(x, z) < STEEP - 0.12 ? 1 : 0;
  }
  /** @param {number} x @param {number} z nearest open grid node, or -1 */
  const nodeAt = (x, z) => {
    const ci = Math.round((x - ORIGIN) / CELL), cj = Math.round((z - ORIGIN) / CELL);
    let best = -1, bd = 1e9;
    for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) {
      if (i < 1 || j < 1 || i >= N || j >= N || !open[j * W + i]) continue;
      const d = Math.hypot(ORIGIN + i * CELL - x, ORIGIN + j * CELL - z);
      if (d < bd) { bd = d; best = j * W + i; }
    }
    return best;
  };
  const steps = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  /** @param {{x:number,z:number}} from */
  const walkFrom = (from) => {
    const cost = new Float64Array(W * W).fill(Infinity), len = new Float64Array(W * W).fill(Infinity), prev = new Int32Array(W * W).fill(-1);
    /** @type {[number, number][]} */
    const heap = [];
    const push = (/** @type {number} */ c, /** @type {number} */ n) => {
      let i = heap.length; heap.push([c, n]);
      while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; }
    };
    const pop = () => {
      const top = heap[0], last = heap.pop();
      if (heap.length && last) {
        heap[0] = last; let i = 0;
        for (;;) {
          const l = i * 2 + 1, r = l + 1; let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
          if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
          if (m === i) break;
          [heap[m], heap[i]] = [heap[i], heap[m]]; i = m;
        }
      }
      return top;
    };
    const s = nodeAt(from.x, from.z);
    if (s >= 0) { cost[s] = 0; len[s] = 0; push(0, s); }
    while (heap.length) {
      const [c, n] = pop();
      if (c > cost[n]) continue;
      const i = n % W, j = (n - i) / W;
      for (const [di, dj, dl] of steps) {
        const m = (j + dj) * W + i + di;
        if (!open[m] || (di && dj && (!open[j * W + i + di] || !open[(j + dj) * W + i]))) continue;
        const rise = Math.abs(heights[m] - heights[n]), nc = c + dl * CELL + rise * 3 + (heights[m] < 0.2 ? 4 : 0);
        if (nc < cost[m]) { cost[m] = nc; len[m] = len[n] + dl * CELL; prev[m] = n; push(nc, m); }
      }
    }
    return {
      /** Walking distance in metres, Infinity when there is no way. @param {number} x @param {number} z */
      distance: (x, z) => { const n = nodeAt(x, z); return n < 0 ? Infinity : len[n]; },
      /** @param {number} x @param {number} z @returns {{x:number,z:number}[]} */
      path: (x, z) => {
        const out = [];
        let n = nodeAt(x, z);
        if (n < 0 || len[n] === Infinity) return out;
        while (n >= 0) { const i = n % W; out.push({ x: ORIGIN + i * CELL, z: ORIGIN + ((n - i) / W) * CELL }); n = prev[n]; }
        return out.reverse();
      },
    };
  };
  return { size: R, cells: N, width: W, origin: ORIGIN, heights, height, slope, walkable, walkFrom, shape };
}
