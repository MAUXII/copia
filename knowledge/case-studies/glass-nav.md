# Glass Nav

## Sources
- Primary: [post](https://x.com/edo_lunardi/status/2127379233714339896) by Edo, found on [DesignBookmark](https://designbookmark.com/inspirations/interface/liquid-glass-list-magnifier-edo-lunardi). No code was published with it: rebuilt from the clip.
- Also studied: Copia `lens`, for the rim's refraction.

## Mechanism
- The glass holds a second copy of the list, enlarged about the glass's middle (1.12) and bent by an SVG displacement filter. The real labels under it are cut out with an even-odd `clip-path` on the text only, so the links stay pressable and any background works.
- The displacement map has three pieces: two round ends and a strip between them. They are drawn once. While the glass changes size only their `x`, `width` and `height` change, so no image is decoded on the way.
- The rim is 62 % of the radius, index 1.5. Red and blue are bent 13.5 % more and less than green.
- The filter adds three colours as light, and dark text has none. In the light theme the copy is drawn in its opposite colour and the result is inverted, so fringes show there too.
- Position 250 / 25, width 260 / 27. Speed stretches the glass along its way by up to 28 %.
- One value turns glass into highlight. It rises at once when the target moves (420 / 38) and falls slowly on arrival (115 / 21). Height goes from 1.36 to 0.94 rows, side padding from 0.62 to 0.4, the corner from a full round to 0.28 of a row.

## What Copia changed or added
- Arrow keys, Home and End move along the links, with the glass as focus mark.
- The glass goes back to the current page when the pointer leaves.
- `flatten={false}` keeps it a lens. Zoom, refraction, dispersion and light are props.
- Light theme.

## Known differences from the original
- Zoom and light on the rim are a little stronger than in the clip, to be seen at a small size.
- With reduced motion the highlight jumps and stays flat.
- Safari and Firefox may skip the bending, as with `lens`; the enlarged copy still works. Not tested there.
