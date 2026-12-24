# State rules (bugs found in every first build; builders must pass them, reviewers must test them)
- Any control change (slider, picker, toggle) cancels the running animation/job AND clears the status line,
  result sentence, counter and strip highlight, so no old message sits beside a changed readout. `check.mjs`
  must move a control after and DURING each button run (the DOM stub needs a mode that interrupts runs).
- **Press every button in every state**, not only from the start screen: at rest, in mid-run, after a finished run, after
  each possible ending, under reduced motion, and from other slider settings. A typical bug: something that has fallen
  stands up again when the next button is pressed. `check.mjs` runs this as a table of states and buttons.
- Keep the exact state and redraw from it. Never rebuild the scene from a rounded slider or readout value: rounding can
  push it back over a threshold and undo what has happened.
- Test values that round to the limit itself. "112.0 m, above 112 m" is false on its face: show more digits there.
- A verdict sentence is only shown for the state it was computed from; "the rule held/failed" is never tied to
  something merely happening in the scene (a trunk falling, a shelf bending).
- The statement's own ranges are listed in one plain drawer sentence, matching `source.json`.
- Every text/background pair is >= 4.5:1 in light and dark; strip/axis labels never overlap the limit line or dots
  (the geometry check covers strip labels too); redraw canvases on a theme change.
- Lines, rulers, marks and dots that carry meaning are >= 3:1 against what is behind them in both themes, measured on
  screenshot pixels. Colours chosen for a light sky usually fail on a dark one.

### Wording rule: speak the statement's own language
Every label, button, readout and message must use the things the statement is about, so a first-time visitor
needs no explanation. The planner lists these words in `spec.json` as `ui_words` (the nouns of the real thing:
"shelf", "books", "sag", "limit"; and for each sampled case what to call it); the builder uses only those, and
the reviewer fails the page if a label confuses.
- Name a sampled case by its real-world thing: "Try 1000 random shelves", never "Drop 1000 random worlds" or
  "Monte Carlo draws", "parameter vectors", "corner search", "violations", "margin", "region", "strain gate".
- Say what the button does in the statement's terms: "Add books until it passes the limit", "Make the rule stricter (2.00 mm)
  and hunt for a shelf that fails". Readouts carry units and the thing measured ("sag 0.97 mm of 2.5 mm allowed").
- Plain words for verdicts: "held" / "failed" / "past the limit", not "satisfied" / "counterexample".
- Math/totum jargon belongs only in the info drawer, and is explained there in one plain sentence.
- Proved vs sampled badges are phrased for the thing: "Proved on the site for every shelf in these ranges" /
  "This page only tries some shelves".
- Typos and mixed terms count as bugs: one name per thing across scene, buttons, readout and info drawer.
- Reviewer check: read every visible string cold, as someone who has never seen the statement; list any word
  that is not in the statement's own domain or `ui_words`, and fail the page until each is reworded.
