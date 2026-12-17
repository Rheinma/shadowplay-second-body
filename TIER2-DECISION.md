# SHADOWPLAY — Tier 2 remaining options: decision (2026-12-17)

Both remaining Tier 2 options were assessed against the Tier 1/2-stable
baseline (validate.mjs ALL CHECKS PASS, playtest.mjs PLAYTEST ALL PASS,
branch `tier1-shot-recomposition` at f79bebc). Both are SKIPPED, for
reasons measured below — not on impression. No game code changed.

## 1. Fog machine (temporary vision block) — SKIPPED

- Duplicates tools that already exist: douse removes the light/shadow
  source, pebble pulls guards' eyes, crouch shortens the shadow. Fog
  would be a third vision-manipulation tool with no distinct dilemma.
- Breaks the "one source of truth" vision model: `hasLineOfSight` is
  pure level geometry (walls/crates/curtains) and the drawn cone is
  clipped by the same blockers (`guard-vision-cones.js`). A dynamic,
  time-limited cloud is not a rect, so the drawn cone would no longer
  match the detection cone, and every LOS call site
  (`pointInVisionCone`, `hasLineOfSightToThiefOrShadow`,
  `shadowTipExposedToGuard`) would need a fog parameter threaded through.
- Balance: fog at the thief's feet blocks all guards' LOS for seconds,
  bypassing the Act IV sweeper's whole teach ("time the sweep, not the
  walk") and the lamp-bearer relight loop. No counterplay is defined
  (do guards investigate fog? see through it after a beat?) — inventing
  one is a new AI behaviour, not a small tool.
- Readability: a cloud opaque enough to read as blocking hides the
  shadow underneath — the core hook; translucent enough to keep the
  shadow visible reads as decoration, not as a blocker.
- HUD: the centre strip (398px, 21px floor) already holds PEBBLES /
  C = CROUCH / E = DOUSE; a fourth `F = FOG` label does not fit without
  dropping below the font floor or adding a panel. Key map is also full
  (E douse, C crouch, Shift sprint, click pebble, Tab plan, H notes,
  P pause, R restart, M mute).
- Judge value is zero: none of the 4 frozen shot states shows fog, so
  the judge (screenshots + source outline only) could not verify it.

## 2. Mask-door objective (exit locked until 3/3 masks) — SKIPPED

- Measured, not assumed: distance from each named route's polyline to
  each mask (collect radius 34px). No route in any act collects 3/3
  masks; the best is 2/3 (Act I SHADOW, Act II SHADOW) and most
  collect 0/3 (all three routes in Acts III and IV collect 0/3).
- Locking the exit would therefore force a detour off every named
  route, breaking the 4 acts / 12 routes promise, the validated
  route risk-spread, the per-act teach texts, and shot 3
  ("THREE ROUTES — ONE EXIT", staged with the exit reachable from the
  routes as drawn). It turns masks from an optional grade objective
  into a forced backtracking tax, raising caught-risk on every act.
- Staging it clearly would need a re-staged shot 3, new locked-exit
  art/callouts, and a re-validation of all 12 routes under the new
  constraint — a Tier 3-scale rework, not a low-risk add-on, two days
  before the 19 Dec deadline with round-1 judging already past its
  17 Dec 13:00 cutoff.

## What stays

4 acts / 12 routes, HUD exclusion zones, font floors, validate.mjs and
playtest.mjs all passing, no resubmission. Revisit only if a future
round shows a concrete weakness a fog/mask-door would fix — with a
route re-validation first.
