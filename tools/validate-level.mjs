#!/usr/bin/env node
// Checks one level file: node tools/validate-level.mjs levels/<id>.json
// Prints "ok" and exits with 0, or names every problem and exits with 1.
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { checkLevel } from "../src/shared/level-rules.mjs";

const file = process.argv[2];
let problems;
if (!file) problems = ["name a file: node tools/validate-level.mjs levels/<id>.json"];
else {
  try {
    problems = checkLevel(JSON.parse(readFileSync(file, "utf8")), basename(file).replace(/\.json$/, ""));
  } catch (error) {
    problems = [error instanceof Error ? error.message : String(error)];
  }
}
if (problems.length) {
  for (const p of problems) console.error(p);
  process.exit(1);
}
console.log("ok");
