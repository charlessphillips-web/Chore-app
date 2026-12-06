# TestFlight fixes: everything left (3a, 3b, 5, 9, 10+11, 15, 6+13, 18, 25) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the last 9 agreed TestFlight fixes so one TestFlight build carries everything.

**Architecture:** Screen changes in the Expo Router app; logic that decides something (grouping, wizard steps, card text, who-uses-which) goes in a pure `src/lib/*.ts` helper with a `node --test` test, screens render it. One new public web page (`/verify`) inside the exported web app. One Firestore rule change (admin may set housemates' bathrooms) with an emulator rules test. No Cloud Functions (Firebase stays on the free Spark plan).

**Tech Stack:** Expo SDK 58, React Native, Expo Router, TypeScript, Firebase JS SDK (Auth, Firestore), node --test, rules-tests (Firestore emulator).

**Spec:** docs/feedback/2026-12-06-testflight-fixes.md (numbers match it). Mock-ups: docs/feedback/home-options.png (18, B), docs/feedback/away-options.png (25, B).

## Global Constraints
- Only change what a fix says; keep each screen's look (theme tokens from src/components/theme.ts, parts from src/components/ui.tsx).
- Copy, exactly: "+ Add your own chore" (house setup), "+ Add a new chore" (Settings → Chores), "+ Add a bin", "Email confirmed!", "Back to Rotawise", "I've confirmed it" (stays as backup), "✈️ Going away? · Pause your turns while you're gone ›", "✈️ Away till <date> · Your turns are paused · tap to change", "Pause my turns", "<Name> joined. Which bathroom do they use?".
- Firebase stays on Spark: no functions, no paid APIs. Website lock stays: only `/verify` is added (firebase.json rewrite + `PUBLIC_WEB_PATHS` in src/lib/webGate.ts, with webGate test).
- The app's URL scheme is `choreboard` (app.json); "Back to Rotawise" opens `choreboard://`.
- Checks clean after every task: `npx tsc --noEmit`, `npx expo lint`, `npm test`; plus `cd rules-tests && npm test` when firestore.rules changes.

## Review Focus
- /verify opened with a used/expired/missing code: friendly "This link has expired or was already used" + "Back to Rotawise", never a raw Firebase error → Task 2.
- /verify with mode=resetPassword (Firebase sends ALL email actions to the custom URL): a new-password form that works, not a dead page → Task 2.
- Email gate left open in the background for minutes: polling stops when the screen unmounts; no runaway timers → Task 1.
- Bathroom wizard shrinks from 3 bathrooms to 2: chores and people's picks for the removed bathroom are cleaned up, nobody is left pointing at a bathroom that's gone → Task 5 test.
- Home with a room that has no chores: no empty card; a room with every chore done shows "all done ✓" → Task 6 test.

---

### Task 1: Email gate checks by itself (3b)
**Files:** Modify `src/components/SignupExits.tsx` (`ConfirmEmailGate`).
- [ ] While mounted: call the existing check (`src/lib/account.ts` reload + `emailVerified`) every 4 s and whenever `AppState` becomes `active`; on true call `onVerified()` once. Clear the interval and AppState listener on unmount; ignore results after unmount. Keep the "I've confirmed it" button as is. Swallow errors from the automatic checks (only the button shows errors).
- [ ] Clean checks; commit.

### Task 2: rotawise.org/verify page (3a)
**Files:** Create `src/app/verify.tsx`, `src/lib/emailAction.ts` + test; Modify `src/lib/webGate.ts` (+ test), `firebase.json`, `src/app/_layout.tsx` (register screen, no header), `CLAUDE.md` Website section.
**Interfaces:** `parseEmailAction(search: string): { mode: 'verifyEmail' | 'resetPassword' | 'recoverEmail' | null; code: string | null }`.
- [ ] Tests: `?mode=verifyEmail&oobCode=abc&apiKey=x` → `{mode:'verifyEmail', code:'abc'}`; unknown mode → `mode: null`; missing oobCode → `code: null`. webGate: `/verify` allowed on the website.
- [ ] Page (dark, like the intro/website: black, peach button, Rotawise logo): verifyEmail → `applyActionCode` → "Email confirmed!" + big "Back to Rotawise" (`choreboard://`, `Linking.openURL`) + small "Opened this on a computer? Go back to the app on your phone." resetPassword → `verifyPasswordResetCode` then a new-password form (min length = `MIN_PASSWORD` from src/lib/authError.ts) → `confirmPasswordReset` → "Password changed" + "Back to Rotawise". recoverEmail → `applyActionCode` → "Your email change was undone." Any failure → "This link has expired or was already used." + "Back to Rotawise". Errors through `authError`. No anonymous sign-in on this page.
- [ ] firebase.json rewrite `/verify` → `/app.html`. Clean checks; web check with the hosting emulator if quick (`/verify?mode=verifyEmail&oobCode=bad` shows the expired message). Commit.

### Task 3: Chores: add buttons + grouped by room (5, 9, 10+11)
**Files:** Modify `src/app/house-start.tsx`, `src/app/settings/chores.tsx`; Create `src/lib/choreGroups.ts` + test.
**Interfaces:** `groupByRoom<T extends { key: string; name: string; group?: string }>(chores: T[]): { room: Room; list: T[] }[]` — rooms in `ROOM_ORDER`, A–Z by `name` (case-insensitive) inside, empty rooms left out (uses `roomOf` from src/lib/rooms.ts).
- [ ] Tests: mixed chores come back Kitchen → Living room → Bathrooms → Outside → Other; A–Z inside a room; no empty rooms.
- [ ] House setup: "+ Add your own chore" button under the chore list → `router.push('/add-chore')`.
- [ ] Settings → Chores: remove the always-visible add form; one "+ Add a new chore" button → `/add-chore` (its errors only show after pressing Add, which add-chore already does). List grouped with `Section` per room, A–Z. No reordering.
- [ ] Clean checks; commit.

### Task 4: Bin days in steps (15)
**Files:** Modify `src/app/settings/bins.tsx`; Create `src/lib/binWizard.ts` + test.
**Interfaces:** `type BinStep = 'which' | 'often' | 'next' | 'confirm'`; `nextStep(step)`, `prevStep(step)`, `binSummary(draft): string` (e.g. "Recycling · every 2 weeks · next Tue 9 Dec"), `canContinue(step, draft): boolean`.
- [ ] Tests for step order, `canContinue` false while nothing is picked on each step, and `binSummary` text.
- [ ] Screen: list of existing bins (unchanged edit/delete) + "+ Add a bin". Pressing it runs the steps: which bin → how often → next date → summary line + "Add". Nothing pre-picked. Each step has "Back" (first step: Cancel). Reuse the existing bin types/frequencies/date picker and save call from the current form.
- [ ] Clean checks; commit.

### Task 5: Bathrooms in steps + who uses which (6+13)
**Files:** Create `src/components/BathroomWizard.tsx`, `src/lib/bathroomPlan.ts` + test; Modify `src/app/house-start.tsx` (bathroom part), `src/app/settings/bathrooms.tsx`, `src/lib/db.ts` (admin sets a member's bathrooms), `firestore.rules` + `rules-tests/rules.test.mjs`, `src/app/(tabs)/home.tsx` (admin nudge).
**Interfaces:** `type BathroomDraft = { name: string; toilet: boolean; shower: boolean; sink: boolean }`; `bathroomChores(drafts: BathroomDraft[]): Chore[]` (only the chores a bathroom has fixtures for); `pruneBathroomPicks(members, keptGroups): Record<uid, string[] | null>`; `setMemberBathrooms(houseId, uid, groups: string[] | null)`.
- [ ] Tests: a "Downstairs loo" with toilet+sink only gets no shower chore; names are unique (two "Bathroom" → "Bathroom", "Bathroom 2"); shrinking from 3 to 2 removes the dropped bathroom from everyone's picks (empty → null = uses all).
- [ ] Wizard, same on house setup and Settings → Bathrooms: 1) "How many bathrooms?" chips 1, 2, 3, 4, 5+ (5+ → number stepper). 2) Each bathroom: editable name with suggestion chips (Main, Ensuite, Downstairs loo, Upstairs, "+ Other…" → type) and ticks Toilet / Shower or bath / Sink (all ticked by default). 3) (Settings, admin) Who uses which: per housemate, tick their bathrooms; "Everyone uses all" until picked. Back on every step. Saving keeps existing chore history for bathrooms that stay.
- [ ] Rules: admin may update only `bathrooms` on another member's doc; rules test: admin ✓, non-admin ✗, admin changing another field ✗. Members can still pick their own (Settings → My bathrooms stays).
- [ ] Home (admin only): for each housemate with `bathrooms === null` when the house has 2+ bathrooms, a RowButton "<Name> joined. Which bathroom do they use?" → Settings → Bathrooms step 3. Only one row: if several, "<N> housemates haven't got a bathroom yet".
- [ ] Clean checks incl. rules tests; commit.

