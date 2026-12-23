# Balloon Text

## Sources
- Primary: [Balloon Text](https://kokonutui.com/docs/texts/balloon-text) by Kokonut UI (MIT, code adapted)

## Mechanism
- Each letter is drawn at weight 800 from the page's own font onto a 224 px grid (letter size 132), then blurred and re-thresholded so no corner stays sharp.
- A relaxation solver, run coarse to fine at cells of 8, 4, 2 and 1, finds the surface a skin takes under pressure. Its square root is a half circle across every stroke.
- An exact distance transform gives the flat welded seam, 3.2 grid px past the air, and creases that run in from the nearest bit of seam.
- WebGL2 draws a 40x40 mesh per letter. The shader reflects a painted room (dark floor, pale wall, three softboxes) and tints it with the foil. A first pass draws the soft shadow.
- Motion, stepped at 120 Hz or finer: air spring 130/13, place 70/6.5, tilt 60/5.5, dent 420/19, line scale 110/19. New letters inflate 70 ms apart.
- A deleted letter loses its air over 1.15 s, with a thrust of 2600 px/s² along a wandering heading, and is gone at 1.5 s.
- Letters shared with the previous word, from the head and the tail, stay on the line.

## What Copia changed or added
- `color` also takes a list: one foil per letter, repeated along the word. Each letter eases to its own foil.
- Fix: the theme was read only from `<html>`. It now follows a `dark` or `light` class on any parent.
- Fix: letters are cut again only if the font was missing at first. Before, they always blinked out and back once.
- Fix: pointer positions are right under a CSS scale.
- The GPU context is released on unmount and rebuilt if the browser loses it.
- The input and swatches of the upstream demo left the component; the demo keeps the field.

## Known differences from the original
- None in shape, light or motion. Without WebGL the word shows as flat bold text, as upstream.
