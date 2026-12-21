# Rotawise ads: style notes

## Owner's references
- **12 Dec:** a TikTok split-screen ad. Top half: a phone on a light grid, with feature cards popping out and 1–2 word captions. Bottom half: a person talking to camera. About 12 seconds, with a cut roughly every half second.
- **Lean Politics ad mock-ups** (the owner's other project, artifact "Lean Politics ad redesign mock-ups", 11 Dec). Two styles the owner pointed to there:
  - **"Reference 1"**: a clean grey canvas. Words land one at a time. Colour wipes, then the real product shown in a floating phone. Apple-style finish.
  - **"Reference 2"**: dark, with one object building tension (a needle that swings, with a meter and counter). Glows, sound cues (click, snip) and a voiceover.
- **Shape of every mock-up:** hook → tension → payoff → end card (logo, one line, a call-to-action pill, the web address).
- None of those mock-ups uses a face; they all rely on voiceover.
- The owner's actual feedback on ads lives in that project's chats, which this repo can't see. The plan is for the owner to ask that chat to write it up as a Claude Doc ("Ad style guide") so it can be read from here.

## 19 Dec: owner's 5 reference videos → 3 styles to make
1. **Clean, no talking** (ref: a dark "Wait for the snap." ad). One object builds tension while a meter climbs (63% → 99%). Captions change slowly ("You just watched an elastic band for 9 seconds"), then the snap, then the logo.
   → **Rotawise version:** a dark kitchen bin filling up, with a "BIN: 99%" meter. Then the ping "Sam, your turn", the bin empties, and the end card.
   → **Mockup v1 (19 Dec):** docs/mockups/ad-bin/ (ad.html + rec.js render frames → rotawise-ad-bin.mp4, 16 s, 1080×1920). Owner chose this style first.
2. **Animated, narrated, funny** (refs: the owner's own Lean Politics cartoon ad with its "policies understood: 0 → 12" counter, and 3D cartoon story reels). Big yellow word-by-word captions.
   → **Rotawise version:** a student on the sofa, with an "Arguments this week" counter going 0 → 7. Passive-aggressive notes, group chat chaos, "3 weeks later" the mouldy pan. Then Rotawise: "Whose turn?" → photo ✓ → arguments 0.
3. **Stickman story** (ref: stickman-style viral video ads). Simple 2D stickman, a narrated story, dramatic cuts.
   → **Rotawise version:** "This is Dan. Dan hasn't washed a pan since September." The dishes tower, Rotawise pings Dan, he washes up and snaps a photo, the housemates tick it, and he climbs the ranks.
- **Hook lesson** (ref: a creator explaining hooks): stack credibility + a numbered claim + a payoff, e.g. "3 things every student house argues about, and the free app that ends all 3."
- Copy the format, never another brand's look or characters.
- **Mockup, cartoon ad (19 Dec):** docs/mockups/ad-cartoon/ (ad.html + rec.js + sound.py → rotawise-ad-cartoon.mp4, 18.5 s). Captions only; the voiceover is still to record.
- **Bin ad sound:** the owner rejected ticks ("should sound like rubbish filling"), so it now uses rustles, thuds, cans and bottles.

## 19 Dec (evening): owner's ad formula (USE FOR ALL ADS)
1. **Hook** that stops the scroll.
2. **A cool graphic, story or animation.**
3. **End on the logo + "Coming soon to app stores"** (both mockups now end this way).
The owner will send every ad/TikTok style they like; make a mockup of each.

### More reference styles (19 Dec) → Rotawise ideas
- **"Immersive." website demo:** a real laptop, a hand on the trackpad, a cinematic site scrolling. → Film rotawise.org's bin-night street scrolling on a MacBook (real footage, easy).
- **Lean "Some politics is just too much":** kinetic words on grey, clutter tags piling up, then a colour wipe to the logo and phones on coloured backgrounds. → "Some housemates are just… too much.", with group chat notifications piling up, a wipe to Rotawise, and phones showing Home / Whose turn / Ranks.
- **Lean "Everyone leans a bit" (no voice):** dark, one object changing colour, headline lines, then real app screens. → "Everyone thinks they do the most.", with a fairness scale tipping between housemates until Rotawise levels it.
- **"Dictator Roulette" (History Roulette):** a spinning character carousel locks onto one ("You are absolutely cooked"). → "Housemate Roulette: who's doing the bins?" lands on a cartoon housemate: "SAM. You are absolutely cooked." Twist: "Rotawise doesn't spin. It picks whoever's done the least."
- **"Your Politics" photo carousel:** a listicle of photo slides with green highlighted titles. → Carousel posts (not video), e.g. "5 rules of the cleanest student houses", with the last slide as the app.
- The "Wait for the snap" ad and the hook-tips creator (repeats of earlier refs).

## 19 Dec (night): clean mockups of all 5 styles (owner: "serious tone, clean house = clean design, smooth not messy")
All in docs/mockups/ads-clean/ (shared common.css/common.js, rec.js renders frames, clean_sound.py makes calm music: soft pad, whooshes, pings, end chord). No voiceover: no AI voice tool is connected in this chat.
- **A Roulette:** rotawise-ad-roulette.mp4 (16.5 s). Cards spin, lock on Sam ("Sam. Again."), "Chores shouldn't be a gamble.", counts list → Josh's turn.
- **B Too much:** rotawise-ad-toomuch.mp4 (17 s). Light grey, "Some housemates are just… too messy/loud/busy/much.", group-chat pills stack, black circle wipe, "Rotawise is just fair." + Home screen.
- **C Everyone thinks:** rotawise-ad-everyone.mp4 (17.5 s). Bar chart: all say "most", the truth (Josh 3), Rotawise evens it, Ranks screen.
- **D Laptop/Immersive:** rotawise-ad-laptop.mp4 (15.5 s). Laptop showing rotawise.org's bin-night street scrolling (frames from site.js, needs `python3 -m http.server 8765` in website/).
- **E Carousel:** carousel/car_1–7.png (1080×1350). "5 rules of the cleanest student houses", last slide = app.
Waiting on owner: pick favourites.

## 19 Dec (late): 20 versions (owner: "make 5 variations of each so I have like 20 to post")
docs/mockups/ads-clean/videos/: A1–A5 wheel, B1–B5 too much, C1–C5 everyone, D1–D5 laptop. Each page takes `?v=1..5` (texts in the VS object at the top of its script); `batch.sh <design> <seconds>` renders all 5; music key changes per version.
- A (roulette → big spinning **wheel**, owner asked for smoother + fill the screen): bins / washing up / bathroom / loo roll / hoovering.
- B: housemates / kitchens / group chats / bathrooms / Sundays (different light background each).
- C: most chores / bins / loo roll / washing up / "Every house has a Josh".
- D: same site footage, 5 hooks + 5 camera moves (zoom, tilt-up, close pan, side angle, drift).
Carousel (E) unchanged.

## 19 Dec (night 2): sound redo (owner: "really don't like that sound", "get rid of that silly piano")
- No music bed any more. New engine: docs/mockups/ads-clean/sfx.py (`remix.sh <sting> <voice>` re-mixes all 20 in a few minutes; video untouched).
- C (everyone) + D (laptop/bin night) have an AI voiceover: Piper TTS, free, runs locally, British voices from huggingface rhasspy/piper-voices. Lines are in VOICE in sfx.py; the logo is held 0.8 s longer for "Rotawise. Coming soon to app stores."
- B (too much): annoying alerts (buzzing phone, harsh dings, beeps) pile up, cut to silence at the wipe, then one calm Rotawise chime.
- A (wheel): soft ticks + gentle chimes.
- Options for the owner to pick: sound-options/voice-options.mp4 (1 Alan, 2 Northern man, 3 Cori, 4 Jenny, 5 Alba) and sound-options/ending-sounds.mp4 (1 Soft chime, 2 Warm swell, 3 Two-note pluck, 4 Glass shimmer, 5 Deep tone). Current mix = voice 3 + ending 1, until the owner picks.
- Laptop footage re-recorded with the 2-house website.
- Limit: Claude can see the frames of the owner's reference videos but can't hear their sound.

## 19 Dec (night 3): owner picks + fixes
- Voice: Alan (en_GB-alan-medium), made livelier: speed 0.85, pitch ×1.09, smoother phrasing (whole sentences with commas). Ending sound: 3 (two-note pluck) on all.
- B: alerts start rare + quiet and build smoothly to chaos, hard stop at the wipe, then 3 calm Rotawise notification cards, each with a small version of the pluck.
- A: "LAST 3 …" row shows the same person 3 times, the wheel lands on them a 4th time ("X. Again.", "Four in a row…") with a sour two-note sound.
- B redone (owner, 19 Dec): one sound per word → 18 fake annoying pop-ups, all with the same plain message ding (owner: same sound for all except Rotawise), faster and faster → noise stops, one quiet Rotawise notification, a finger taps it, it opens into the calm screen ("Rotawise is just fair." + 3 calm notifications with plucks) → logo. 18 s. Owner happy with A, C, D.
- A hooks (owner, 20 Dec: "there's no hook at all"): the wheel now spins from frame 1 with the hook already on screen. wheel.html?h=1 "POV: your house picks the X with a wheel." / h=2 "4 X in a row." / h=3 "Is your house rigged?". Owner: mix them up → A1 h2, A2 h1, A3 h3, A4 h2, A5 h1 (sound: HOOK=1 env for sfx.py).
- Voice (owner, 20 Dec): Piper Alan sounded robotic ("Josh has done thrEE"). Switched to Kokoro (free, open model, kokoro-onnx; model files from github thewh1teagle/kokoro-onnx releases) voice **bm_fable**, pitch -1.5 semitones (owner, 20 Dec), speed 0.95, 0.38 s pause between sentences (owner: "could do with a few more pauses"). C lines rewritten to flow ("But Josh has only done three."). Sampler: voices/voice-options-2 (not in repo).
- C restructured (owner, 20 Dec: "more clear about what it's saying"): claim ("Everyone thinks they've done the most chores.") → "But/So who's lying?" (bars wobble) → "Here's the truth. Josh has only done three." → Rotawise counts → phone → logo. Slowed to ~23 s with a time-warp in everyone.html so Fable isn't rushed.

## 21 Dec: ALL 20 ADS APPROVED by the owner
Final files: docs/mockups/ads-clean/videos/A1–A5 (wheel), B1–B5 (too much), C1–C5 (everyone, Fable lower), D1–D5 (laptop bin night, Fable lower). Ending sound 3 on all. Suggested posting order: A1 → B1 → C1 → D1 → A2 → … (rotate designs).
