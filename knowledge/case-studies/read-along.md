# Read Along

## Sources
- Primary: [Read Along](https://designbookmark.com/motion/read-along) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values, with our own sentence.

## Mechanism
- One pill lies behind the text, 1.3em tall with a .34em radius, reaching .16em past each side of the word.
- Its left and right edges are separate springs. The edge in front of the move is quick (520 / 40), the one behind lags (210 / 26), and the difference is the stretch. Moving backwards swaps them.
- When the next word is on another line, both edges jump to that word's left side and the pill opens from there, instead of crossing the text. Its fade runs on 300 / 30.
- A word holds the pill for .2 s plus 35 ms per character. The first word waits 1 s, the last one holds for 1.8 s, and 1.1 s pass between two readings.
- Words change colour in 180 ms: half strength before, inverse on the pill, full strength after.

## What Copia changed or added
- `speak`, off by default: press a word and the browser's own voice reads from there. The voice reports each word it starts, and the pill moves on that report instead of the clock. If a voice reports nothing, the clock keeps leading.
- `speed`, `loop`, `playing` and `onWordChange`.
- Keyboard: the text is one stop. Arrows move a word, Home and End go to the ends, Space pauses and goes on.
- The pill is placed again when the text wraps differently or a font loads.
- The loop sleeps when the pill is at rest.

## Known differences from the original
- Words still to come are half of the theme's foreground instead of a fixed grey.
- With reduced motion the pill jumps from word to word; the original only removes the overshoot.
