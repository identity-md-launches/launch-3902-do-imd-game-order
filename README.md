# Kindlemoor

A low poly open world adventure for the browser. You are the lamplighter of an island that is losing its light. Explore, fight the gloom, run errands for the islanders and light every beacon before night falls. Then wake the warden at the great hearth and beat it.

- **Goal:** light every beacon, then beat the warden. Lighting beacons and finishing errands wins back daylight.
- **You lose** when your hearts run out or night falls.
- **Score:** coins, beaten gloom, beacons and errands, plus a bonus for daylight and hearts left at a win. The best score of each island is kept in this browser.
- **It gets harder** with every lit beacon, as the sun sinks, and from island to island.

## Controls

| Action | Keyboard and mouse | Touch |
| --- | --- | --- |
| Move | WASD or arrow keys | Drag on the left side |
| Strike | Space, J or click. Hold to repeat | Sword button, or tap the right side |
| Roll through attacks | Shift or K | Round arrow button |
| Talk, light a beacon, wake the warden | E | Orange button |
| Switch weapon | Q, mouse wheel, or 1 to 4 | Small weapon button |
| Look around | Drag the mouse, or Z and X | Drag on the right side |
| Pause | P or Esc | Pause button |
| Restart | R while paused or at the end | Restart button |
| Mute | M | Sound button |

Coins and chests are picked up by walking to them.

## Run it

Needs Node 20 or later.

```sh
npm ci            # install
npm run dev       # work on it, with reload
npm run build     # typecheck, check every level, write dist/
npm run preview   # serve dist/ at a local address
```

Other commands: `npm run typecheck`, `npm run check:levels`, and `node tools/validate-level.mjs levels/<id>.json`.

`dist/` is the finished site. It uses relative paths only, so it works from any folder of a static host. It has to be served over HTTP, because browsers do not load modules or levels from `file://`.

## Where things are

| Path | What it holds |
| --- | --- |
| `levels/` | The islands, as data. See [LEVELS.md](LEVELS.md) to add one |
| `src/shared/` | The land and the level rules, used by both the game and the checker |
| `src/game/` | The round, world, enemies, models, sound and input |
| `src/ui/` | The screens, in React |
| `tools/` | Level checkers |
| `cover.webp` | Picture of the game in play |
| [DESIGN.md](DESIGN.md) | Colours, type, layout and components |
| [VALIDATION.md](VALIDATION.md) | What was tested, what was found and what was not checked |

## Play to earn

The game holds no money and no address. It only calls `window.PlayToEarn?.start()`, `coin()`, `task()` and `end()` (`src/game/arcade.ts`). Without that object it plays the same. A full round reports about 900 to 1000 worth of coins and tasks, and the level checker refuses more than 1000.

## Licences

The game, its models, levels and sounds are under the [MIT licence](LICENSE). The bundled fonts Caprasimo and Alegreya Sans are under the SIL Open Font License, and three.js and React are under the MIT licence. Their texts are in `public/licenses/`.