### Task 6: Home room cards + room pages (18)
**Files:** Create `src/lib/roomCards.ts` + test, `src/app/room/[room].tsx`, `src/components/ChoreTiles.tsx` (tile grid moved out of home.tsx so Home and room pages share it); Modify `src/app/(tabs)/home.tsx`, `src/app/_layout.tsx` (register `room/[room]` with `modal()`-style header like `area/[group]`).
**Interfaces:** `roomCard(room: Room, tiles: { warn: boolean }[]): { title: string; line: string; alert: boolean }` → line "N chores · X need doing" (alert true) or "N chores · all done ✓".
- [ ] Tests: 3 tiles, 1 warn → "3 chores · 1 need doing", alert; 2 tiles, none warn → "2 chores · all done ✓"; singular "1 chore".
- [ ] Home: everything personal stays above (hero, stakes, away, nudges, banners, Getting started). Replace the per-room tile grids with big room cards (mock-up B: icon, room name, the line in red when alert, chevron), only rooms with chores. Tap → `/room/<room>` showing that room's tiles with the existing tile look and actions (bathroom tiles still open `area/[group]`, supplies still open `supply/[id]`). Keep the tour's `chore-tile` target working: point it at the first room card and update src/lib/tour.ts text if it says "tile" (keep tour tests green).
- [ ] Clean checks; commit.

