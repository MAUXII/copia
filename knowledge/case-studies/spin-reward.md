# Spin Reward

## Sources
- Primary: [Spin to Reveal by Yogi Suria](https://memorabl.es/work/spin-to-reveal), filmed on a phone. Only
  the video was used. The shader, the prizes and the code are our own.

## Mechanism
- **The ball is a flat circle.** `asin` of the place gives how far round and how far up each pixel is. Paint
  and face are drawn there, so turning is one number and the face goes round the back by itself.
- **Speed** smears the paint into bands and hides the face above about 26 rad/s.
- **Release**: a flick faster than 3.2 rad/s spins it. Slower, and it comes round to face you on a spring.
- **Opening** (0.75 s): the circle turns into the shape of the stage (`length(q)` blends into a power of 4)
  while a hole opens in it, so the light ends up along all four edges.
- **Reel**: the cards share one place number. It runs at 15 cards a second, then lands on a whole number,
  7 to 8 cards on, in 1.15 s. On a wide stage they race sideways, on a tall one they fall.
- **Prize**: turns over once on a loose spring, then leans with foil in `color-dodge`.

## What Copia changed or added
- `draw` can return a promise, so a server picks the prize while the reels roll. If it fails, the ball
  comes back and says so.
- It fills its container instead of sitting in a small card. The ball is 0.6 to 0.9 of the height.
- Keyboard use, reduced motion, and any content on the card.

## Known differences from the original
- The reference shows crosses for eyes after a spin, and a trading card in a clear case.
