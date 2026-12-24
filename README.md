# sim-artifact

A Claude Code skill. Give it one [Problems of Life](https://problemsoflife.xyz) statement and it builds a small,
game-like 3D simulation of that statement as a single HTML page (a Claude artifact, or a static page for your own site).

How it works: a planner studies the statement and the [totum](https://github.com/tinyhumansai/totum) laws it uses
(at the version the site pins), works out the real scale of the thing, and writes a plan. A builder writes the page and its
checks. A reviewer with a fresh context re-runs everything and judges the page. Roles are Claude subagents.

The page keeps "proved on the site" and "tried here" apart, labels anything beyond the proof, and never draws a
consequence the statement does not support.

## Install

Copy `skills/sim-artifact/` into your project's `.claude/skills/` (or `~/.claude/skills/`), then ask Claude Code to
use `sim-artifact` on a problem id or link.

## Needs

- Claude Code with subagents, and the Problems of Life tools (problem lookup, totum docs and library) for the
  planner to read totum.
- Optional: a Claude artifacts tool to create the artifact; otherwise the skill builds a self-hosted folder
  (`index.html` plus a local copy of Three.js).

Status: early. Pages built with it have not all been independently reviewed.
