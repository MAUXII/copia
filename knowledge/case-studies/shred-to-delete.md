# Shred to Delete

## Sources
- Primary: [Shred to delete](https://designbookmark.com/motion/shred-to-delete) by DesignBookmark. The original's code is a paid product and was not used or seen: this was rebuilt from the free public preview video, measured frame by frame.

## Mechanism
- The button is the shredder. The card sits 18px above it, is 40px narrower and 60px high, and slides behind it at a constant speed: 80px in 1350ms.
- Below the button there is a second copy of the card, 52px further down, cut into 12 windows. It shows only under the button, so the card seems to come out in strips. Every other strip is a shade lighter, or the cuts would not read.
- Each strip hinges where the slot holds it, so the turn grows with the length that is out: up to 12 degrees at the edges, plus up to 2.5 at random.
- Meanwhile the button shakes by 0.7px and the lid of the bin rattles.
- Let go: the strips line up from left to right, 12ms apart (620 / 34), and after 170ms the card is pulled out again (320 / 19) and overshoots a little.
- Held to the end: each strip falls with its own delay, speed and spin at 1500px/s² and fades within 120px. After 800ms the next card drops in from 16px above (380 / 21).
- The label rolls between "Hold to delete", "Shredding" and "Deleted" while its box takes the new width.

## What Copia changed or added
- `undoMs`: for that long the button reads "Undo". Press it and the strips fly back up into the row, line up and return through the shredder as a whole card. The fall is a function of time, so it simply plays backwards.
- A new press takes the card from wherever it is.
- Any content can be the card. With none, the button is off.
- Works with the keyboard; losing focus lets go. A screen reader's click starts the feed and a second one stops it. Reduced motion keeps the feed, which is the progress, and drops the fan, the shake and the fall.

## Next to its neighbours
- Hold Button shows progress as a fill inside the button; Tear Button is pulled by hand. Here the button never changes: the thing being deleted is the progress bar.

## Known differences from the original
- Springs are fitted by eye. The strips fade as they fall instead of leaving the frame, and the button casts a small shadow on them.
- Our own files and icons.
