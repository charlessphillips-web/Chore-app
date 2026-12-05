# Home tour (walkthrough) — design

## Why
People skip the intro slides. New housemates (e.g. a parent trying the app) then don't know what a chore
tile does, think the Pay tab is broken when it's empty, and can't find notifications or Settings.

## What
A one-time tour that moves through the real pages, the first time someone reaches Home (after sign-up, so
intro-skippers get it). The screen dims, the real thing is lit up, and a card explains it. Next / Skip, dots.
(User: "A — the tour should actually go through the pages — but show where settings and notifications are as well.")

1. Home, a chore tile — "Your chores": tap one when you've done it and snap a photo; you can also ask someone or pay them.
2. Checks page (tour switches tab) — housemates' photos land here; ✓ if it's done, ↩ to send it back.
3. Ranks page — who's doing their fair share this period.
4. Pay page — hate a chore? Set a price, a housemate does it, you pay them, the points are yours. Empty = nothing to pay yet.
5. House page — your housemates; tap a name to see what they've done; the house code to invite people.
6. Back on Home, the bell — "Notifications": whose turn it is, photos to check and who's paid you.
7. Back on Home, your picture — "You and Settings": opens Settings (profile, bin days, light or dark mode). Button: "Got it".

On pages 2–5 the lit-up thing is the tab in the tab bar and the card sits over the page, so people see the page itself.

- Shows once per person per phone; Skip or Got it marks it done.
- Replay from Settings, next to "How Rotawise works".
- Works in light and dark; card is white in light, raised plum in dark.
- Nothing stays on screen afterwards (no permanent explainer text).

## Goals / non-goals / anti-goals
- Goal: someone who skipped the intro knows where the 4 things are and what they do.
- Builder's call: Checks, Ranks and House are included because the tour passes through them anyway; one line each.
- Anti-goal: anything that feels like vibe-coded explainer text, or that blocks the app (always skippable).

## Approaches
- **Spotlight tour that visits each page (picked, user chose A)** — people see the real pages, and where the bell and Settings are.
- Spotlight on Home only, pointing at tab icons — shorter, but the user felt it would look weird not to visit the pages.
- First-visit hint cards on each screen — spreads help out but adds more text to screens, which the user dislikes; doesn't help find the bell/Settings.
- Another set of slides — same problem as the intro: easy to skip, doesn't point at the real buttons.

## Builder's calls
- Targets register their on-screen position (measure in window); the overlay cuts a lit hole around the current one.
- If a target isn't on screen (e.g. no chores yet), that step is skipped.
- Home scrolls the chore tile into view isn't needed: the first tile is used; if it's off screen the step is skipped.
- Done flag stored on the phone (AsyncStorage), key per user.
