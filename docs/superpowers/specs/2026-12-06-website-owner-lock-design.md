# Website: lock the old web app to owners only

**Why:** rotawise.org should only describe the app (and later send people to the App Store).
Right now every other path (e.g. /home, /sign-in) loads the full old web app, so anyone can
still use it. The owner still uses the web app on a laptop for the dashboard, feedback inbox
and CSV download, so that must keep working, for owners only.

**Approved by the owner (6 Dec 2026):** option A, "lock it to owners", plus /home and every
other old address goes to the front page.

## What visitors get
| Address | Result |
|---|---|
| `/` | Landing page (unchanged) |
| `/privacy`, `/terms` | Public pages (Apple needs them), no sign-in |
| `/owner` | Owner sign-in → owner hub (Dashboard, Feedback inbox, Sign out) |
| `/settings/dashboard`, `/settings/inbox` | Owners only; anyone else is sent to `/owner` |
| anything else (`/home`, `/sign-in`, `/welcome`, …) | Sent to the front page `/` |

## How
1. **Hosting** (`firebase.json`): rewrite only the five app paths above to `/app.html`.
   No catch-all. Unknown paths get `404.html`, a tiny page that sends the browser to `/`.
2. **App, web only** (`src/app/_layout.tsx`): a gate. If the path isn't one of the five,
   go to `/` (covers in-app navigation, e.g. a Back button falling back to `/home`).
3. **No anonymous accounts on the web** (`AppContext`): web visitors to /privacy no longer
   get a silent anonymous Firebase account. Only the owner signs in.
4. **`/owner` page** (`src/app/owner.tsx`): email + password sign-in; checks the `owners`
   collection (existing `isAppOwner`); owner → links to Dashboard and Feedback inbox + Sign out;
   signed in but not an owner → "This page is for the Rotawise team" + Sign out.
5. **Dashboard / inbox on web** check owner; not owner → `/owner`.
6. **Web Back fallback:** `HeaderBack` with nothing to go back to goes to `/` on the web
   (`/home` on phones, unchanged).
7. **Intro splash** doesn't play on the web.

## Not changing
- Phone app behaviour (every change is web-only).
- Firestore rules (data was already owner-only).
- The landing page itself.

## Later (separate fixes)
- `/verify` (email confirmed page, fix 3a) and `/join/<code>` (invite page, fix 14) will be
  added as more public paths.
