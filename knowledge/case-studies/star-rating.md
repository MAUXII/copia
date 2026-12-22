# Star Rating

## Sources
- Primary: [Star Rating](https://designbookmark.com/motion/star-rating) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values and our own copy.

## Mechanism
- One number drives everything: the star under the pointer, or the rating when nothing is pointed at.
- Lighting: star `i` waits `i * 50ms`, then its fill mixes from the empty colour to `#ffd23f` (spring 300 / 24). Its scale drops to 0.7 with a speed of 7 and springs to 1 (520 / 13), so it overshoots.
- Going out has no wait and no pop, only the fill. A star that is told to go out before its turn never lights.
- The words sit in one column behind a 20px window. The column goes to `-20px * rating` on its own spring (260 / 22), so a big jump rolls past the words in between.
- Stars are 34px in 40px targets with 6px between them.

## What Copia changed or added
- Sliding: press and move along the stars, on touch too, and let go to rate. Past the left end is 0, which clears the rating.
- Controlled or uncontrolled, and the number of labels sets the number of stars.
- A real radio group: one tab stop, arrow keys, Home and End. Arrow left from one star clears.
- With reduced motion, colours and words change at once.

## Known differences from the original
- Star corners are rounded with a 1.6 unit stroke in the fill's colour, the question is 17px semibold, and the word window fades at its edges.
- The card uses the site's muted surface and a 28px radius instead of 24px.
- The autoplay lives in the demo, not in the component.
