# Page Flip

## Sources
- Primary: [Page Flip](https://kokonutui.com/docs/cards/page-flip) by Kokonut UI (MIT). The code is adapted, not rewritten; see `licenses/kokonutui.md`.

## Mechanism
- The fold is the line halfway between a corner's rest and where it is now. The page polygon is cut along it: the spine side stays, the other side is the flap, mirrored across the fold with a `matrix()`.
- The corner stays where paper can reach: within one page width of the near end of the spine and one diagonal of the far end.
- A tap or a drag past the spine turns the page in 0.6s with `[0.32, 0.72, 0, 1]`, lifting the corner by 14% of the height on the way. Otherwise it falls back in 0.32s with `[0.23, 1, 0.32, 1]`.
- A mouse within 64px of a corner lifts it by up to 34px.
- Below 520px of width it shows one page at a time, with the spine on the left edge.

## What Copia changed or added
- The paper: a gradient at right angles to the fold gives the flap a dark crease and a lit ridge, and a second one shades the page below. Both open with the lift and are gone when the page lies flat.
- One page at a time, the print shows through the back of the sheet, mirrored, at 18% (`showThrough`).
- `layout`, `aspect`, `paperColor` and `backColor` props, and a `ref` with `turn`, `hold` and `drop`.
- A page in the air can be caught, and the opposite arrow key sends it back. The original ignored input for the whole turn.
- Fixed: the arrow keys only worked with a button focused. The book itself takes them now.
- Fixed: the pointer missed the corner when the book was inside a CSS scale.

## Known differences from the original
- The restaurant menu is not built in: `pages` is required.

## Visual redesign
- The demo is one landscape photograph per page with one short line, 28px corners outside and 6px at the spine. The hairline ring is gone, and the buttons with the page count are the optional `controls`.
