# Slide to Confirm

## Sources
- Primary: [Slide to Confirm](https://kokonutui.com/docs/buttons/slide-to-confirm) by Kokonut UI (MIT, code adapted; see `licenses/kokonutui.md`)

## Mechanism
- A 56 px track with a 48 px thumb, 4 px in. The thumb's `x` drives everything else.
- The label exists twice: grey on the track, and in the ink colour's text on a layer clipped with `inset()` to the middle of the thumb. So the words change colour as the thumb passes over them. The layer fades in over the first 20 px.
- Letting go past 90% of the way commits. So does a flick faster than 900 px/s from 45% on. Otherwise a spring (stiffness 520, damping 42) takes the thumb home with the speed it had.
- Past either end the thumb stretches at most 8 px, by `1 - exp(-over / 40)`.
- On commit the ink floods the track in 360 ms with `cubic-bezier(0.23, 1, 0.32, 1)` while the thumb lands, and the work starts at once. The spinner stays for at least 800 ms.
- Labels swap in 260 ms with 8 px of travel and a 2 px blur. The reset runs 600 ms, ease in and out, so it reads as a rewind.
- Enter or Space confirms in one go, with a 420 ms glide. A tap nudges the thumb 28 px to show the way.

## What Copia changed or added
- `failedLabel`: when `onConfirm` rejects, the track says why, and screen readers hear it, until the next try.
- Six colour props. Labels are neutral by default; the payment lives in the demo.
- Restyled on `bg-muted` without the border, with heavier type. The thumb shrinks to 94% while held.
- Fixed: a gesture cancelled by the system past 90% used to confirm; a second finger could push the thumb along; pressing during the tap nudge had the thumb pulled away; dragging was off inside a CSS scale.

## Known differences from the original
- The dark theme uses a lighter thumb (#525252), to stand out from the softer track.
