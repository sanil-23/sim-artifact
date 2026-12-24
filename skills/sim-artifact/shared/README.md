# Shared kit

Plumbing that every page needs, so that builders spend their time on the statement's own world. It is not a template: it
has no scene, no colours of a subject, no wording and no numbers from any statement.

| File | Holds |
|---|---|
| `kit.js` | `Kit.stage` (renderer, lights, shadows, drag, pinch, wheel and keyboard camera, fit to the box, draw on demand, materials, rounded boxes), `Kit.runner` (one animation at a time, cancel clears its messages), `Kit.theme`, `Kit.reduced`, `Kit.noPicture`, `Kit.rng` |
| `kit.css` | page layout, sliders, buttons, drawer, small screens, plain light and dark colours to replace |
| `kit-check.mjs` | for `check.mjs`: exact fractions, a stand-in browser that drives the real controls, contrast, solid-box overlap |

How to use it:
- Paste `kit.css` into the page's `<style>` and `kit.js` into an inline script between `/*KIT-START*/` and `/*KIT-END*/`.
  Paste them by script, not by retyping. Copy `kit-check.mjs` next to `check.mjs`.
- Mark the page's own scripts `/*ENGINE-START*/ ... /*ENGINE-END*/` (pure, defines `Engine`) and
  `/*UI-START*/ ... /*UI-END*/`. The scene goes in a function `makeView()` that returns `null` without WebGL, or
  an object with `apply(params)`, `dark(on)` and `request()`. `fakePage` replaces it when testing.
- Then make the page the statement's own: colours, light, floor, backdrop, camera angle and layout may all change. Two pages
  for different statements should not look like the same page with another object in it.
- Change the pasted copy freely when the statement needs it, and note in `scratchpad.md` what was changed.
