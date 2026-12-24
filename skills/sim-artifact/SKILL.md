---
name: sim-artifact
description: Given ONE Problems of Life problem statement (id, link, or pasted totum goal), study it and totum, then build a simulation workspace for that statement on the fly as a Claude artifact, using a planner -> builder -> reviewer (+ advisor) loop with Claude subagents. Use when the user hands over a problem statement and wants a sim space, interactive demo or visual check for it.
---

# Statement in, sim workspace out

Input: one statement (problem id like `a-bookshelf-sags-...` / `c-05e63dbad2f1`, a problemsoflife.xyz link, or pasted
totum text). Output: a private Claude artifact that simulates *that* statement. Nothing is pre-built for it:
the skill works out what the statement says from totum, then builds the right kind of simulation.

**Method:** a plan, build, review loop run by Claude subagents: the planner writes
a plan with acceptance criteria and never writes code; the builder implements one step at a time and keeps a
scratchpad; the reviewer has a fresh context, re-runs everything and writes a verdict; at most 3 review rounds, then
the advisor unblocks. The builder writes one HTML artifact; the reviewer opens the page in a browser. Model roles:
Opus (planner, reviewer, advisor) and Sonnet (builder).

**Autonomous run:** the skill never stops to ask the user a question or wait for a go-ahead. It decides, runs the
whole loop and reports at the end. The only gate is the reviewer's verdict (up to 3 rounds, then the advisor, then a
"partially done" report that says what failed). Pick sensible defaults and record them in `spec.json`.

The main session is the **host**. It fetches, runs the loop, owns the run folder and the final answer.
Subagents do the thinking and building. Work dir: `runs/<problem-id>/` in your project (`spec.json`,
`plan.json`, `scratchpad.md`, `verdict.json`, `advice.md`, `index.html`, `data.json` if any).

## 0. Fetch (host, read-only)
- Statement + metadata: `GET https://api.problemsoflife.xyz/api/problems` (find by id) and
  `/api/catalog/<id>` (summary, proves, doesNotProve, origin, program, state). Or `mcp__problemsoflife__get_problem`.
  If given pasted text, use it and say there is no site metadata.
- The `program` field is **text**: read it, never execute or import it.
- Pinned totum: use the totum version the site's verifier pins (the Problems of Life repo records it in
  `verifier/totum.txt`), not totum's main branch. Check out or install totum at that version and read its docs and
  standard library from there.

## 1. Planner (Agent, `model: opus`) writes `spec.json` then `plan.json`
The planner **studies totum for this statement** before planning. It must:
1. Read the statement and its program line by line. Name every quantity, unit, range, constraint, library law and the claim.
2. Look up what each law/model means in totum: `mcp__problemsoflife__totum_docs`, `totum_library`, `totum_read`,
   `find_laws`, and the totum docs + standard library source at the pinned version. Record each law's formula
   and its **valid range** (a law holds only inside its range: the sim must respect it).
3. Classify the statement and pick the sim kind:
   - **static region claim** (inequalities over ranges): Monte Carlo over the `given:` region, margin histogram,
     worst case, break point when a parameter leaves its range, falsify control.
   - **dynamics** (rates / ODE system, "settles / persists / stays bounded"): numeric integrator (RK4 with
     adaptive step), many starting states, trajectories + phase/time plots, an invariant/Lyapunov or bound
     monitor tracking the claim, sweep of the parameters.
   - **law-based quantity** (library law with a numeric conclusion): parameter sweeps and sensitivity around the
     stated claim, with the law's range shaded.
   - **cannot simulate faithfully** (needs unbounded quantifiers, exact arithmetic, unknown dynamics): say so and
     build the closest honest thing (explainer + sampled sanity checks), labelled as such.
4. Work out the scale (see 'Scale: cover the whole range' below): failure modes, the loads/sizes where each
   happens versus the claim's limit, `what_happens_at_the_limit`, `not_modelled_beyond` and `outside_assumptions`
   (each with a source) before choosing control ranges.
5. Write `spec.json`: `{id, title, claim_plain, variables:[{name,unit,range,source}], constraints, claim, laws:[{name,formula,range}], kind, method, caveats(doesNotProve), cannot_show:[...]}`.
6. Write `plan.json` (steps with checkable `accept` criteria). 3 to 4 steps. Includes a self-test that the sim
   *can fail*: a falsified variant of the claim must be caught.
The planner writes no product code.

## 2. Builder (Agent, `model: sonnet`)
Builds the workspace from `spec.json` + `plan.json` as a single `index.html` (plus `data.json` only if data
is large), engine written for this statement. Keeps `scratchpad.md` (plan / facts / blockers / next).
Ends with `SUBMIT` + per-criterion evidence, or `blocked {step, reason, alternatives[]}`.
Evaluation in the page is plain JS closures built from the parsed `given:/so:` blocks: no `eval`, no `new Function`.

