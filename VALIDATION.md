# Validation

What was run on 26 December 2026, on Linux with Node 24. This is the builder's own record. The section "Second round" covers the last source change. The play tests, bot rounds and drawing cost below it are from the first round and were only repeated where that section says so.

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

## Second round

A review reported 12 defects. Each was reproduced on the earlier build in Chromium (software renderer) or with the level checker, fixed, and run again on the rebuilt `dist/`. Tests that need the inside of the game used a test build of the same source.

| Severity | Defect | Fix | Recheck |
| --- | --- | --- | --- |
| HIGH | The checker accepted 84 coins on the spawn point | `src/shared/level-rules.mjs:179`: coins stay more than 2.4 m from spawn and 0.75 m from each other | Refused with exit 1, and the game skips the level. Coins 0.05 m apart are refused too. The three levels and the example pass |
| HIGH | Reloading the page left the arcade round open | `src/game/game.ts:71`: `pagehide` ends the round, and a page the browser brings back opens on the menu | Reload inside a frame gives `start, end`. The return from the back-forward cache was tested with synthetic page events only, because the test browser did not keep the page |
| HIGH | Short upright windows cut the title and mute button | `src/styles.css:170`: separate rules for short and wide, and short and upright. The side sheet has a minimum width, because 480x320 and 600x600 were cut as well | Title, mute and Start visible at 360x480, 390x460, 480x320, 568x320, 600x600, 900x700, 844x390, 390x844 and 360x640 |
| HIGH | Roll covered the hint on a phone held sideways | `src/styles.css:160`: the hint has its own lane | At 480x320 the hint ends at x 292 and Roll starts at 310. No overlap at 568x320, 844x390 or 360x480 |
| HIGH | A 24-letter name pushed the score out of its row | `src/styles.css:58`: names wrap, also in messages and the pause dialog | Row stays 350 px wide at 390 |
| MEDIUM | The first sentence left out the warden | `src/ui/Menu.tsx:20`: new sentence | Seen in screenshots |
| MEDIUM | Start stayed on when no level could load | `src/ui/Menu.tsx:40`: the button becomes "Reload levels" | It fetches the list again, and a round then starts |
| MEDIUM | Space on a focused button swung the weapon | `src/game/input.ts:31`: a focused button keeps Space | Space on Pause pauses. After a mouse click on Mute, Space strikes. Space on the thumb buttons works |
| MEDIUM | The opening message covered the beacon marker | `src/game/game.ts:468`: markers move below panels | No overlap at six sizes from 360x480 to 1280x800 |
| MEDIUM | A beacon with the id `hearth` lit the hearth | `src/game/world.ts:162`: beacon keys have a prefix, for fires and guard groups | Four fires, only that beacon lit. An id `roam` keeps its own guards |
| MEDIUM | LEVELS.md left out ranges for coin lines | `LEVELS.md:155`: ranges and whole numbers stated | Compared with the checker |
| MEDIUM | Very slow frames never lowered the resolution | `src/game/game.ts:532`: long frames count, judged each second or 50 frames, without the longest one | Four frames of 250 ms lower it. Steady 60 frames a second, with or without one 250 ms hitch, do not |

Also run after these changes: a scripted round on each island, moved from goal to goal by the test, was won with every coin counted once and `start` and `end` once each. It did not play the fights or errands.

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
| Layout | Checked: the sizes above, long level list, overlap and overflow. Right-to-left was not checked |
| Writing | Checked: verb-first buttons, one sentence on how to play, errors that say what to do |
| Typography | Checked: five sizes, two families, wrapping at 320 and 390 |
| Colors | Checked: the probe's contrast check on the first screen, and token pairs by calculation (see DESIGN.md). Text over the island was calculated, not measured on screen |
| UI | Checked: pressed and focus states in screenshots or tests, hover and disabled in source |

### Findings, all fixed

| Severity | Finding | Source | Fix | Recheck |
| --- | --- | --- | --- | --- |
| HIGH | Start did nothing in a sandboxed frame without `allow-forms`, because the browser blocks form submits | `src/ui/Menu.tsx:21` | Start is a plain button. Enter still works from the level list | Passes in a frame with `sandbox="allow-scripts"` |
| HIGH | At 360x640 and 320x568 Start was below the edge of the first screen | `src/styles.css:147` | The summary is dropped on small phones, and Start is sticky | Visible at all eight sizes, and with 12 levels |
| HIGH | The route finder compared 32-bit and 64-bit numbers, so it skipped open ground and could run without end | `src/shared/terrain.mjs:130` | Costs are kept as 64-bit numbers | A level is checked in well under a second |
| MEDIUM | On wide screens the game name pushed the mute button off the sheet | `src/styles.css:11` | The display size stops at 3.25rem | Seen in the 1280 screenshot |
| MEDIUM | Trees, roofs and pillars could fill the camera, and the hearth beam hid the warden | `src/game/world.ts:143` | The camera moves in past crowns and roofs, pillars are lower, the beam dims in the fight | Seen in the warden screenshot |
| MEDIUM | Hovered buttons had 3.94:1 text, and red on the glass panels had 3.93:1 over white | `src/styles.css:9` | New hover step, and denser glass | 7.46:1 and 4.82:1, computed from the tokens |
| MEDIUM | A key mashed at the moment of defeat could press Play again | `src/ui/Dialogs.tsx:6` | The end screen takes focus after 0.7 seconds | Read from source |
| LOW | Hover colour stayed on after a tap | `src/styles.css:70` | Hover rules apply only where a pointer hovers | Read from source |
| LOW | Markers could sit on the touch stick | `src/game/game.ts:465` | Markers stay higher on touch screens | Read from source |

## Limits

- **Not tried on a real phone or graphics card.** Smoothness is judged from the drawing cost above, not from a measured frame rate.
- **Safari was not tested.** WebKit could not start on the build machine because system libraries were missing.
- Sound was checked for when it starts, not by ear.
- A sandboxed frame without `allow-same-origin` needs the host to send `Access-Control-Allow-Origin`, or the browser refuses to load the script and levels. In such a frame, the best score lasts only for that visit.
