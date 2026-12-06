// Site icons. Google shows a favicon in search (and Search Console) only when the homepage links one that is a
// multiple of 48 px square, or /favicon.ico serves one. The 2026-10-30 homepage rewrite dropped the icon tags and
// most guide/solution pages never had them, so every page now carries the same block (ICONS in build.py).
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

const ROOT = new URL("../", import.meta.url).pathname;
const read = (f) => readFileSync(join(ROOT, f), "utf8");
const ICON_LINES = [
  '<link rel="icon" href="/favicon.ico" sizes="48x48" />',
  '<link rel="icon" type="image/svg+xml" href="/assets/podfy-favicon.svg" />',
  '<link rel="icon" type="image/png" sizes="192x192" href="/assets/favicon-192x192.png" />',
  '<link rel="apple-touch-icon" sizes="180x180" href="/assets/apple-touch-icon.png" />',
];
const pages = execFileSync("git", ["ls-files", "*.html"], { cwd: ROOT, encoding: "utf8" }).split("\n").filter((f) => f && !f.startsWith("partials/")); // partials are injected into <body>

test("every page links the same icon block once, inside <head>", () => {
  assert.ok(pages.length > 100, `${pages.length} pages`);
  const bad = [];
  for (const p of pages) {
    const html = read(p);
    const head = (html.match(/<head[\s>][\s\S]*?<\/head>/i) || [""])[0];
    const icons = head.match(/<link rel="(?:shortcut )?icon"[^>]*>|<link rel="apple-touch-icon"[^>]*>/g) || [];
    if (icons.join("\n") !== ICON_LINES.join("\n")) bad.push(p);
  }
  assert.deepEqual(bad, [], `pages without the icon block: ${bad.slice(0, 10).join(", ")}${bad.length > 10 ? ` (+${bad.length - 10})` : ""}`);
});

test("the generator and the insights SSR shell emit the same block", () => {
  const build = read("scripts/qr-pages/build.py");
  for (const l of ICON_LINES) assert.ok(build.includes(l), `build.py: ${l}`);
  assert.equal((build.match(/\{ICONS\}  <link rel="stylesheet"/g) || []).length, 3, "all three head templates");
  const ssr = read("functions/_shared/insights-ssr.js");
  for (const l of ICON_LINES) assert.ok(ssr.includes(l), `insights-ssr.js: ${l}`);
});

// ICO directory: reserved(2) type(2)=1 count(2), then 16-byte entries (width byte, 0 = 256).
test("/favicon.ico is an icon with 16, 32 and 48 px images; PNG icons have the stated sizes", () => {
  const ico = readFileSync(join(ROOT, "favicon.ico"));
  assert.equal(ico.readUInt16LE(2), 1, "ICO type");
  const sizes = Array.from({ length: ico.readUInt16LE(4) }, (_, i) => ico[6 + i * 16] || 256).sort((a, b) => a - b);
  assert.deepEqual(sizes, [16, 32, 48]);
  const pngSize = (f) => { const b = readFileSync(join(ROOT, f)); return [b.readUInt32BE(16), b.readUInt32BE(20)]; };
  assert.deepEqual(pngSize("assets/favicon-192x192.png"), [192, 192]);
  assert.deepEqual(pngSize("assets/favicon-48x48.png"), [48, 48]);
  assert.deepEqual(pngSize("assets/apple-touch-icon.png"), [180, 180]);
  assert.ok(existsSync(join(ROOT, "assets/podfy-favicon.svg")));
});

test("deploy.sh build publishes /favicon.ico at the root", { skip: !["/usr/bin/rsync", "/opt/homebrew/bin/rsync", "/usr/local/bin/rsync"].some(existsSync) }, () => {
  const out = join(mkdtempSync(join(tmpdir(), "podfy-icons-")), "dist");
  try {
    execFileSync("bash", [join(ROOT, "deploy.sh"), "build"], { cwd: ROOT, env: { ...process.env, DIST_DIR: out, SKIP_LASTMOD: "1" }, stdio: "pipe" });
    assert.ok(existsSync(join(out, "favicon.ico")));
    assert.ok(existsSync(join(out, "assets/favicon-192x192.png")));
  } finally { rmSync(join(out, ".."), { recursive: true, force: true }); }
});
