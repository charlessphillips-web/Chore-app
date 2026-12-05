# rotawise.org landing page — design (short)

**Why:** rotawise.org currently opens the whole web app. Like other apps, it should be a placeholder explainer that sends people to the App Store. Posters and invite links land here.

**What:** one scrolling page, same look and copy as the app intro (black, purple glow, peach button):
hero "Fair chores. No arguments." → Whose turn? → Snap it. They check it. → Do your share. → And the rest of house life. → "Get your house sorted" + Get started → App Store. Footer: Privacy · Terms · Contact.
Animations: everything phases in as it scrolls on (blur + rise), headline words one by one, notification drops in, rows slide in with bars filling and points counting up, photo flash + Done stamp, chips pop in one by one, Get started gently glows. All off with "reduce motion".

**Approaches:** (A, picked) a separate plain HTML page served at `/`, the Expo web app kept for every other path; (B) a screen inside the Expo app — rejected: slow first load, poor on Google.

**Decisions (my calls):**
- Source in `website/` (index.html + logo). `npm run deploy:web` exports the Expo web app, renames its `dist/index.html` to `dist/app.html`, copies `website/` into `dist/`, and Firebase rewrites every other path to `/app.html`. So `/privacy`, `/terms` and old links keep working; the web app is unlinked (Android later).
- App Store link is one constant in `website/index.html` (`APP_STORE_URL`); placeholder until launch.
- In-app copy that says "sign in at rotawise.org" changes to "on another phone".

**Non-goals:** Android link, analytics, cookie banner (no cookies/trackers used), more pages.
