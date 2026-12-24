# Design rule: a game-like world, not a report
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
