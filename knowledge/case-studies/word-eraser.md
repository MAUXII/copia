# Word Eraser

## Sources
- Primary: [post](https://x.com/ann_nnng/status/2124389917262283017) by Ann Nguyen, found on [DesignBookmark](https://designbookmark.com/inspirations/motion/eraser-that-crumbles-words-ann-nnng). No code was published: rebuilt from the clip.

## Mechanism
- The note is a canvas. Every letter has its own place, a slight tilt and an uneven baseline. Highlighter bars are drawn under the letters and stay when the words go.
- The eraser is a CSS 3D object, 60 x 104 x 22 px: a printed sleeve made of box faces around a rubber made of 19 stacked slices. It is built at three times its size and scaled down, or browsers blur the print.
- At rest it lies at -11 degrees, half off the page. In the hand it turns to -64, rubber first, lifts, and its shadow moves away and softens (240 / 19 and 300 / 24).
- Rubbing removes letters within 20 px of the tip, measured along the whole stroke since the last frame. Each letter's reach varies between 0.72 and 1.14, so a few survive.
- Loose letters keep some of the eraser's speed, are pulled toward the middle of the page and fall at 780 px/s² up to 560 px/s, so they join in one thin stream.
- The pile is a row of 5 px columns. A letter raises its column by 5.6 px and rolls to a lower neighbour first, which builds the cone.
- Going back, letters leave from the top of the pile and fill the top of the page first. They spread over about a second and each takes 0.8 s along a curve through the middle.
- Pressing the pile sends one letter home, as in the clip.

## What Copia changed or added
- The eraser is a real button: the arrow keys rub, Escape puts it down.
- The tip collects graphite, darker the more it has rubbed out.
- `==marks==` in the text for the highlighter, a `restore()` handle and `onErasedChange`.
- The full note stays readable for screen readers. A dark sheet for the dark theme.

## Known differences from the original
- The sheet is landscape with a short note; the original is a full portrait page with a button to write your own.
- The button to restore the words sits on the sheet, not below it.
- The eraser's print is our own design.
