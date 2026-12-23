# Spoiler Text

## Sources
- Primary: [Spoiler Text](https://kokonutui.com/docs/texts/spoiler-text) by Kokonut UI. MIT; the code is adapted, not rebuilt. See `licenses/kokonutui.md`.

## Mechanism
- One 2D canvas over inline text. The line boxes come from `getClientRects()`; the canvas is parked at 0,0, measured, then moved by the difference, because browsers disagree on where absolute children of wrapped inline text go.
- One speck per 6px², 1 or 1.5px large, drifting at up to 7px a second inside its line and twinkling between 35 and 100% at its own rate.
- A press sends out a wave that reaches the farthest corner in 520ms (cubic ease-out). A speck it passes is thrown straight away from the press at 35 to 105px a second and fades over 360ms.
- The words go from a 6px blur to sharp in 450ms, `cubic-bezier(0.23, 1, 0.32, 1)`.

## What Copia changed or added
- `toggle`: press the shown words and the specks gather back, far ones first, the ones at your finger last.
- To make that possible the throw is no longer simulated. The time the wave reaches a speck is worked out from its distance, so one clock (0 to 880ms) places every speck, and running the clock backwards is the way back. The text fade is a paused Web Animation set to the same clock. It can turn around at any moment.
- Holding the press opens a hole 45ms into the wave and waits there. Slide off and it closes.
- The throw grows with the type size (70px a second was tuned on 15px text; at 15px nothing changes). The speck limit went from 2400 to 5000, and past it specks grow to keep the same cover.
- `speckColor`.
- Fix: thrown specks were cut off at the edge of the text, because the canvas ended there. It now has room for the full throw, but never past the right edge of the page, where it would add a scrollbar.
- Fix: hiding again snapped back. It now plays.
- Fix: the specks kept the old colour after a theme change, and missed the text under a CSS scale.
- Fix: the reveal ignored reduced motion (specks still flew). They now only fade.
- Specks keep to the patch's rounded corners, and dragging over shown words selects them instead of hiding them.

## Known differences from the original
- Thrown specks keep bouncing at drift speed inside their line while they fly; it cannot be seen.
- The group chat of the original demo is gone. The demo is one sentence, with the known part quiet and the secret in the foreground colour.
