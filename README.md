# GRAVESALT

**Ghosts can't cross salt. Walk a circle around them.**

Play it in a browser: https://traveltamers.github.io/gravesalt/

You keep a graveyard. Every step you take pours a line of salt behind you, and the
oldest end of the line blows away. There is no attack button. When a ghost can no
longer walk out of the shape you have drawn, it is banished.

One ghost in a circle is worth 10. Five in a circle is worth 150. The ring that holds
five takes far longer to walk, and they are all coming for you while you walk it.

![A keeper has nearly closed a line of salt around two hounds and a shade](shot.jpg)

## How to play

| | |
|---|---|
| Walk | Arrow keys, WASD, HJKL, swipe, or drag |
| Wait | Space (costs one tile of salt) |
| Take a charm | 1, 2, 3 or tap |
| Spirits you have met | Esc |
| Sound | M |

- The game is turn-based. Nothing moves until you do.
- A chevron shows where each ghost will go next. Ghosts never do anything they have not announced.
- A gold tile closes a circle. A red cross costs you a candle.
- Gravestones count as part of a circle. The fence does not.
- Circles close together in time build a vigil, which multiplies everything.
- A corpse candle burns for a while in the open. Seal it along with a ghost and the circle pays double.
- A circle of four or more relights a candle.
- Deeds unlock new charms for later runs.
- Ten nights, two of them led by something worse. Then, if you like, forever.

"Tonight's yard" gives everyone the same graveyard for the day.

## Running it

There is nothing to build and nothing to install.

```
node tools/serve.js     # http://localhost:8137
node --test             # the rules
node tools/sim.js 10 45 # bots play 10 games per skill level, at most 45 s
```

## How it is put together

| File | What it does |
|---|---|
| `src/engine.js` | The rules. `step(state, action)` returns a list of events. No DOM, no clock. |
| `src/ghosts.js` | What each spirit is and how it chooses its next move |
| `src/charms.js` | The charms |
| `src/view.js`, `src/sprites.js` | Canvas drawing. Every figure is drawn in code. |
| `src/audio.js` | Every sound, synthesised |
| `src/input.js`, `src/main.js` | Controls, menus, the game loop |
| `src/deeds.js` | Deeds, which unlock charms |
| `src/bot.js`, `tools/sim.js` | Bots of three skill levels, used to balance the game. One plays behind the title. |

Runs are deterministic: the same seed and the same moves give the same game.

## License

Code is MIT. The typefaces are IM Fell English and Averia Serif Libre, both under the SIL Open Font License.
