# Motion: things that fall, collide, topple or spill
Read this only when the scene has such motion. Smooth motion that follows from a formula (a bend, a swing, an orbit,
a trajectory, a rigid fall about a hinge) is computed live from that formula and needs no offline simulation. The
conditions for the whole motion below still apply to it.

## Simulate it in advance, from the first build
- Run a rigid-body simulation offline: a small seeded script with a fixed time step, kept beside the page. Store the
  motion it gives in the page and play it back.
- **Do not choose the resting places first and then invent motion to reach them.** Start from the real starting
  positions, let gravity and contacts act, and accept where things end up. The planner therefore specifies the start,
  the forces and the conditions below, never an exact final layout.
- Before simulating, check by arithmetic that what should fall fits through the opening it falls through, including
  broken parts that hang into it. If it does not fit, it jams, and no friction or seed setting fixes that: change the scene.
- Do not compute paths in a slider or button handler: the page freezes.
- If a control changes the start, store a few runs, play the nearest one, and fade out the small starting difference
  early in the motion.
- A drawn exaggeration (a bend shown larger than life) must be released without lifting what rests on it.
- Keep the script able to recreate the stored data exactly, and test that it does.

## Conditions, over the whole motion and not only at the end
The planner sets a limit for each one that fits the size of the scene. `check.mjs` tests them at every setting of the
controls, in small time steps:
- Nothing jumps between frames, including the first frame after the still scene.
- Nothing hangs: a piece that touches nothing accelerates downwards at about g.
- What is released to fall does not rise first, and the average height goes down from the first moment.
- Nothing visibly passes through another piece, a wall or the floor.
- At rest nothing moves, and every piece is held up from below, down to the floor. Contacts that only squeeze a piece
  from the sides do not count as support, and no group of pieces is left standing over an empty gap.
- The key moment (the break, the topple) is readable from the default camera.
- Reaching the event by any control, at any setting, causes no visible stall.
- The motion reaches its end state from every start: run it from many settings, not only the page's own start. A time that
  lands just under the total in floating point can leave it "still falling" for good, so set the end state explicitly
  when the time is up.
- The drawn pieces pass too, not only the calculated centre line: torn ends, splinters and stumps.

Plant faults to prove the tests work: one piece hovering, everything lifted in mid-motion, a slowed start.

## Review and wording
- The reviewer measures the motion with their own code and also looks at frames close together in time, from the
  default camera, from start to rest. Passing numbers do not make it look right.
- The info drawer says that the motion is for show, not a prediction, and names what was chosen instead of sourced
  (masses, friction, any added push).
