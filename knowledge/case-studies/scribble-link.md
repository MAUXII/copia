# Scribble Link

## Sources
- Copia original (Components). The idea of a link disturbed by a filter comes from [Distorted Link Effects](https://github.com/codrops/DistortedLinkEffects) by Codrops. No code was copied.

## Mechanism
- **Pen**: a mark is a list of points with a little noise, drawn as a filled outline that is light at both ends and uneven on the way. The outline grows from the first point in 380 ms.
- **Eight marks**: underline, circle, strike, box, highlight, wave, scratch and burst. The highlight is a flat stroke behind the word; the others lie over it.
- **Boil**: while the mark stays, it is drawn again and again from four fixed seeds, which is what keeps the ink alive. The word shakes by less than a pixel with it.
- Leaving takes 55% of that time: the tail of the ink catches up with its tip.

## What Copia changed or added
- Every visit draws a new mark. Colour, nib, time, boil and shake are props, and `active` holds the mark on.
- Works on keyboard focus. Reduced motion shows the finished mark, still.

## Known differences from the reference
- The reference distorts the letters. Here the letters stay easy to read and a pen does the work.
