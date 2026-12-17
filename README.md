# GRAVESALT

**Gather the salt. Shoot the dead.**

Play it in a browser: https://traveltamers.github.io/gravesalt/

A graveyard maze chase. You run the hedge paths picking up salt, and salt is your
ammunition. Hunters come after you along the paths. Dreads drift straight through the
hedges, and when you shoot one it splits, and splits again. Clear every grain and the
night is over.

![The keeper runs between hedges while mist dreads drift overhead](shot.jpg)

## How to play

| | Keys | Touch |
|---|---|---|
| Run | Arrow keys or WASD | Swipe |
| Fire | Space (or J, X, Z), hold to keep firing | Tap, hold, or the Fire button |
| Take a charm | 1, 2, 3 | Tap |
| Pause | Esc or P | Pause |
| Sound | M | Sound |

A gamepad works too.

- Five grains make a shot. Burst ghosts drop souls, and souls are worth a grain each.
- Strange salt loads five special shots: ember explodes, moon flies over the hedges, storm leaps from ghost to ghost. Three grains of it lie about each night, and every tenth burst in one vigil leaves another.
- Salt you pick up with a full pouch is not wasted. It packs into one great shot that waits until the dead are in front of you, then goes through everything in its way, hedges too. Other keepers do something else with it.
- Eight pairs of charms bind when you wear both, into something neither does alone: shots that turn towards the dead, ground that burns behind you, a candle that goes out in your place.
- After the third and seventh nights comes All Souls: the hedges lie down, the salt is endless and strange, and nothing can touch you for twenty seconds.
- The last grain of the night takes everything on the yard with it, and the dead gather round it.
- Catch a relic you already own and it wakes, for a moment or until dawn.
- Whatever ends your run turns up in the next one wearing your hat. Burst it to win the hat back, and a life with it.
- A candle in each corner turns the yard around: for a few seconds you can run the dead down, and each one is worth double the last. A candle you leave unlit is worth points at dawn.
- Keep bursting things to build a streak, which multiplies everything up to nine times.
- Some nights there is fog. You see as far as your lantern, the flash of your gun and a few pairs of eyes. They cannot find you from far off either.
- One relic wanders the yard each night. Catch it and it stays in your reliquary for good. There are sixteen, on four shelves, and a full shelf brings a new keeper with a gun of their own.
- Take one charm between nights: shots that turn corners, a lantern that circles you, and so on. Deeds unlock new ones to choose from.
- Ten nights. Something worse leads the fifth and the tenth. Then, if you like, forever. Each win opens a darker, better-paid set of nights, five in all, and each adds a rule of its own.

"Tonight's yard" gives everyone the same graveyard for the day.

The first version was a slower game about walking circles of salt around ghosts. It is
still here, under the tag `circles`.

## Running it

There is nothing to build and nothing to install.

```
node tools/serve.js     # http://localhost:8137
node --test             # the rules
node tools/sim.js 24 35 # bots play 24 games per skill level, at most 35 s
```

## How it is put together

| File | What it does |
|---|---|
| `src/engine.js` | The rules. `tick(state, input)` advances a sixtieth of a second and returns a list of events. No DOM. |
| `src/maze.js` | Grows a symmetrical maze with no dead ends |
| `src/ghosts.js` | What each ghost is and how it chooses its way |
| `src/charms.js`, `src/relics.js`, `src/deeds.js` | Charms, relics, and the deeds that unlock charms |
| `src/view.js`, `src/sprites.js`, `src/relicart.js` | Canvas drawing. Every figure is drawn in code. |
| `src/light.js` | Lantern light, hedge shadows and fog |
| `src/audio.js` | Every sound and the music, synthesised |
| `src/input.js`, `src/main.js`, `src/store.js` | Controls, menus, the game loop, saving |
| `src/bot.js`, `tools/sim.js` | Bots of three skill levels, used to balance the game. One plays behind the title. |

Runs are deterministic: the same seed and the same inputs give the same game.

## License

Code is MIT. The typefaces are IM Fell English and Averia Serif Libre, both under the SIL Open Font License.
