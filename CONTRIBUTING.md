# Contributing

Glad you're here. Players, artists, sound people and programmers are all welcome.

- **Found a bug or have an idea?** [Open an issue](https://github.com/traveltamers/gravesalt/issues/new/choose).
- **Want to build something?** Fork, make a branch, open a pull request. For anything large, open an issue first so nobody's work is wasted.

## Your first charm

1. Add a line to `CHARMS` in `src/charms.js`: an id, a name, how many can be worn and what it says.
2. Make it do something in `src/engine.js`. `count(s, 'your-id')` says how many the keeper is wearing.
3. It is offered from the start. To make players earn it, give it a line in `src/deeds.js`.
4. Add a test to `test/engine.test.js`.
5. Run `npm test`, then `npm start` and play it.

To make two charms bind, add a line to `BONDS` in the same file and check `bound(s, 'your-bond')`.

## Ground rules

- No dependencies and no build step.
- `src/engine.js` stays pure: no DOM, no clock, no `Math.random`.
- Every rule change comes with a test. Run `npm test` before you push.
- Balance changes come with numbers from `npm run sim`.

## Commits

One line, under 60 characters: `type: what changed -initials`

| Type | For |
|---|---|
| `feat` | something new to play with |
| `fix` | something that was broken |
| `balance` | numbers only |
| `docs` | words only |
| `test` | tests only |
| `chore` | everything else |

Example: `feat: charm bonds -sm`
