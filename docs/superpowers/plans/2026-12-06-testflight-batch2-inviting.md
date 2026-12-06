# TestFlight fixes batch 2 (Inviting) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make inviting housemates obvious: a big house code with an "Invite housemates" button that sends a proper invite message, and a rotawise.org/join/<CODE> page that the message links to.

**Architecture:** One pure helper (`src/lib/invite.ts`) builds the message and link; one `InviteCard` component shows the code + button (big, or a small line once people have joined) and is used on the House tab and Settings → Housemates; Getting started reuses the helper. The join page is plain HTML in `website/` (like the landing page), served for `/join/**` by a Firebase Hosting rewrite — it is not part of the app, so `webGate.ts` does not change.

**Tech Stack:** Expo SDK 58, React Native, Expo Router, TypeScript, node --test; plain HTML/JS for the website; Firebase Hosting.

**Spec:** docs/feedback/2026-12-06-testflight-fixes.md, fixes 14 and 22+24.

## Global Constraints
- Invite message, exactly (three lines): `Join our house "<name>" on Rotawise 🏠` / `1. Get the app: rotawise.org/join/<CODE>` / `2. Enter code: <CODE>`.
- Copy, exactly: "Get your housemates in", "They download Rotawise and enter:", "Invite housemates", compact line "House code <CODE> · Invite".
- Remove-housemate already exists in Settings → Housemates (admin); keep it unchanged.
- Website: no third-party scripts, fonts or trackers (self-hosted font only); App Store link is the same placeholder as `APP_STORE_URL` in website/index.html; join page is `noindex`.
- The website lock stays: only `/join/**` is added to firebase.json rewrites; app paths stay blocked.
- Checks clean after every task: `npx tsc --noEmit`, `npx expo lint`, `npm test`.

## Review Focus
- House name with quotes or emoji ("Jack's "Palace" 🏡"): message still builds, nothing escaped wrongly → Task 1 test.
- Someone opens rotawise.org/join with no code, a lowercase code, or rubbish (`/join/hello`, `/join/<script>`): page still works, shows "Ask your housemate…" for invalid, uppercases valid lowercase, never injects the path into HTML → Task 2 check.
- Sharing cancelled (user closes the share sheet): no error, nothing happens → Task 1 step.
- Large text size / small iPhone: the big code doesn't overflow the card → Task 1 step (`adjustsFontSizeToFit`, `numberOfLines={1}`).
- House with only one member vs several: big card vs compact line switches at `members.length > 1` → Task 1 step.

---

### Task 1: Invite message + InviteCard (fixes 14, 22+24 in the app)

**Files:**
- Create: `src/lib/invite.ts`, `src/lib/invite.test.ts`, `src/components/InviteCard.tsx`
- Modify: `src/app/(tabs)/house.tsx` (replace the `codeRow` block and its `share`), `src/app/settings/housemates.tsx` (card at top, replaces the "Nobody else has joined yet…" subtitle), `src/components/GettingStarted.tsx:33` (use the helper)

**Interfaces:**
- Produces: `joinUrl(code: string): string` → `'rotawise.org/join/' + code`; `inviteMessage(houseName: string, code: string): string` (the 3 lines joined with `\n`); `InviteCard({ compact }: { compact?: boolean })` (reads `house` from `useApp()`).

- [ ] **Step 1: failing tests** — `inviteMessage('Elm Road', 'C2H4HC') === 'Join our house "Elm Road" on Rotawise 🏠\n1. Get the app: rotawise.org/join/C2H4HC\n2. Enter code: C2H4HC'`; `joinUrl('C2H4HC') === 'rotawise.org/join/C2H4HC'`; a name with quotes and an emoji (`Jack's "Palace" 🏡`) appears unchanged inside the outer quotes.
- [ ] **Step 2:** `npm test` → FAIL (module missing). **Step 3:** implement. **Step 4:** PASS.
- [ ] **Step 5: InviteCard.** Big: a `Card` with "Get your housemates in" (`type.heading`), "They download Rotawise and enter:" (`type.small`), the code large and selectable (Barlow Condensed via `fonts` from theme, ~44pt, letter-spacing, `numberOfLines={1}` + `adjustsFontSizeToFit`, `accessibilityLabel` spelling it out letter by letter), then `<Button title="Invite housemates" icon="share-outline" />`. Compact: one row, "House code **<CODE>** · Invite" where "Invite" is a tappable link (same style as the current House tab code row). Both call `Share.share({ message: inviteMessage(house.name, house.code) })` with `haptics.tap()`; wrap in `.catch(() => {})` so a dismissed/failed sheet shows nothing.
- [ ] **Step 6: use it.** House tab: `<InviteCard compact={members.length > 1} />` where the code row was (drop `WEB_URL`/`share` if unused). Settings → Housemates: `<InviteCard />` (always big) at the top for the admin; the empty state keeps the card and drops the "Share your house code from the House tab" line. GettingStarted: its `share` uses `inviteMessage`.
- [ ] **Step 7:** clean checks; full-app web check (`EXPO_PUBLIC_WEB_FULL_APP=1`, emulator) if quick, else note it; commit.

### Task 2: rotawise.org/join/<CODE> page (fix 14 website)

**Files:**
- Create: `website/join.html`
- Modify: `firebase.json` (add rewrite `{ "source": "/join/**", "destination": "/join.html" }` and `{ "source": "/join", "destination": "/join.html" }`, before the app rewrites), `CLAUDE.md` Website section (one line: /join is plain HTML)

**Interfaces:**
- Consumes: nothing from Task 1 (the URL shape `rotawise.org/join/<CODE>` is the contract).

- [ ] **Step 1: page.** Same look as website/index.html (black, purple glow, peach button, self-hosted Barlow Condensed `@font-face`), `<meta name="robots" content="noindex">`, title "Join a Rotawise house". Content: "You're invited to a Rotawise house 🏠"; "1. Get the app" + App Store button (same placeholder URL as index.html's `APP_STORE_URL`, one constant in the page); "2. Open it and enter this code:" + the code big. Footer link "What is Rotawise?" → `/`.
- [ ] **Step 2: code from the URL.** Inline script: take the last path segment after `/join/`, `decodeURIComponent` in try/catch, uppercase, strip spaces/dashes, valid only if it is 6 chars from `ABCDEFGHJKMNPQRSTUVWXYZ23456789`. Set it with `textContent` (never innerHTML). Invalid or missing → hide the code and show "Ask your housemate for the 6-letter house code."
- [ ] **Step 3: check with the hosting emulator** (build: `npx expo export -p web` with the demo env + `node scripts/build-site.mjs`, then `rules-tests/node_modules/.bin/firebase emulators:start --only hosting --project demo-choreboard`, port 5000) using Playwright: `/join/C2H4HC` shows C2H4HC; `/join/c2h4hc` shows C2H4HC; `/join`, `/join/hello`, `/join/%3Cscript%3E` show the "Ask your housemate" line and no script runs; `/home` still goes to `/` (lock intact); `/privacy` still loads. Screenshots stay in the scratchpad, not the repo.
- [ ] **Step 4:** clean checks; commit.

### Task 3: Wrap up
- [ ] **Step 1:** mark 14 and 22+24 BUILT in the feedback doc; update CLAUDE.md "Still to do" 8 and "Recently built".
- [ ] **Step 2:** owner steps in the final message: `npm run deploy:web` (website lock + /join), `npm run deploy:server` (if not done), then the TestFlight build; on-phone test list for batches 1 + 2.
- [ ] **Step 3:** push.
