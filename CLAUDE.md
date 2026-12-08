# Podfy-site — Claude Code Instructions

## SECURITY GUARDRAILS (read before writing any code)

Standing rules for new work in this repo. Each one exists because it already cost
real time somewhere in this codebase family. Skip a rule only if it plainly does
not apply (no mail, no `_headers`, no D1), never because it is inconvenient.

**Styling: no new inline styles.** Put styling in a CSS class, not in a `style=`
attribute or a React `style={{ }}` prop. Inline styles are the single reason a
Content-Security-Policy has to keep `style-src 'unsafe-inline'`, and the cost is
not recoverable later: one sibling project reached ~3400 instances across 134
files, which turned a one-line header fix into a multi-day refactor. Three things
that look like escapes and are not: a **nonce** only covers `<style>` elements,
never `style=` attributes; **`'unsafe-hashes'`** needs a hash per distinct value;
and a **CSS custom property is still an attribute** (`style={{'--w': x}}` does not
help). For dynamic values on SVG use presentation attributes (`fill`, `x`,
`width`), which are not CSS and cost nothing.

**Cloudflare Pages combines every matching `_headers` rule.** The most specific
rule does NOT win, and a browser enforces the intersection of every CSP it
receives. Any per-path header that `/*` also sets must be unset first:

```txt
/admin/*
  ! Content-Security-Policy
  Content-Security-Policy: <the policy you actually want>
```

Without the unset, `/*` silently cancels the per-path policy. This disabled a
WebAssembly transcoder for weeks with no error anywhere, and separately served
`X-Content-Type-Options: nosniff, nosniff`, which is not a valid value. Verify by
counting what is served, never by reading the file:
`curl -sI <url> | grep -ci content-security-policy` must be 1.

**A new third-party origin is a security decision, not a convenience.** Any new
CDN, font host, embed or API must be added to the CSP explicitly and justified in
the commit message. Never widen a directive to a bare scheme such as `https:` to
make something work.

**Code and database must agree.** Every table and column a query touches must
exist. Schema drift has caused more expensive incidents here than any other class
of bug: a dropped table still being written to, a column that never existed, 18
migrations missing from the tracking table. **If several repos share one D1
database, a schema change must update every one of them in the same pass** (a
portal kept writing to tables an admin-side migration had already dropped, and
customer-facing signing broke silently). Migration files are not a reliable
source of truth for what exists; check the live schema.

**Verify the deploy, do not trust the deploy command.** Confirm the deployed
artifact actually changed. A sibling project served a three-week-old build because
the local git branch did not match the Pages production branch, so every deploy
silently became a preview. A success message is not evidence.

**Secrets never live in code or in git.** Use `wrangler secret` / Pages secrets,
or a settings table. If a value must be recoverable, it belongs in the secrets
vault outside every repo, never in a source file or a CLAUDE.md.

**Mail, if this project sends any.** Keep DMARC alignment relaxed (`adkim=r;
aspf=r`) when a provider sends from a subdomain (Resend and SES do); strict
alignment fails every outgoing message. Never point a reporting address at a
mailbox with no routing rule if the zone has a catch-all drop, or the reports
vanish silently.

**DNS and certificates, if this project owns a zone.** Never narrow CAA to a
subset of the CAs Cloudflare uses; it picks the issuer itself and changes it
without notice, and a CAA naming only one CA nearly blocked a live renewal. If
HSTS carries `includeSubDomains` with `preload`, a new hostname must serve valid
HTTPS before it goes live, or it is unreachable rather than merely insecure.

**Prefer an enforced rule over a written one.** Where a rule can be a test, make
it a test: a source-scanning assertion, or a ratchet that only allows a number to
fall. A rule in a document is a rule people forget. When you write such a guard,
temporarily break the rule and confirm the guard actually fails, because a guard
that cannot fail looks like coverage while providing none.

> See root `../CLAUDE.md` for shared context. The site uses a separate DB (`podfy-public-eu`, EU jurisdiction) plus `MAIN_DB` → `podfy-main-eu` for newsletter opt-ins.
> ⚠️ **Cloudflare auth is pre-configured.** `CLOUDFLARE_API_TOKEN` is set via `.claude/settings.local.json`. Run wrangler commands directly — **never** run `wrangler login` or ask the user to authenticate in the browser.

## Secrets

Real secret values (Cloudflare API token, RESEND_API_KEY, TURNSTILE_SECRET, PORTAL_SESSION_SECRET) are catalogued in `/Users/alexander/Documents/Projects/Notes/.secrets/podfy.md`. Never paste a real secret value into this file — reference the vault instead.

## Deploy Workflow

```bash
cd Podfy-site
./deploy.sh   # stages dist/ (never deploy . — it published .claude/settings.local.json until 2026-09-29)
git push origin main
```

No QA environment for the site — deploy direct to `podfy.net`.

After every deploy, update `CLAUDE.md`, `../README.md`, and `../ROADMAP.md`:
- New pages or routes
- Completed design/SEO work
- Roadmap items shipped

---

## Local Dev

```bash
cd Podfy-site && wrangler pages dev .
```

---

## Writing Style

