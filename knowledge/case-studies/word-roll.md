# Word Roll

## Sources
- Primary: [Word Roll](https://designbookmark.com/motion/word-roll) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values, our own copy and artwork.

## Mechanism
- Every letter has a place: 1 below the line, 0 on it, -1 above. It moves 105% of its height per unit and loses 90% of its opacity.
- Letters spring on 420 / 26. The old word leaves 22ms apart; the new one starts after 60ms, 28ms apart, so the two overlap.
- The slot is clipped at the top and bottom only, and its width springs (320 / 30) to the new word, which slides the fixed part too.
- A word is removed 1s after it starts to leave. It turns every 2.4s, and on click or Enter.

## What Copia changed or added
- It rolls both ways: ArrowUp for the next word, ArrowDown for the one before, or `ref.next()` and `ref.previous()`.
- A real button with a name that always says the current line. Quick presses stack up safely, each word leaving from where it is.
- The width is measured again whenever the font or text size changes; the original did it once.
- With reduced motion it no longer turns by itself, and a press swaps the word at once.

## Known differences from the original
- It presses in slightly (scale .97).
- The demo turns every 1.4s until your first press, then only when pressed.
