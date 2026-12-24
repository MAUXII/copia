# Invoice Unfold

## Sources
- Primary: [invoice by MovinDesign](https://x.com/movindesign_/status/2101688131854483939), found through
  [bencho.dev](https://bencho.dev/finds/movin-invoice-unfold). Only the video was used. The code is our own.

## Mechanism
- **The slip is the invoice**: the small paper in the row is the full sheet at 15% with both flaps closed, so nothing
  is swapped on the way.
- **Three thirds**: the middle lies still, the upper third turns on its lower edge and the lower third on its upper
  edge, both towards the viewer under 62 em of perspective. Front and back are two faces with hidden backs.
- **One number**: progress from 0 to 1 in 850 ms. The flight takes 0 to 0.46, the upper flap 0.36 to 0.76 and the
  lower one 0.6 to 1. Folding plays the same number backwards in 62% of the time.
- **Light**: a face gets up to 30% darker while it stands on edge.
- **Shade**: the shadow belongs to a box that grows with the flaps, so it never shows where there is no paper yet.
- **Pen**: two paths drawn with `pathLength`, the strike after 0.3 s and the ring, which goes round twice, after
  0.85 s. They stretch with the price.

## What Copia changed or added
- Pull the paper down and it folds as far as your hand goes. Let go early and it opens again.
- The button makes a real one page PDF in the browser, written by hand without a library.
- Point at the row and the slip lifts its flap. Name and email can be edited on the paper.

## Known differences from the original
- The list is shorter, and the paper is a little wider for its height so it can be read on small screens.
