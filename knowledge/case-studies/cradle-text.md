# Cradle Text

## Sources
- Primary: [Cradle Text](https://kokonutui.com/docs/texts/cradle-text) by Kokonut UI (MIT, code adapted; see `licenses/kokonutui.md`)

## Mechanism
- Each letter is a pendulum on a thread. All have the same length and a period of 0.72s, whatever the font size.
- Canvas `measureText` gives each letter's ink edges. The space between two inks at rest is the gap that closes when they collide.
- A frame is 8 substeps of swing. After each, the row is swept left to right and back 3 times, so a knock crosses the whole word in one step.
- A collision separates the overlap, then exchanges speed along x and keeps 0.97 of it. A held letter has infinite mass.
- Drag is 0.3 per second, and 1.6 once the energy falls below 0.02, so the last sway settles in seconds. The loop stops below 0.0004.
- A cursor passing through a letter pushes it by 0.22 of its speed (900px/s at most). A tap knocks it by about 0.38 rad, a drag goes up to 1.15 rad.
- The intro lifts the first letter to 0.62 rad in 520ms (quartic ease out), holds until 650ms and lets go.

## What Copia changed or added
- `lift`: how many letters are lifted at once. Two dropped send two out at the far end, as in the real toy.
- `knock(from, letters)` on the ref. Right arrow, Enter and Space knock from the start, left arrow from the end.
- `size`, `textColor` and `lineColor`. Left out, the original's size and its light and dark pairs stay.
- Fixed: a cursor sweep or a press on another letter during the intro left the lifted letter hanging in the air for good; a scroll that began on a letter knocked it; pointer and measurements were off under a CSS scale; the loop could run off screen after a tab switch, and the intro was lost if the page loaded in a background tab; a frame dated before the lift moved the letter the wrong way; a change of the reduced-motion setting was ignored.

## Known differences from the original
- `text` is required, and the word can be focused as a button.
