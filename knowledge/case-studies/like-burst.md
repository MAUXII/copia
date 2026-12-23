# Like Burst

## Sources
- Primary: [Like Burst](https://designbookmark.com/motion/like-burst) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values, our own copy and artwork.

## Mechanism
- Like: the heart jumps to 0.6 of its size with a velocity of 9 and settles on 520 / 13. Its width is scale * (2 - scale), so it is wide while flat. Unlike: 0.85 and 3.
- The fill fades on 300 / 26, and the outline turns red halfway.
- Eight dots leave from 10px and stop at 32 or 38px, alternating, over 0.55 s with a cubic ease-out, while they shrink to 30% and fade.
- The number is a column of two 22px lines on 260 / 20: the larger one below, so going up rolls up.

## What Copia changed or added
- The number rolls to any new `count`, up or down, so likes from other people show as they come in.
- Controlled or uncontrolled state, and `formatCount`.
- The number is part of the button's name for screen readers. With reduced motion only the colour and the number change.

## Known differences from the original
- The original likes and unlikes itself when nobody does. Here only the demo does that.
- Surfaces use the theme's muted colour instead of the original's card greys.
