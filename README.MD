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

There are 60 cases in six districts. Every tenth is a boss, who gets away once and has to be caught twice. Each boss escapes with a superpower taken from their district, shown before the case starts:

| Boss | Superpower | What it does to round two |
| --- | --- | --- |
| Fingers Malone | Skeleton key | Opens two closed buildings |
| The Sugar Cat | Donut storm | Adds two donuts |
| Captain Slip | Harbour mist | Vanishes and turns up elsewhere |
| Quickstep Quill | Turned signs | Turns every one-way street around |
| Tunnel Tess | Secret tunnel | Moves both metro stations |
| The Midnight Duchess | Lights out | Only the streets near the cops stay lit |

Losing in round two restarts round two, not the whole case.

In the last district, Blackout, the power keeps failing. The dark is solid black: only the streets near the cops can be seen, plus the thief's eyes, a getaway car's lights and the places the chosen cop can run to. The red dots that show where the thief can run are hidden too. The first move is always lit, purple bars show which moves will be dark, and a tip turns the lights on for one move. The Midnight Duchess keeps the power off for all of round two, but a retry of it starts with the lights on. `BLACKOUT` in `js/levels.js` sets the pattern for each case.

## Difficulty

Each district climbs in waves: a gentle first case, two harder peaks with an easier case after each, then a boss. The next district starts gently again. After two failed tries a case gives extra moves.

The levels are tuned with three simulated players who look one, two and three moves ahead. On a boss, playing the obvious move each time should usually fail, and planning ahead should win about half the time or a little less.

## Night shift

It opens after case 10 and is endless. It gets harder with each arrest and eases off after an escape.

## Keyboard

Arrow keys or WASD to move, space to switch cops, Z to undo, H for a tip, Escape to pause.

## Code

Plain HTML, CSS and JavaScript with no build step. Serve the folder with any static server.

| File | What it does |
| --- | --- |
| `js/engine.js` | Map generator, rules, solver and thief |
| `js/levels.js` | The cases and Night shift maps, stored as seeds and settings |
| `js/art.js` | Canvas drawing |
| `js/sound.js` | Music and effects, made with Web Audio |
| `js/game.js` | Screens, input, animation and saved progress |

Each row in `levels.js` is `seed, width, height, loops, prunes, donuts, cars, one-ways, metro, best moves, moves allowed, thief skill %, simulated win %`. The win rates come from simulated players, not from real ones.

When a script changes, raise the `?v=` number in `index.html` so that browsers load the scripts together.

Progress is saved in the browser's local storage.

## Tests

```sh
node tests/levels.test.js
```

This checks that every map can be won in its best move count against a thief that always finds its best escape.
