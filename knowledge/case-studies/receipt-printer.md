# Receipt Printer

## Sources
- Primary: [the "Wrapped" receipt printer](https://x.com/RypeArts/status/2130093675137118521) by Ryan Putnam (@RypeArts), found on [DesignBookmark](https://designbookmark.com/inspirations/interface/wrapped-receipt-printer-rypearts). No code is public: look and motion were rebuilt from the 48 s clip, frame by frame.
- Code kept from the first version of this piece: [Receipt Printer](https://kokonutui.com/docs/cards/receipt-printer) by Kokonut UI, MIT (see `licenses/kokonutui.md`). What remains is the line-by-line feed, the resisting pull (`max * (1 - e^(-d / max))`) with its drag and speed thresholds, the release speed taken from the last moves, the motor buzz and the noise-burst sounds. The receipt, its items and the falling physics are gone.

## Mechanism
In the clip the printer is the same picture in every frame: no parallax, no change of light. It is a finished render with flat sheets sliding over it. Copia has no such render, so it draws one live with three.js and keeps the camera still.

- **Printer.** Rounded boxes and one extruded front with the slot cut through it, all recoloured by `printerColor`. The camera is long (about 27 degrees) and looks down from 50 degrees, so the printer takes a third of a wide frame, as in the clip. The light is a small studio of bright panels, seen only in reflections, and four directional lights close together whose shadows average into a soft one.
- **Plastic.** A tileable noise normal map at scale 0.07, five repeats per unit. Larger or stronger grain reads as leather.
- **Stickers and jellies.** Stickers are bent sheets with one corner peeled and a canvas drawing on top. Jellies are domed outlines with a clear coat.
- **Print.** The photo is cropped square, toned, sharpened and dithered: Floyd-Steinberg, turning around at each row, or an 8 x 8 Bayer matrix.
- **Feed.** 0.15 units a line, 20 to 44 ms between lines, eased at `60 * dt`. The light turns amber.
- **Paper.** A 12 x 46 grid bent row by row. On the slot it follows a Bezier curve down to the desk; off the slot each row turns a little more than the last. The curl is a spring (210, 12).
- **Tear.** Past 0.46 units of drag, or a release faster than 7 units/s downwards. The gap between hand and paper closes at `e^(-20t)`, so it snaps into the hand, and the housing rocks.
- **In the hand.** Drag on the middle of the sheet turns it about the grabbed point against a loose spring (95, 7.5), so it trails, swings past and comes back.
- **Landing.** On release the end of the toss is predicted (`v / 5.2`). If the sheet would cover the printer, the next print or another sheet, a spring (46, 8) carries it to the nearest of four free places, two on each side. When all are taken, the oldest sheet fades out to make room.

## What Copia changed or added
- Any sheet on the desk can be picked up and tossed again, and sheets never settle on top of each other.
- `dither`: diffusion or an ordered pattern. `keep`: how many sheets stay.
- The button on the printer works, with mouse or keyboard: it tears the hanging photo and the next one prints.
- `sound`, and a `ref` with `print()` and `tear(side)`. `tear` moves a virtual hand through the same code as a real one.
- Eleven colour props. The desk follows the theme, the printer stays dark.
- With reduced motion, sheets appear printed, and the button lays them on the desk without movement.
- The four stickers (a "C", a label, a smiley and a halftone sun) were drawn for this piece.

## Known differences from the original
- The printer is a live 3D scene, not a finished picture.
- One photo per sheet, not a long strip of portraits.
- No toolbar, no paper snowflakes, none of its logos or portraits.
- It needs WebGL.
- With reduced motion, a sheet dragged by hand still follows the pointer and slides to a stop.
