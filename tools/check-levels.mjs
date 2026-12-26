#!/usr/bin/env node
// Checks levels/index.json and every level it lists. Runs before each build.
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { checkLevel, coinSpots, taskCount } from "../src/shared/level-rules.mjs";

const dir = fileURLToPath(new URL("../levels/", import.meta.url));
const index = JSON.parse(readFileSync(dir + "index.json", "utf8"));
const problems = [];
if (!Array.isArray(index)) problems.push("index.json: must be a list");
const listed = new Set();
for (const row of Array.isArray(index) ? index : []) {
  if (listed.has(row.id)) problems.push(`index.json: "${row.id}" is listed twice`);
  listed.add(row.id);
  let level;
  try { level = JSON.parse(readFileSync(`${dir}${row.id}.json`, "utf8")); } catch (error) { problems.push(`${row.id}: ${error.message}`); continue; }
  const found = checkLevel(level, row.id);
  problems.push(...found.map((p) => `${row.id}: ${p}`));
  for (const k of ["name", "summary", "theme", "difficulty"]) if (row[k] !== level[k]) problems.push(`index.json: ${k} of "${row.id}" differs from levels/${row.id}.json`);
  if (!found.length) console.log(`${row.id}: ok, ${coinSpots(level).length} coins, ${taskCount(level)} tasks`);
}
for (const f of readdirSync(dir)) if (f !== "index.json" && !listed.has(f.replace(/\.json$/, ""))) problems.push(`index.json: levels/${f} is not listed`);
for (const p of problems) console.error(p);
process.exit(problems.length ? 1 : 0);
