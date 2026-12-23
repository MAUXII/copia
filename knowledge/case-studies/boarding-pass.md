# Boarding Pass

## Sources
- Primary: [Boarding Pass](https://kokonutui.com/docs/cards/boarding-pass) by Kokonut UI. MIT; the code is adapted, not rebuilt. See `licenses/kokonutui.md`.

## Mechanism
- Each value is split into characters, and each slot keys its character in an `AnimatePresence`. Only a slot whose character changed rolls: the new one comes from -100%, the old one leaves to 100%, in 0.32 s with `cubic-bezier(0.23, 1, 0.32, 1)`. Changed slots follow each other by 60 ms.
- The pass keeps the flight it was issued with. A value that differs turns orange (300 ms), and the old value fades in beside its label, struck through, after 0.25 s.
- The status pill and the note swap with an 8 px and a 4 px slide in 0.22 s.
- The notches are two radial gradients (10 px radius) used as an intersecting mask, placed at the measured height of the tear line.
- The barcode is drawn from a hash of the passenger and flight number, so each pass gets its own.

## What Copia changed or added
- `issued`: what the pass said at first. Values that differ are marked from the first render, so a change stays visible after a reload.
- `flight` is required; the sample flight and its updates moved to the demo.
- Colours as props: `paperColor`, `inkColor`, `changedColor`, `onTimeColor`, `delayedColor`, `boardingColor`. Left alone, the accents keep the original's light and dark pairs.
- Fixes: a value that changed length (B12 to C105) swapped without rolling; showing another flight marked every field as changed; screen readers heard the old value as if it were current, and were not told about updates.

## Known differences from the original
- The demo updates every 1.5 s instead of 3.2 s.

## Visual redesign
- The pass is one soft `bg-muted` surface with a 28 px radius and no border. The two notches and the perforations between them are holes in the mask, so any background shows through; the SVG arcs that redrew the border are gone.
- LIS and CPH went from 36 to 52 px, with the plane between them and the times on one line below. Gate, boarding time and seat stay. `group`, `passenger`, `date`, `note` and each `city` are optional and take no room when left out. The date is no longer the fallback for the note.
- The old value sits struck through beside its label instead of in a reserved row below.
- An update knocks the pass: `y` and `rotate` start at 190 px/s and -48 deg/s and return on a 420/16 spring. Skipped under reduced motion, and when the pass becomes another flight.
- The status pill springs to the width of its next label (420/32). Updates are announced as a sentence ("Gate B31, was B12").
- `paperColor` and `inkColor` now default to the theme's muted and foreground colours.
