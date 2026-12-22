# Pocket Comet GP

![make.fun](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)
![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/hioraeriska/pocket-comet-gp/rank.svg)
![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/hioraeriska/pocket-comet-gp/reward.svg)

An original kart racer on the Sunset Loop: eight karts on the grid, three
laps past grandstands, lantern climbs and crystal hairpins, glowing item
boxes, drift boost, bubble shields, turbo peppers, comet stars and slick
jam — and a chequered finish you can cross first.

## Play

Serve `game/` with any static file server and open `game/index.html` in a
desktop browser. No network requests; every pixel and sound is generated
by the game's own code.

- **Steer** — ← → or A / D, or move the mouse while holding the button
- **Gas / brake** — ↑ / ↓ or W / S, or hold the mouse button
- **Drift** — hold SHIFT while steering, release for a boost
- **Use item** — SPACE or E (or double-click)
- **Pause** — P · **Mute** — M · **Restart after the finish** — ENTER

Grab a `?` item box and the roulette deals you a Turbo Pepper (boost),
Bubble Shield (protection), Comet Star (unstoppable) or Slick Jam (drop it
for whoever is chasing you). Racers further back draw stronger items, so
nobody is ever out of the race. Cross the finish first after lap 3.

## Hand in

`main.ts` (Node 22) copies `game/` and `screenshots/` to `/output` (or
`$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the kit's vendored
`vendor/makefun-game.ts`, unchanged.

Screenshots are real renders of the game itself (`?shot=grid|race|item|finish`).
