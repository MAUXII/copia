# Spending Ring

## Sources
- Primary: [Spending Ring](https://kokonutui.com/docs/cards/spending-ring) by Kokonut UI (MIT). The code is adapted, not rewritten; see `licenses/kokonutui.md`.

## Mechanism
- The ring is a 240 unit SVG that turns so the chosen slice's middle sits under a fixed marker. Its angle is a damped spring (11 rad/s, damping 0.78) stepped at 240Hz and written straight to the DOM.
- A drag adds the pointer's angle, with its speed smoothed 60/40. On release, 0.2s of that speed (1440 degrees/s at most) is projected ahead, and the ring lands on the slice there. While it coasts, the readout follows whatever passes the marker.
- Under 5px of movement is a tap, which picks the slice under the finger.
- The slice under the marker is 8 units thicker, over 200ms.

## What Copia changed or added
- The rolling number: each digit is a column of ten that slides in 520ms, places counted from the right, 24ms apart. Places that are not needed fold shut. CSS transitions carry it, so a new amount mid-roll turns the digits around where they are.
- Slices are outlines with rounded corners and a gap of constant width, instead of plain strokes. The swell eases through the CSS `d` property.
- `onSelect`, `defaultIndex`, `cents`, `thickness`, `activeColor` and `tinted` props, and a `ref` with `select` and `flick`. Colours are plain values, not Tailwind classes.

## Known differences from the original
- Sample data is not built in: `categories` is required.
- The other slices are neutral until they reach the marker. `tinted` brings back the original's dimmed colours.
- The ring is 28 units thick instead of 22; its outer edge stays where it was.
- In browsers without CSS `d` transitions the swell snaps.

## Visual redesign
- The card is now a round dial: the ring, one amount and one quiet name. The original's heading, total, share, change and category list are the optional `details`.
