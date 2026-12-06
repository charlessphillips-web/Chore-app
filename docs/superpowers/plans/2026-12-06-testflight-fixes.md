# TestFlight fixes Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Build the 20 fixes the owner agreed from TestFlight feedback, in 5 batches, with a TestFlight build after batches 1–2.

**Architecture:** Small, independent screen changes in the Expo Router app. Where a fix has logic (labels, validation, error text, push text) it goes in a pure `src/lib/*.ts` helper with a `node --test` test; screens just render it. Server-side alerts go in `functions/src/index.ts`, reusing `push()`.

**Tech Stack:** Expo SDK 58, React Native, Expo Router, TypeScript, Firebase (Auth, Firestore, Functions), node --test.

**Spec:** docs/feedback/2026-12-06-testflight-fixes.md (numbers below match it)

## Batches (order agreed with the owner: quick wins first)

| Batch | Fixes | Detail |
|---|---|---|
| 1 · Quick wins | 1, 2, 4, 12, 17, 19, 20, 21, 27, 26 | **This plan, below** |
| 2 · Inviting | 14, 22+24 | plan: docs/superpowers/plans/2026-12-06-testflight-batch2-inviting.md |
| 3 · Setting up | 5, 9, 10+11, 15, 6+13 | add-chore button, chores grouped by room, bin-day steps, bathroom steps + "who uses which" nudge |
| 4 · Home | 18, 25 | big room cards + room pages (mock-up docs/feedback/home-options.png B), ✈️ away card (away-options.png B) |
| 5 · Email | 3a, 3b | rotawise.org/verify page + Firebase action URL, auto-detect confirmation |

Batches 3–5 were merged into one plan (owner, 6 Dec): docs/superpowers/plans/2026-12-06-testflight-rest.md.
After batch 5 (owner: Expo builds are limited, so one build for everything): one TestFlight build + `npm run deploy:server` + `npm run deploy:web` (website lock).

## Global Constraints
- Phone behaviour only changes where a fix says so; the website lock (src/lib/website.ts, webGate.ts) stays.
- Copy is exact where the spec gives it: "Before and after", "Please choose a gender option.", "Quick 1pt", "Medium 2pts", "Big 3pts", "Cancel", "Open Settings", "Done".
- Fix 19: the chore page keeps its layout AND order; only the button text changes.
- Checks stay clean after every task: `npx tsc --noEmit`, `npx expo lint`, `npm test`.

## Review Focus
- Sign-up with several answers missing at once: every missing question shows its own message, not just the first → Task 1 test.
- A camera error, then tapping "needs emptying": the camera message must not follow you → Task 4 step.
- Feedback with an empty or very long message: the owner alert still sends, body trimmed to 100 chars → Task 6 test.
- Owner with no push token (never allowed notifications): the function skips them without failing → Task 6 step.
- Social sign-in error with no code at all: friendly text, no "()" → Task 3 test.

---

### Task 1: Sign-up form (fixes 1, 2)

**Files:**
- Create: `src/lib/profileCheck.ts`, Test: `src/lib/profileCheck.test.ts`
- Modify: `src/components/ProfileForm.tsx` (submit + render), `src/components/DobPicker.tsx` (`DateField` onPress)

**Interfaces:**
- Produces: `type ProfileField = 'username' | 'dob' | 'gender' | 'student' | 'university'`; `profileErrors(p: { username: string; dob: string; gender: Gender | null; isStudent: boolean | null; university: string }): Partial<Record<ProfileField, string>>` (uses existing `dobError` and `isAllowedUniversity`).

