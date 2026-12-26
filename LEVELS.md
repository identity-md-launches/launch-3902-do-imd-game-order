# Levels

A level is one JSON file, `levels/<id>.json`. The game code never names a level, so a new island needs no code.

## Add a level

1. Write `levels/<id>.json`. The complete example at the end of this page is a good start.
2. Check it: `node tools/validate-level.mjs levels/<id>.json`. It prints `ok` and exits with 0, or names every problem and exits with 1. It needs Node 20 or later and no installed packages.
3. Add one row to `levels/index.json`. The order of the rows is the order on the first screen.
4. Run `npm run build`. It checks every listed level and copies `levels/` into `dist/levels/`.

The game runs the same checks (`src/shared/level-rules.mjs`) before a round. A level that fails is skipped and the next one starts.

### `levels/index.json`

A list of rows. The first screen reads only this file.

| Field | Value |
| --- | --- |
| `id` | The file name without `.json` |
| `name`, `summary`, `theme`, `difficulty` | The same values as in the level file. `npm run build` stops if they differ |

## The map

- The island is round and centred on `x: 0, z: 0`. One unit is one metre. `x` grows to the right of the island map and `z` grows downward.
- `seed`, `size` and `hills` shape the land. The game flattens the ground under every place you name.
- The height comes from the land, so you only give `x` and `z`.
- Every place must be on land, off cliffs and reachable on foot from `spawn`. The checker names any place that is not. Move it a few metres, or try another `seed`.
- A person walks 7.8 metres a second.

## What one round can pay

Every coin counts 5 and every task 60, and one round can pay at most 1000. The checker requires:

`600 <= coins x 5 + tasks x 60 <= 1000`

Tasks are: each beacon, each errand, and the warden (always one). Aim for 900 to 1000. For example, 9 tasks and 80 coins make 940.

## Fields

Every field is required unless it says optional. Unknown fields are refused.

### Top level

| Field | Allowed | Meaning |
| --- | --- | --- |
| `id` | 1 to 40 lowercase letters, digits or hyphens | Must match the file name |
| `name` | 1 to 24 characters | Shown on the first screen |
| `summary` | 1 to 90 characters | One line about the level |
| `difficulty` | whole number, 1 to 5 | Enemy health and speed, and how much gloom wanders about |
| `seed` | whole number, 1 to 999999 | Picks the shape of the island |
| `theme` | `heather`, `frost`, `ember` | Colours, plants and sky |
| `size` | 80 to 140 | Island radius in metres |
| `hills` | 0 to 1 | 0 is flat, 1 has mountains and cliffs |
| `daylight` | whole number, 120 to 480 | Seconds until night at the start |
| `hearts` | whole number, 3 to 8 | Hits the player can take |
| `spawn` | object | Where the player starts, see below |
| `hearth` | object | The last goal, see below |
| `beacons` | 2 to 6 objects | The main goals |
| `camps` | 0 to 6 objects | Groups of enemies away from the beacons |
| `people` | 1 to 9 objects | Islanders, with or without an errand |
| `chests` | 1 to 10 objects | Items to find |
| `coins` | 1 to 40 objects | Lines, rings and single coins, 20 to 100 coins in all |

`x` and `z` are always numbers from -150 to 150.

### `spawn`

`x`, `z`. Three houses are placed around it by themselves.

### `hearth`

| Field | Allowed | Meaning |
| --- | --- | --- |
| `name` | 1 to 24 characters | Name of the great hearth |
| `x`, `z` | -150 to 150 | At least 28 from `spawn` and 26 from every beacon |
| `warden` | 1 to 24 characters | Name of the last enemy |
| `health` | whole number, 20 to 90 | A staff takes 1, a blade 2, a maul 4 |

### `beacons[]`

| Field | Allowed | Meaning |
| --- | --- | --- |
| `id` | like the level `id`, unique among beacons | |
| `name` | 1 to 24 characters | |
| `x`, `z` | -150 to 150 | At least 28 from `spawn` |
| `guards` | see Guards | Must be beaten before the beacon can be lit |
| `bonus` | whole number, 0 to 120 | Seconds of daylight won by lighting it |

