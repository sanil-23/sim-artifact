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
4. Work out the scale (see `references/truthful-and-scale.md`): failure modes, the loads/sizes where each
   happens versus the claim's limit, `what_happens_at_the_limit`, `not_modelled_beyond` and `outside_assumptions`
   (each with a source) before choosing control ranges.
5. Write `spec.json`: `{id, title, claim_plain, variables:[{name,unit,range,source}], constraints, claim, laws:[{name,formula,range}], kind, method, caveats(doesNotProve), cannot_show:[...]}`.
6. Write `plan.json` (steps with checkable `accept` criteria). 3 to 4 steps. Includes a self-test that the sim
   *can fail*: a falsified variant of the claim must be caught.
7. If things fall, collide, topple or spill, plan the motion as `references/motion.md` says: simulated in advance from
   the first build, with conditions for the whole motion and no exact final layout.
8. Name the **hard part** in `plan.json` as `hard_part`: the one thing most likely to fail review (a fall, an unstable
   integrator, a scene nobody would recognise), and what an early check must show. Write `none` with a reason if every
   part is routine. It is step 1 of the plan.
The planner writes no product code.

## 2. Builder (Agent, `model: sonnet`)
Builds the workspace from `spec.json` + `plan.json` as a single `index.html` (plus `data.json` only if data
is large), engine written for this statement. Keeps `scratchpad.md` (plan / facts / blockers / next).
**Hard part first:** build only `hard_part`, rough everywhere else, and hand it back as `EARLY CHECK` with its measurements
and frames. Build the rest after the host passes on the answer.
**Shared kit:** start from `shared/` (camera, lights, animation runner, theme, layout, test helpers; read
`shared/README.md`) instead of writing those again. The scene, engine, look and wording are always made for the statement.
**Test the tests before `SUBMIT`:** plant at least 12 mistakes, one at a time and spread over kinds (a formula, a range of the
random draws, a drawer figure, a sentence, a mark's position, a colour, a line's height, a rounding guard, the motion), and
add a test for each one that `check.mjs` misses. Report the list.
Ends with `SUBMIT` + per-criterion evidence, or `blocked {step, reason, alternatives[]}`.
**Time limit:** 20 minutes for each fix round. The host puts it in the brief with the start time. A builder who reaches it
stops and hands back `blocked` with what was tried and measured, instead of trying one more variation.
Evaluation in the page is plain JS closures built from the parsed `given:/so:` blocks: no `eval`, no `new Function`.

## 3. Reviewer (Agent, `model: opus`, fresh context)
**Early check** (one reviewer, about 5 minutes, only if there is a `hard_part`): sees that part alone, measures it and looks
at it. It answers `go on` or `change the approach`, with the reason. A second `change the approach` goes to the advisor.
Early checks do not count as review rounds.

**The first full review runs as two reviewers side by side:**
- **Numbers reviewer**, started together with the builder, since it needs only the statement and the spec. It derives the
  worst case, the limits and every threshold itself, runs the totum cross-check, opens the outside sources, and writes
  `numbers.json` with the expected values. A mistake in the spec goes to the host at once, so that the builder does not
  build on it. When the page is ready it compares the page with `numbers.json`.
- **Page reviewer**, started when the page is ready: look, controls, interruptions, wording, small screens, themes,
  `check.mjs` with planted mistakes, and the `dist/` copy.
Each writes its own items (`verdict.numbers.json`, `verdict.page.json`) and the host joins them in `verdict.json`. The page is
approved only if both approve. They use separate ports and scratch folders. Later rounds need one reviewer.
If one finishes first, the builder may start on its items in a copy, and replaces the page only when the other is done.
Run `check.mjs` alone when it has a timing test: other work on the machine makes that test fail.

Reviewers get the spec, plan, files and test output only. Between them they re-run everything and open the page in a browser
(no console errors, controls work, a run completes, falsify works). **Cross-checks against totum**: evaluate the
claim at several sampled worlds independently (pure Python Fractions from the statement, or the pinned
totum evaluator if usable) and confirm the page agrees. Verdict format:
`{"verdict":"approved"|"changes","items":[{"criterion","result","evidence"}]}`.

## 4. Loop rules
`changes` go back to the same builder (SendMessage), max **3 rounds**, then report "partially done".
- **Before every fix round**, the host compares the failed criteria with the earlier verdicts. A criterion that failed
  before goes to the advisor first, even if the fault looks different this time. So does a fix that hit the time limit.
- **Advisor** (Agent, `model: opus`): gets the spec, scratchpad, page and failures, and may question the plan itself.
  It proves one concrete approach with a measured prototype, writes `advice.md`, and does not change the page. The
  host saves the prototype in the run folder and the builder ports it.
- **Later reviews are shorter:** a fresh reviewer gets the earlier verdicts and a copy of the page as last reviewed. It
  rechecks what failed and what the changes touch, and gives the rest a quick smoke check.
- Re-plan (version +1) when scope changes, and record in `spec.json` what changed and why.
- Log the start and end of each phase in `timing.log`, and report the times at the end.
- Never present a subagent's claim as verified until the reviewer re-ran it.

## 5. Publish
Only after approval. Call the claude-artifacts `guide` (`pages`) first. Page rules: `<!DOCTYPE html>`, `<title>`,
then `<meta name="claude:search" content="2-4 plain sentences, <600 chars">`; no network at run time other than
own files; no alert/confirm/download; plain unminified code; responsive and keyboard-accessible; seeded RNG.
Publish with `publish_files` (`index.html` + `data.json`), title and icon, right after the reviewer approves. It
starts private; the skill cannot change sharing. Then build the self-hosted folder and do the optional upload as in
`references/deliver.md`. Answer in one sentence plus the links, and say what was and was not verified.

## Reference files (read the ones for your role; paths are relative to this skill folder)
| File | What it holds | Planner | Builder | Reviewer |
|---|---|---|---|---|
| `references/truthful-and-scale.md` | show only what the claim supports; scale, zones, sourced failure figures | read | read | check |
| `references/look-3d.md` | game-like design rule and the Three.js scene rules | skim | read | check |
| `references/state-and-wording.md` | stale-state, contrast and plain-wording rules | skim | read | check |
| `references/motion.md` | only if things fall, collide, topple or spill: simulate in advance, whole-motion conditions | read | read | check |
| `references/deliver.md` | self-hosted `dist/` folder and optional S3 upload | - | read | check |

`shared/` holds the kit for the builder. The page reviewer reads `shared/README.md`.

The host puts the exact file paths in every subagent brief. A subagent that does not read its files has not started.

## Honest framing (must be visible in the page)
- "Proved on the site" (state from the API) is separate from "sampled here". N worlds with 0 violations is
  never worded as proof; a proof covers every case in the stated ranges, a simulation samples.
- Show the worst case and how close it came, the break point outside the range, and a falsify control.
- Show `doesNotProve` ("Left out") and `cannot_show`. Models are idealised: the claim holds in the model, not
  necessarily in reality.
- Anything not simulated says `not simulated: <reason>`; never skip silently.
- Never invent a number, bound, or record. Every constant comes from the statement or a named totum law.
