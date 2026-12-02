# Evoforge PDF Studio — Blueprint

Client-side PDF editor with local AI. Ships as a static SPA. No backend, no upload endpoint.

## Current version: 0.3.0 (2026-12-02)

## Stack

- Vite 7 · React 19 · TypeScript 5.9 · Tailwind 3.4 · shadcn/ui
- pdfjs-dist (render) · pdf-lib (export) · zustand (state) · react-router 7
- Deploy: static (netlify.toml scaffolded)

## Shipping principles (inherited)

- **KafCa RRSS** — Robust (circuit breaker on export path) · Reliable (Q-gate: lint + build + smoke) · Solid (production scheduler; no half-measures) · Systematic (BLUEPRINT + lineage on every ship)
- **CI-truth** (kafcade v2.3) — no `continue-on-error: true`, no `--no-verify`, no silenced type errors
- **Verify-before-ship** (evo-metaclaw v1.4) — `npm run lint && npm run build && npx tsx test/smoke.ts` before every commit
- **Header verify after push** (evo-metaclaw v1.4) — `curl -sI <origin>` and grep for the six security headers
- **Subtractive-first** (evo-metaclaw v1.4) — before adding surface, scan for surface without traffic
- **First-B-checks-.github/** (evo-metaclaw v1.5) — a repo with no CI / SAST / Dependabot / SECURITY.md is shipping insecure

## Architecture

```
index.html
└── src/main.tsx
    └── src/App.tsx (react-router)
        └── src/pages/Home.tsx
            ├── src/components/TopBar.tsx        — toolbar, file open, export, upgrade CTA
            ├── src/components/ThumbRail.tsx     — page thumbnails, drag-reorder
            ├── src/components/EditorArea.tsx    — main canvas host
            │   └── src/components/PageView.tsx  — per-page canvas + SVG overlay
            │       └── src/components/AnnotationSvg.tsx
            ├── src/components/SidePanel.tsx     — AI + search + PII scan
            ├── src/components/FooterSig.tsx
            └── src/components/UpgradeDialog.tsx — Stripe link + affiliates + plan compare
```

State: `src/store.ts` (zustand). Model types: `src/types.ts`. PDF engines: `src/lib/pdfEngine.ts` (render), `src/lib/exportPdf.ts` (flatten). AI: `src/lib/aiTools.ts`. Persistence: `src/lib/persistence.ts` (IndexedDB). Entitlement: `src/lib/entitlement.ts`. Config: `src/config/monetization.ts`.

## Roadmap

### ✅ v0.3.0 (2026-12-02) — DocHub / Adobe Reader parity push

Shipped the surface that separates "annotator toy" from "production-ready viewer+editor":

- **AcroForm fill + flatten** — editable overlay for text/checkbox/dropdown widgets
  (`src/components/FormOverlay.tsx`), per-source store (`formValues`), filled and
  flattened on export via pdf-lib's form API (`src/lib/exportPdf.ts`). Values
  autosave to IndexedDB with the rest of the session.
- **Outline / bookmarks** — fourth SidePanel tab reads `pdfjs doc.getOutline()`
  through `src/lib/outline.ts`, resolves each destination to a working-page
  index, renders a collapsible tree that jumps on click.
- **Split / extract pages** — TopBar button opens `SplitDialog`; `src/lib/splitPdf.ts`
  parses human ranges ("1-3, 5, 7-9"), preserves rotations, saves a standalone PDF.
- **Print** — `src/lib/printPdf.ts` renders each page through the existing pdfjs
  pipeline into a popup window with CSS page breaks. Ctrl / ⌘ + P bound.
- **Password-protected PDFs** — `loadDoc` now takes an `onPassword` callback;
  `PasswordDialog` host (singleton pattern, resolves a promise) prompts the user,
  retries internally up to 5 times, exposes a `PdfPasswordError` for clean cancel.
- **URL state** — `?page=` and `?tool=` sync to `history.replaceState`; links are
  shareable, back/forward works, PWA shortcut aligned.
- **Keyboard-shortcuts help** — `ShortcutsDialog` lists tools + actions, opens on
  `?` or the Keyboard icon in the TopBar.
- **Zoom presets** — "1:1" (100%) and explicit "fit width" buttons next to the
  existing +/- controls.
- **PWA manifest** — `public/manifest.webmanifest` + `favicon.svg`; installable,
  `file_handlers` declare `.pdf` association, theme-color meta added.
- **Smoke test extended** — parseRange invariants, extract-pages round-trip,
  form-fill-and-flatten verification, unknown-field-name resilience (20 assertions).

### ✅ v0.2.0 (2026-07-18) — Security defaults + prod hygiene

- `.github/workflows/ci.yml` — lint + build + smoke on push/PR (Node 20, npm cache, cancel-in-progress)
- `.github/workflows/codeql.yml` — JS/TS SAST (security-and-quality queries) weekly + on PR
- `.github/dependabot.yml` — weekly npm + github-actions updates, grouped (radix / react / pdf / lint / types / vite)
- `.github/SECURITY.md` — threat model + advisory reporting + honest client-side unlock caveat
- `netlify.toml` — CSP · HSTS · Permissions-Policy · X-Frame-Options · X-Content-Type-Options · Referrer-Policy · COOP · CORP · SPA fallback · asset immutable cache
- `package.json` — name "my-app" → "evoforge-pdf-studio", version "0.0.0" → "0.2.0"
- README — CI/CodeQL/License/client-side badges + threat model paragraph

### v0.4.0 candidates (ranked by orthogonal-win count)

- **OCR (client-side Tesseract)** (2 wins: scanned-PDF unlock, extractive AI works on more docs) — bundle cost is real, gate behind a lazy chunk and a "Run OCR on this page" button
- **Compare mode** (1 win: workflow) — two documents side-by-side, synced scroll, highlight textual diffs
- **Service worker + offline shell** (2 wins: launch from installed PWA offline, perceived speed on repeat visits) — Workbox precache for /, worker, CSS, JS
- **Real Stripe webhook + signed unlock token** (1 win: honest licence) — requires a serverless function; changes deployment shape
- **Text-content editing** (1 win: Adobe parity for edit-a-typo) — hook pdfjs text layer, overlay editable spans, re-flow via pdf-lib's drawText with bg mask

### Not planned

- Server-side rendering / upload
- Telemetry beacons
- External AI API integration (would break "no keys, no network" promise)

## Fitness gates

Every merge to main must:

1. `npm run lint` — zero errors, zero warnings
2. `npm run build` — succeeds, bundle delta reported in the commit message if > 5 KB gzipped
3. `npx tsx test/smoke.ts` — all assertions pass
4. Post-deploy: `curl -sI <origin>` returns all six security headers

## Consulted skill versions (2026-07-18)

- evo-metaclaw v1.8 — POLISH-PASS Q-gate, SHAREABLE-DEEP-LINK, BOILERPLATE-STACK-MISMATCH, FIRST-B-CHECKS-.github/, E-B PARALLEL COMMIT HOLD
- evo-forge v1.2 — POLISH-PASS Q-gate contract, URL-state as canonical, STATIC-SPA as first-class deployment target
- kafcade heritage — CI-truth, version-harmony grep, security-defaults language substitution map (JS/TS → CodeQL)

## Lineage

```
v0.3.0 (2026-12-02) ← CURRENT
  Cascade: F+E+Ci+Bl for DocHub/Adobe Reader parity push
  - MINOR bump: adds a cohesive bundle of surface (forms, outline, split,
    print, password unlock, URL state, shortcuts help, zoom presets, PWA
    manifest) without a breaking change
  - Verify-before-ship: lint clean (0 errors), build green, smoke 20/20
    including new form-fill-and-flatten + extract-pages assertions

v0.2.0 (2026-07-18)
  Cascade: B+P+D+Ci+E+Bl for evoforge-pdf-studio
  - FIRST-B-CHECKS-.github/ rule fired on empty .github/ tree → shipped
    security-defaults bundle in the same commit as name/version bump
    and netlify.toml scaffold
  - PATCH-vs-MINOR-vs-MAJOR discrimination: this is MINOR because it adds
    surface (CI + SAST + Dependabot + SECURITY.md + netlify.toml + README
    threat-model paragraph), even though no app features shifted
  - Consulted evo-metaclaw v1.8 (FIRST-B-CHECKS + E-B parallel) and
    evo-forge v1.2 (STATIC-SPA-first-class-target) at session start;
    no rediscovery of prior lessons
```
