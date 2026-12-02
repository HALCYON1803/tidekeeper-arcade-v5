# TIDEKEEPER V5 — Hold the light. Outrun the tide.

[![best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/HALCYON1803/tidekeeper-arcade-v5/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/HALCYON1803/tidekeeper-arcade-v5/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

**Mara keeps the last light burning while the tide eats the island — and now
the sea itself fights back: rogue waves sweep the deck on a countdown.**

An original arcade game for the make.fun
[best-arcade-game-20261201-2000](https://make.fun/bounty/best-arcade-game-20261201-2000)
bounty. It runs offline in a desktop browser from the static files in `game/`
— no network, no build step. A full rewrite of the V2 entry ("48s tide clock,
Watch Bill every wave, boss every 5 waves"): every system restructured, plus
the changes below.

## What is new in V3

- **Rogue Wave — a new counted hazard, every ~26 seconds.** A warning
  line marks a surge lane across the deck for 3 seconds (with a countdown
  in the HUD and in the Watch Bill), then the surge floods the lane for
  1.6 seconds. Caught inside it, Mara loses a flame; stepping out of the
  lane weathers it for +50 and a chime. The Watch Bill prints the next
  rogue wave's countdown and how many have been dodged.
- **Hit-stop, screen shake, kill particles.** Every kill freezes the world
  for a beat (longer for a boss kill) and bursts a shockwave ring; boss
  hits shake the screen. The arcade feel is in the freeze, not the flash.
- **The loop reads in 3 seconds.** In waves 1–2 the screen itself says
  `HOLD THE LIGHT · BLAST THE TIDE · CHAIN THE COMBO`, and the title line
  is now the tagline: *Hold the light. Outrun the tide.*
- **Two shot flaws fixed.** No popup can ever cover the score again —
  popups are clamped clear of the HUD band and the boss's hits-left popup
  hangs below the boss. The game-over panel is fully opaque, so no ghost
  text bleeds through it.
- **Game over sells the next run.** `ONE MORE TRY?` over a huge final
  score, best score, wave reached, best combo — and a `PLAY AGAIN — PRESS
  R` button.
- **More sound, same WebAudio.** The rogue wave gets a three-blast siren
  and a surge wash, boss hits land heavier, and the combo stepping up
  plays a rising blip.
- **Story-arc screenshots.** The four staged shots now read 1 → 2 → 3 →
  4: wave-1 gameplay mid-bolt, wave 4+ with the combo climbing, the
  wave-5 boss GALE-MOTHER RUE mid-dive with its intent panel, and the
  game-over panel with the final score.

## What is new in V5

- **Mara, redrawn as a mysterious assassin keeper.** The old ~30px orange
  hood read as a marker, not a person. She is now ~55px tall and lean: a
  near-black hooded cloak billowing in the storm wind, face lost in shadow
  under the hood — only two cold amber eyes and a faint jawline show, the
  lower face masked by a scarf. A belt and chest strap, tall boots, one
  hand hanging a lantern low (its light climbs up her face) and the other
  raising a short crossbow toward the aim. Cold amber rim light cuts her
  silhouette out of the night sea. No cute palette anywhere: storm navy,
  charcoal, amber — the game's own mood. Her collision radius is
  unchanged, so the staged shots play exactly as V4's.
- **V4's story arc kept.** The game-over shot is the same run as the boss
  shot: wave 5, final score 47,400, above the boss shot's 45,400.

## Kept from V2

- **Watch Bill [T] — one page before every wave.** A single plan object
  holds the whole coming cycle: how many wraiths, the clock time of the first
  5 arrivals, high tide at `MM:SS`, the lamp burning until `MM:SS`, bolts left
  out of 30, flames left. Now also: wraith speed in px/s and the rogue-wave
  countdown. No remembering, no guessing.
- **Vitals are numbers, not just bars.** LAMP `14s`, BOLTS `24/30`,
  HEAT `37%`, TIDE `63%` — every bar carries its number on screen.
- **A named boss every 5 waves, 3 hits to break.** Wave 5 is GALE-MOTHER
  RUE, wave 10 THE DROWNED CHOIR, wave 15 STORM-KING BRINE. The boss dives
  for 4s, sweeps for 2s, and its panel says WHAT IT DOES NEXT — the move, the
  seconds until it changes, and the seconds until it reaches the lamp. A boss
  kill pays 500 points.
- **Staged screenshots, shot by the real sim.** `?shot=bill|play|boss|over`
  plays the real rules forward from one fixed seed and draws one frame with
  the big-type HUD: 4 stages, 4 submitted images.

## The game

You are **Mara, Keeper of the Last Light** on Gullrock Isle. Gale-wraiths ride
the storm in from the sea to snuff out the lighthouse lamp. Shoot them down
with your short crossbow, lantern held low in your other hand, and salvage the flotsam the waves throw up — but the
island itself is the clock: the **tide rises and falls on a real 48-second
cycle**, the beach shrinks as it rises, and salvage grabbed from the shallows
at high tide pays **triple**.

- **Move** — WASD / arrow keys. **Aim** — mouse. **Fire** — click or Space.
- **Bolts** — firing spends 1 of 30 bolts. Salvage refills 3, clearing a wave
  refills 15. Out of bolts, only salvage saves you.
- **Lamp oil** — each flame burns 16 seconds; salvage adds 5. When the oil
  runs out, a flame dies. The Watch Bill tells you exactly when.
- **Lamp heat** — firing builds heat; overheat and the lamp goes dark for a
  moment. Spraying costs you the wave.
- **Combo** — chained kills and salvages raise the multiplier up to x8. A
  wraith shot down inches from the lamp is a **Near-Miss Save** (+50).
- **Waves** — every wave brings more wraiths, faster, from more directions.
  Clear the quota to bank the wave bonus — and read the next Watch Bill.
- **Rogue wave** — every ~26 seconds a warning line marks a surge lane
  across the deck for 3 seconds, then the surge floods it. Caught in the
  lane, Mara loses a flame; step out and she weathers it for +50. The
  countdown is in the HUD's top-right corner and on the Watch Bill.
- **Hit-stop and shake** — kills freeze the world for a beat and burst a
  shockwave ring; boss hits shake the screen. The freeze is the feedback.
- **Flames** — the lamp holds 3 flames. A wraith that reaches it takes one.
  Lose all three and the light goes out.
- **Salvage Ledger** — every point is receipted on screen: kills, salvages,
  saves, boss kills and wave bonuses, with a running audit count. Nothing is
  claimed without a receipt.
- **T** Watch Bill, **P** pause, **M** mute, **R** instant restart. All sound
  is synthesised WebAudio — no audio files.

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Or open `game/index.html` directly in desktop Chrome (served over HTTP is
best; the page loads nothing from the network either way).

Screenshot scenes for the entry are staged deterministically with
`?shot=bill|play|boss|over` (fixed seed 20261201) — a story arc, not four
random frames: wave-1 gameplay mid-bolt, wave 4+ with the combo climbing,
the wave-5 boss mid-dive, and the game-over panel with the final score.

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `/output/dossier.json`
with `buildDossier` from `vendor/makefun-game.ts`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
