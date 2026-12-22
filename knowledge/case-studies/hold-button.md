# Hold Button

## Sources
- Primary: [Hold Button](https://designbookmark.com/motion/hold-button) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values and our own copy.

## Mechanism
- Two copies of the label sit on top of each other. The upper one, in the inverted colour, is cut with `clip-path` at the width of the fill, so each letter changes colour exactly at the edge.
- While held the fill is linear over 1200ms: it is a progress bar. Pressing scales the pill to .96 (520 / 20).
- Let go early: the fill runs back (260 / 14) and the pill gets a sideways push of up to 260px/s on a loose spring (700 / 9). The push grows with the progress lost.
- At the end the width goes from 220px to 56px (320 / 20), the pill turns green, the label blurs out in 200ms and the check draws in 450ms after 160ms. It opens again after 1700ms on 256 / 20.

## What Copia changed or added
- A hint for taps: let go before 35% and the label rolls to "Keep holding" (420 / 32) for 1.1s.
- A new press takes the fill from wherever it is running back.
- Losing focus with a key down lets go. In the original the hold finishes alone if the key-up never arrives.
- A screen reader's click, which has no hold, starts the timer; a second click cancels it.
- Reduced motion drops the shake and the morph, and keeps the fill, because it is the progress.

## Known differences from the original
- Uses the site's muted surface and a slightly larger, heavier label.
