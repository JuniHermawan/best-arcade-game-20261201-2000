# best-arcade-game-20261201-2000

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/JuniHermawan/best-arcade-game-20261201-2000/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/JuniHermawan/best-arcade-game-20261201-2000/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Embercore — an original arcade defender game: hostiles fall on the ember core at the centre of the screen, and you are the only ship between them and it. Shoot them down, catch the embers they drop, chain kills into a combo, and survive escalating waves — including a bulwark every fifth wave. Lose your hull or let the core fall and the run ends.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests: the game is plain static files under `game/`.

## How to play

- **WASD / arrow keys** — fly the ship
- **Mouse** — aim · **Click / Space** — fire
- **Touch** — drag to fly, auto-fire at the nearest hostile
- **P** — pause · **M** — mute · **R** — restart after game over

Score is at the top, hull hearts top-left, core integrity beneath them, wave number top-right. Kills and ember catches feed a combo multiplier (up to x8); embers that drift into the core are still worth a little. Powerups drop from kills: shield, rapid fire, spread shot, core repair.

---

<sub>Entered on [make.fun](https://make.fun/?ref=yspfqw66&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