- [ ] **Step 1: failing tests** — all empty → keys `username`, `dob`, `gender`, `student` all present; `gender` message is exactly `'Please choose a gender option.'`; `isStudent: true` + unknown uni → has `university`; a complete valid input → `{}`.
- [ ] **Step 2:** `npm test` → FAIL (module missing).
- [ ] **Step 3:** implement `profileErrors`; keep the existing messages for the other fields.
- [ ] **Step 4:** `npm test` → PASS.
- [ ] **Step 5:** ProfileForm: `submit()` sets `errors = profileErrors(...)`; if any, show each under its question (`<ErrorText>` right after that question's control) and stop; the form-level error stays only for save failures. A question with an error gets a red border on its chips/input (`colors.danger`). Errors clear for a field when it's answered.
- [ ] **Step 6:** DobPicker `DateField` press: `Keyboard.dismiss()` before toggling `open`.
- [ ] **Step 7:** tsc + lint + test clean; commit.

### Task 2: Chore size labels (fix 4)

**Files:** Modify `src/lib/chores.ts`, `src/lib/chores.test.ts` (or create if absent), `src/app/house-start.tsx:43-68`, `src/app/settings/chores.tsx:55-85`, `src/app/add-chore.tsx:50`

**Interfaces:** Produces `sizeLabel(z: ChoreSize): string`.

- [ ] **Step 1: failing test** — `sizeLabel(1) === 'Quick 1pt'`, `sizeLabel(2) === 'Medium 2pts'`, `sizeLabel(3) === 'Big 3pts'`.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS.
- [ ] **Step 5:** use `sizeLabel` for every size chip and size text in the 3 screens (replaces the "Quick · 1 pt" variants). In house-start's chore list, add a header row above the first chore: left "Size", right "Use?" (`type.small`, muted). A switched-off row renders at `opacity: 0.5` in house-start and settings/chores.
- [ ] **Step 6:** clean checks; commit.

### Task 3: Friendly sign-in errors (fix 12)

**Files:** Create `src/lib/errors.ts` + `src/lib/errors.test.ts`; Modify `src/lib/socialCore.ts:50-52`, `src/lib/account.ts:31`

**Interfaces:** Produces `fallbackError(what: string, code: string): string`.

- [ ] **Step 1: failing tests** — `fallbackError('connect Apple', 'auth/internal-error') === "Couldn't connect Apple. Please try again later. (auth/internal-error)"`; `fallbackError('sign in', '') === "Couldn't sign in. Please try again later."` (no brackets).
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS.
- [ ] **Step 5:** socialCore's last-resort branch returns `fallbackError(\`connect ${name}\`, code)` (never the raw Firebase message); account.ts `authError` default returns `fallbackError('do that', code)`.
- [ ] **Step 6:** clean checks; commit. (Already done in code, no task: the "or at rotawise.org" line is gone; the Apple-specific message exists. Owner still does the Firebase Apple setup, CLAUDE.md item 2.)

### Task 4: Chore page + camera (fixes 19, 20, 21, 27)

**Files:** Create `src/lib/permissionError.ts` + test; Modify `src/lib/photos.ts:36,71`, `src/app/chore/[key].tsx`, `src/app/supply/[id].tsx`, `src/components/ui.tsx` (`HeaderBack`, `ErrorText`)

**Interfaces:**
- Produces: `class PermissionError extends Error { readonly needsSettings = true }`; `isPermissionError(e: unknown): boolean`; `HeaderBack({ onPress }: { onPress?: () => void })`; `ErrorText({ children, settings }: { children: React.ReactNode; settings?: boolean })` — when `settings`, renders an "Open Settings" button under the text that calls `Linking.openSettings()`.

- [ ] **Step 1: failing test** — `isPermissionError(new PermissionError('x')) === true`, `isPermissionError(new Error('x')) === false`, `isPermissionError(null) === false`.
- [ ] **Step 2:** FAIL. **Step 3:** implement; photos.ts throws `PermissionError` (message: `'Camera access is needed for chore photos.'`) in both places. **Step 4:** PASS.
- [ ] **Step 5:** chore page: error state becomes `{ text: string; settings: boolean } | null`; every `<ErrorText>` passes `settings`. Changing step (`go(step)` helper replacing direct `setStep`) clears the error. Same in supply page.
- [ ] **Step 6:** chore page text: `"Take a before photo"` → `"Before and after"` (nothing else on that screen moves). Bottom ghost buttons at the `done` and `needs` steps: `"Back"` → `"Cancel"` (same action).
- [ ] **Step 7:** top Back goes back one step: in the chore page `<Stack.Screen options={{ headerLeft: () => <HeaderBack onPress={step !== 'choose' && !requestId && !partyId ? () => go('choose') : undefined} /> }} />`.
- [ ] **Step 8:** HeaderBack tap area + dark mode: the Pressable gets `minHeight: 44, minWidth: 44, paddingHorizontal: 8, justifyContent: 'center'`. If `@react-navigation/native-stack` in node_modules exposes an option to set `hidesSharedBackground` on the left item (iOS 26 glass), set it for `modal()` screens in `_layout.tsx` and the settings stack, and give HeaderBack its own pill (`backgroundColor: colors.card`, `borderRadius: 22`, border `colors.border`) so it's clearly visible in dark mode; if no such option exists, ledger a ruling and keep only the larger tap area.
- [ ] **Step 9:** clean checks; commit. On-phone check goes in the owner's test list (Task 7).

### Task 5: Replayed intro "Done" (fix 17)

**Files:** Modify `src/components/StoryIntro.tsx` (props + last-slide button), `src/app/how-it-works.tsx`

**Interfaces:** Produces `StoryIntro` prop `finish?: 'hold' | 'tap'` (default `'hold'`).

- [ ] **Step 1:** with `finish="tap"`, the last slide shows a normal `<Button title="Done" />` calling `onFinish` instead of `HoldButton`; the ✕ stays.
- [ ] **Step 2:** how-it-works passes `finish="tap"` and drops `finishLabel`.
- [ ] **Step 3:** clean checks; web check with `EXPO_PUBLIC_WEB_FULL_APP=1`: open `/how-it-works`, Skip to the end, "Done" visible, tap → leaves. Commit.

### Task 6: Owner alert for bugs and ideas (fix 26)

**Files:** Modify `src/lib/pushMessages.ts`, `src/lib/pushMessages.test.ts`, `functions/src/index.ts`

**Interfaces:** Produces `feedbackAlert(type: 'bug' | 'suggestion', message: string): { title: string; body: string; url: string }`.

- [ ] **Step 1: failing tests** — `feedbackAlert('bug', 'App crashed')` → `{ title: 'New bug report', body: 'App crashed', url: '/settings/inbox' }`; `'suggestion'` → title `'New suggestion'`; a 300-char message → body length ≤ 100 ending in `'…'`; empty message → body `'(no message)'`.
- [ ] **Step 2:** FAIL. **Step 3:** implement. **Step 4:** PASS.
- [ ] **Step 5:** `export const onFeedbackCreated = functions.firestore.document('feedback/{id}').onCreate(...)`: read all docs in `owners`, their `pushTokens/{uid}.token`; skip owners without a token; send via existing `push()` as `{ to, title, body, sound: 'default', data: { url, kind: 'feedback' } }` (widen `push()`'s parameter type to accept it). No NOTIFY_KINDS change (users must not get a new switch).
- [ ] **Step 6:** `cd functions && npm run build` (or the project's functions type-check) clean; clean app checks; commit.

### Task 7: Wrap up

- [ ] **Step 1:** update `docs/feedback/2026-12-06-testflight-fixes.md`: mark batch-1 items "built"; update CLAUDE.md "Still to do" item 8.
- [ ] **Step 2:** write the owner's on-phone test list (in the final message, not a file): Back on a chore's "needs doing" step goes back one step; Back is easy to tap and visible in dark mode; deny camera → "Open Settings" opens Rotawise's settings; replayed intro has "Done".
- [ ] **Step 3:** push.
