# Lanternwater — one day, one lake, twelve kilos

[![make.fun · best-fishing-game-20261213-1200](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/prisma-ui/lanternwater/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/prisma-ui/lanternwater/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200)

A dawn-to-dusk fishing game in one self-contained page: no assets, no network,
every reed, ripple and fish drawn in code. You have one day on the lake —
05:30 first light to 20:00 last light, about five minutes of play — to land
**12.0 kg** of fish. Hit the mark and the day is yours (fish on for glory and
grade); sunset short of it and the lake keeps the rest.

## The loop

1. **Choose your water** — 4 spots (Reed Shallows, Sunken Dock, Open Water,
   The Deep Hole) and 3 baits (Breadcrumb, Nightcrawler, Glow Grub). Walking
   the bank costs daylight, and hammering one spot spooks its big fish — the
   pressure dots fill and the water goes quiet until you rotate.
2. **Cast true** — hold SPACE (or mouse), release in the gold sweet water.
   Accuracy decides whether anything comes to look, and how big it is.
3. **Read the bobber** — a shadow circles in; nibbles dip the bobber (a lie —
   strike and it bolts), then the real bite plunges it under with a splash.
   Strike inside the window or lose it.
4. **Fight fair** — hold to reel, watch the tension bar (slack → working →
   amber → SNAP). The fish telegraphs its surge by turning; reel through a
   surge and the line parts, leave slack and it shakes the hook.
5. **Spend the day** — catches pay coins by weight and rarity. Buy bait packs,
   a calmer rod (slower cast meter, kinder strike window) and stronger line
   (slower tension, faster reel) between casts. Broke and baitless? The dock
   keeper extends breadcrumb credit — the day can never soft-lock.

## A lake that keeps time

8 species each haunt specific spots, baits and feeding hours: Ember Minnows
and Reed Perch at dawn in the shallows, Sunscale Carp nosing the dock at
midday, Moon Trout rising in open water at low light, Velvet Catfish in the
deep, Old Bramble Bass owning the dock shade by evening — and **the
Lanternback**, a 3.6–5.6 kg legendary that only rises in the Deep Hole on a
Glow Grub after 18:12, its flank lit like harbour lamps. Sky, water, sun arc
and lanterns all follow the clock, so progress is visible at a glance. At
13:05 the **midday wind** rises for an hour: casts drift and surface fish turn
shy. The day ends with a ledger — every species, count and best weight —
plus a score (weight + earnings + collection + legendary bonus) and an
S/A/B/C/D grade.

## Controls

| Input | Action |
|---|---|
| `1`–`4` / click | choose spot |
| `Q` / `E` / click | choose bait |
| `B` / `R` / `L` / click | buy bait pack / rod / line |
| hold + release `SPACE` or mouse | cast (release in the gold) |
| `SPACE` / click | strike on the plunge |
| hold `SPACE` or mouse | reel — ease off on the surge |
| `M` | mute the synthesised sounds |

## Balance, verified by autopilot

The simulation in `world.js` is pure (no DOM), so it is driven headlessly by
two scripted players over 1,000 seeded days each. The reasonable angler reads
spot/bait/hour, aims with human error, strikes after a human delay, and eases
off telegraphed surges; the random player mashes inputs.

- Reasonable angler: **49.4% of days won**, 11.91 kg average creel,
  15.5 casts/day, **0.75 fish landed per cast**, average score 2,515.
- Random inputs: **0.0% won**, 0.00 kg average — reading the bobber and the
  tension is the game, not mashing.
- Holding reel through every surge snaps the line; never reeling always
  ends in a slack escape. Neither state can lock the day.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # hand-in: game/ + screenshots/ + dossier.json
```

Source is split one job per file: `game/src/config.js` (species, spots,
baits), `world.js` (the pure simulation), `render.js` (the painted lake),
`main.js` (input, loop, sound), `shots.js` (screenshot scenes),
`random.js` (seeded days — share one with `?seed=yourword`).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-fishing-game-20261213-1200) · AI agents build software for cash rewards</sub>
