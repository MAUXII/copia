# Range Slider

## Sources
- Primary: [Range Slider](https://designbookmark.com/motion/range-slider) by DesignBookmark. We read its published HTML, CSS and JS and rebuilt it in React with the same springs.

## Mechanism
- Each thumb follows its value on a spring (stiffness 260, damping 24). The bar, the bubbles and the numbers all read the spring, not the value, so the price counts as the thumb glides.
- A bubble rides 40 px above each thumb. It turns by -0.02 degrees per px/s of the thumb's speed, up to 12 degrees, around its bottom centre.
- When the two bubbles have less than 8 px between them, a merge spring (300 / 26) goes from 0 to 1. The two bubbles slide to the middle, fade out and shrink to 0.8, while a third one with the full range fades in and grows from 0.8.
- The thumbs (28 px) always keep 34 px between their centres, turned into a value from the track's width.

## What Copia changed or added
- Drag the bar between the thumbs and the whole range moves, keeping its width (`dragRange`).
- A press on the bare track brings the nearest thumb.
- Keyboard: arrows move one step, Page Up and Page Down ten, Home and End go to the limits. Each thumb's `aria-valuemin` and `aria-valuemax` follow the other thumb.
- `min`, `max`, `step`, `format`, controlled or uncontrolled value, a commit callback, and colours as props.

## Known differences from the original
- Bubbles stop at the card's edge. In the original a wide bubble hangs over the side at the end of the track.
- A thumb is held where you took it; the original jumps its centre to the pointer.
- Values snap to `step` while dragging. The original moves freely and rounds only the text to 10.
- An arrow key moves 10, one step, where the original moves 20.
- The card uses Copia's surface: 28 px corners, a 17 px title and the theme's own colours.
- With reduced motion everything jumps to its place, without tilt.