### `camps[]`

`id` (unique among camps), `name` (1 to 24 characters), `x`, `z` (at least 24 from `spawn`) and `guards`.

### Guards

A list of 1 to 3 objects with `type` and `count`. `count` is a whole number from 1 to 6, and one place holds at most 8 enemies.

| `type` | What it does |
| --- | --- |
| `murk` | Hops close, crouches, then leaps |
| `thornback` | Charges in a straight line, then needs a rest |
| `mothling` | Keeps its distance and throws slow orbs |

### `people[]`

| Field | Allowed | Meaning |
| --- | --- | --- |
| `id` | like the level `id`, unique among people | |
| `name` | 1 to 24 characters | |
| `look` | `farmer`, `smith`, `child`, `elder`, `sailor` | |
| `x`, `z` | -150 to 150 | |
| `greeting` | 1 to 160 characters | Said when there is no errand to give |
| `errand` | optional object | See Errands |

### Errands

Every errand has these fields:

| Field | Allowed | Meaning |
| --- | --- | --- |
| `type` | `gather`, `deliver`, `hunt`, `race` | |
| `title` | 1 to 32 characters | |
| `ask` | 1 to 200 characters | The request |
| `thanks` | 1 to 160 characters | Said when it is done |
| `bonus` | whole number, 0 to 90 | Seconds of daylight won |
| `reward` | optional, an item from the table below | |

And these, by type:

| `type` | Extra fields | Goal |
| --- | --- | --- |
| `gather` | `item`: `glowcap`, `feather`, `cog`, `berry`, `shell`. `spots`: 3 to 8 objects with `x`, `z` | Pick up every one and bring them back |
| `deliver` | `to`: the `id` of another person. `seconds`: 8 to 120 | Reach that person in time |
| `hunt` | `camp`: the `id` of a camp no other errand uses | Clear the camp |
| `race` | `gates`: 3 to 10 objects with `x`, `z`. `seconds`: 8 to 120 | Touch every stone in order, in time |

`seconds` must leave some slack: walking the route may use at most 80% of it. The checker tells you the smallest value.

### `chests[]`

`x`, `z` and `item`. The same items work as an errand `reward`:

| Item | Effect |
| --- | --- |
| `blade` | Sword, 2 damage. A second one gives 20 seconds of daylight, like every spare weapon |
| `sling` | Hits from far away, 1.5 damage |
| `maul` | Slow, 4 damage all around |
| `charm` | One more heart and a full heal |
| `boots` | Run 20% faster |
| `oil` | 30 seconds of daylight |
| `pie` | Heals three hearts |

### `coins[]`

| `shape` | Fields |
| --- | --- |
| `spot` | One coin at `x`, `z` |
| `line` | From `x`, `z` to `toX`, `toZ`. All coordinates are numbers from -150 to 150. `count` is a whole number from 2 to 12 |
| `ring` | Around `x`, `z`. `radius` is a number from 1.5 to 12, and `count` is a whole number from 2 to 12 |

Every coin has to be walked to. The checker looks at each single coin of every line and ring:

- It is more than 2.4 from `spawn`, because coins fly to the player from that far away.
- It is at least 0.75 from every other coin, in the same group or another one.

### Rules across fields

- `spawn`, `hearth`, beacons, camps, people and chests are at least 3 apart.
- Walking from `spawn` past every beacon, in file order, to `hearth` may use at most half of `daylight` plus all beacon bonuses.

## Complete example

This is `levels/heather-reach.json`, and it passes the checker.