### Task 7: ✈️ Away card (25)
**Files:** Modify `src/app/(tabs)/home.tsx`, `src/app/away-quick.tsx`; Create `src/lib/awayCard.ts` + test.
**Interfaces:** `awayCardText(trip: { from: number; until: number } | null, now: number): { title: string; sub: string; on: boolean }`.
- [ ] Tests: no trip → `{title:'✈️ Going away?', sub:"Pause your turns while you're gone", on:false}`; away now till 8 Jan → `{title:'✈️ Away till 8 Jan', sub:'Your turns are paused · tap to change', on:true}`; a future trip → title "✈️ Going away <date>", on false. Dates via the existing `awayLabel`/`tillLabel` helpers.
- [ ] Home: replace the small "Away?" pill and the separate airplane RowButton with one full-width card under the house name (purple `colors.you` + white text when `on`). Tap: not away → `/away-quick`; away → `/settings/away`. The existing "You're away" takeover screen stays.
- [ ] away-quick: add the explanation from the real logic in src/lib/away.ts (you're skipped for turns, your fair share pauses, you can come back early), From (today) / To dates, and the button text "Pause my turns".
- [ ] Clean checks; commit.

### Task 8: Wrap up
- [ ] Mark 3a, 3b, 5, 6, 9, 10+11, 13, 15, 18, 25 BUILT in the feedback doc; CLAUDE.md "Recently built" + "Still to do" 8.
- [ ] Owner steps in the final message: Firebase console → Authentication → Templates → (pencil) → "Customise action URL" → `https://rotawise.org/verify`; deploy rules; `npm run deploy:web`; then ONE TestFlight build; on-phone test list for everything since batch 1.
- [ ] Push.
