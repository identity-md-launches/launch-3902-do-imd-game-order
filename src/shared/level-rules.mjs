// The one set of level rules. The game runs it before a round and tools/validate-level.mjs runs it
// from the command line, so both accept exactly the same files. LEVELS.md explains every field.
import { createTerrain, WALK_SPEED } from "./terrain.mjs";

export const THEMES = ["heather", "frost", "ember"];
export const ENEMIES = ["murk", "thornback", "mothling"];
export const ITEMS = ["blade", "sling", "maul", "charm", "boots", "oil", "pie"];
export const LOOKS = ["farmer", "smith", "child", "elder", "sailor"];
export const GOODS = ["glowcap", "feather", "cog", "berry", "shell"];
export const ERRANDS = ["gather", "deliver", "hunt", "race"];
export const COIN_WORTH = 5, TASK_WORTH = 60, ROUND_CAP = 1000;
/** A coin flies to the player from this far away, so none may start this close to spawn. */
export const COIN_REACH = 2.4;
/** Coins closer than this would pay for one step. The tightest ring, 12 coins at radius 1.5, still fits. */
export const COIN_GAP = 0.75;

/** Every coin of a level as a point. @param {any} level @returns {{x:number,z:number}[]} */
export function coinSpots(level) {
  const out = [];
  for (const c of level.coins) {
    if (c.shape === "spot") out.push({ x: c.x, z: c.z });
    else if (c.shape === "ring") for (let i = 0; i < c.count; i++) {
      const a = (i / c.count) * Math.PI * 2;
      out.push({ x: c.x + Math.cos(a) * c.radius, z: c.z + Math.sin(a) * c.radius });
    } else for (let i = 0; i < c.count; i++) {
      const t = c.count === 1 ? 0 : i / (c.count - 1);
      out.push({ x: c.x + (c.toX - c.x) * t, z: c.z + (c.toZ - c.z) * t });
    }
  }
  return out;
}

/** Beacons, errands and the warden: each is one task. @param {any} level */
export function taskCount(level) {
  return level.beacons.length + 1 + level.people.filter((/** @type {any} */ p) => p.errand).length;
}

/**
 * Returns every problem found, in plain words. An empty list means the level is good.
 * @param {any} level the parsed JSON @param {string} [expectedId] the file name without .json
 * @returns {string[]}
 */
