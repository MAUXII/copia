# Tinted Article

## Sources
- Started from: a detail by René Wang, shown on [Detail](https://detail.design/detail/tinted-background-based-on-active-media). Only the clip was used.

## Mechanism
- Each image of the article is drawn on 8 by 8 pixels, stretched over the window and blurred.
- How much of an image is in view, and how close to the middle, sets the strength of its sheet. Sheets mix, so there is never a cut.
- The colour for titles is the average of the colourful pixels, mixed in Oklab, at a lightness that can be read in each theme.

## What Copia changed or added
- `var(--tint)` for titles, links and your own details.
- A reading line in the same colour.
- New images are found by themselves. `data-no-tint` leaves one out.

## Known differences from the original
- The original is one blog. Ours goes around any article.
