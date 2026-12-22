# Jelly Slider

## Sources
- Primary: [Jelly Slider](https://designbookmark.com/motion/jelly-slider) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values, our own copy and artwork.

## Mechanism
- Thumb and value drop share one goo layer: blur 8, then alpha * 22 - 10, then the source composited atop. The thumb is drawn at 28px to read as 24, since the filter trims its edge.
- The thumb follows the pointer on 900 / 50 and stretches with speed / 2400, up to 40%, keeping its area.
- The 36px drop hides in the thumb at half size. On press it rises 38px and grows (420 / 22). It chases the thumb on 260 / 18, and that lag turns it by up to 28 degrees.
- Past either end the pull is damped toward 18px; on release the thumb snaps back on 300 / 14. Keyboard moves glide on 420 / 34.
- The thumb's centre runs from 12px to width - 12px, the same inset as the scale, so every mark sits under its value. Marks light up as the thumb passes.

## What Copia changed or added
- `min`, `max`, `step` and `formatValue`, shared by the drop, the scale and `aria-valuetext`.
- Controlled or uncontrolled value. An outside change glides there.
- After a keyboard move, dragging with the mouse no longer leaves the drop stuck up.
- Vertical touch scrolling still works when it starts on the slider, and dragging stays exact under a CSS scale.

## Known differences from the original
- Resting marks use the theme's foreground at 50% rather than the original's fixed grey.
- `aria-valuenow` is the chosen value, not the one the thumb is passing.
