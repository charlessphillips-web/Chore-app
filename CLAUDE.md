# Rotawise — project memory

> Every new Claude chat reads this file first. Keep it up to date: when something is
> built, decided or fixed, update the relevant section and push.

## What it is
Rotawise is a free iPhone app for UK student houses that makes chores fair and stops arguments.
- "Whose turn?" → flag a chore; whoever has done the least gets the notification.
- Snap it, they check it → every chore needs a photo; housemates tick it or send it back (auto-passes after 24h).
- Leaderboard ("Ranks") per period (default every 2 months), optional house stakes (prize/forfeit, voted on).
- Pay → you can only pay for a chore that's been GIVEN to you: set a price, a housemate does it, you pay them, the points are yours. You can also earn money doing theirs.
- House life: bin days + bin-night reminders, party clean-up lists, away mode (turns pause), settle-up (who owes who).
- Supplies rotas ("We're out" → whoever's bought it least buys it, with a photo + optional price):
  - Toilet roll: inside each bathroom's page; tracked separately per bathroom, only for the people who use that bathroom.
  - Kitchen supplies section (under Kitchen on Home): washing-up liquid, dishwasher tablets (only if the house has a dishwasher chore) — each a house-wide rota.
- 7-step walkthrough tour after sign-up (Your chores → Checks → Ranks → Pay → House → Notifications bell → You & Settings). Shows once per person per phone; replay via Settings → "Show me around". Skippable.

## Tech stack
- Expo SDK 58, React Native, Expo Router (routes in src/app/), TypeScript.
- Firebase: Auth (email/password; Sign in with Apple on iPhone; Google on web only), Firestore (+ security rules with emulator tests in rules-tests/), Cloud Functions (functions/), Hosting (rotawise.org).
- EAS Build + auto-submit to TestFlight. Firebase project: choreboard-58094. iOS bundle: com.rotawise.app. Expo slug still "choreboard".
- Local folder on the owner's Mac: chore-app.
- Checks: npx tsc --noEmit · npx expo lint · npm test (node --test, 200 tests) · rules tests: cd rules-tests && npm test (53 tests).

## Git branches
- `claude/serene-franklin-nsrjm1`: the first long chat (8 Nov – 5 Dec 2026) built the app here.
- `claude/nifty-carson-iko3qn`: continues from it (started 5 Dec 2026). Newer chats may use a new branch:
  always start from the newest branch with app code, not `main` (main is nearly empty).

## Website (rotawise.org)
- A scrolling landing page (website/index.html) in the style of the app intro: black + purple glow, peach buttons, sections phase in as you scroll (blur/rise, bars fill, numbers count up, photo stamp, chips pop). Ends with "Get started" → App Store.
- The old web app is LOCKED (6 Dec 2026): firebase.json rewrites only /privacy, /terms, /verify, /owner, /settings/dashboard and /settings/inbox to app.html (the exported app, renamed by scripts/build-site.mjs). Any other path gets website/404.html, which sends the browser to /. Inside the app, src/lib/webGate.ts lists the same paths and the root layout's WebGate sends anything else to /.
- Owner area: rotawise.org/owner → sign in with email + password → Dashboard / Feedback inbox (accounts listed in Firestore "owners" only; others see "This page is for the Rotawise team"). No anonymous accounts and no intro animation on the website.
- To test the WHOLE app in a browser, start/build it with EXPO_PUBLIC_WEB_FULL_APP=1 (src/lib/website.ts). Without it the web build is the locked website.
- /verify (BUILT, fix 3a): our own page for the links in Firebase emails (confirm email, reset password, undo email change); dark, "Back to Rotawise" opens choreboard://. Needs the Firebase console action URL set to https://rotawise.org/verify (Authentication → Templates → customise action URL) and `npm run deploy:web`.
- Future public pages must be added to BOTH firebase.json rewrites and webGate.ts (or be plain HTML in website/).
- App Store link is a placeholder: APP_STORE_URL in website/index.html (needs the real App Store ID at launch).
- Deploy: npm run deploy:web (exports the web app, runs scripts/build-site.mjs, deploys to Firebase Hosting).

## Recently built
- Hold-to-start button with progress ring + label; postcode box fix (auto-finds after typing, no lock-up if "Create house" pressed first).
- Back buttons on every pushed screen (top left, iOS convention); Trainline-style solid floating tab bar.
- Bin days fix; date wheels readable in light mode; house name field pre-fills.
- Walkthrough tour (reviewed: survives light/dark switch, scrolls Home to the chores on small iPhones, blocks taps mid-tour, large-text safe).
- Screen-by-screen review of all 37 screens (light/dark, small/large iPhone): nothing major left.
- Supplies changes + Pay explanation (above).
- TestFlight fixes batch 1 (6 Dec): sign-up errors per question, size labels "Quick 1pt", friendly sign-in errors, chore page "Before and after" + Cancel + step-back Back + Open Settings for camera, Back button pill in dark mode, intro replay "Done", owner phone alert for new bug reports/ideas.
- TestFlight fixes batch 2 (6 Dec): InviteCard (big house code + "Invite housemates" share button) on House tab (shrinks to one line once people join) and Settings → Housemates; invite message in src/lib/invite.ts (no link until launch).
- TestFlight fixes, the rest (6 Dec): email gate auto-checks; rotawise.org/verify page; "+ Add chore" buttons; Settings → Chores grouped by room; bin days step by step; bathrooms in steps (name + Toilet/Shower/Sink, admin picks who uses which, "<Name> joined" nudge, renames keep picks + turn counts, old admin lists carried over); ✈️ Away + "Pause my turns" screen.
- Home redesign (7 Dec, owner picked option A): rooms are thin rows (small icon, name, status "1 for you"/"2 need doing"/"all done ✓", chevron). Tap → tiles slide open underneath (src/components/RoomRow.tsx, Reanimated); a room opens by itself when it's your turn there. Replaced the big room cards + /room pages. Away is a small button on the right of the house name ("✈️ Away? / Pause turns").
- Wrapped always reachable (9 Dec): Ranks → "This period" shows "Your Wrapped so far" (p=now sneak peek) once anyone has done a chore; "Last period, wrapped" for 2 weeks after a period ends (and it auto-opens once on Home). Slides are painted in your chosen colour (Settings → Your colour, full-bright shade via youVivid()) with dark text; the "You" slide is black with your colour.
- Delete account fixed (7 Dec): Settings → Delete account screen; confirm with password/Apple first, then data + login go together.

## Decisions and why
- Block = hide + mute (owner, 7 Dec): blocker stops seeing their photos/notes/photo avatar/reactions and their phone skips notifying the blocker (sender-side, as there's no server). Blocked people's chores drop out of your checks (others check, or 24h auto-pass); chores still rotate. Reported photos are hidden on the reporter's phone (AsyncStorage).
- Expo Router + EAS (no local Xcode): build in the cloud from a MacBook Air.
- Home rooms are slide-open rows, not big cards or separate pages: owner found big cards clunky; keeps the small two-per-row tiles. Ground News recap card + split bars were mocked up 9 Dec; owner said keep Home as it is.
- Back button top left, not top right: iOS convention, users expect it there.
- Tour visits each real page rather than a slideshow: a non-technical tester didn't know what chore buttons or the Pay page did.
- Landing page is a separate plain HTML page, not inside the app: loads instantly, Google can read it, and it can be changed without an app update.
- Toilet roll per bathroom (only its users), kitchen supplies house-wide: fairness, nobody buys for a loo they don't use.
- No third-party trackers/fonts on the website (self-hosted font): UK GDPR, no cookie banner needed.
- Firebase is on the Blaze plan since 9 Dec (for our own emails; owner should keep a £5 budget alert). Notifications are STILL sent phone-to-phone or scheduled on the phone (reminders.ts). Deploy ONLY the email function (npm run deploy:email = functions:authEmailSend). NEVER run deploy:server: the other functions in functions/ would send every push notification twice.
- Own account emails (9 Dec, BUILT): functions/src/authEmail.ts (authEmailSend, europe-west2) makes the Firebase link, points it at rotawise.org/verify and sends our designed email (src/lib/authEmails.ts) through Resend (domain rotawise.org, EU/Ireland region; key in Firebase secret RESEND_API_KEY, set via functions:secrets:set). Rate limit 1/min, 10/day per email. If the function isn't deployed or fails, the app falls back to Firebase's built-in email.
- Security: never commit service-account.json, .env or .firebase/; keep the Apple .p8 key private; never paste secrets in chat; don't run npm audit fix --force. Firebase web config is public by design.

## How the owner runs things
In VS Code's terminal, or a Terminal tab opened with ⌘T from one already in chore-app:
```bash
git pull origin <current branch>
npx firebase-tools deploy --only firestore --project choreboard-58094   # rules
npx eas-cli@latest build --platform ios --profile production --auto-submit   # iPhone → TestFlight
npm run deploy:web   # website
```

## Still to do before App Store launch
1. App Store must-haves:
   - Report/block: BUILT 7 Dec (src/lib/block.ts). Owner must answer reports within 24h (promised in Terms + report screen).
   - Rename: app link is now rotawise:// (choreboard:// kept), Android id com.rotawise.app. Expo slug/owner "choreboard" and Firebase project id stay on purpose (renaming breaks builds; users never see them).
   - Set version to 1.0.0 ON LAUNCH DAY only (owner, 7 Dec).
   - Demo account for App Review: an email/password account with a demo house, typed into App Store Connect → App Review Information (password only goes in Apple's form).
2. Sign in with Apple (10 Dec): iOS app + Apple provider were already set up; Apple login works. Code fixes for an existing email account / single-use token are BUILT (socialCore.ts) and need the next TestFlight build. Old note: Firebase console → Project settings → Add app → iOS → bundle ID com.rotawise.app → Register; check Authentication → Sign-in method → Apple is enabled. (Error was auth/invalid-credential = token audience mismatch.)
3. Google sign-in on iPhone: not built yet (needs a Google iOS client ID, a native module and a new build). Currently hidden on iPhone.
4. Put the real App Store link into the website at launch, AND into the invite message (src/lib/invite.ts, line 1).
5. Test on a real iPhone: tour, postcode box, toilet roll/kitchen supplies, biggest text size.
6. Posters: 4 dark posters done (made in another chat, files NOT in the repo). Poster B photo chosen 9 Dec: owner's overflowing kitchen bin photo (Snapchat caption + housemate's face cropped out; don't use faces without consent).
7. Website: lock is BUILT and DEPLOYED (9 Dec, checked: other paths bounce to the landing page). Later: send phone visitors to the right store.
8. TestFlight feedback fixes agreed on 6 Dec: docs/feedback/2026-12-06-testflight-fixes.md. Batch 1 BUILT (fixes 1, 2, 4, 12, 17, 19, 20, 21, 26, 27). Bug alert is sent from the reporter's phone (ownerPush/ in Firestore), not the server: needs the rules deployed + owner opens the new build once. Batch 2 BUILT (14, 22+24: invite card + message, no link until launch). ALL remaining fixes BUILT 6 Dec (3a, 3b, 5, 6+13, 9, 10+11, 15, 18, 25; plan docs/superpowers/plans/2026-12-06-testflight-rest.md). Next: owner deploys rules FIRST (bathroom saves need the new rule), sets Firebase email action URL to https://rotawise.org/verify, deploy:web, then ONE TestFlight build (Expo build uploads are limited).
10. Email (8–9 Dec): custom sending domain rotawise.org VERIFIED in Firebase (GoDaddy DNS: SPF TXT, firebase= TXT, firebase1/firebase2._domainkey CNAMEs). Sender set to "Rotawise" <noreply@rotawise.org>. Custom action URL https://rotawise.org/verify CANNOT be saved ("An error occurred updating action URL" = Firebase-side EMAIL_TEMPLATE_UPDATE_NOT_ALLOWED lock); owner contacted Firebase support 9 Dec (case 10475618). 10 Dec: support (Norma) is applying the action URL https://rotawise.org/verify by hand; default email text kept for now (our designed templates are in docs/email/ if we ask later). Template TEXT can't be edited either (same lock). Test 9 Dec: email arrives from Rotawise but lands in iCloud Junk (new domain, no reputation; SPF/DKIM/DMARC all fine). App text now says it comes from noreply@rotawise.org + check Junk. Possible next step: give rotawise.org a real mailbox (MX) for trust.
11. Expo connector can't start builds until the Expo project is linked to GitHub (expo.dev → project → Project settings → GitHub → charlessphillips-web/Chore-app). Build 36 (7 Dec) = all TestFlight fixes but NOT report/block; next build adds it.
9. ICO registration self-assessment before launch (~£50/yr if it applies). No company needed for launch; set one up if it grows.

## Later
- Android app (then decide whether to keep the web app at all).
- Small deferred tour items: live re-measure, Android back button, unit tests for the tour overlay.

## How to explain things to the owner
Use arrows, simple diagrams, short sentences and analogies (sport works well). Keep replies short.
