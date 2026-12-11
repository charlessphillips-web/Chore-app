# Rotawise: App Store launch plan

**Goal:** Rotawise live on the UK App Store in early January, before students go back.
**Who:** 🙋 = you · 🤖 = Claude · ⏱ = rough time.
**Rule:** one step at a time. Tick it, then move on.

---

## Where we are (checked 11 Dec)

```
✅ App built and on TestFlight (build 37, 7 Dec), with report/block in it
✅ Website live, with the bin-night street
✅ Privacy policy, terms, delete account, Sign in with Apple
✅ App Store listing words written (docs/appstore/listing.md)
⏳ Apple sign-in fix: written, goes to your phone as a free update
❌ Free Expo builds used up until 1 Jan
❌ Demo account, screenshots, App Store Connect forms not done yet
```

**Do we need to "transfer" anything from Expo? No.**
```
Expo = the factory (builds the app)
App Store Connect = the shop (where people download it)
Every build is already delivered to the shop. That's how TestFlight got it.
```
The Expo name "choreboard" is never seen by users. Leave it.

---

## Part 1 · This week (all free)

- [ ] **1. Free update to your phone** 🙋 ⏱ 5 min
  `npm run update:app` → open Rotawise, close it, open again.
  Test: Sign in with Apple, report/block a photo.

- [ ] **2. Make the job easier for Claude** 🙋 ⏱ 10 min (optional, but saves a lot of Terminal pain)
  - a. **Expo ↔ GitHub link:** expo.dev → Rotawise project → Project settings → GitHub → connect `charlessphillips-web/Chore-app`. Then Claude can start builds itself.
  - b. **Remote Control:** Claude desktop app → Settings → Claude Code → Remote Control → add the chore-app folder. Then Claude can run Terminal commands on your Mac for you.

- [ ] **3. Safety clean-up** ⏱ 5 min
  - 🤖 Delete the Resend key that was pasted in chat (rotawise-app-2). Needs your OK.
  - 🙋 Firebase console → Usage and billing → set a **£5 budget alert**.

- [ ] **4. Demo account for Apple** 🙋 ⏱ 15 min
  New email (a spare Gmail) → sign up → create "Demo House" → add 4–5 chores → log one with a photo.
  Even better: get a friend to join it, so it has 2 people.
  The password only ever goes in Apple's form (step 6).

- [ ] **5. Get the App Store ID** 🙋 ⏱ 1 min
  App Store Connect → Rotawise → App Information → **Apple ID** (a number like 6738…). Send it to Claude. It isn't secret.
  🤖 Claude puts the real link in the website, the invite message and the posters' QR codes. (The link starts working on launch day.)

- [ ] **6. Fill in App Store Connect** 🙋 ⏱ 45 min (copy from docs/appstore/listing.md)
  - Name, subtitle, description, keywords, links, review notes + demo login
  - App Privacy (the table) · Age rating (the answers)
  - **Availability → United Kingdom only** (your users are UK students, and it avoids the EU "trader" form)
  - Don't touch the version number yet.

- [ ] **7. Screenshots** 🤖 makes them · 🙋 uploads ⏱ 15 min
  6 images: Home · Whose turn? · Photo check · Ranks · Pay · Bin night.

- [ ] **8. ICO check** 🙋 ⏱ 10 min
  ico.org.uk → "data protection fee self-assessment". If it says pay: about £52 a year.

---

## Part 2 · 1 January (build credits come back)

- [ ] **9. Launch build** 🤖 sets version 1.0.0 · 🙋 or 🤖 starts the build ⏱ 30 min of waiting
  `npx eas-cli@latest build --platform ios --profile production --auto-submit`
  (If step 2a is done, Claude can start this for you.)

- [ ] **10. Quick final test** 🙋 ⏱ 10 min
  Install from TestFlight. Sign up, log a chore, bin night, report/block.

- [ ] **11. Submit for Review** 🙋 ⏱ 5 min
  App Store Connect → version 1.0.0 → pick the new build → **Add for Review** → **Submit**.
  Apple usually answers in **1–3 days**.

- [ ] **12. Launch day** 🙋 + 🤖
  Approved → **Release** → `npm run deploy:web` (the App Store link is already in) → posters up.

---

## Don't want to wait until 1 Jan?
Expo Starter plan (about **$19**, one month, then cancel) → do Part 2 straight away.
Watch out: Apple is slower over Christmas (about 23–27 Dec).

## Not blocking launch
- Firebase support (Norma) fixing the email link → we test it when she replies.
- Resend own emails (the app already falls back to Firebase's email).
- Google sign-in on iPhone · Android app.

## Good to know
- Your **name** shows as the seller on the App Store ("Charles Phillips"). You don't need a company to launch.
- You must answer **reports within 24 hours** (your Terms promise it).
- Bug reports and ideas from the app land in rotawise.org/owner → Feedback inbox.
