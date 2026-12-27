# Word Photos

## Sources
- Started from: [effect 093](https://madewithgsap.com/effects/effect093) of Made With GSAP. Only the clip was watched. Its code is paid and was not read.

## Mechanism
- Every letter is a cell with a photo behind it. One spring per cell moves width, letter and photo.
- A window of four letters runs from right to left in 2.4 s, then the word rests for 1.1 s.
- The cell gets wide and the letters after it move. The word keeps its middle.

## What Copia changed or added
- The pointer opens the letters under it, and the wave waits.
- Letter positions are measured once, so a word that moves does not run away from the pointer.
- Screen readers get the word. Reduced motion shows only the word.

## Known differences from the original
- The original puts photos between some letters. Ours changes letters into photos, one for one.