## 3. Reviewer (Agent, `model: opus`, fresh context)
Gets spec, plan, files, test output only. Re-runs everything; opens the page in the built-in browser
(no console errors, controls work, a run completes, falsify works). **Cross-checks against totum**: evaluate the
claim at several sampled worlds independently (pure Python Fractions from the statement, or the pinned
totum evaluator if usable) and confirm the page agrees. Writes `verdict.json`
`{"verdict":"approved"|"changes","items":[{"criterion","result","evidence"}]}`.

## 4. Loop rules
`changes` go back to the same builder (SendMessage), max **3 rounds**, then report "partially done".
Blocked, or the same criterion failing twice: call the **advisor** (Agent, `model: opus`) with spec, scratchpad
and failures; it writes `advice.md` with one concrete unblock and does not write the fix. Re-plan (version +1)
when scope changes. Never present a subagent's claim as verified until the reviewer re-ran it.

## 5. Publish
Only after approval. Call the claude-artifacts `guide` (`pages`) first. Page rules: `<!DOCTYPE html>`, `<title>`,
then `<meta name="claude:search" content="2-4 plain sentences, <600 chars">`; no network at run time other than
own files; no alert/confirm/download; plain unminified code; responsive and keyboard-accessible; seeded RNG.
Publish with `publish_files` (`index.html` + `data.json`), title and icon, right after the reviewer approves. It
starts private; the skill cannot change sharing. Answer in one sentence plus the link, and say what was and was not verified.

## 5b. Deliver as a self-hosted page (same HTML, for the user's own site / S3)
The page is one static `index.html`, so it can also live on the user's website. After approval, additionally build
`dist/<problem-id>/`:
- `index.html`: the approved page, unchanged except the Three.js `<script src>` points to `./three.min.js`
  (the artifact version uses cdnjs because artifacts may load only that CDN; a site should not depend on a CDN).
- `three.min.js`: the pinned r128 build downloaded once, with its MIT licence header kept; record its sha256.
- `embed.html`-style snippet in `README.txt`: an `<iframe src=".../index.html" loading="lazy" title="..."
  style="width:100%;aspect-ratio:16/10;border:0">`, plus the plain link.
- Self-hosting notes in `README.txt`: serve over https; `Content-Type: text/html; charset=utf-8` and
  `application/javascript`; `Cache-Control` short for html, long for three.min.js; if the site sends a CSP, it must
  allow `'self'` scripts and inline scripts (or move the inline script to `app.js`); the iframe needs no
  `allow-same-origin` sandbox tokens beyond `allow-scripts`.
- Remove the `claude:search` meta only if the site does not want it (harmless otherwise). Never add analytics,
  fonts or other network calls; the page must still work offline once loaded.
- `check.mjs` also runs against `dist/` (no `cdnjs` string left, script path resolves, file sizes listed).
Upload is configured once, not asked per run: if `SIM_ARTIFACT_S3_DEST` (e.g. `s3://bucket/prefix/`) is set in the
environment, run `aws s3 sync dist/<problem-id>/ $SIM_ARTIFACT_S3_DEST<problem-id>/` after the reviewer approves and
report the resulting URL. If it is not set, skip the upload and print the exact command and the iframe snippet.
Never change bucket policies, ACLs or CloudFront settings; the destination must already be set up to serve it.

## Design rule: a game-like world, not a report
The artifact is a small playable world for that statement, not a document. One screen, almost no prose:
- A drawn scene of the real thing (shelf, flask, population, orbit) that moves as the sampled world changes.
- 2-4 big direct controls (drag the load, pick the material, a "drop 1000 random worlds" button, a
  "push until it breaks" button that animates to the break point). The claim's limit is a visible line/zone;
  inside the proved region the scene is calm, outside it is visibly tinted.
- One result readout (a number or a bar against the limit). Samples show as dots/pile, not tables.
- Text budget: a one-line claim, a "proved on the site / just a simulation" badge, and ONE collapsed "info"
  drawer holding Left-out text, not-simulated items and the sampling choices. No section headings, no
  self-test tables, no spec language on the page (checks live in check.mjs, not in the UI).
The honest-framing rules below still apply, but are carried by the badge, the info drawer and the visuals.

### Look: a real 3D scene with Three.js (not flat SVG)
The scene is a lit 3D world, built with Three.js. Flat SVG diagrams are not acceptable as the main scene
(the first bookshelf looked bad for exactly that reason). Rules:
- Load Three.js from cdnjs only (allowed by the artifact CSP): the classic UMD build, pinned, e.g.
  `https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js`. Check the URL returns 200 before using it.
  No other external script, no ES-module imports, no `eval`. Write own simple drag-to-orbit + wheel/pinch zoom
  (no OrbitControls dependency).
