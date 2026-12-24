/* Shared plumbing for sim pages: camera, lights, animation runner, theme. It holds no scene, no statement and no wording.
   Paste it inline before the page's own scripts. Needs Three.js r128 (global THREE) only for Kit.stage. */
var Kit = (function () {
  "use strict";
  function query(q) { return window.matchMedia ? window.matchMedia(q) : null; }
  var motion = query("(prefers-reduced-motion: reduce)"), dark = query("(prefers-color-scheme: dark)");
  function reduced() { return !!(motion && motion.matches); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* seeded random numbers in [0, 1) */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* One animation at a time. step(seconds) draws one moment and returns true when it is finished.
     cancel() stops it and calls onCancel, where the page clears every message that belonged to the run. */
  function runner(onCancel) {
    var run = null, raf = 0;
    function cancel() {
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0; run = null;
      if (onCancel) onCancel();
    }
    function start(step) {
      if (raf) window.cancelAnimationFrame(raf);
      var last = null, t = 0;
      run = step;
      function frame(now) {
        if (run !== step) return;
        if (last !== null) t += clamp((now - last) / 1000, 0, 0.05);
        last = now;
        var done = step(t);
        if (run !== step) return;
        if (done) { run = null; raf = 0; } else raf = window.requestAnimationFrame(frame);
      }
      raf = window.requestAnimationFrame(frame);
    }
    return { start: start, cancel: cancel, running: function () { return run !== null; } };
  }

  /* calls onChange(isDark) now and whenever the viewer's theme or the page's data-theme changes */
  function theme(onChange) {
    function tell() {
      var forced = document.documentElement.getAttribute("data-theme");
      onChange(forced ? forced === "dark" : !!(dark && dark.matches));
    }
    if (dark && dark.addEventListener) dark.addEventListener("change", tell);
    if (window.MutationObserver) {
      new window.MutationObserver(tell).observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
    }
    tell();
  }

  /* the one plain sentence shown where the 3D picture would be */
  function noPicture(box, sentence) {
    var p = document.createElement("div");
    p.className = "nogl";
    p.textContent = sentence;
    box.appendChild(p);
  }

  /* A lit 3D stage in the element box, or null without WebGL. Options:
       label   what the picture shows, for screen readers
       size    rough width of the scene in scene units; lights, shadows and clipping scale with it
       target  [x, y, z] the camera looks at
       points  corner points [[x, y, z], ...] that must stay in view
       az, el  starting view angles in radians;  azMax, elMin, elMax  limits for turning
       onFrame called after each drawn frame, for HTML labels placed with project() */
  function stage(box, o) {
    if (typeof THREE === "undefined") return null;
    var renderer;
    try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true }); } catch (e) { return null; }
    var size = o.size || 1;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.outputEncoding = THREE.sRGBEncoding;
    var canvas = renderer.domElement;
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", o.label || "3D picture. Drag to turn it, scroll to zoom.");
    canvas.setAttribute("tabindex", "0");
    box.appendChild(canvas);
    var scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, 0.05 * size, 40 * size);

    /* colours are given as sRGB hex and converted, or they look washed out */
    function col(hex) { return new THREE.Color(hex).convertSRGBToLinear(); }
    function mat(hex, rough, metal, extra) {
      var m = { color: col(hex), roughness: rough, metalness: metal || 0 };
      if (extra) for (var k in extra) m[k] = extra[k];
      return new THREE.MeshStandardMaterial(m);
    }
    function canvasTex(w, h, draw) {
      var c = document.createElement("canvas");
      c.width = w; c.height = h;
      draw(c.getContext("2d"), w, h);
      var t = new THREE.CanvasTexture(c);
      t.encoding = THREE.sRGBEncoding;
      t.anisotropy = renderer.capabilities.getMaxAnisotropy();
      return t;
    }
    /* a box with rounded edges; sx, sy, sz are the segments along each side (at least 3) */
    function rounded(w, h, d, radius, sx, sy, sz) {
      sx = Math.max(3, sx || 4); sy = Math.max(3, sy || 4); sz = Math.max(3, sz || 4);
      var geo = new THREE.BoxGeometry(w, h, d, sx, sy, sz);
      var pos = geo.attributes.position, nor = geo.attributes.normal;
      var v = new THREE.Vector3(), c = new THREE.Vector3(), r = Math.min(radius, w / 2, h / 2, d / 2);
      for (var i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        [["x", w, sx], ["y", h, sy], ["z", d, sz]].forEach(function (a) {
          var half = a[1] / 2, val = v[a[0]];
          if (Math.abs(Math.abs(val) - (half - a[1] / a[2])) < 1e-6 * a[1]) v[a[0]] = Math.sign(val) * (half - r);
        });
        c.set(clamp(v.x, -w / 2 + r, w / 2 - r), clamp(v.y, -h / 2 + r, h / 2 - r), clamp(v.z, -d / 2 + r, d / 2 - r));
        var n = v.clone().sub(c);
        if (n.lengthSq() > 1e-18) {
          n.normalize();
          v.copy(c).addScaledVector(n, r);
          pos.setXYZ(i, v.x, v.y, v.z);
          nor.setXYZ(i, n.x, n.y, n.z);
        }
      }
      return geo;
    }
    function add(mesh, parent) {
      mesh.castShadow = true; mesh.receiveShadow = true;
      (parent || scene).add(mesh);
      return mesh;
    }

    var hemi = new THREE.HemisphereLight(0xfff4e4, 0x8a7460, 0.62);
    var key = new THREE.DirectionalLight(0xffe2bd, 1.9), rim = new THREE.DirectionalLight(0xbdd8ff, 0.5);
    key.position.set(-1.3 * size, 2.4 * size, 1.6 * size);
    rim.position.set(1.6 * size, 0.9 * size, -1.5 * size);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    var sc = key.shadow.camera;
    sc.left = -1.3 * size; sc.right = 1.3 * size; sc.top = 1.3 * size; sc.bottom = -1.3 * size;
    sc.near = 0.3 * size; sc.far = 6 * size;
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.004 * size; key.shadow.radius = 4;
    scene.add(hemi, key, rim);

    var az0 = o.az === undefined ? 0.34 : o.az, el0 = o.el === undefined ? 0.24 : o.el;
    var azMax = o.azMax || 1.1, elMin = o.elMin || 0.03, elMax = o.elMax || 1.35;
    var az = az0, el = el0, zoom = 1, dist = 1, goal = 1, first = true, queued = false;
    var target = new THREE.Vector3(), aim = new THREE.Vector3(), points = o.points || [[-size / 2, 0, 0], [size / 2, size, 0]];
    aim.fromArray(o.target || [0, size / 2, 0]); target.copy(aim);

    /* far enough back for every point to be in view from the starting angles */
    function measure() {
      var w = box.clientWidth || 300, h = box.clientHeight || 300;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      var tv = Math.tan(camera.fov * Math.PI / 360) * 0.94, th = tv * camera.aspect;
      var back = new THREE.Vector3(Math.sin(az0) * Math.cos(el0), Math.sin(el0), Math.cos(az0) * Math.cos(el0));
      var right = new THREE.Vector3(Math.cos(az0), 0, -Math.sin(az0)), up = back.clone().cross(right);
      goal = 0;
      points.forEach(function (p) {
        var v = new THREE.Vector3(p[0], p[1], p[2]).sub(aim);
        goal = Math.max(goal, v.dot(back) + Math.abs(v.dot(right)) / th, v.dot(back) + Math.abs(v.dot(up)) / tv);
      });
      if (first) { dist = goal; first = false; }
      request();
    }
    function fit() { renderer.setSize(box.clientWidth || 300, box.clientHeight || 300, false); measure(); }
    function render() {
      queued = false;
      var moving = Math.abs(goal - dist) > 0.002 * size || target.distanceTo(aim) > 0.002 * size;
      var ease = moving && !reduced() ? 0.1 : 1;
      dist += (goal - dist) * ease;
      target.lerp(aim, ease);
      var d = dist * zoom;
      camera.position.set(target.x + d * Math.sin(az) * Math.cos(el), target.y + d * Math.sin(el), target.z + d * Math.cos(az) * Math.cos(el));
      camera.lookAt(target);
      renderer.render(scene, camera);
      if (o.onFrame) o.onFrame();
      if (moving) request();
    }
    /* draws only when asked: call it after every change to the scene */
    function request() { if (!queued && !document.hidden) { queued = true; window.requestAnimationFrame(render); } }

    var fingers = {}, pinch = 0;
    function turn(da, de) { az = clamp(az + da, -azMax, azMax); el = clamp(el + de, elMin, elMax); request(); }
    function zoomBy(f) { zoom = clamp(zoom * f, 0.5, 1.8); request(); }
    function lift(e) { delete fingers[e.pointerId]; pinch = 0; }
    canvas.addEventListener("pointerdown", function (e) {
      fingers[e.pointerId] = { x: e.clientX, y: e.clientY };
      canvas.setPointerCapture(e.pointerId);
    });
    canvas.addEventListener("pointerup", lift);
    canvas.addEventListener("pointercancel", lift);
    canvas.addEventListener("pointermove", function (e) {
      var p = fingers[e.pointerId];
      if (!p) return;
      fingers[e.pointerId] = { x: e.clientX, y: e.clientY };
      var ids = Object.keys(fingers);
      if (ids.length === 2) {
        var a = fingers[ids[0]], b = fingers[ids[1]], gap = Math.hypot(a.x - b.x, a.y - b.y);
        if (pinch && gap) zoomBy(pinch / gap);
        pinch = gap;
      } else turn((p.x - e.clientX) * 0.008, (e.clientY - p.y) * 0.006);
    });
    canvas.addEventListener("wheel", function (e) { e.preventDefault(); zoomBy(e.deltaY > 0 ? 1.07 : 0.93); }, { passive: false });
    canvas.addEventListener("keydown", function (e) {
      var k = { ArrowLeft: [-0.12, 0], ArrowRight: [0.12, 0], ArrowUp: [0, 0.08], ArrowDown: [0, -0.08] }[e.key];
      if (k) { e.preventDefault(); turn(k[0], k[1]); }
      else if (e.key === "+" || e.key === "=") zoomBy(0.92);
      else if (e.key === "-") zoomBy(1.08);
    });
    if (window.ResizeObserver) new window.ResizeObserver(fit).observe(box);
    else window.addEventListener("resize", fit);
    document.addEventListener("visibilitychange", request);
    fit();

    return {
      scene: scene, camera: camera, renderer: renderer, lights: { hemi: hemi, key: key, rim: rim },
      col: col, mat: mat, canvasTex: canvasTex, rounded: rounded, add: add, request: request,
      /* move the camera smoothly to a new subject */
      look: function (at, corners) { aim.fromArray(at); points = corners; measure(); },
      /* set the view angles directly, for screenshots */
      view: function (a, e, z) { az = a; el = e; if (z) zoom = z; request(); },
      /* where a scene point is, in pixels inside box */
      project: function (x, y, z) {
        var v = new THREE.Vector3(x, y, z).project(camera);
        return { x: (v.x + 1) / 2 * box.clientWidth, y: (1 - v.y) / 2 * box.clientHeight };
      },
      dark: function (on) {
        hemi.intensity = on ? 0.45 : 0.62; key.intensity = on ? 1.7 : 1.9;
        renderer.toneMappingExposure = on ? 1 : 0.95;
        request();
      }
    };
  }

  return { reduced: reduced, clamp: clamp, rng: rng, runner: runner, theme: theme, noPicture: noPicture, stage: stage };
})();
