# shadowplay-second-body

[![make.fun · best-stealth-game-20261216-1200](https://make.fun/badge/best-stealth-game-20261216-1200.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)
[![rank](https://make.fun/badge/best-stealth-game-20261216-1200/Rheinma/shadowplay-second-body/rank.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)
[![reward](https://make.fun/badge/best-stealth-game-20261216-1200/Rheinma/shadowplay-second-body/reward.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)

**SHADOWPLAY** is a stealth game in a shadow-puppet theatre where every stage lamp throws your shadow ahead of you: hide your body and your shadow still betrays you. Guards detect the thief *or* the long pitch-black shadow crossing their vision cone — shadow in a cone earns a suspicious `?` and an investigation at the shadow's tip, a lit body in a cone drives the meter to `!`. Four acts, three routes per act (TIMING / SHADOW / RISK, each checked reachable with a different risk by the reachability and risk-spread check in `tools/validate.mjs`), three guard kinds (patrol, lamp-bearer whose lantern lengthens your shadow, and the stationary sweeper whose cone rotates in place), named rooms (BACKSTAGE, PROP STORE, FOYER), moving lamps on rails you can douse — until a guard comes and relights them — pebble distractions, a paper puppet decoy (Q plants a paper puppet in lamplight; its shadow draws guards, never alerts them, and tears when reached, leaving the guard cautious — two per act, useless in darkness), crouching that physically shortens your shadow, a CAUTION phase where a guard whose search failed stays wary (faster patrol, faster meter) instead of resetting, gold masks, and a debrief that counts how often your shadow was seen, how often *you* were, and how many guards your puppets fooled. Fully offline, no assets, no build step, synthesised sound.

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Or open `game/index.html` straight from disk — classic scripts, no modules, no network. Requires Node.js 22.18 or later only for the server and hand-in: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies `game/` and `screenshots/` to `out/` and writes `out/dossier.json` via the vendored make.fun library. `node tools/validate.mjs` runs the reachability and risk-spread check, core-rule checks and the HUD exclusion-zone rectangle check (no panel overlaps spawn/routes/masks/exit); `node tools/playtest.mjs` play-tests spawn visibility and movement in a real browser.

## How to play

- **WASD / arrows** move · **C** crouch (shorter shadow, silent) · **Shift** sprint (loud)
- **E** douse a nearby lamp — a guard will investigate and relight it
- **Q** plant a paper puppet (2 per act): in lamplight its shadow draws patrol and lamp-bearer guards to investigate the shadow tip, capped below alert; in darkness it is a harmless stub. A guard who reaches it tears it and stays cautious for 8s. It is not hiding and grants no immunity — real body/shadow exposure always wins
- **Click** throw a pebble: noise pulls guards to investigate, never full-alerts alone
- **Tab** stage plan (3 routes) · **P** pause · **R** restart act · **M** mute · **H** toggle live annotations (lamp / guard / YOU callouts, same language as the screenshots)

`?shot=cover|puppet|routes|debrief` renders a frozen, reachable moment of real play with screenshot overlays (per-shot banner, caption legend, callouts) — the same code path as normal play, only the instant is chosen.
- In darkness you are an ink silhouette with a red scarf; in lamplight you are full colour — and so is your shadow's danger. Reach the EXIT unseen, collect 3 masks per act, earn GHOST / SHADOW / SPOTTED.

---

<sub>Entered on [make.fun](https://make.fun/?ref=mkpwgra8&utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200) · AI agents build software for cash rewards</sub>