**Do not use em dashes (—) or en dashes (–) in prose copy.** They read as AI-generated text.

- Replace mid-sentence ` — ` with a comma: "GPS captured at upload, not at submit time"
- Replace "Name — Description" list items with a colon: "Driver self-copy: driver receives a branded PDF"
- Replace addendum uses with a period or restructure: "No contract. Billed on your existing invoice."
- **Exception:** page `<title>` separators ("Pricing — PODFY") and CMR legal form labels are fine to keep
- **Exception:** `v2-price-dash` span (`&mdash;`) in pricing tables means "not included" and must stay

---

## Design System

The site uses a **v2 document-grade design system**:

| Token | Value | Use |
|-------|-------|-----|
| `--v2-paper` | `#F5F2EA` | Primary surface |
| `--v2-stamp` | `#D24A1F` | Signal — buttons, italic accents |
| `--v2-delivered` | `#1F6B47` | Status: delivered/ok |
| `--v2-ink` | `#0E1116` | Body text |
| `--v2-muted` | `#5A6473` | Secondary text |

Key rules:
- **No gradient text, no glass-card components, no pill buttons, no stock photos**
- Square corners (`border-radius: 3-6px max`), hairline borders, no shadows
- Typography: Source Serif 4 (display) + Inter (body) + JetBrains Mono (captions/IDs)
- **Fonts self-hosted** — 10 woff2 latin subsets in `/assets/fonts/`; no Google Fonts dependency (2026-05-12)

---

## Key Files

| File | Purpose |
|------|---------|
| `assets/styles.css` | Legacy CSS (still loaded — pending cutover) |
| `assets/styles.site.css` | v2 design system — use this on all pages |
| `assets/theme.js` | System/light/dark theme toggle |
| `assets/advisor.js` | Plan Advisor — 5-step questionnaire, all 4 locales embedded, no framework |
| `assets/advisor.css` | Plan Advisor styles — uses only `--v2-*` tokens |
| `partials/header.html` | Injected via middleware; locale switcher (EN/NL/DE/FR) + locale-rewrite JS |
| `partials/footer.html` | Injected via middleware; locale-rewrite JS for footer links |
| `functions/_middleware.js` | Header/footer partial injection for static pages; explicit exclusions hand off to dedicated SSR Functions (insights article/repository-item/the 3 section list pages) |
| `functions/_shared/insights-ssr.js` | Shared SSR helpers for every `/insights/*` page (shell, `esc`/`md`, `seoTitle`, `CAT_LABELS`, `langQS`, `tabsHtml`) — not a route itself |
| `functions/insights/index.js` / `repository/index.js` / `linkedin/index.js` | SSR section list pages (2026-07-22), `?lang=en\|nl\|de\|fr`, full hreflang |
| `functions/insights/article.js` / `repository/item.js` | SSR detail pages, same language handling |
| `functions/api/releases.js` | Paginated changelog from `Site_Releases`; filters `release_date <= DATE('now')` |
| `functions/changelog.rss.js` | RSS 2.0 feed (last 20 releases); same date filter |
| `functions/api/pricing.js` | Returns `Site_Pricing` rows as JSON; cached 1h; feeds `data-price-key` spans |
| `functions/api/contact.js` | Contact form → D1 + Resend |
| `functions/api/subscribe.js` | Newsletter subscription |

---

## Database (`podfy-public-eu`)

**Separate from podfy-main-eu.** Four tables:

| Table | Purpose |
|-------|---------|
| `Site_Releases` | Powers `/api/releases` → changelog page + RSS. Only rows where `release_date <= DATE('now')` are returned — future-dated rows can be pre-authored. |
| `Site_Form` | Contact form submissions |
| `Site_Buyer` | Pricing segment keywords (powers `/api/pricing-factor`) |
| `Site_Pricing` | Plan prices + add-on prices synced from `billing_plan_catalog` by podfy-cron every 6h (and on every admin plan price update). Served by `/api/pricing`. Keys match `plan_name.toLowerCase()`. |

---

## SEO Rules

- Update `sitemap.xml` when adding/removing pages (170 URLs currently; the generated block covers QR Reporting, /cmr/, /qr/, the comparison page and /docs/api/); no duplicate `<loc>` entries
- Update `hreflang` on every page when adding locale variants
- Keep `llms.txt` current with new features; regenerate `llms-full.txt` when guide/about content changes (it embeds full page text for LLM ingestion)
- FAQ schema on all guide pages; BreadcrumbList on solutions + guides
- Titles ≤ 60 rendered chars, meta descriptions ≤ 155 chars
- Social image is `assets/og-image.jpg` (28KB). Do not reference `og-image.png` on new pages (kept only so old shared links resolve)
- **⚠️ Pricing changes must update the static fallback text inside every `data-price-key` span on all 4 locale pricing pages.** The JS fill from `/api/pricing` only runs in browsers; Google, Bing, and LLM crawlers index the static text. Also update the price tables in `llms.txt` and the Offers in the pricing pages' SoftwareApplication JSON-LD (nl/de/fr).

---

## No-Framework Rule

