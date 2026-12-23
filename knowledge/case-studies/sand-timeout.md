# Sand Timeout

## Sources
- Primary: [Sand Timeout](https://designbookmark.com/motion/sand-timeout) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values, our own copy and artwork.

## Mechanism
- The text is drawn at 44px / 600 on a hidden canvas and cut into 2px grains, one per cell that has ink (alpha over 24).
- Fall order is the grain's row plus a random 0 to 17, so the top goes first but letters break up instead of being sliced. The number released follows the clock.
- Falling sand is a cellular automaton at 120 steps a second: down, else a random side, else stay. Fall speed grows by 0.09 a step, up to 3 cells.
- On the button each grain is thrown up at 150 to 320 px/s and pulled to its own place by a 170 / 22 spring. The last to fall leaves first, spread over 0.5 s.
- The arrow turns once on 46 / 12, about as long as the climb. The time rolls 9px on 420 / 32. The button dips to 0.93 on 600 / 24.
- Grains have three shades of the text colour: 100%, 78% and 56%.

## What Copia changed or added
- `paused` holds the clock and the sand in mid-air.
- `text`, `duration`, `onStay` and `onTimeout`.
- The deadline is a real timer. The original counts animation frames, so its clock stops in a background tab.
- Resizing cuts the text again but no longer restarts the clock.
- Faint edges of the letters are cleared with the last grain; they stayed behind as specks before.
- With reduced motion the letters thin out in place and nothing falls. The end is announced to screen readers.

## Known differences from the original
- The original presses its own button when nobody does. Here only the demo does that.
- The demo runs for 6 seconds instead of 15, so a whole round fits in the preview.
- Surfaces use the theme's muted colour instead of the original's card greys.
