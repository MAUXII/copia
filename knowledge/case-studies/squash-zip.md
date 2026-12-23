# Squash Zip

## Sources
- Primary: [Squash zip](https://designbookmark.com/motion/squash-zip) by DesignBookmark. Rebuilt from the free public preview video. The original's code is a paid product and was not used; every number below was measured on the video, frame by frame, or fitted to it by eye.

## Mechanism
- Each file has one value: 0 in the pile, 1 in the fan. It drives place, height, depth, `rotateY` (13 degrees per step), `rotate` (7 degrees per step) and the squash.
- Closing: the files first push outwards to 1.12, then accelerate into the middle. The inner two take 250 ms and the outer two arrive 120 ms later. A file gets up to 30% wider and 20% flatter as it falls in.
- At 370 ms the pile is swapped for the zip in one frame. The zip starts just as flat (127% wide, 77% high), which hides the cut, and rings back (375 / 9). In the video it bounces every 330 ms and loses half its height each time.
- Opening: the zip stretches tall for 160 ms (300 / 22) with its foot still, then the files burst out (460 / 27) while it fades in 140 ms.

## What Copia changed or added
- The zipper works. The slider runs down after the landing and leaves closed teeth behind it (240 / 24); on the way out it goes up first, and only then can the files leave. In the original it is a drawing that does not move.
- The files show their names and a small drawing for their kind, so people can check what goes in.
- Every press counts. A press during the stretch calls the opening off, and one during the rush sends the files back out.
- The fading zip is behind the files, so its name never mixes with theirs.
- Works for any number of files, controlled or not, by keyboard, and with reduced motion as a plain swap.

## Known differences from the original
- Springs are fitted by eye, so they are close and not identical.
- Sheets are about 1.4 times larger, with soft shadows between them.
- `fan-cards` opens a hand of picture cards to pick from. Here the fan is only the start: the piece is the collapse into one object.