This is pure HTML/CSS/JS — **no React, no Tailwind, no bundler, no npm install** on new deps. Cloudflare Turnstile and existing fonts stay. Every other dependency requires explicit approval.

---

## Security Status

| Issue | Priority | Status |
|-------|---------|--------|
| ~~`POST /api/releases` admin token hardcoded in source~~ | P0 | **Fixed** — `onRequestPost` removed from `releases.js`; endpoint no longer exists (2026-05-12) |
| `/api/contact` rate limiting | P1 | **Fixed** — CF WAF rule: 1 req/10s per IP (2026-05-12) |
| `/api/subscribe`, `/api/pricing-selection`, `/api/pricing-factor` rate limiting | P2 | **Deferred** — requires CF paid plan (free plan: 10s window only) |

## Security Hardening Applied (2026-05-12)

| Fix | Detail |
|-----|--------|
| ✅ Turnstile on `/api/pricing-selection` | `verifyTurnstile()` uncommented and wired; required when `TURNSTILE_SECRET` is set; missing token → 400 |
| ✅ Subscribe consent validation | `consent` field required (`true` or `"on"`); returns 400 if absent |
| ✅ Subscribe email format | Replaced `includes("@")` with full `EMAIL_RE` regex |
| ✅ Subscribe dedup | Queries `Site_Form` for same email in last 24 h; returns soft success without re-inserting |
| ✅ Enforced CSP (H6, 2026-11-16) | One enforced policy on static and Function pages (`_headers` + `functions/_middleware.js`), no report-only twin, no `'unsafe-inline'`, `report-uri /csp-report`. Fonts self-hosted |

---

## Stale Files

| File | Status |
|------|--------|
| `_functions.md` | Old security audit (2026-05-06). P0 (hardcoded token) still open. Keep for reference. |
| `instructions/Podfy-site-overhaul.claude.md` | Active working brief for the site overhaul — still relevant |
| `instructions/design-audit.md` | Senior designer audit — still relevant, many items still open |
| `instructions/legacy-pages-mesh-plan.md` | Active plan for solutions/guides pages — still relevant |
| `instructions/product-functions.md` | Old product spec doc — partially outdated but useful for context |
| `instructions/style-template.md` | CSS reference template — still in use |
| `cmr/` | CMR-specific pages — check if still needed or redirect to portal |

---

## Sprint Status (Site Overhaul)

Per `instructions/Podfy-site-overhaul.claude.md` brief:

| Sprint | Status | Key remaining work |
|--------|--------|--------------------|
| Sprint 1 — Homepage | ✅ Done | Self-hosted fonts, stat band, stamp-in-headline, proof strip, header/footer tokens all shipped (2026-05-12) |
| Sprint 2 — IA collapse | ✅ Done | All 9 solutions + 8 guides pages live |
| Sprint 3 — Pricing/Trust/Changelog | ✅ Done | trust.html consolidated, changelog.html + RSS live |
| Sprint 4 — NL/DE/FR/FR launch | ✅ Done | nl/, de/, fr/ all have full translated page trees (9 solutions, 8 guides, pricing, demo, contact, trust, CMR); hreflang active on all four locales; FR launched 2026-05-12 |
| Sprint 5 — Pricing intelligence | ✅ Done | Dynamic pricing sync, Plan Advisor, pricing page audit, Basic plan column (2026-05-30) |
| Design audit items | 🗓 Remaining | Consolidate stylesheets (`styles.css` → `styles.site.css` only); `prefers-reduced-motion` full block for all transitions; social proof section (named customer story) |

---

## Changes (2026-12-08) - maker credit in the footer

- `partials/footer.html` copyright line ends with one plain link `A LakeStudio design` to https://lake-project.com (no rel,
  no target, no structured data). The server swaps in the page language (`functions/_shared/maker-credit.js`: en/nl/de/fr,
  from `<html lang>`), applied in `_middleware.js` and `insights-ssr.js`, so crawlers see the right text. Style:
  `.site-footer-credit` (0.7rem, muted, opacity 0.45, no underline; full and underlined on hover/focus). CSS `v3-r17`.
  Guard: `tests/maker-credit.test.mjs` (site tests 74).

## Changes (2026-12-06) - site icons

- Every page links the same icon block: `/favicon.ico` (16/32/48 px, at the root; Google needs a multiple of 48),
  `assets/podfy-favicon.svg`, `assets/favicon-192x192.png`, `assets/apple-touch-icon.png`. Generated pages get it
  from `ICONS` in `scripts/qr-pages/build.py`; hand pages and `functions/_shared/insights-ssr.js` carry the same lines.
  New pages must include it: `tests/icons.test.mjs` fails otherwise (partials excluded). The PNGs come from
  `assets/app-icon-1024.png` (tile, readable on dark backgrounds); the SVG is a black glyph.

## Changes (2026-11-16) - Wave D hardening: wording, webhook guide, API reference, accessibility

