// Shared test helpers for a page's check.mjs. They know nothing about any statement: the expected numbers are
// derived in check.mjs from the statement itself, never read from the page.
import fs from "node:fs";
import vm from "node:vm";

/* ---------- counting ---------- */
export function tally() {
  let count = 0, failures = 0;
  return {
    ok(cond, name) { count++; if (!cond) failures++; console.log((cond ? "ok   " : "FAIL ") + name); },
    end() { console.log(`\n${count - failures} of ${count} checks passed`); process.exitCode = failures || !count ? 1 : 0; },
  };
}

/* ---------- exact fractions ---------- */
const gcd = (a, b) => (b ? gcd(b, a % b) : a < 0n ? -a : a);
export function F(n, d = 1n) {
  n = BigInt(n); d = BigInt(d);
  if (d === 0n) throw new Error("fraction with zero below the line");
  const g = gcd(n, d) || 1n, s = d < 0n ? -1n : 1n;
  return { n: (s * n) / g, d: (s * d) / g };
}
/* "983/100", "9.83" or "12" as an exact fraction */
export function parse(text) {
  const [a, b = "1"] = String(text).split("/");
  const one = (s) => { const [w, f = ""] = s.trim().split("."); return F(w + f, 10n ** BigInt(f.length)); };
  return div(one(a), one(b));
}
export const mul = (...a) => a.reduce((x, y) => F(x.n * y.n, x.d * y.d));
export const div = (x, y) => F(x.n * y.d, x.d * y.n);
export const add = (...a) => a.reduce((x, y) => F(x.n * y.d + y.n * x.d, x.d * y.d));
export const neg = (x) => F(-x.n, x.d);
export const less = (x, y) => x.n * y.d < y.n * x.d;
export const same = (x, y) => x.n * y.d === y.n * x.d;
export const num = (x) => Number(x.n) / Number(x.d);
export const near = (a, b, rel = 1e-9) => Math.abs(a - b) <= rel * Math.max(Math.abs(a), Math.abs(b));

/* ---------- the page's scripts, cut out by their markers ---------- */
export function parts(file) {
  const html = fs.readFileSync(file, "utf8");
  const cut = (name) => {
    const a = html.indexOf(`/*${name}-START*/`), z = html.indexOf(`/*${name}-END*/`);
    if (a < 0 || z < a) throw new Error(`${file}: no ${name} block`);
    return html.slice(a, z);
  };
  return { html, kit: cut("KIT"), engine: cut("ENGINE"), ui: cut("UI") };
}

/* A stand-in for the browser, so that the real controls can be driven from node. The page's makeView is replaced by one
   that records what it was asked to draw. run() may stop part-way, so a control can be moved during a run. */
export function fakePage(src, { reduce = false, values = {} } = {}) {
  const els = {}, frames = [];
  let now = 0, id = 0, last = null;
  const pen = new Proxy({}, { get: (t, k) => (k in t ? t[k] : () => ({ addColorStop() {} })), set: (t, k, v) => ((t[k] = v), true) });
  const el = (name) => els[name] || (els[name] = {
    id: name, textContent: "", value: values[name] ?? "", hidden: false, attrs: {}, on: {}, clientWidth: 340, clientHeight: 200,
    style: { setProperty() {} }, classList: { add() {}, remove() {}, toggle() {} },
    setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return this.attrs[k] ?? null; },
    addEventListener(k, f) { (this.on[k] ||= []).push(f); }, appendChild() {}, getContext: () => pen,
  });
  const fire = (name, type, e = {}) => {
    if (!els[name]?.on[type]) throw new Error(`#${name} has no ${type} handler`);
    els[name].on[type].forEach((f) => f({ preventDefault() {}, target: els[name], ...e }));
  };
  const sandbox = vm.createContext({});
  Object.assign(sandbox, {
    atob, performance,
    document: { hidden: false, getElementById: el, documentElement: el("root"), createElement: () => el("made"), addEventListener() {} },
    window: {
      matchMedia: (q) => ({ matches: reduce && q.includes("reduced-motion"), addEventListener() {} }),
      requestAnimationFrame: (f) => (frames.push({ f, id: ++id }), id),
      cancelAnimationFrame: (n) => { const i = frames.findIndex((x) => x.id === n); if (i >= 0) frames.splice(i, 1); },
      getComputedStyle: () => ({ getPropertyValue: () => "#000" }), addEventListener() {},
    },
    makeView: () => ({ apply: (p) => { last = p; }, dark() {}, request() {} }),
  });
  vm.runInContext(src.kit + src.engine + src.ui, sandbox);
  return {
    window: sandbox.window, Engine: vm.runInContext("Engine", sandbox), el, fire,
    get params() { return last; },
    running: () => frames.length > 0,
    run(seconds) { for (let i = 0; i < seconds * 20 && frames.length; i++) { now += 50; frames.shift().f(now); } },
    click(name) { fire(name, "click"); },
    slide(name, value) { el(name).value = String(value); fire(name, "input"); },
    text: (...names) => names.map((n) => el(n).textContent).join(" | "),
  };
}

/* ---------- contrast of two #rrggbb colours; text needs at least 4.5 ---------- */
export function contrast(a, b) {
  const light = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((s, c, i) => s + c * [0.2126, 0.7152, 0.0722][i], 0);
  const [x, y] = [light(a), light(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

/* ---------- solid boxes, for pages where things fall or collide ---------- */
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/* a w x h x d box centred on x, y, z and turned by the quaternion q = [x, y, z, w] */
export function box({ x, y, z, w, h, d, q = [0, 0, 0, 1] }) {
  const v = [];
  for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) {
    const p = [i * w / 2, j * h / 2, k * d / 2], t = cross(q, p).map((m) => 2 * m), u = cross(q, t);
    v.push([x + p[0] + q[3] * t[0] + u[0], y + p[1] + q[3] * t[1] + u[1], z + p[2] + q[3] * t[2] + u[2]]);
  }
  const edges = [4, 2, 1].map((i) => v[i].map((c, n) => c - v[0][n]));
  return { v, edges, faces: [cross(edges[0], edges[1]), cross(edges[1], edges[2]), cross(edges[2], edges[0])],
    lo: [0, 1, 2].map((i) => Math.min(...v.map((p) => p[i]))), hi: [0, 1, 2].map((i) => Math.max(...v.map((p) => p[i]))) };
}
/* how deep two boxes are in each other; 0 if they are apart */
export function overlap(a, b) {
  for (let i = 0; i < 3; i++) if (a.hi[i] <= b.lo[i] || b.hi[i] <= a.lo[i]) return 0;
  const axes = [...a.faces, ...b.faces];
  for (const e of a.edges) for (const f of b.edges) {
    const n = cross(e, f);
    if (Math.hypot(...n) > 1e-6 * Math.hypot(...e) * Math.hypot(...f)) axes.push(n);
  }
  let best = Infinity;
  for (const n of axes) {
    const len = Math.hypot(...n), along = (s) => s.v.map((p) => (p[0] * n[0] + p[1] * n[1] + p[2] * n[2]) / len);
    const p = along(a), r = along(b), o = Math.min(Math.max(...p), Math.max(...r)) - Math.max(Math.min(...p), Math.min(...r));
    if (o <= 0) return 0;
    best = Math.min(best, o);
  }
  return best;
}
