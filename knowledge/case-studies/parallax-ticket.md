# Parallax Ticket

## Sources
- Primary: [Parallax Ticket](https://designbookmark.com/motion/parallax-ticket) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values, our own copy and artwork.

## Mechanism
- Perspective 900px. The card leans up to 14 degrees toward the pointer (220 / 18 on both axes).
- The picture and the text slide with the lean by 12px times their own depth: 0.25 for the picture, which overhangs the card by 20px, and 0.9 for the text.
- A 240px screen-blended glare sits under the pointer (300 / 26), at a quarter strength when idle.
- Untouched, it floats: 4 degrees of `sin(0.9t)` and 7 degrees of `cos(0.7t)`.
- Pressing shrinks it to 0.97 (300 / 18). The flip adds 180 degrees on 170 / 15, which overshoots, plus a small velocity kick on the scale.

## What Copia changed or added
- A real QR code. The original draws a random pattern; here a small encoder (byte mode, versions 1 to 5, level L, mask 0) turns `code` into one that scans, up to 106 bytes.
- Controlled or uncontrolled side, any title, details and seat fields, and tilt and depth as props.
- The back is announced when it shows, there is a visible focus ring, and holding Enter does not flip it over and over.
- With reduced motion there is no float or tilt, and the flip is immediate.

## Known differences from the original
- The demo uses a different picture (northern lights, from Lummi) and event.
- The quiet zone around the QR code is about two modules, as in the original, instead of the four the standard asks for.
