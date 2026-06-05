// Build the STAGING variant of the site from public/ into dist-staging/.
//
// Why this exists: the same public/ source feeds the eventual production deploy
// (SPA-15), so it must stay production-clean. The interim *.github.io URL is
// internal-only (CEO call on SPA-12) — so the staging build, and ONLY the
// staging build, gets:
//   - a visible "not for public/press distribution" banner, and
//   - <meta name="robots" content="noindex, nofollow"> so it is never indexed.
// Run: npm run build:staging  →  dist-staging/ (deployed by scripts/deploy-staging.sh).

import { readFile, writeFile, mkdir, copyFile, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "public");
const OUT = path.join(ROOT, "dist-staging");

const NOINDEX = '<meta name="robots" content="noindex, nofollow" />';
const BANNER =
  '<div role="note" style="background:#3a2a00;color:#ffd479;' +
  "border-bottom:1px solid #5c4400;font:600 0.85rem/1.4 ui-sans-serif,system-ui,sans-serif;" +
  'padding:0.6rem 1rem;text-align:center;">' +
  "Internal staging preview — not for public or press distribution. " +
  "Production site launches at spacelysprockets.com." +
  "</div>";

async function main() {
  let html = await readFile(path.join(SRC, "index.html"), "utf8");

  if (!html.includes('name="robots"')) {
    html = html.replace("</head>", `    ${NOINDEX}\n  </head>`);
  }
  if (!html.includes("Internal staging preview")) {
    html = html.replace("<body>", `<body>\n    ${BANNER}`);
  }

  await rm(OUT, { recursive: true, force: true });
  await mkdir(OUT, { recursive: true });
  await writeFile(path.join(OUT, "index.html"), html, "utf8");
  for (const f of ["styles.css", "rfq.js"]) {
    await copyFile(path.join(SRC, f), path.join(OUT, f));
  }
  // .nojekyll so GitHub Pages serves files verbatim (no Jekyll processing).
  await writeFile(path.join(OUT, ".nojekyll"), "", "utf8");

  console.log(`staging build -> ${path.relative(ROOT, OUT)}/ (banner + noindex injected)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
