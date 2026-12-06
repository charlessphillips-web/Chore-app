# TestFlight feedback: agreed fixes (6 Dec 2026)

28 TestFlight comments (25 Nov + 6 Dec, one tester, no crashes) gone through one by one with the owner.
Numbers match the order of the feedback in TestFlight (oldest first). **BUILT** = done in batch 1 (6 Dec, branch claude/nifty-carson-iko3qn); the rest is batches 2–5 (see docs/superpowers/plans/2026-12-06-testflight-fixes.md).

Mock-ups: `home-options.png` (18, chose B), `away-options.png` (25, chose B).
`chore-options.png` was REJECTED for 19: keep the chore page as it is, only rename one button.

1. **BUILT** Sign-up: tapping Date of birth closes the keyboard first so the wheel isn't covered. (src/components/DobPicker.tsx: Keyboard.dismiss on press)
2. **BUILT** Sign-up: each missing answer shows its error right under that question (red outline + text); gender message: "Please choose a gender option." (src/components/ProfileForm.tsx)
3a. **BUILT** Email confirm: our own branded page at rotawise.org/verify (Firebase custom action URL) instead of Firebase's plain white page: logo, "Email confirmed!", big "Back to Rotawise" button that opens the app. Owner sets the action URL in Firebase console (give steps).
3b. **BUILT** Email confirm: app checks automatically (every few seconds + when the app comes back to the front) and moves on by itself; "I've confirmed it" stays as backup.
4. **BUILT** House setup chore list: buttons read "Quick 1pt", "Medium 2pts", "Big 3pts"; small column headings "Size" and "Use?"; switched-off rows greyed out. (src/app/house-start.tsx, also settings/chores if same component)
5. **BUILT** House setup: "+ Add your own chore" button at the bottom of the chore list, opens the existing add-chore screen.
6. **BUILT** House setup bathrooms: "+ Other..." chip to type your own name; per bathroom tick what it has (Toilet / Shower-bath / Sink) so e.g. a downstairs loo has no shower chore. (Revisit with #13.)
7, 8. Already fixed (light mode; solid tab bar on 5 Dec), tester is on an older build.
9. **BUILT** Settings → Chores: replace the always-visible form with one "+ Add a new chore" button that opens the add-chore screen (same as #5); errors only after pressing Add.
10+11. **BUILT** Settings → Chores: group by room like Home (Kitchen / Living / Outside ...), A–Z inside each room. No drag-to-reorder.
12. **BUILT** Your login: friendly error messages (no raw Firebase text); remove "or at rotawise.org" line (website will be locked); Apple sign-in Firebase steps for owner; Google on iPhone before launch; Snapchat later maybe. Instagram not possible (Meta closed it).
13 (+6). **BUILT** Bathrooms in steps, same on House setup and Settings: 1) How many? [1..5+]  2) each gets an editable name (suggestions) + ticks for Toilet/Shower/Sink  3) Who uses which: admin always picks (Settings), and gets a nudge when a housemate joins ("Jack joined, which bathroom does he use?"). Until picked, everyone uses all.
14. **BUILT** Settings → Housemates: big house code + "Invite housemates" button (share sheet) + Remove next to each person (admin). Invite message (no link until launch, owner 6 Dec): "Join our house "<name>" on Rotawise 🏠 1. Download Rotawise from the App Store 2. Enter code: <CODE>". At launch: add the App Store link to line 1. No website invite page. Same message on House tab + Getting started (replace WEB_URL share in house.tsx and GettingStarted.tsx). Later: universal link opens app with code filled in (new build).
15. **BUILT** Settings → Bin days: "+ Add a bin" button → steps: which bin → how often → next date → summary line + Add; nothing pre-picked; Back at each step.
16. Positive ("good clean UI") on intro slides. No action.
17. **BUILT** Intro replay (how-it-works.tsx): keep the X (added 4 Dec), replace "Hold to close" with a normal one-tap [Done] button. First-time intro keeps hold-to-start.
18. **BUILT** Home: big room cards (B mock-up: mock/home-options.png). Each card: icon, room name, "N chores · X need doing" (red) or "all done ✓", chevron → room page with that room's chore tiles (bathrooms already have area/[group] pages; Kitchen/Living/Outside need room pages). Keep anything personal ("Your turn", banners) above the rooms.
19. **BUILT** Chore page: keep layout AND order exactly as is; only rename "Take a before photo" → "Before and after". (src/app/chore/[key].tsx line ~185)
20. **BUILT** Camera/photos permission message: add "Open Settings" button (Linking.openSettings) wherever it appears; clear the error when leaving the page so it does not carry over to the needs-doing page.
21. **BUILT** Chore page steps (chore/[key].tsx): bottom ghost "Back" → "Cancel"; top header "‹ Back" goes back ONE step (only closes the page from the first step). Suspected bug: custom HeaderBack Pressable inside iOS 26+ glass bar button has a smaller hit area than the glass pill, so taps miss → use native header back/close for modal screens (or make the Pressable fill the pill). Apply to all pages with this pattern. Give owner a 3-step on-phone test after the TestFlight build.
23. Already fixed 5 Dec (Bin days opened from Home had no Back). Tester on older build.
22+24. **BUILT** House tab: invite card at top (same as #14): "Get your housemates in · They download Rotawise and enter:" big code + "Invite housemates" button. Shrinks to a small line ("House code C2H4HC · Invite") once housemates have joined.
25. **BUILT** Home Away: option B (mock/away-options.png): full-width card under house name "✈️ Going away? · Pause your turns while you're gone ›"; when away it turns purple: "✈️ Away till 8 Jan · Your turns are paused · tap to change". Tapping opens sheet explaining what happens + From/To dates + "Pause my turns". Check wording against real away logic.
26. **BUILT** User side unchanged. Owner gets a push notification for every new bug report / suggestion ("New bug report: <first words>"), tap opens Feedback inbox. New Cloud Function on feedback create → push to all docs in owners/ (their push tokens). Needs npm run deploy:server.
27+28. Legal entity: no company needed for a small January launch (move app to a company account later if it makes money / grows). Before launch: do the ICO registration self-assessment (likely ~£50/yr fee). Also: Back button pill is grey and looks disabled in dark mode (privacy page) → make it clearly visible in dark mode.

## Owner to-do (outside the code)
- Firebase console: point email action links at rotawise.org/verify (3a) and fix Sign in with Apple (12). Steps to be given when built.
- Before launch: ICO registration self-assessment (27+28).
- Later, if it grows or makes money: set up a company and move the App Store account to it.
