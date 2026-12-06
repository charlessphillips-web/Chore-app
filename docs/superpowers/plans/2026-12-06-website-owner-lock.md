# Website owner lock Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** rotawise.org serves only the landing page, /privacy, /terms and an owner-only area at /owner; every other old app path goes to the front page.

**Architecture:** Firebase Hosting rewrites only five paths to the exported web app (`app.html`); unknown paths get a `404.html` that redirects to `/`. Inside the web app, a pure `isWebPathAllowed()` check drives a gate in the root layout, and a new `/owner` route signs the owner in and links to the existing Dashboard and Feedback inbox.

**Tech Stack:** Expo Router (web export), Firebase Hosting + Auth + Firestore, node --test, Playwright (pre-installed) for the browser check.

**Spec:** docs/superpowers/specs/2026-12-06-website-owner-lock-design.md

## Global Constraints
- Every app change is web-only (`Platform.OS === 'web'`); phone behaviour must not change.
- Public app paths: `/privacy`, `/terms`. Owner paths: `/owner`, `/settings/dashboard`, `/settings/inbox`. Nothing else.
- Owner = a doc in Firestore `owners/{uid}` (existing `isAppOwner(uid)` in src/lib/db.ts). No rules changes.
- Checks must stay clean: `npx tsc --noEmit`, `npx expo lint`, `npm test`.

## Review Focus
- Trailing slash or query (`/privacy/`, `/owner?x=1`): must be treated like `/privacy`, `/owner` → test in Task 1.
- Signed-in non-owner opening `/settings/dashboard` directly: must land on `/owner`, never see data → browser check in Task 3.
- `/privacy` visited fresh: must render with no sign-in and no anonymous account created → browser check in Task 3.
- Old deep links like `/chore/bins` or `/home`: front page, not a blank 404 → Task 2 `404.html` + browser check.
- Back button on `/privacy` with no history: must go to `/` (landing), not `/home` → Task 3.

---

### Task 1: Path rule

**Files:**
- Create: `src/lib/webGate.ts`
- Test: `src/lib/webGate.test.ts`

**Interfaces:**
- Produces: `PUBLIC_WEB_PATHS: string[]`, `OWNER_WEB_PATHS: string[]`, `normalizePath(p: string): string`, `isWebPathAllowed(p: string): boolean`, `isOwnerWebPath(p: string): boolean`.

- [ ] **Step 1: Write the failing test** (`webGate.test.ts`, node:test + assert, same style as other lib tests)
  - allowed: `/privacy`, `/terms`, `/owner`, `/settings/dashboard`, `/settings/inbox`, `/privacy/`, `/owner?x=1`
  - not allowed: `/`, `/home`, `/sign-in`, `/welcome`, `/settings`, `/settings/account`, `/chore/bins`
  - `isOwnerWebPath('/settings/inbox') === true`, `isOwnerWebPath('/privacy') === false`
- [ ] **Step 2:** `npm test` → FAIL (module missing)
- [ ] **Step 3:** implement; `normalizePath` strips query/hash and a trailing slash (but keeps `/`).
- [ ] **Step 4:** `npm test` → PASS
- [ ] **Step 5:** commit

### Task 2: Hosting

**Files:**
- Modify: `firebase.json` (hosting.rewrites)
- Create: `website/404.html`

- [ ] **Step 1:** replace the `"**"` rewrite with five rewrites (`/privacy`, `/terms`, `/owner`, `/settings/dashboard`, `/settings/inbox` → `/app.html`).
- [ ] **Step 2:** `website/404.html`: dark page (#000 background), `<meta http-equiv="refresh" content="0; url=/">` + `location.replace('/')` + a visible "Go to rotawise.org" link. No external resources.
- [ ] **Step 3:** `node -e "JSON.parse(require('fs').readFileSync('firebase.json'))"` → no error. Commit.

### Task 3: Web gate, owner page, no anonymous web accounts

**Files:**
- Create: `src/app/owner.tsx`
- Modify: `src/app/_layout.tsx` (add `WebGate`, register `owner` screen), `src/context/AppContext.tsx:111-118`, `src/components/ui.tsx:89-98` (`HeaderBack`), `src/components/IntroSplash.tsx`, `src/app/settings/dashboard.tsx`, `src/app/settings/inbox.tsx`

**Interfaces:**
- Consumes: Task 1 functions; `isAppOwner(uid)`, `signIn(email, password)`, `signOutUser()`, `authError(e)`.
- Produces: `useIsOwner(): boolean | null` (null = still checking) in `src/lib/useIsOwner.ts`, used by owner.tsx, dashboard and inbox.

- [ ] **Step 1:** `WebGate` (web only, inside AppProvider): on path change, if `!isWebPathAllowed(path)` → `window.location.replace('/')`.
- [ ] **Step 2:** AppContext: on web, don't `signInAnonymously`; `ready` must still become true when there's no user (set profile state to null for "no user").
- [ ] **Step 3:** `HeaderBack` with nothing to go back to: web → `window.location.assign('/')`; phone → `/home` (unchanged).
- [ ] **Step 4:** IntroSplash: on web render nothing and mark `played`.
- [ ] **Step 5:** `owner.tsx`: no user → "Rotawise owner" sign-in (email, password, Sign in, error text). Owner → Dashboard / Feedback inbox buttons (router.push) + Sign out. Signed-in non-owner → "This page is for the Rotawise team." + Sign out. On phones, `<Redirect href="/" />`.
- [ ] **Step 6:** dashboard + inbox on web: `useIsOwner()` false → `<Redirect href="/owner" />`, null → `<Loading />`.
- [ ] **Step 7:** `npx tsc --noEmit && npx expo lint && npm test` → clean. Commit.

### Task 4: Browser check + docs

- [ ] **Step 1:** `npx expo export --platform web && node scripts/build-site.mjs`; serve `dist/` with a small Node script that copies Firebase's rules (five rewrites → app.html, files as-is, else 404.html). Playwright in the scratchpad:
  - `/` shows landing; `/home`, `/chore/bins`, `/sign-in` end on `/`
  - `/privacy` and `/terms` render their titles; no Firebase anonymous sign-up request is made
  - `/owner` shows the sign-in form; `/settings/dashboard` (signed out) ends on `/owner`
  - screenshot `/owner` and `/privacy`
- [ ] **Step 2:** update `CLAUDE.md` Website section + to-do item 7; README "Web version". Commit and push.
