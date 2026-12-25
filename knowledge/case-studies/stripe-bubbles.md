# Stripe Bubbles

## Sources
- Primary: [Bubbles over stripes](https://x.com/M_Pierini/status/2112494787383456124) by M:PY, a 3.6 s loop. No code was found with it, so this is our own shader, written from the frames.
- Also: its page on [DesignBookmark](https://designbookmark.com/inspirations/motion/bubbles-over-stripes-m-pierini).

## Mechanism
- Read from the clip (720 px square): a stripe and its gap are 41 px, half cream, half ink. About ten bubbles, 22 to 70 px in radius, fall and speed up.
- Every bubble is three discs, one per colour channel, and each disc inverts its own channel. Where all three overlap, cream and ink swap. Where only one does, the rim turns red, cyan, blue or yellow. So the bright colours are never drawn; they fall out of the inversion.
- The discs are apart because of speed. Blue leads, green chases blue and red chases green, 34 ms behind each other. A slow bubble has a thin rim, a fast one comes apart, and one pushed sideways splits sideways.
- Two bubbles over each other invert twice, so the stripes are back to normal in the overlap.
- One WebGL 2 fragment shader does it for up to 28 bubbles. The physics runs in JavaScript: gravity 250 px/s², light drag, a little sideways sway, and a soft push where bubbles overlap by more than 6%.

## What Copia changed or added
- The stripes bend inside a bubble (`bend`, 0.45): the middle magnifies and the rim swings round. The clip keeps them straight, which is `bend={0}`.
- The pointer shoves bubbles and drags them along. A press blows one under the pointer, and holding makes it bigger. Enter or Space blows one too.
- Light and dark swap ink and cream. Stripe height, weight, angle and gravity are props.
- Reduced motion shows still bubbles. Without WebGL the stripes remain.

## Known differences from the original
- Bubbles fall slower, about half to two thirds of the clip's speed, so it can sit behind something.
- No frame around the stripes, and no colour squares in the corner.
- The clip loops exactly; ours never repeats.
