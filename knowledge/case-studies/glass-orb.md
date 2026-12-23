# Glass Orb

## Sources
- Primary: [Glass orb of drifting blobs](https://x.com/indurajaditya/status/2123851350492721214) by Aditya Induraj, a 32 s clip. No code was found with it, so this is our own shader, written from the frames.
- Also: its page on [DesignBookmark](https://designbookmark.com/inspirations/motion/glass-orb-of-drifting-blobs-indurajaditya).

## Mechanism
- Read from the clip: a ball on near-white, four colours (deep green, green, lime, amber), five or six crisp drops of clearly different sizes in front of large soft washes, with patches of near-white that make the ball look hollow. Drops near the wall smear along the rim, and shapes near the edge meet their own reflection.
- One WebGL 2 fragment shader. Each pixel's ray bends into a ball (index 1 + 0.62 × `refraction`) and is traced against 14 spheres: nine drops and five vapours, two of them white. It then bounces once off the inside of the back wall and is traced again, out of focus. That second trace makes the washes and the smeared rim.
- A sphere's edge is a `smoothstep` around its radius. It gets softer with depth, and the vapours are soft everywhere.
- Blobs that touch melt: each one is weighted by how surely the others stand in front of it (`smoothstep` over ±0.13 of depth). Plain depth sorting cut them with a hard plane.
- Each blob has a home, spread out over the ball, and wanders 0.17 around it on three slow sines. Free paths let drops bunch up and left the ball empty at times. The vapours are pushed 0.42 to the back.
- A small amber drop circles the edge of the large green one and is always nearest to us. Over the middle it looked like an eye.
- Colours are read from hidden swatches with `getComputedStyle`, so any CSS colour and the theme work.
- The shader works out each pair of drops twice instead of keeping results in local arrays. With the arrays, compiling it on Windows blocked the page for 4.6 s; without them it takes about 0.3 s.

## What Copia changed or added
- Drag to stir: the contents turn with the pointer, a flick spins on and slows by `exp(-1.7 t)`, and the ball stretches up to 4.5% along the turn. Arrow keys do the same.
- Hovering leans the near drops more than the far ones. Pressing squeezes the ball by 4% (spring 420 / 15).
- A dark version: dark glass with the drops glowing in it.
- Reduced motion shows a still ball that can still be turned. Without WebGL there is a gradient ball.

## Known differences from the original
- Two very faint window highlights on the glass, which the clip does not have.
- The original's ball changes size now and then; ours only does when pressed or spun.
- The path of each blob is our own.