export function checkLevel(level, expectedId) {
  /** @type {string[]} */
  const bad = [];
  const isObj = (/** @type {any} */ v) => v !== null && typeof v === "object" && !Array.isArray(v);
  if (!isObj(level)) return ["the file must hold one JSON object"];
  const keys = (/** @type {any} */ o, /** @type {string} */ at, /** @type {string[]} */ allowed) => {
    for (const k of Object.keys(o)) if (!allowed.includes(k)) bad.push(`${at}${k}: unknown field (allowed: ${allowed.join(", ")})`);
  };
  const num = (/** @type {any} */ o, /** @type {string} */ k, /** @type {string} */ at, /** @type {number} */ lo, /** @type {number} */ hi, whole = false) => {
    const v = o[k];
    if (typeof v !== "number" || !Number.isFinite(v) || v < lo || v > hi || (whole && !Number.isInteger(v))) {
      bad.push(`${at}${k}: must be a ${whole ? "whole " : ""}number from ${lo} to ${hi}, got ${JSON.stringify(v)}`);
      return false;
    }
    return true;
  };
  const text = (/** @type {any} */ o, /** @type {string} */ k, /** @type {string} */ at, /** @type {number} */ max) => {
    const v = o[k];
    if (typeof v !== "string" || !v.trim() || v.length > max) bad.push(`${at}${k}: must be text of 1 to ${max} characters`);
  };
  const oneOf = (/** @type {any} */ o, /** @type {string} */ k, /** @type {string} */ at, /** @type {string[]} */ set) => {
    if (!set.includes(o[k])) { bad.push(`${at}${k}: must be one of ${set.join(", ")}, got ${JSON.stringify(o[k])}`); return false; }
    return true;
  };
  const list = (/** @type {any} */ o, /** @type {string} */ k, /** @type {string} */ at, /** @type {number} */ lo, /** @type {number} */ hi) => {
    const v = o[k];
    if (!Array.isArray(v) || v.length < lo || v.length > hi || !v.every(isObj)) { bad.push(`${at}${k}: must be a list of ${lo} to ${hi} objects`); return []; }
    return v;
  };
  const ident = (/** @type {any} */ o, /** @type {string} */ at, /** @type {Set<string>} */ seen) => {
    if (typeof o.id !== "string" || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(o.id)) bad.push(`${at}id: must be 1 to 40 lowercase letters, digits or hyphens`);
    else if (seen.has(o.id)) bad.push(`${at}id: "${o.id}" is used twice`);
    else seen.add(o.id);
  };
  const point = (/** @type {any} */ o, /** @type {string} */ at) => { const x = num(o, "x", at, -150, 150), z = num(o, "z", at, -150, 150); return x && z; };
  const guards = (/** @type {any} */ o, /** @type {string} */ at) => {
    let total = 0;
    list(o, "guards", at, 1, 3).forEach((/** @type {any} */ g, /** @type {number} */ i) => {
      const a = `${at}guards[${i}].`;
      keys(g, a, ["type", "count"]); oneOf(g, "type", a, ENEMIES);
      if (num(g, "count", a, 1, 6, true)) total += g.count;
    });
    if (total > 8) bad.push(`${at}guards: at most 8 enemies in one place, got ${total}`);
  };

  keys(level, "", ["id", "name", "summary", "difficulty", "seed", "theme", "size", "hills", "daylight", "hearts", "spawn", "hearth", "beacons", "camps", "people", "chests", "coins"]);
  ident(level, "", new Set());
  if (expectedId !== undefined && level.id !== expectedId) bad.push(`id: must match the file name "${expectedId}"`);
  text(level, "name", "", 24); text(level, "summary", "", 90);
  num(level, "difficulty", "", 1, 5, true); num(level, "seed", "", 1, 999999, true);
  oneOf(level, "theme", "", THEMES);
  num(level, "size", "", 80, 140); num(level, "hills", "", 0, 1);
  num(level, "daylight", "", 120, 480, true); num(level, "hearts", "", 3, 8, true);
  if (!isObj(level.spawn)) bad.push("spawn: must be an object with x and z"); else { keys(level.spawn, "spawn.", ["x", "z"]); point(level.spawn, "spawn."); }
  if (!isObj(level.hearth)) bad.push("hearth: must be an object"); else {
    keys(level.hearth, "hearth.", ["name", "x", "z", "warden", "health"]);
    text(level.hearth, "name", "hearth.", 24); text(level.hearth, "warden", "hearth.", 24);
    point(level.hearth, "hearth."); num(level.hearth, "health", "hearth.", 20, 90, true);
  }
  const beacons = list(level, "beacons", "", 2, 6), camps = list(level, "camps", "", 0, 6), people = list(level, "people", "", 1, 9);
  const chests = list(level, "chests", "", 1, 10), coins = list(level, "coins", "", 1, 40);
  const ids = new Set(), campIds = new Set(), peopleIds = new Set();
  beacons.forEach((b, i) => {
    const at = `beacons[${i}].`;
    keys(b, at, ["id", "name", "x", "z", "guards", "bonus"]); ident(b, at, ids); text(b, "name", at, 24); point(b, at); guards(b, at); num(b, "bonus", at, 0, 120, true);
  });
  camps.forEach((c, i) => {
    const at = `camps[${i}].`;
    keys(c, at, ["id", "name", "x", "z", "guards"]); ident(c, at, campIds); text(c, "name", at, 24); point(c, at); guards(c, at);
  });
  people.forEach((p, i) => ident(p, `people[${i}].`, peopleIds));
  const hunted = new Set();
  people.forEach((p, i) => {
    const at = `people[${i}].`;
    keys(p, at, ["id", "name", "look", "x", "z", "greeting", "errand"]);
    text(p, "name", at, 24); oneOf(p, "look", at, LOOKS); point(p, at); text(p, "greeting", at, 160);
    if (p.errand === undefined) return;
    const e = p.errand, ea = `${at}errand.`;
    if (!isObj(e)) { bad.push(`${at}errand: must be an object`); return; }
    if (!oneOf(e, "type", ea, ERRANDS)) return;
    const extra = /** @type {any} */ ({ gather: ["item", "spots"], deliver: ["to", "seconds"], hunt: ["camp"], race: ["gates", "seconds"] })[e.type];
    keys(e, ea, ["type", "title", "ask", "thanks", "bonus", "reward", ...extra]);
    text(e, "title", ea, 32); text(e, "ask", ea, 200); text(e, "thanks", ea, 160); num(e, "bonus", ea, 0, 90, true);
    if (e.reward !== undefined) oneOf(e, "reward", ea, ITEMS);
    if (e.type === "gather") { oneOf(e, "item", ea, GOODS); list(e, "spots", ea, 3, 8).forEach((s, k) => { keys(s, `${ea}spots[${k}].`, ["x", "z"]); point(s, `${ea}spots[${k}].`); }); }
    if (e.type === "race") { num(e, "seconds", ea, 8, 120); list(e, "gates", ea, 3, 10).forEach((s, k) => { keys(s, `${ea}gates[${k}].`, ["x", "z"]); point(s, `${ea}gates[${k}].`); }); }
    if (e.type === "deliver") { num(e, "seconds", ea, 8, 120); if (!peopleIds.has(e.to) || e.to === p.id) bad.push(`${ea}to: must be the id of another person in this level`); }
    if (e.type === "hunt") {
      if (!campIds.has(e.camp)) bad.push(`${ea}camp: must be the id of a camp in this level`);
      else if (hunted.has(e.camp)) bad.push(`${ea}camp: "${e.camp}" already belongs to another errand`);
      hunted.add(e.camp);
    }
  });
  chests.forEach((c, i) => { const at = `chests[${i}].`; keys(c, at, ["x", "z", "item"]); point(c, at); oneOf(c, "item", at, ITEMS); });
  coins.forEach((c, i) => {
    const at = `coins[${i}].`;
    if (!oneOf(c, "shape", at, ["line", "ring", "spot"])) return;
    keys(c, at, ["shape", "x", "z", .../** @type {any} */ ({ line: ["toX", "toZ", "count"], ring: ["radius", "count"], spot: [] })[c.shape]]);
    point(c, at);
    if (c.shape !== "spot") num(c, "count", at, 2, 12, true);
    if (c.shape === "ring") num(c, "radius", at, 1.5, 12);
    if (c.shape === "line") { num(c, "toX", at, -150, 150); num(c, "toZ", at, -150, 150); }
  });
  if (bad.length) return bad;

  // The fields are fine. Now check the round itself: size, distances and that every spot can be reached.
  const spots = coinSpots(level), tasks = taskCount(level);
  if (spots.length < 20 || spots.length > 100) bad.push(`coins: a level needs 20 to 100 coins in all, got ${spots.length}`);
  const worth = spots.length * COIN_WORTH + tasks * TASK_WORTH;
  if (worth > ROUND_CAP) bad.push(`coins and tasks: ${spots.length} coins x ${COIN_WORTH} + ${tasks} tasks x ${TASK_WORTH} = ${worth}, more than the ${ROUND_CAP} one round can pay`);
  if (worth < 600) bad.push(`coins and tasks: ${spots.length} coins x ${COIN_WORTH} + ${tasks} tasks x ${TASK_WORTH} = ${worth}, a good round needs at least 600`);

  const land = createTerrain(level), fromSpawn = land.walkFrom(level.spawn);
  /** @type {[string, {x:number,z:number}][]} */
  const places = [["spawn", level.spawn], ["hearth", level.hearth]];
  beacons.forEach((b, i) => places.push([`beacons[${i}] (${b.id})`, b]));
  camps.forEach((c, i) => places.push([`camps[${i}] (${c.id})`, c]));
  people.forEach((p, i) => places.push([`people[${i}] (${p.id})`, p]));
  chests.forEach((c, i) => places.push([`chests[${i}]`, c]));
  const solid = places.slice();
  people.forEach((p, i) => {
    (p.errand?.spots ?? []).forEach((/** @type {any} */ s, /** @type {number} */ k) => places.push([`people[${i}].errand.spots[${k}]`, s]));
    (p.errand?.gates ?? []).forEach((/** @type {any} */ s, /** @type {number} */ k) => places.push([`people[${i}].errand.gates[${k}]`, s]));
  });
  /** @type {[string, {x:number,z:number}][]} */
  const single = coins.flatMap((c, i) => coinSpots({ coins: [c] }).map((s, k) => /** @type {[string, {x:number,z:number}]} */ ([`coins[${i}] coin ${k + 1}`, s])));
  places.push(...single);
  for (const [name, p] of places) {
    if (land.shape(p.x, p.z) < -0.2 && land.height(p.x, p.z) < 0) bad.push(`${name}: (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) is in the sea; move it toward (0, 0)`);
    else if (!land.walkable(p.x, p.z)) bad.push(`${name}: (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) is on a cliff or in deep water; move it a few metres`);
    else if (fromSpawn.distance(p.x, p.z) === Infinity) bad.push(`${name}: (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) cannot be reached on foot from spawn`);
  }
  const gap = (/** @type {any} */ a, /** @type {any} */ b) => Math.hypot(a.x - b.x, a.z - b.z);
  for (let i = 0; i < solid.length; i++) for (let j = i + 1; j < solid.length; j++) {
    if (gap(solid[i][1], solid[j][1]) < 3) bad.push(`${solid[i][0]} and ${solid[j][0]}: must be at least 3 apart`);
  }
  single.forEach(([name, s], i) => {
    if (gap(s, level.spawn) <= COIN_REACH) bad.push(`${name}: must be more than ${COIN_REACH} from spawn, or it is collected without a step`);
    const twin = single.slice(0, i).find(([, o]) => gap(s, o) < COIN_GAP);
    if (twin) bad.push(`${name}: must be at least ${COIN_GAP} from every other coin, but ${twin[0]} is ${gap(s, twin[1]).toFixed(2)} away`);
  });
  [...beacons.map((b, i) => [`beacons[${i}] (${b.id})`, b]), ["hearth", level.hearth]].forEach(([n, b]) => { if (gap(b, level.spawn) < 28) bad.push(`${n}: must be at least 28 from spawn`); });
  camps.forEach((c, i) => { if (gap(c, level.spawn) < 24) bad.push(`camps[${i}] (${c.id}): must be at least 24 from spawn`); });
  beacons.forEach((b, i) => { if (gap(b, level.hearth) < 26) bad.push(`beacons[${i}] (${b.id}): must be at least 26 from hearth`); });
  if (bad.length) return bad;

  /** Time limits must be possible: walking the route may use at most 80% of the clock. */
  const legs = (/** @type {any[]} */ stops) => stops.slice(1).reduce((sum, s, i) => sum + land.walkFrom(stops[i]).distance(s.x, s.z), 0);
  people.forEach((p, i) => {
    const e = p.errand;
    if (e?.type !== "race" && e?.type !== "deliver") return;
    const goal = e.type === "race" ? e.gates : [people.find((/** @type {any} */ q) => q.id === e.to)];
    const need = Math.ceil(legs([p, ...goal]) / WALK_SPEED / 0.8);
    if (e.seconds < need) bad.push(`people[${i}].errand.seconds: ${e.seconds} is too short for this route, use at least ${need}`);
  });
  const tour = legs([level.spawn, ...beacons, level.hearth]) / WALK_SPEED;
  const light = level.daylight + beacons.reduce((s, b) => s + b.bonus, 0);
  if (tour > light * 0.5) bad.push(`daylight: walking past every beacon takes ${Math.ceil(tour)} s, so daylight plus beacon bonuses must be at least ${Math.ceil(tour * 2)}, got ${light}`);
  return bad;
}
