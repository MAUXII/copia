# Weight Wave

## Sources
- Primary: [Weight Wave](https://designbookmark.com/motion/weight-wave) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values, our own copy and artwork.

## Mechanism
- Each letter's weight is a spring (260 / 22) toward `300 + 520 * exp(-d * d)`, where `d` is its distance to the swell divided by 0.13 of the line.
- Opacity follows the weight, from 0.42 to 1.
- The swell chases the pointer on 150 / 22. With nobody pointing it sweeps from -0.06 to 1.06 and back in 4.6s on a cosine.
- Letters change width with their weight, so every centre is read first and all weights are written after: one layout per frame. Springs run in four substeps.

## What Copia changed or added
- Press the line and a ripple of weight leaves that point both ways at 0.95 lines a second, fading over 1.25 lines. `ref.ripple(at)` starts one from code.
- Leaving picks the sweep up where the swell is. The original started over from the left.
- It stops while off screen, and the full text is there for screen readers.
- With reduced motion the line is still, at its light weight and full opacity.

## Known differences from the original
- It listens to the line, not to the whole page.
- The site's Geist replaces Inter. Any variable font with a weight axis works; with a static one the letters only snap between the weights it has.