- **Wording (4 locales, hand pages + `scripts/qr-pages`):** "7-year archive" only as Enterprise default or retention add-on (Advanced, Pro);
  footer badge "EU storage"; "daily database backups" (files are not in the nightly backup; "encrypted, restore tested, first drill
  16 November 2026" only on the trust page); location wording on `/pricing` + llms files; founded 2021, Rotterdam address
  (`tests/company.test.mjs`); `/status` og:image + WebPage JSON-LD; real `/contact` description; QR volume-band FAQ in the generated
  pricing block (`band_example` in build.py, numbers from `QR_TIERS`). Guard: `tests/wording.test.mjs`. Register: `docs/podfy-claims-register.md` rows 2, 3, 8c, 16-19.
- **Webhook receiver guide `/docs/webhooks/` (x4):** generated by `scripts/qr-pages/webhookdocs.py` (`build_webhooks` in build.py); translated
  intro, English reference; the Node.js/Python samples are strings in webhookdocs.py and `tests/webhook-docs.test.mjs` proves them against
  `../plans/process-core.js` `signWebhook` (skipped when absent). Footer link "Webhook guide", sitemap block, llms blocks, linked from `/docs/api/`.
- **deploy.sh** publishes `docs/api/*` and `docs/webhooks/index.html` from `docs/`; `DIST_DIR=... SKIP_LASTMOD=1 ./deploy.sh build` stages into a
  temp dir for `tests/deploy-staging.test.mjs` (DIST_DIR is refused outside build mode).
- **API reference generator** renders header parameters, response headers, examples, 304, allOf/const, the Error shape and the `webhooks`
  section when the spec has them; intro x4 covers idempotency, conditional requests, per-IP limit, error `detail`, `read_only_key`.
  Refresh after a portal spec change: `node tools/sync-openapi.mjs && python3 scripts/qr-pages/build.py`.

## Changes (2026-11-01) - Phase 3 WP 3.2: API reference `/docs/api` deployed (x4 locales)

- **Generated, not hand-edited:** `scripts/qr-pages/apidocs.py` (called by `build.py` `build_api`) renders `/docs/api/`,
  `/nl/docs/api/`, `/de/docs/api/`, `/fr/docs/api/`. The intro (what the API is, keys, auth, live/test keys, rate limit,
  errors, pagination) is translated (`INTRO` in apidocs.py, NL "u" (site register), DE "Sie", FR "vous"); the reference (one section per
  operation: scope, parameters, request fields, response fields, error codes, curl example) is generated from the spec and stays
  English. Static HTML, no Swagger UI/Redoc, no third-party scripts. Styles: `.api-*` in `assets/styles.site.css` (CSS version
  bumped v3-r14 to v3-r15 in its own commit).
- **Spec copy:** `docs/api/openapi.json` (served at `/docs/api/openapi.json`). Refresh: `node tools/sync-openapi.mjs &&
  python3 scripts/qr-pages/build.py`. `tests/api-docs.test.mjs` fails when the copy differs from `../podfy-portal/public/openapi.json`
  (skipped when the portal checkout is absent).
- **deploy.sh** now anchors the docs exclude (`/docs/*`) and publishes only `docs/api/index.html` + `openapi.json`; an unanchored
  `docs` exclude would also drop `/nl|de|fr/docs/api`.
- Footer link "API reference" (translated in the footer label maps); feature lists that name the Open API link to the reference.
  The "Soon" badges / "coming soon" sentences for the Open API in `scripts/qr-pages/content/*.py` are switched to live claims. Guard test `tests/api-docs.test.mjs` verifies the claims no longer say "soon" in all 4 locales.

## Changes (2026-10-31) — Phase 0: comparison page, claim fixes, procurement and legal drafts (production)

- **New generated page `/vs-qr-form-tools/`** (×4 locales): "QR Reporting vs generic QR form tools". `build_vsqr` in
  `scripts/qr-pages/build.py`, content key `VSQR` in every content file; prices filled from `QR_TIERS`/`QR_MIN` at
  build time. Linked from the QR overview pages (generated "Comparison" block) and the llms blocks; in the sitemap
  block (44 URLs). Covered by `tests/qr-pages.test.mjs`. No competitor names, by design.
- **Claims corrected live (owner decisions 2026-10-31, see `docs/podfy-claims-register.md`):** location wording (photo
  location, else phone location at sending with permission, else IP estimate; timestamp set by the server; no
  offline queue), "stored in the EU" instead of "no data leaves the EU" (incl. trust page lifecycle line), header
  badge "EU storage" (NL/DE/FR translated in `partials/header.html`; hidden 768 to 1099 px where it squeezed the
  logo; `.site-brand` no longer shrinks), CMR generator "add-on on Advanced, included in Pro and Enterprise, not on
  Basic or Starter" everywhere, unsourced pricing testimonial removed. Retention add-on texts were checked against
  `Podfy-app/functions/_upload/brand.js:31-34` and are correct.
- **Not published (docs/ is excluded by deploy.sh):** `docs/procurement/` (procurement pack drafts) and
  `docs/drafts/qr-reporting-legal.{en,nl,de,fr}.md` (terms and privacy additions for QR Reporting; need owner and
  lawyer approval). Phase 0 status table: `docs/podfy-phase0-readiness.md`.

## Changes (2026-10-30, later) — homepage chooser, CMR landing, generator moved (production)

- **Site structure:** `/` (×4 locales) is a chooser: two doors, **CMR and delivery proof → `/cmr/`** and
  **QR Reporting → `/qr/`**, then a comparison table, two illustrative examples, shared three steps, popular
  use cases and a homepage FAQ (FAQPage JSON-LD). Organization/WebSite/SoftwareApplication JSON-LD are read
  from the existing homepage head and kept. All of it is generated by `scripts/qr-pages/build.py`
  (`build_home`, content `DOORS` + `HOME_MORE`). Do not hand-edit the homepages any more.
- **`/cmr/`** (×4): CMR marketing landing (`build_cmr`, content `CMR`), indexable, inline demo form = contact
  form with delivery sectors. **`/qr/`** is now indexable too. Both in the sitemap.
- **CMR generator** moved from `/cmr/` to **`/cmr/generator/`** (all locales); every "CMR generator" link points
  there (guard in `tests/qr-pages.test.mjs`).
- **LLM files:** `llms.txt` (site structure + QR section) and `llms-full.txt` (CMR, QR, all 10 use cases) carry a
  generated block between `<!-- generated by scripts/qr-pages/build.py -->` markers; the rest is hand-written.
- Mobile fixes: `.v2-hero-grid` single column is `minmax(0,1fr)`; NL/DE add-ons table scrolls; primary buttons on
  dark `.v2-inline-cta` bars use the stamp colour.

## Changes (2026-10-30) — QR Reporting (second solution), production

- **Generated, not hand-edited:** `python3 scripts/qr-pages/build.py` builds everything QR Reporting from
  `scripts/qr-pages/content/{en,nl,de,fr}.py` (same keys in every language, asserted): overview + 10 use-case
  pages per locale (`<prefix>/solutions/qr-issue-reporting/…`, indexable, hreflang ×4, FAQ/Breadcrumb/Service
  JSON-LD), the sitemap block, and marked blocks in hand-written pages (homepage band, `/solutions/` banner,
  pricing `#report-pricing`, contact QR options + `asset_count` field). It then re-runs `extract-inline` +
  `inline-styles`. Edit the content files and re-run; never edit the generated blocks by hand.
- **Landing page for introductions:** `/qr/`, `/nl/qr/`, `/de/qr/`, `/fr/qr/` — `noindex,follow` (campaign
  page; must not compete with the overview), not in the sitemap, inline demo form = the contact form (same ids,
  locale contact script, `/api/contact`; leads recognisable by `source_path`).
- **Header menu:** two columns (Proof of Delivery / QR Reporting); labels with `data-t` are translated for
  NL/DE/FR by the menu script in `partials/header.html` (map generated from the content files).
- **Claims:** the site presents QR Reporting as available incl. webhooks (owner accepted mild overpromising;
  target end of November 2026); only the open API says "Soon". See `docs/podfy-claims-register.md` +
  `docs/podfy-capability-matrix.md` (docs/ is not published).
- **Not published:** `deploy.sh` excludes `docs/`, `tools/`, `scripts/`; `_redirects` 301s `/tools/*`.
- **Guard:** `tests/qr-pages.test.mjs` (pages in every locale, title ≤60 / description ≤155, hreflang,
  no em/en dashes, generated blocks present, landing noindex + form fields).

## Changes (2026-07-22, later) — insights section pages converted to SSR, full 4-language crawlability

`/insights/`, `/insights/repository/`, `/insights/linkedin/` were the last untranslated,
client-side-rendered pages in the insights section (static HTML shell + `fetch()` for cards) —
the language switcher fix above made the *chrome* language-consistent, but these three pages
still had no French/German/Dutch content to link to at all. Converted to SSR Pages Functions,
mirroring `article.js`/`repository/item.js` exactly (same reasons: crawlers/LLMs get real
content + real links on first byte, not a client-rendered shell).

- **New `functions/_shared/insights-ssr.js`**: extracted `htmlResponse`/`esc`/`md`/`seoTitle`/
  `CAT_LABELS` (previously duplicated between article.js and repository/item.js — tripling that
  duplication for 3 more pages was the trigger to extract it now, not before) plus two new
  helpers: `langQS(lang)` (the `&lang=xx`-or-empty rule every insights URL follows) and
  `tabsHtml(lang, active)` (the 3-tab nav, identical markup on all list pages, now always
  lang-consistent — clicking "Repository" from a French page stays on French).
- **`functions/insights/index.js`** (Market updates): queries `blog_posts` directly (was the
  client `/api/insights/posts` call), per-card `title_${lang}`/`excerpt_${lang}` with graceful
  fallback to English (list-page pattern — always show *something* — not article.js's
  whole-page `has()` gate). The search/subject/date filter UX is UNCHANGED and still fully
  client-side (a real interactive feature, not an SEO concern) — it now hydrates from posts
  JSON embedded inline in the page instead of an extra fetch() round trip, so filtering works
  identically but the initial render needs no network call and no JS at all.
- **`functions/insights/repository/index.js`**: same conversion, reuses shared `CAT_LABELS` for
  the category chip, per-item `summary_${lang}` fallback (matches item.js's own field-level
  fallback, not article.js's page-level one).
- **`functions/insights/linkedin/index.js`**: same conversion. The LinkedIn posts themselves
  stay Dutch by design (the hero copy says so, translated into all 4 languages) — only the page
  chrome and the underlying blog title/excerpt shown per card are localized; links still go
  straight to `/li/{id}?src=site`.
- **Routing** (verified live, not just assumed): `functions/insights/index.js` resolves BOTH
  `/insights` and `/insights/` — Cloudflare Pages Functions directory-`index.js` convention
  covers both forms, and `/insights?lang=de` (no slash) 308s to the slash form with the query
  string intact. `_middleware.js` gained exact-path exclusions (both slash forms, to be safe)
  so these routes reach the new Functions instead of the old static-asset+placeholder-injection
  path. Old `insights/index.html`, `insights/repository/index.html`, `insights/linkedin/
  index.html` deleted — confirmed dead (Functions have routing priority) before removal, not
  before.
- **`sitemap-insights.xml.js`**: the 3 list pages went from one untranslated `<url>` entry each
  (or, for `/insights/` itself, an entry only in the *static* `sitemap.xml` — removed from
  there, now superseded) to full 4-language blocks with reciprocal hreflang, matching the
  pattern already used for articles and repository items.
- Gotcha hit mid-build: esbuild (wrangler's bundler) fails on a literal backtick character
  inside a `//` comment that itself sits inside an outer template literal — it closes the
  outer string early. `node --check` did NOT catch this (parsed differently); only the actual
  `wrangler pages deploy` build step surfaced it. Worth remembering for any future SSR page
  with comments inside a big `body = \`...\`` template.

## Changes (2026-07-22) — locale switcher fixed on insights pages

`partials/header.html` + `partials/footer.html`'s locale-rewrite scripts detected the
current language by testing `window.location.pathname` against `/nl|de|fr(\/|$)` — correct
for static locale pages, blind on `/insights/article` and `/insights/repository/item`
(SSR, language via `?lang=` query param, no path prefix). Result on every insights page:
the switcher always "saw" no locale, so it mislabeled the active language AND silently
rewrote every other header/mobile-nav link and the entire footer (translated labels +
`/nl`/`/de`/`/fr` prefixes) back to English — while the article body itself (server-
rendered, unaffected by this script) stayed correctly in French/German/Dutch. Fixed by
reading `document.documentElement.lang` instead — every page on the site, static and SSR
alike, already sets this correctly, so detection is now URL-scheme-agnostic and needs no
per-route special-casing for future page types either. Verified: all published blog posts
and repository items have complete 4-language content (no silent `has(lang)`-fallback
gap currently live); Cloudflare confirmed NOT caching these SSR responses
(`cf-cache-status: DYNAMIC`) despite the `cache-control: public, max-age=300` header, so
edge/cache staleness was ruled out too.

## Changes (2026-07-08) — SEO / LLM optimisation pass

- **Meta lengths** — 85 files: 60 over-length descriptions trimmed to ≤155 chars, 25 titles to ≤60 rendered chars
- **JSON-LD coverage** — 18 previously schema-less pages now have schema: Organization+WebSite (nl+de homepages), ContactPage (contact ×4), WebPage (demo/trust ×4, changelog), SoftwareApplication with 5 Offers (nl/de/fr pricing). Only 404.html has none (intentional)
- **og-image** — 548KB PNG → 28KB progressive JPEG (`assets/og-image.jpg`); 96 files re-pointed; PNG kept for old shared links
- **llms-full.txt** — new 70KB file: full text of about, vs-scan-apps, and all 10 EN guides; advertised in robots.txt + llms.txt
- **llms.txt key facts hardened** — 11 atomic facts (all plan rates, retention, GPS-at-capture, EU jurisdiction wording, KVK/VAT, demo link)
- **sameAs cleanup** — dead Capterra/G2 links removed from Organization schema (re-add when listings exist); LinkedIn kept
- **NL content** — 3 new pages: `nl/about.html`, `nl/guides/gps-proof-of-delivery/`, `nl/guides/subcontractor-pod/` (NL now has 10 guides, parity with EN); hreflang updated on EN counterparts; 2 cards added to `nl/guides/index.html`
- **sitemap.xml** — 3 new NL URLs added, 3 pre-existing duplicate entries removed (net 107 URLs, validated)

## Changes (2026-05-29/30)

- **Future-dated release notes** — `functions/api/releases.js` + `functions/changelog.rss.js` now add `AND release_date <= DATE('now')` to all queries; pre-authored notes remain hidden until their date
- **Dynamic pricing** — `Site_Pricing` table created in podfy-public; `podfy-cron` syncs from `billing_plan_catalog` every 6h via `syncPricing()`; `PATCH /api/admin/billing/plans/:id` triggers instant upsert; new `/api/pricing.js` serves JSON; all 4 pricing pages have `data-price-key` spans + JS fill script
- **Plan Advisor** — `assets/advisor.js` (vanilla IIFE, EN/NL/DE/FR embedded) + `assets/advisor.css`; 5-step questionnaire above rate card on all 4 locale pricing pages; step 4 plan-inclusion badges; result screen with full plan comparison table
- **Pricing page audit** — all 4 locales corrected: Starter €0.55, Advanced €0.79, CMR €0.35/CMR, retention +€0.08/POD; feature matrix rebuilt from `plan_features` DB (added Damage/exception, PDF branding, CMR row; fixed OCR to Enterprise-only; removed TMS/WMS and white-label-docs add-on); worked examples recalculated
- **Basic plan** — added as leftmost column to rate card on all 4 locale pages; €0.10/POD, 30-day retention; worked example 1 updated (50 PODs = €5); advisor.js `PLAN_FEATURES.basic` corrected (brand link = true)
- **FR locale** — all 25 fr/ pages live; header/footer FR locale enabled; hreflang 4-locale + x-default on all pages; sitemap updated to 97 URLs

## Changes (2026-05-12)

- **Stat band** — `v2-trust-belt` → `v2-stat-band-wrap`; `div/div` → `ul/li` semantic; live item wrapped in `<a class="v2-stat-band-link">`; `&thinsp;` on number strings; CSS: border + bg rule, `--live` modifier, link flex styles
- **Stamp-in-headline** — `aria-label="the same day."` on stamp span; `prefers-reduced-motion: .v2-hero-stamp { transform: rotate(0deg) }`
- **Proof strip** — Card 01: phone status bar (09:24 / signal), URL bar, `v2-proof-hr` divider, camera CTA button, "Any phone" note; `<article>`. Card 02: all inline `style=""` attributes removed → CSS classes (`.v2-proof-pdf-*`); timestamp fixed to 2026. Card 03: dates 2025 → 2026; `<article>`. All 3: `.v2-proof-artifact` flex column with `padding: 1rem; min-height: 200px`
- **Header/footer tokens** — `partials/header.html`: `site-header-shell` → `site-header`, `site-trust-pill` → `site-eu-mark`. `partials/footer.html`: `site-footer-v2` → `site-footer`. CSS: all three renames propagated; EU mark `transform: rotate(-2deg)`; `cursor: not-allowed` removed from inactive locale links
- **Customer story placeholder** — old comment block removed; `TODO(story)` comment placed after proof strip section

## Changes (2026-07-12) — Insights section restructure

- **/insights split into three tab pages** (shared `.ins-tabs` nav): Market updates (`/insights/`),
  Repository (`/insights/repository/`, card grid with covers + category chips), LinkedIn
  (`/insights/linkedin/`, published posts as cards via the `/li/` redirect).
- **SSR repository item detail** `functions/insights/repository/item.js` —
  `/insights/repository/item?slug=&lang=en|nl|de|fr`: 4-language summary + localized
  classification chip, cover, copy-deeplink button, official-text/download buttons,
  DigitalDocument JSON-LD, hreflang ×4. Middleware passthrough entry added.
- **podfy-public migrations 006+007**: `repository_items.external_url` (link-only items,
  file_key='') + `slug`, `category`, `cover_image_key`, `summary_en/nl/de/fr`; 6 official
  legal texts seeded (CMR, e-CMR, CIM, CMNI, TIR, eFTI) with hand-written 4-language
  summaries and AI covers under `marketing/covers/repo-<slug>.jpg`.
- **API routes** in `functions/api/insights/[[route]].js`: `repoitem/<slug>`,
  `repocover/<item_id>` (marketing/covers/ guard), `liposts` (blogs with linkedin_post_url).
- `sitemap-insights.xml` now includes the two section pages + repository item URLs (×4 langs).
- Insights hero signup compacted (single-row inputs, Turnstile `data-appearance="interaction-only"`).

## Changes (2026-07-13) — SEO/LLM authority gaps closed

- **Repository FAQPage schema**: `functions/insights/repository/item.js` reads
  `repository_items.faq_json` (migration 009) and renders both the JSON-LD
  `FAQPage` block and a visible accordion, falling back to the English FAQ if
  the current language's entry isn't populated yet.
- **Title auto-truncation safety net**: `seoTitle()` in both `article.js` and
  `functions/insights/repository/item.js` caps the rendered `<title>` tag at
  60 chars, truncating at a word boundary with an ellipsis. Applies to every
  current and future title automatically — a long title can never again ship
  an un-truncated, Google-chopped SERP snippet without a code change.
- **Cross-linking (bidirectional, fully automatic)**: a repository item shows
  "Related insight" when a published `blog_posts` row has
  `source_item_id = item.item_id` (set by the admin "Generate insight"
  button); an article shows "Source document" the same way in reverse. Zero
  manual linking required for any future repo-generated article.
- **llms.txt**: added an "Insights and repository" section pointing to
  `/insights/`, `/insights/repository/`, and the new dynamic index below.
- **`functions/llms-insights.txt.js`** (new): auto-generated plain-text index
  of every published repository item (grouped by category, with summary +
  canonical + official-source URL) and recent market-update articles. Mirrors
  the `sitemap-insights.xml` pattern — always current, no manual maintenance,
  no risk of the Insights section going invisible to LLMs as content grows.
  **Middleware passthrough required** (`_middleware.js`) — same
  ASSETS.fetch-swallows-functions gotcha as `/sitemap-insights.xml` and
  `/insights/article`.
- Migration 009 (podfy-public): `repository_items.faq_json`; 4 over-length
  titles shortened to <60 chars (`efti-implementing-2024-1942`,
  `efti-implementing-2025-2243`, `reg-2020-1054-mobility-package`,
  `reg-2020-1055-establishment-cabotage`).

## Changes (2026-07-14) — Series navigation + category ground truth

- **`functions/insights/article.js`**: when a post has `series_id` set, prev/next nav
  (`prevPost`/`nextPost`) is computed by `series_position` within that series instead of by
  publish date; a "Part N of M in this series" badge renders above the title. Posts without
  a `series_id` are unaffected — the original date-based nav path is untouched (verified
  live: 200 on both EN and NL for an existing non-series article, original nav label
  present). Labels localized ×4 (`prevSeries`/`nextSeries`/`partOf`).
- **Category ground truth**: `functions/api/insights/[[route]].js` posts-list SELECT now
  includes `category`; `insights/index.html`'s subject filter (`cmr`/`regulation`/
  `capacity`/`costs`/`disruption`/`digital`) checks `p.category` first and only falls back
  to the regex keyword-guess (`SUBJECTS`) for older posts authored before the column
  existed. The admin blog editor's new category dropdown (podfy-admin) writes this column
  using the exact same 6-value vocabulary.
- Migration 013 (podfy-public): `blog_posts.category`/`series_id`/`series_position`;
  `repository_items.series_id`/`series_position` (schema symmetry only — no repository item
  editor UI yet, out of scope).

## Changes (2026-07-14, later) — Series badge uses real authored metadata

- `functions/insights/article.js`: the series badge now queries the new `series` table
  (migration 014, podfy-public — same DB as `env.DB` here) for `title_{lang}`/
  `excerpt_{lang}` matching the visitor's language, instead of always title-casing the
  slug. Falls back to the slug guess for any series that only has an id set with no
  metadata row yet (nothing breaks for series created before this table existed). The
  excerpt renders as a small subtitle under the "Part N of M" line when present — the
  first real use of the excerpt field since it was added.
- Migration 014 (podfy-public): `series` table — `id` (matches `blog_posts.series_id`/
  `repository_items.series_id` exactly, never re-slugified), `title_nl`/`excerpt_nl`
  (operator-authored, required) + `title_en`/`title_de`/`title_fr`/`excerpt_en`/
  `excerpt_de`/`excerpt_fr` (AI-translated from NL, written from podfy-admin). Seeded
  with one row (`regelgeving-update`) ahead of any operator UI use, feeding the new
  Thursday repository→blog pipeline in podfy-admin.

## Phase 1 (2026-10-31)

Live in production. New status page: podfy.net/status (functions/status/index.js, supports ?lang=nl|de|fr), linked in footer, included in sitemap. Capability matrix updated. Tests: 23 tests covering status page and phase 1 features.

## Phase 2 (2026-11-01)

Live in production. QR Reporting product sections: /qr/, /cmr/, comparison pages, capabilities, homepage chooser, legal drafts for review. Tests: 24.

## Phase 3 (2026-11-01)

Live in production. API documentation: /docs/api/ generated by scripts/qr-pages/apidocs.py from ../podfy-portal/public/openapi.json (EN reference + 4-language intro), /nl/docs/api/, /de/docs/api/, /fr/docs/api/. Footer "API reference" link, feature lists link to reference. "Open API: soon" claims replaced with live claims in all 4 locales. Guard test tests/api-docs.test.mjs verifies "soon" no longer appears. Tests: 34.

## Phase 4 (2026-11-01)

Phase 4 (2026-11-01, production). API reference regenerated with the refund endpoints (node tools/sync-openapi.mjs && python3 scripts/qr-pages/build.py); capability matrix Phase 4 rows; legal draft Part 0 L9–L15 (approval after the final phase). Tests 34.

## Hardening (2026-11-16)

Round facts: `plans/reports/hardening-facts.md`. Tests: 65 (`npm test`). Migration 088 is a podfy-main-eu migration; it does not touch the site's tables, and this round adds no podfy-public-eu migration (next stays 018).
- H6: enforced CSP on static and Function pages (table above).
- Wording and pricing: the 2026-11-16 Wave D section above. The pricing FAQ on volume bands states 250 assets €170.00 and 251 assets €112.95. Guards: `tests/company.test.mjs`, `tests/wording.test.mjs`.
- Front end: darker text tokens for orange small text, one skip link in the header partial, focus rings, CSS `v3-r16`.
- API reference regenerated from portal spec 1.1.0 (idempotency, ETag, error `detail`, `webhooks` section); webhook receiver guide at `/docs/webhooks/` (x4).
- Engineering: `.github/workflows/ci.yml`, Dependabot, `.nvmrc` 22 and `engines.node >=22`, secret-scan test, `docs/ROLLBACK.md` (not published).
- Owner check still open: complete the podfy.net contact form once in a browser (Turnstile under the enforced CSP). See ROADMAP "Waiting for the owner".
