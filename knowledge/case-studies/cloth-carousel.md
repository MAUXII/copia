# Cloth Carousel

## Sources
- Primary: [Cloth Posters by Jesper Landberg](https://tympanus.net/codrops/2026/11/17/cloth-posters-webgpu/), written up on Codrops and found on [Memorables](https://memorabl.es/work/infinite-cloth-carousel). The repository has no licence, so none of its code was used: only the look and the article.

## Mechanism
- **Cloth**: 17 by 24 points per poster, moved by Verlet steps on the processor. Neighbours, diagonals and every second point keep their distance in three rounds.
- **Pose**: each point is drawn towards a target. At rest it is a flat sheet. At speed the target pulls itself in by a third and folds with three sines, and the pull gets weaker, so the cloth trails behind.
- **Settling**: depth returns about five times slower than the rest. The sheet is in place first and the folds die after it.
- **Line**: nine posters are alive. One that leaves on the left becomes the next one on the right. The line leans 30 degrees and turns 26 degrees away.
- **Light**: normals are worked out every frame, with one lamp from the upper left that casts shadows on the cloth and on a floor behind it.
- The pointer is brought into the plane of each poster, where it dents the cloth and drags it along. Drawing stops when nothing moves.

## What Copia changed or added
- Your own images and names, tilt, softness, shadow colour, and a list without names.
- Drag with a throw, arrow keys, sideways wheel (the page still scrolls), a press on any poster, `onSelect` on the front one.
- Runs on WebGL, so it does not need WebGPU.
- Reduced motion: posters change place flat, with no cloth.

## Known differences from the original
- The original simulates finer cloth on the graphics card and opens a poster into a page. Here `onSelect` leaves that to you.