- Make it good-looking, not a debug view: soft sky/gradient backdrop and a floor with a faint grid or contact
  shadow; hemisphere + directional light with shadow maps; `MeshStandardMaterial` with believable colours and
  roughness (wood, steel, bone-white, carbon-black weave via a small canvas texture); rounded/bevelled shapes
  (`RoundedBox`-style via `ExtrudeGeometry`/capsules), real thickness, no black outlines; subtle depth-of-field
  feel by fog; gentle idle camera drift (off under `prefers-reduced-motion`); pleasant easing, springs and small
  particle bursts for "it broke"/"rule held" moments; `antialias`, `devicePixelRatio` capped at 2, tone mapping.
- The deformation is real geometry: bend the plank/ruler/trunk mesh by the computed sag/buckle (vertex
  displacement), never a drawn curve. Scale exaggeration is stated once, in the info drawer.
- HUD stays light: big readout and the 3 buttons as soft glass-style panels over the canvas; one collapsed info.
  Text budget rules above still apply; HUD text is HTML (crisp), not drawn into the canvas.
- Structure for testing: the engine stays a pure script (no THREE) and is unit-tested in node. A pure
  `sceneParams(state)` function returns the numbers the scene is built from (positions, bend, counts, colours);
  `check.mjs` tests that. Three.js meshes are built only from `sceneParams`, so nothing visual is untested logic.
- If WebGL is unavailable, show one plain sentence and keep the HUD and readout working (readout does not depend
  on WebGL). Dispose geometries/materials on rebuild; pause rendering when the tab is hidden; render on demand
  when nothing moves.
- Reviewers judge the look from real screenshots (375 and 1280, light and dark) and fail a scene that looks
  flat, cluttered, badly lit or has clipped/overlapping labels; they also check the frame rate is smooth and the
  canvas resizes with the window.

### Truthful outcomes: show only what the statement and its laws support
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

### State rules (bugs found in every first build; builders must pass them, reviewers must test them)
- Any control change (slider, picker, toggle) cancels the running animation/job AND clears the status line,
  result sentence, counter and strip highlight, so no old message sits beside a changed readout. `check.mjs`
  must move a control after and DURING each button run (the DOM stub needs a mode that interrupts runs).
- A verdict sentence is only shown for the state it was computed from; "the rule held/failed" is never tied to
  something merely happening in the scene (a trunk falling, a shelf bending).
- The statement's own ranges are listed in one plain drawer sentence, matching `source.json`.
- Every text/background pair is >= 4.5:1 in light and dark; strip/axis labels never overlap the limit line or dots
  (the geometry check covers strip labels too); redraw canvases on a theme change.

### Wording rule: speak the statement's own language
Every label, button, readout and message must use the things the statement is about, so a first-time visitor
needs no explanation. The planner lists these words in `spec.json` as `ui_words` (the nouns of the real thing:
"shelf", "books", "sag", "limit"; and for each sampled case what to call it); the builder uses only those, and
the reviewer fails the page if a label confuses.
- Name a sampled case by its real-world thing: "Try 1000 random shelves", never "Drop 1000 random worlds" or
  "Monte Carlo draws", "parameter vectors", "corner search", "violations", "margin", "region", "strain gate".
- Say what the button does in the statement's terms: "Add books until it breaks", "Make the rule stricter (2.00 mm)
  and hunt for a shelf that fails". Readouts carry units and the thing measured ("sag 0.97 mm of 2.5 mm allowed").
- Plain words for verdicts: "held" / "failed" / "past the limit", not "satisfied" / "counterexample".
- Math/totum jargon belongs only in the info drawer, and is explained there in one plain sentence.
- Proved vs sampled badges are phrased for the thing: "Proved on the site for every shelf in these ranges" /
  "This page only tries some shelves".
- Typos and mixed terms count as bugs: one name per thing across scene, buttons, readout and info drawer.
- Reviewer check: read every visible string cold, as someone who has never seen the statement; list any word
  that is not in the statement's own domain or `ui_words`, and fail the page until each is reworded.

## Honest framing (must be visible in the page)
- "Proved on the site" (state from the API) is separate from "sampled here". N worlds with 0 violations is
  never worded as proof; a proof covers every case in the stated ranges, a simulation samples.
- Show the worst case and how close it came, the break point outside the range, and a falsify control.
- Show `doesNotProve` ("Left out") and `cannot_show`. Models are idealised: the claim holds in the model, not
  necessarily in reality.
- Anything not simulated says `not simulated: <reason>`; never skip silently.
- Never invent a number, bound, or record. Every constant comes from the statement or a named totum law.
