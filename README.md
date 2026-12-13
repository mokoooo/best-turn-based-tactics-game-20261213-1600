# best-turn-based-tactics-game-20261213-1600

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/mokoooo/best-turn-based-tactics-game-20261213-1600/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/mokoooo/best-turn-based-tactics-game-20261213-1600/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**The Ninth Lantern** — an original turn-based tactics game. Eight lanterns
are out; six lantern-keepers cross three floating isles to relight them
before Vesskar, the Ashen Regent, snuffs the ninth. Grid movement with
terrain costs and zones of control, move/attack range overlays, a damage
forecast (damage, hit %, crit %, and the counter) before every strike,
counterattacks, burning/poison/slow status, skills on cooldowns, shrine
healing, high-ground range, a seize-the-gate map with reinforcements, a
boss, and keepers who level up across the campaign. All art is drawn in
canvas code and all sound is synthesized WebAudio — no assets, no network,
no libraries.

## Run it

```sh
node serve.ts        # serves game/ at http://localhost:8080
```

Or open `game/index.html` in a desktop browser. Mouse and keyboard:
click a keeper, click a blue tile to move, then Attack / Skill / Heal /
Wait; `E` ends the turn, `Tab` cycles keepers, `H` help, `M` mute.
`?seed=` replays a battle deterministically.

Hand-in (writes `game/`, `screenshots/` and `dossier.json` to the output
directory):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
