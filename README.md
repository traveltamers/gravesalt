<div align="center">

# GRAVESALT

**Gather the salt. Shoot the dead.**

A maze chase that shoots back. Free, in your browser, on a phone or a desktop.<br>No download, no account, no ads.

[![tests](https://github.com/traveltamers/gravesalt/actions/workflows/test.yml/badge.svg)](https://github.com/traveltamers/gravesalt/actions/workflows/test.yml)

### [▶ Play now](https://traveltamers.github.io/gravesalt/)

<img src="docs/teaser.gif" width="560" alt="A keeper runs a hedge maze round a chapel, shooting salt at the dead; then the Bone Captain in the Ranks, and the Skull Wall in the Ossuary">

</div>

## TL;DR

- Salt is your ammunition. Clear every grain to survive the night.
- Hunters run the paths. Dreads drift through hedges, and split when shot.
- Choose a charm each dawn, or a purse of points, or a life when you run low. Some pairs of charms bind into something stronger.
- Take a dare for a nastier night, and win a life if nothing catches you.
- Fall into a sinkhole and play an old game underground for a prize: the marching dead, a grave-worm, a bone lock, a wall of bones, a river crossing. Each has its own power-ups and comes back in harder waves until you are beaten (the marching dead bring a Bone Captain), and keeps its own high score and badges.
- Ten nights, two bosses, five keepers, five levels of darkness. Then stay on as long as you last.
- Collect relics, badges, hats and charms that stay with you from run to run.
- One shared yard a day, the same for everyone.

| Fog nights | All Souls |
|---|---|
| <img src="docs/fog.jpg" width="380" alt="Fog hides the maze beyond the keeper's lantern"> | <img src="docs/all-souls.jpg" width="380" alt="The bonus round: no hedges and a yard full of ghosts"> |

## Can you...

- [ ] clear the tenth night and see the sun come up?
- [ ] find all eight charm bonds?
- [ ] win your hat back from whatever took it?
- [ ] sink the Bone Captain?
- [ ] beat a friend in the daily yard? Press **Copy result** and send it to them.

**[Find out →](https://traveltamers.github.io/gravesalt/)**

## Controls

| | Keyboard | Touch |
|---|---|---|
| Run | Arrows or WASD | Swipe |
| Fire | Space | Tap |
| Choose at dawn | Number keys | Tap |
| Pause | Esc | Pause |
| Sound | M | Sound |

Gamepads work too.

## Run it locally

No build step and nothing to install but [Node](https://nodejs.org) (built on version 24).

```sh
npm start       # http://localhost:8137
npm test        # rules, fuzzing and the real page
npm run sim     # bots play many games to measure balance
```

## How it works

The rules are a pure function: `tick(state, input)` moves the game on by 1/60 s and returns events. The page draws and plays those events. The same seed and inputs always give the same game, which makes it easy to test and to balance with bots.

```
src/
  engine.js                        rules
  maze.js  ghosts.js               yard and enemies
  below.js  belowview.js           the rooms under the yard
  charms.js  relics.js  deeds.js   things to find and unlock
  keepers.js                       characters
  view.js  light.js  sprites.js    drawing, all in code
  audio.js                         sound and music, all synthesised
  main.js  input.js  store.js      page, controls, saving
  bot.js                           computer players
test/                              tests
tools/                             local server and balance simulator
```

## Join in

GRAVESALT is open to everyone, and you don't have to write code to help.

| You | Do this |
|---|---|
| **Played it?** | [Say what was fun and what wasn't](https://github.com/traveltamers/gravesalt/issues/new?template=idea.yml). It shapes what comes next. |
| **Broke it?** | [Report the bug](https://github.com/traveltamers/gravesalt/issues/new?template=bug.yml). A sentence is enough. |
| **Have an idea?** | A charm, a ghost, a bond, a new kind of night: [pitch it](https://github.com/traveltamers/gravesalt/issues/new?template=idea.yml). |
| **Write code?** | Start with a charm. It is one line in `charms.js`, a few in `engine.js` and a test. [Here's how](CONTRIBUTING.md). |

If you enjoyed it, a ⭐ helps other people find it.

See what's new in the [changelog](CHANGELOG.md).

## License

Code is [MIT](LICENSE). The typefaces, IM Fell English and Averia Serif Libre, are under the [SIL Open Font License](assets/fonts).
