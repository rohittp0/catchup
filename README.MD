# Catchup

A mobile-first cops and thief puzzle game. Swipe two cops through the city and corner the thief before your moves run out.

Play it at [rohittp.com/catchup](https://rohittp.com/catchup/).

## Rules

- Swipe, and the chosen cop runs that way until a wall or another player stops them.
- After each of your moves the thief runs in a straight line, as far as it likes.
- Leave the thief with no way out and you win. An arrest on your last move counts.

| Added in | Trick |
| --- | --- |
| Donut Row | Cops can't run past a donut |
| Harbour | The thief wins by reaching the getaway car |
| Arrow Heights | Nobody can go against a one-way arrow |
| Metro Central | Go in at one station, come out at the other |

Each item gets an animated intro the first time a player meets it, in any mode.

There are 60 cases in six districts. **Night shift** opens after case 10: it is endless, gets harder with each arrest and eases off after an escape.

On a keyboard: arrow keys or WASD to move, space to switch cops, Z to undo, H for a tip, Escape to pause.

## Code

Plain HTML, CSS and JavaScript with no build step. Serve the folder with any static server.

| File | What it does |
| --- | --- |
| `js/engine.js` | Map generator, rules, solver and thief |
| `js/levels.js` | The cases and Night shift maps, stored as seeds and settings |
| `js/art.js` | Canvas drawing |
| `js/sound.js` | Music and effects, made with Web Audio |
| `js/game.js` | Screens, input, animation and saved progress |

Each row in `levels.js` is `seed, width, height, loops, prunes, donuts, cars, one-ways, metro, best moves, moves allowed, thief skill %, practice-bot win %`. The win rates come from a simulated player, not from real ones.

Progress is saved in the browser's local storage.

## Tests

```sh
node tests/levels.test.js
```

This checks that every map can be won in its best move count against a thief that always finds its best escape.
