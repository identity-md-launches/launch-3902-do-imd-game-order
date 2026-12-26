# Validation

What was run on the finished source on 26 December 2026, on Linux with Node 24. This is the builder's own record.

**Status: complete for the stated scope**, with the limits listed at the end.

## Scope

One page: first screen, play, talk, pause and end screens, three islands, the level checker. No sign-in, theme switch or translation exists, so those checks do not apply. The browser was Playwright's Chromium with a software renderer. Tests of play used `dist/`, served under a subpath.

## Commands

| Command | Result |
| --- | --- |
| `npm run typecheck` | Exit 0 |
| `npm run build` | Exit 0. All three levels pass, `dist/` is 1.1 MB |
| `node tools/validate-level.mjs levels/<id>.json` | `ok` and exit 0 for each level, and for the example in LEVELS.md |
| The same tool on 13 broken inputs | 12 were refused with exit 1 and a named reason: unknown field, wrong theme, wrong id, place in the sea, too many coin groups, race too short, missing camp, null beacon, text as a number, too few coins, broken JSON, missing file. The 13th cut the daylight to 120 seconds, which is still within the rules, so it passed |
| `taste.mjs` (design probe) | 16 of 16 checks, at 320, 390 and 1440 wide |

## Play tests in the browser

- **Keyboard only:** choose a level with the arrow keys, start with Enter, walk, strike, roll, look around, pause, resume, mute, restart, leave. The clock stops in pause, and Tab stays inside the dialog.
- **Touch** at 360x740: stick, look, strike, roll, pause, restart.
- **Frames:** plays in a plain frame, and in a sandboxed frame without storage. The sandboxed test server sent `Access-Control-Allow-Origin`, see Limits.
- **Play to earn:** `start` and `end` pair up across restart and leaving. Each coin and task is reported once. The game also ran without the object.
- **Requests:** only files of this site. The first screen reads `levels/index.json` and no level. No audio context exists before the first press.
- **A broken level** is skipped with a message, and the next one starts.
- **Sizes:** 320x568, 360x640, 390x844, 768x1024, 844x390, 1024x640, 1920x1080 and 2560x1300. Start is on the first screen, nothing scrolls sideways, and the play panels do not overlap or leave the window.

## Full rounds by a bot

A test build with the same source let a script play whole rounds through the game's own step function. It walks known routes and dodges about 80% of attacks it can see. The last run, two rounds an island:

| Island | Rounds won | Time played | Coins | Tasks | Worth |
| --- | --- | --- | --- | --- | --- |
| Heather Reach | 2 of 2 | 168 to 174 s | 74 to 75 of 80 | 9 of 9 | 910 to 915 |
| Frostfell Skerry | 2 of 2 | 212 to 228 s | 66 to 67 of 76 | 10 of 10 | 930 to 935 |
| Cinder Crown | 2 of 2 | 345 to 355 s | 55 of 56 | 12 of 12 | 995 |

In the tuning run before it, with the same rules, the bot won 3 of 6 rounds on Cinder Crown. A bot knows the way, so expect people to take longer.

## Cost of drawing

About 80 draw calls and 127,000 to 197,000 triangles a frame, 0.01 ms for one game step and about 0.13 s to build an island. Memory use for shapes did not grow over eight restarts. The game lowers its drawing resolution, and then drops shadows, when frames take longer than about 21 ms.

## Better Interface review

| Domain | Coverage |
| --- | --- |
| Accessibility | Checked: keyboard path, visible focus on the level list and Resume, names on icon buttons, dialog focus, reduced motion rules in source. Not reviewed: screen reader, browser zoom at 200%, forced colours |
| Layout | Checked: eight sizes, long level list, overlap and overflow. Right-to-left was not checked |
| Writing | Checked: verb-first buttons, one sentence on how to play, errors that say what to do |
| Typography | Checked: five sizes, two families, wrapping at 320 and 390 |
| Colors | Checked: the probe's contrast check on the first screen, and token pairs by calculation (see DESIGN.md). Text over the island was calculated, not measured on screen |
| UI | Checked: pressed and focus states in screenshots or tests, hover and disabled in source |

### Findings, all fixed

| Severity | Finding | Source | Fix | Recheck |
| --- | --- | --- | --- | --- |
| HIGH | Start did nothing in a sandboxed frame without `allow-forms`, because the browser blocks form submits | `src/ui/Menu.tsx:17` | Start is a plain button. Enter still works from the level list | Passes in a frame with `sandbox="allow-scripts"` |
| HIGH | At 360x640 and 320x568 Start was below the edge of the first screen | `src/styles.css:144` | The summary is dropped on small phones, and Start is sticky | Visible at all eight sizes, and with 12 levels |
| HIGH | The route finder compared 32-bit and 64-bit numbers, so it skipped open ground and could run without end | `src/shared/terrain.mjs:130` | Costs are kept as 64-bit numbers | A level is checked in well under a second |
| MEDIUM | On wide screens the game name pushed the mute button off the sheet | `src/styles.css:11` | The display size stops at 3.25rem | Seen in the 1280 screenshot |
| MEDIUM | Trees, roofs and pillars could fill the camera, and the hearth beam hid the warden | `src/game/world.ts:142` | The camera moves in past crowns and roofs, pillars are lower, the beam dims in the fight | Seen in the warden screenshot |
| MEDIUM | Hovered buttons had 3.94:1 text, and red on the glass panels had 3.93:1 over white | `src/styles.css:9` | New hover step, and denser glass | 7.46:1 and 4.82:1, computed from the tokens |
| MEDIUM | A key mashed at the moment of defeat could press Play again | `src/ui/Dialogs.tsx:6` | The end screen takes focus after 0.7 seconds | Read from source |
| LOW | Hover colour stayed on after a tap | `src/styles.css:70` | Hover rules apply only where a pointer hovers | Read from source |
| LOW | Markers could sit on the touch stick | `src/game/game.ts:457` | Markers stay higher on touch screens | Read from source |

## Limits

- **Not tried on a real phone or graphics card.** Smoothness is judged from the drawing cost above, not from a measured frame rate.
- **Safari was not tested.** WebKit could not start on the build machine because system libraries were missing.
- Sound was checked for when it starts, not by ear.
- A sandboxed frame without `allow-same-origin` needs the host to send `Access-Control-Allow-Origin`, or the browser refuses to load the script and levels. In such a frame, the best score lasts only for that visit.
