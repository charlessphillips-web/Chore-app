# TestFlight fixes batch 2 (Inviting) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make inviting housemates obvious in the app: a big house code with an "Invite housemates" button that opens the share sheet with a clear invite message.

**Architecture:** One pure helper (`src/lib/invite.ts`) builds the message; one `InviteCard` component shows the code + button (big, or a small line once people have joined) and is used on the House tab and Settings → Housemates; Getting started reuses the helper. App only: no website change, no link in the message until launch (owner, 6 Dec).

**Tech Stack:** Expo SDK 58, React Native, Expo Router, TypeScript, node --test.

**Spec:** docs/feedback/2026-12-06-testflight-fixes.md, fixes 14 and 22+24.

## Global Constraints
- Invite message, exactly (three lines): `Join our house "<name>" on Rotawise 🏠` / `1. Download Rotawise from the App Store` / `2. Enter code: <CODE>`. No link (added at launch).
- Copy, exactly: "Get your housemates in", "They download Rotawise and enter:", "Invite housemates", compact line "House code <CODE> · Invite".
- Remove-housemate already exists in Settings → Housemates (admin); keep it unchanged.
- No website or firebase.json change; the website lock stays.
- Checks clean after every task: `npx tsc --noEmit`, `npx expo lint`, `npm test`.

## Review Focus
- House name with quotes or emoji (`Jack's "Palace" 🏡`): message still builds unchanged → Task 1 test.
- Share sheet closed without sending: no error, nothing happens → Task 1 step.
- Large text size / small iPhone: the big code doesn't overflow the card → Task 1 step.
- One member vs several: big card vs compact line switches at `members.length > 1` → Task 1 step.
- Old share text with `WEB_URL` must be gone from every invite (House tab, Getting started) → Task 1 step.

---

### Task 1: Invite message + InviteCard (fixes 14, 22+24)

**Files:**
- Create: `src/lib/invite.ts`, `src/lib/invite.test.ts`, `src/components/InviteCard.tsx`
- Modify: `src/app/(tabs)/house.tsx` (replace the `codeRow` block and its `share`), `src/app/settings/housemates.tsx` (card at top; replaces the "Nobody else has joined yet…" subtitle), `src/components/GettingStarted.tsx:33` (use the helper)

**Interfaces:**
- Produces: `inviteMessage(houseName: string, code: string): string` (the 3 lines joined with `\n`); `InviteCard({ compact }: { compact?: boolean })` (reads `house` from `useApp()`).

- [ ] **Step 1: failing tests** — `inviteMessage('Elm Road', 'C2H4HC') === 'Join our house "Elm Road" on Rotawise 🏠\n1. Download Rotawise from the App Store\n2. Enter code: C2H4HC'`; a name `Jack's "Palace" 🏡` appears unchanged inside the outer quotes; the message contains no `http` and no `rotawise.org`.
- [ ] **Step 2:** `npm test` → FAIL (module missing). **Step 3:** implement. **Step 4:** PASS.
- [ ] **Step 5: InviteCard.** Big: a `Card` with "Get your housemates in" (`type.heading`), "They download Rotawise and enter:" (`type.small`), the code large and selectable (Barlow Condensed via theme `fonts`, ~44pt, letter-spacing, `numberOfLines={1}` + `adjustsFontSizeToFit`, `accessibilityLabel` spelling it letter by letter), then `<Button title="Invite housemates" icon="share-outline" />`. Compact: one row "House code **<CODE>** · Invite", "Invite" tappable (same style as the current House tab code row). Both: `haptics.tap()` then `Share.share({ message: inviteMessage(house.name, house.code) }).catch(() => {})`.
- [ ] **Step 6: use it.** House tab: `<InviteCard compact={members.length > 1} />` where the code row was (remove now-unused imports such as `WEB_URL`, `Share`). Settings → Housemates (admin): `<InviteCard />` always big at the top; empty state drops the "Share your house code from the House tab" line. GettingStarted: `share` uses `inviteMessage` (drop `WEB_URL` import if unused).
- [ ] **Step 7:** clean checks; commit.

### Task 2: Wrap up
- [ ] **Step 1:** mark 14 and 22+24 BUILT in the feedback doc; update CLAUDE.md "Still to do" 8 and "Recently built".
- [ ] **Step 2:** owner steps in the final message: `npm run deploy:web` (website lock), then the TestFlight build; on-phone test list for batches 1 + 2.
- [ ] **Step 3:** push.
