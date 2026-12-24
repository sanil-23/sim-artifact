# 5b. Deliver as a self-hosted page (same HTML, for the user's own site / S3)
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
