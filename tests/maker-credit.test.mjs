// Maker credit in the footer bottom line: one plain followed link to lake-project.com, text in the page language
// in the SERVER html (crawlers and no-JS visitors), styled by a class (no inline style), barely visible until
// hover or keyboard focus.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { onRequest as middleware } from "../functions/_middleware.js";
import { MAKER_CREDIT, localizeFooter, pageLang } from "../functions/_shared/maker-credit.js";

const ROOT = new URL("../", import.meta.url).pathname;
const read = (f) => readFileSync(join(ROOT, f), "utf8");
const FOOTER = read("partials/footer.html");
const CREDIT_RE = /<a class="site-footer-credit" href="https:\/\/lake-project\.com">([^<]+)<\/a>/g;

test("footer partial: exactly one credit link, in the copyright line, plain followed link", () => {
  const links = [...FOOTER.matchAll(/<a[^>]*lake-project\.com[^>]*>[^<]*<\/a>/g)].map((m) => m[0]);
  assert.equal(links.length, 1, "one link");
  assert.equal(links[0], '<a class="site-footer-credit" href="https://lake-project.com">A LakeStudio design</a>');
  assert.doesNotMatch(links[0], /\brel=|\btarget=|\bstyle=/);
  const copy = FOOTER.match(/<p class="site-footer-copy">[\s\S]*?<\/p>/)[0];
  assert.ok(copy.includes(links[0]), "inside .site-footer-copy (bottom line, right side)");
  assert.doesNotMatch(FOOTER, /LakeStudio[\s\S]*application\/ld\+json|"@type"[^}]*LakeStudio/, "no structured data");
});

test("dictionary: every site language, Dutch text as specified", () => {
  assert.deepEqual(Object.keys(MAKER_CREDIT).sort(), ["de", "en", "fr", "nl"]);
  assert.equal(MAKER_CREDIT.en, "A LakeStudio design");
  assert.equal(MAKER_CREDIT.nl, "Een LakeStudio-ontwerp");
  for (const [lang, text] of Object.entries(MAKER_CREDIT)) {
    const out = localizeFooter(FOOTER, lang);
    assert.deepEqual([...out.matchAll(CREDIT_RE)].map((m) => m[1]), [text], lang);
  }
  assert.equal(pageLang('<html lang="nl">'), "nl");
  assert.equal(pageLang('<html lang="de-DE" class="x">'), "de");
  assert.equal(pageLang("<html>"), "en");
  assert.deepEqual([...localizeFooter(FOOTER, "xx").matchAll(CREDIT_RE)].map((m) => m[1]), [MAKER_CREDIT.en], "unknown language falls back to English");
});

test("middleware puts the page-language credit into the server HTML of static pages", async () => {
  for (const [lang, path] of [["en", "/"], ["nl", "/nl/"], ["de", "/de/"], ["fr", "/fr/"]]) {
    const page = `<!doctype html><html lang="${lang}"><head></head><body>[[PODFY_HEADER]]<main></main>[[PODFY_FOOTER]]</body></html>`;
    const env = { ASSETS: { fetch: async (req) => {
      const u = new URL(req.url ?? req);
      if (u.pathname === "/partials/footer.html") return new Response(FOOTER);
      if (u.pathname === "/partials/header.html") return new Response("<header></header>");
      return new Response(page, { headers: { "content-type": "text/html; charset=utf-8" } });
    } } };
    const res = await middleware({ request: new Request(`https://podfy.net${path}`), env, next: async () => new Response("") });
    const html = await res.text();
    assert.deepEqual([...html.matchAll(CREDIT_RE)].map((m) => m[1]), [MAKER_CREDIT[lang]], path);
  }
});

test("insights SSR shell localises the footer the same way", () => {
  const ssr = read("functions/_shared/insights-ssr.js");
  assert.match(ssr, /import \{ localizeFooter \} from "\.\/maker-credit\.js"/);
  assert.match(ssr, /\$\{localizeFooter\(footerHtml, opts\.lang \|\| "en"\)\}/);
  assert.doesNotMatch(ssr, /\$\{footerHtml\}/, "no unlocalised footer left");
});

test("CSS: small, muted, ~45% opacity, no underline; full and underlined on hover and focus", () => {
  const css = read("assets/styles.site.css");
  const base = css.match(/\.site-footer-credit \{([^}]*)\}/)[1];
  assert.match(base, /font-size: 0\.7rem/);
  assert.match(base, /color: var\(--v2-muted\)/);
  assert.match(base, /opacity: 0\.45/);
  assert.match(base, /text-decoration: none/);
  const on = css.match(/\.site-footer-credit:hover,\s*\.site-footer-credit:focus-visible \{([^}]*)\}/)[1];
  assert.match(on, /opacity: 1/);
  assert.match(on, /text-decoration: underline/);
  assert.match(css.match(/\.site-footer-copy \{([^}]*)\}/)[1], /flex-wrap: wrap/, "credit may wrap to its own line on a phone");
});
