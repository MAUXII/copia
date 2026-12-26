# Loading Cover

## Sources
- Started from: [Crisp Loading Animation](https://www.osmo.supply/resource/crisp-loading-animation) by Osmo. Only the public clip was used, never the code of the members' area.

## Mechanism
- Each seat is filled when `img.decode()` of its photo is done, never before 110 ms after the one before it.
- The middle photo gets real width and height, not a scale, so it never looks stretched. Its edges push the neighbours: they move by half of what it grew.
- 1.35 s with the curve 0.72, 0, 0.12, 1. The cover below is the same file, so the change is not seen.

## What Copia changed or added
- It waits for real files. The original plays a fixed animation.
- The small photos are a radio group that changes the cover.
- A broken photo does not stop the page. With reduced motion the cover just appears.

## Known differences from the original
- In the original the photos slide in from the right. Ours fill seats, so you see how much is missing.
