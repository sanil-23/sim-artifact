# Truthful outcomes: show only what the statement and its laws support
The dramatic moment must be the claim's own event, not an invented consequence.
- The planner states in `spec.json` `what_happens_at_the_limit`: the exact thing that is true when the claim stops
  holding (e.g. "the sag reaches 2.5 mm", NOT "the shelf breaks"), and `not_modelled_beyond`: what the
  statement says nothing about (breaking, collapse, books falling, injury).
- Buttons, status text, particles, cracks, shakes and sounds must match `what_happens_at_the_limit`. A shelf that
  sags 2.5 mm has not broken: never word it, draw it or animate it as breaking/falling/cracking. Use "Add books
  until it passes the limit", a limit-crossed highlight, and a plain line "beyond this the proof says nothing".
- A consequence the statement does not give (failure load, collapse) is never drawn as if the proof said it.
  It belongs to the **beyond-the-proof zone** below.

### Scale: cover the whole range the real thing can reach (beyond-the-proof zone)
A sim that stops at the claim's limit shows nothing of the world around it. The planner must work out the scale:
1. List the system's failure modes and when each happens (bending stress vs material strength, buckling, yield,
   overturning, burst...). Compute, in exact fractions, the load/size at which each occurs, using only
   (a) the statement's numbers, (b) totum laws at the pinned version with their valid ranges, (c) a named,
   sourced outside figure (handbook/paper with citation) recorded in `spec.json` as `outside_assumptions`.
   Say how far that is from the claim's limit (e.g. "the claim stops at 37 kg; this plank snaps at about N kg").
2. Controls cover that scale (slider/zoom/log scale), in three visibly separate zones: **proved zone** (the claim
   holds, calm tint, proved badge), **past the claim** (the claim no longer holds but the model still applies:
   sag grows, amber), **beyond the proof** (uses outside assumptions: the full consequence). Zone names are in the
   statement's words ("proved", "past the limit", "beyond the proof").
3. In the beyond-the-proof zone, simulate the consequence for real in 3D: a plank snaps along its break line
   (split mesh with two bending halves), books tumble with a small rigid-body integrator (gravity, floor bounce,
   friction, seeded), the trunk topples, the ruler kinks. The 3D scene uses the same `sceneParams`.
4. Labelling: the proved badge turns into "beyond the proof: uses <named outside number>" in that zone and the
   info drawer cites the source and says what the number is. Never present this zone as proved or as the site's
   result. If no honest source exists, say "not modelled" instead of animating it.
5. `check.mjs` tests the failure load against the exact-fraction derivation and that the proved badge text
   changes by zone; reviewers verify the source figure and the arithmetic independently.
- Where the claim IS the event (a trunk buckling and falling, a ruler bowing at its Euler load), animate it fully.
- Reviewer check: for every animation/label ask "which line of the statement or totum law says this happens?";
  fail any that is invented.
