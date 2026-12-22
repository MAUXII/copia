# Tear Button

## Sources
- Primary: [Tear Button](https://kokonutui.com/docs/buttons/tear-button) by Kokonut UI. MIT; the code is adapted, not rebuilt (`licenses/kokonutui.md`).

## Mechanism
- Two pieces, 236 and 76 px wide, 68 px high, with 7 px notches cut by radial-gradient masks. The stub swings about the foot of the perforation and is through at 34°.
- Stick-slip: the pull is split into 7 holes. Over the first 55% of each, the tear moves only 30% of the way, then it gives. The stub chases that on a 900 / 42 spring, so the slips snap.
- Both edges are clip-path polygons, ragged by up to 2.4 px down to the tip of the tear.
- Let go early and it swings home on a 520 / 22 spring.
- Torn, the stub takes its own swing plus 60% of the hand's speed (capped at 900 px/s), falls under 2600 px/s² and fades over the second half of 220 px.

## What Copia changed or added
- `undo`: an Undo button in the stub's place until the fresh stub is printed. It puts the stub back and takes the keyboard focus.
- `paperColor` and `inkColor` over the three tones, and a `pull` / `release` handle.
- Fix: the body kept its ragged edge after a fresh stub was printed.
- Fix: the hinge ignored CSS scale, so the stub jumped when the button was drawn scaled.
- Fix: screen reader and voice clicks did nothing. They tear the stub like Enter does.
- Fix: a second finger could take over the pull, and focus was pulled back to the ticket if it had moved elsewhere.
- With reduced motion the keyboard skips the swing: the stub fades where it is.

## Known differences from the original
- `label` and `confirmedLabel` are required; the workspace text is in the demo.
