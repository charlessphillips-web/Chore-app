# Home tour (walkthrough) — design

## Why
People skip the intro slides. New housemates (e.g. a parent trying the app) then don't know what a chore
tile does, think the Pay tab is broken when it's empty, and can't find notifications or Settings.

## What
A one-time spotlight tour on Home, the first time someone reaches it (after sign-up, so intro-skippers get it).
The screen dims, the real button is lit up, and a white card explains it. 4 steps, Next / Skip, dots.

1. A chore tile — "Your chores": tap one when you've done it and snap a photo; you can also ask someone or pay them to do it.
2. Pay tab — "Pay": hate a chore? Set a price, a housemate does it, you pay them, the points are yours.
3. Bell — "Notifications": whose turn it is, photos to check and who's paid you.
4. Your picture — "You and Settings": opens Settings (profile, bin days, light or dark mode). Button: "Got it".

- Shows once per person per phone; Skip or Got it marks it done.
- Replay from Settings, next to "How Rotawise works".
- Works in light and dark; card is white in light, raised plum in dark.
- Nothing stays on screen afterwards (no permanent explainer text).

## Goals / non-goals / anti-goals
- Goal: someone who skipped the intro knows where the 4 things are and what they do.
- Non-goal: teaching Checks, Ranks, House in this tour (user's list didn't include them).
- Anti-goal: anything that feels like vibe-coded explainer text, or that blocks the app (always skippable).

## Approaches
- **Spotlight tour on the real Home screen (picked)** — teaches where things are, not just what they do; one place, short.
- First-visit hint cards on each screen — spreads help out but adds more text to screens, which the user dislikes; doesn't help find the bell/Settings.
- Another set of slides — same problem as the intro: easy to skip, doesn't point at the real buttons.

## Builder's calls
- Targets register their on-screen position (measure in window); the overlay cuts a lit hole around the current one.
- If a target isn't on screen (e.g. no chores yet), that step is skipped.
- Home scrolls the chore tile into view isn't needed: the first tile is used; if it's off screen the step is skipped.
- Done flag stored on the phone (AsyncStorage), key per user.
