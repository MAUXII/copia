# Thinking Sphere

## Sources
- Primary: [Thinking sphere](https://designbookmark.com/motion/thinking-sphere) by DesignBookmark. Rebuilt from its free public preview video only. The original's code and prompts are a paid product; they were not used or seen.

## Mechanism
- Read from the clip: 1,600 dots (the page says so) in a sunflower lattice. A front dot is about 3% of the ball wide and they shrink towards the edge. The skin has slow dents. Words are written left to right in about 1.4 s; the ball gathers in about 0.7 s, starting with the top of the letters.
- Every dot has two homes: a point on the ball and a point in the text. A value from 0 to 1 per dot moves it between them over 0.62 s with a cubic ease, and dots leave one after another: by `x` when writing (over 0.86 s), by `y` when gathering (0.3 s).
- On the way a dot strays sideways and a little up, by `4t(1 - t)`, so the cloud puffs instead of sliding.
- The ball turns at 0.22 rad/s. Four slow sines of a dot's place and the time move its radius by up to about 13%.
- The text is drawn to a hidden canvas and sampled on the finest grid that needs no more dots than there are. Dots to spare double up on others.
- Dots on the left of the ball write the left of the text, with some disorder, or every path would cross every other.
- Drawn on a 2D canvas as six filled paths, one per step of opacity: about 2 ms of script per frame for 1,600 dots.

## What Copia changed or added
- Any answer: long ones shrink and wrap, and `text` can change while it is on screen. The dots then hop to the new words.
- It can be interrupted: ask again while it writes and each dot turns round from where it is.
- The pointer pushes dots aside, more on the ball than in written words.
- Dots at the back are fainter, which gives the ball depth.
- The state is announced to screen readers. Reduced motion swaps the still ball and the text at once.

## Known differences from the original
- Timing is fitted by eye, and the dents are our own waves.
- Dots touch a little less than in the clip, so the lattice reads clearer.
- There is no WebGL in it, so there is no lost context to handle.