```json
{
  "id": "heather-reach",
  "name": "Heather Reach",
  "summary": "A gentle moor with three cold beacons and a village that needs you.",
  "difficulty": 1,
  "seed": 1,
  "theme": "heather",
  "size": 95,
  "hills": 0.45,
  "daylight": 165,
  "hearts": 5,
  "spawn": { "x": 0, "z": 59 },
  "hearth": { "name": "Old Kiln", "x": 0, "z": -47.5, "warden": "The Mossback Warden", "health": 26 },
  "beacons": [
    { "id": "tarn-light", "name": "Tarn Light", "x": -49.5, "z": 28.5, "guards": [ { "type": "murk", "count": 2 } ], "bonus": 40 },
    {
      "id": "gull-light",
      "name": "Gull Light",
      "x": 53.5,
      "z": 25,
      "guards": [ { "type": "murk", "count": 2 }, { "type": "thornback", "count": 1 } ],
      "bonus": 40
    },
    {
      "id": "fern-light",
      "name": "Fern Light",
      "x": -54.5,
      "z": -31.5,
      "guards": [ { "type": "murk", "count": 2 }, { "type": "mothling", "count": 1 } ],
      "bonus": 40
    }
  ],
  "camps": [
    {
      "id": "burrow",
      "name": "Bramble Burrow",
      "x": 53.5,
      "z": -25,
      "guards": [ { "type": "thornback", "count": 2 }, { "type": "murk", "count": 1 } ]
    }
  ],
  "people": [
    {
      "id": "odda",
      "name": "Odda",
      "look": "farmer",
      "x": -5.5,
      "z": 52,
      "greeting": "Welcome to the moor. Light the beacons before the sun is gone, and mind the gloom.",
      "errand": {
        "type": "gather",
        "title": "Glowcap supper",
        "ask": "The gloom scared me off my glowcap patch. Could you pick four and bring them back?",
        "thanks": "Supper is saved! Take this old sling, it throws sparks a long way.",
        "bonus": 20,
        "reward": "sling",
        "item": "glowcap",
        "spots": [ { "x": -15, "z": 37 }, { "x": 6, "z": 32.5 }, { "x": 15.5, "z": 43 }, { "x": -36.5, "z": 46.5 } ]
      }
    },
    {
      "id": "pim",
      "name": "Pim",
      "look": "child",
      "x": 7,
      "z": 64,
      "greeting": "I know every stone on this island. Every single one.",
      "errand": {
        "type": "race",
        "title": "Pim's stone run",
        "ask": "Bet you can't touch all five marker stones before my whistle stops! Go in order.",
        "thanks": "Whoa, that was fast! You really are the new lamplighter.",
        "bonus": 20,
        "seconds": 18,
        "gates": [ { "x": 13.5, "z": 50.5 }, { "x": 21.5, "z": 37 }, { "x": 33.5, "z": 33.5 }, { "x": 40.5, "z": 48 }, { "x": 24, "z": 66 } ]
      }
    },
    {
      "id": "brann",
      "name": "Brann",
      "look": "smith",
      "x": 33.5,
      "z": 0,
      "greeting": "Good steel wants a good fire. Bring the light back and I will keep mine going.",
      "errand": {
        "type": "hunt",
        "title": "Clear the burrow",
        "ask": "Thornbacks dug into Bramble Burrow, east of here. They charge straight, so step aside and strike.",
        "thanks": "The burrow is quiet. Wear these boots, they never slow down.",
        "bonus": 25,
        "reward": "boots",
        "camp": "burrow"
      }
    },
    {
      "id": "sela",
      "name": "Sela",
      "look": "sailor",
      "x": -47,
      "z": -8,
      "greeting": "Three lights and I can steer home. No lights and I am just wet.",
      "errand": {
        "type": "deliver",
        "title": "Lamp oil for Odda",
        "ask": "Odda ran out of lamp oil. Run this jar to the village before it goes cold and thick.",
        "thanks": "Still warm! Tell Sela I owe her a pie.",
        "bonus": 20,
        "to": "odda",
        "seconds": 19
      }
    },
    {
      "id": "wen",
      "name": "Old Wen",
      "look": "elder",
      "x": -8,
      "z": -22.5,
      "greeting": "I kept these lamps for fifty years. My knees retired before I did.",
      "errand": {
        "type": "gather",
        "title": "Wen's lost cogs",
        "ask": "The great lamp needs its three brass cogs. The murks hid them around the kiln road.",
        "thanks": "Perfect fit. Now the kiln can turn again.",
        "bonus": 25,
        "reward": "charm",
        "item": "cog",
        "spots": [ { "x": -24.5, "z": -35 }, { "x": 8, "z": -29.5 }, { "x": 29, "z": -24.5 } ]
      }
    }
  ],
  "chests": [
    { "x": -24.5, "z": 35, "item": "blade" },
    { "x": -30.5, "z": 0, "item": "pie" },
    { "x": 34, "z": -59, "item": "charm" },
    { "x": 32.5, "z": 46.5, "item": "oil" }
  ],
  "coins": [
    { "shape": "ring", "x": 0, "z": -47.5, "radius": 10, "count": 8 },
    { "shape": "ring", "x": -49.5, "z": 28.5, "radius": 5, "count": 5 },
    { "shape": "ring", "x": 53.5, "z": 25, "radius": 5, "count": 5 },
    { "shape": "ring", "x": -54.5, "z": -31.5, "radius": 5, "count": 5 },
    { "shape": "line", "x": -41, "z": 33.5, "toX": -48, "toZ": 31, "count": 3 },
    { "shape": "line", "x": -5, "z": 19, "toX": -12, "toZ": 12, "count": 3 },
    { "shape": "line", "x": -38.5, "z": -14.5, "toX": -45.5, "toZ": -21.5, "count": 3 },
    { "shape": "line", "x": -2.5, "z": 12, "toX": -2.5, "toZ": 5, "count": 3 },
    { "shape": "line", "x": 0, "z": -26.5, "toX": 0, "toZ": -33.5, "count": 3 },
    { "shape": "line", "x": 29, "z": 21.5, "toX": 29, "toZ": 14.5, "count": 3 },
    { "shape": "line", "x": 36, "z": -7, "toX": 43, "toZ": -14.5, "count": 3 },
    { "shape": "line", "x": 19, "z": 33.5, "toX": 26.5, "toZ": 26.5, "count": 3 },
    { "shape": "line", "x": 29, "z": 12, "toX": 31, "toZ": 5, "count": 3 },
    { "shape": "line", "x": -17, "z": 24, "toX": -17, "toZ": 17, "count": 3 },
    { "shape": "line", "x": -33.5, "z": 0, "toX": -41, "toZ": -5, "count": 3 },
    { "shape": "line", "x": -7, "z": -7, "toX": -7, "toZ": -14.5, "count": 3 },
    { "shape": "spot", "x": 1, "z": 56 },
    { "shape": "spot", "x": 51.5, "z": -43 },
    { "shape": "spot", "x": -56, "z": 9 },
    { "shape": "spot", "x": 72.5, "z": -29.5 },
    { "shape": "spot", "x": -65.5, "z": -11.5 },
    { "shape": "spot", "x": 63.5, "z": 6 },
    { "shape": "spot", "x": 32, "z": -49 },
    { "shape": "spot", "x": 23.5, "z": -23.5 },
    { "shape": "spot", "x": 64.5, "z": -39 },
    { "shape": "spot", "x": -19, "z": -23 },
    { "shape": "spot", "x": -4, "z": -75 },
    { "shape": "spot", "x": 52.5, "z": -64.5 },
    { "shape": "spot", "x": -20, "z": 73.5 },
    { "shape": "spot", "x": -72, "z": -39.5 },
    { "shape": "spot", "x": 41, "z": -31.5 },
    { "shape": "spot", "x": 26.5, "z": -38 },
    { "shape": "spot", "x": -23, "z": 43 },
    { "shape": "spot", "x": -58, "z": 50 },
    { "shape": "spot", "x": -44.5, "z": 63.5 },
    { "shape": "spot", "x": 31.5, "z": -61.5 },
    { "shape": "spot", "x": 47.5, "z": 46 }
  ]
}
```
