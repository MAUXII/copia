# Break Glass Button

## Sources
- Primary: [Break Glass Button](https://kokonutui.com/docs/buttons/break-glass-button) by Kokonut UI. MIT; the code is adapted, not rebuilt (`licenses/kokonutui.md`).

## Mechanism
- A 2D canvas over the card draws the glass, with room around it (70 px sides, 40 top, 190 bottom) for pieces to fly and fall.
- A blow makes a web of 11 to 14 rays, snapped across at growing distances (1.7 to 2.7 times each ring). The web cells clip the pane's polygon. The first blow reaches 240 px and later ones 84 px, so old cracks stop new ones.
- Cracks spread from the tap in 110 ms through a growing circular clip. Each piece gets a random tone, so it catches the light differently.
- On the last tap pieces fall with gravity 2300 px/s², spin round a random axis and flash as they face the light (`facing ** 14`, perspective 620). Those further from the blow let go later (`distance / 900` s). 34 bits of powder go with them, and a few slivers under 420 px² stay stuck in the frame.
- The button arms after 480 ms, so one tap too many can't fire it. After `liveFor` seconds a new pane slides down in 460 ms and a band of light sweeps across.
- The card shakes for 190 ms per tap, by 2 px, or 3.5 px on the last.

## What Copia changed or added
- A failed state: when `onAction` throws or rejects, the button shows `failedLabel` and a cross, and new glass can be fitted. The original stayed on "Pausing" for good.
- `buttonColor` and `glassColor` props, and a `tap` / `press` / `reset` handle.
- The payment texts and the fake 1.3 s action moved to the demo.
- Fixes: the glass sat 1 px off its frame because of the card's border; glass and taps were misplaced inside a CSS scale; a resize left old crush marks and slivers behind; screen readers heard the countdown every second; the pressed button lost keyboard focus.

## Known differences from the original
- The glass moved 1 px up and left, onto its frame.
- The spinner stands still under reduced motion.
- Fixed: the crack circle could get a negative radius and throw, because an animation frame can carry a time from just
  before the tap. Progress is now clamped at 0.
