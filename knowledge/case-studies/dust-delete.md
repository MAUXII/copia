# Dust Delete

## Sources
- Primary: [Dust delete](https://designbookmark.com/motion/dust-delete) by DesignBookmark. Rebuilt from its free public preview video only. The original's code and prompts are a paid product; they were not used or seen.

## Mechanism
- Read from the clip: the right edge crumbles first and the edge crosses the card in about 0.6 s. Grains lift, drift apart and blow left, gone after about 1.7 s. Undo plays the same flight backwards in about 1.1 s.
- The picture: on Delete the card's own elements are painted to a canvas where the browser put them: fills, linear gradients, round corners, borders, images, and each word at its measured place in its own font.
- The dust: one WebGL point per grain (1.5 px, about 17,000 for a 352 px card). Each grain carries its own bit of that picture, so before it leaves the card looks untouched. The clip turns to blocks at that moment.
- A grain's place is a pure function of time and its number. It waits for the edge (0.62 s sweep, up to 0.14 s of raggedness), then `16s + 104s² + 26s³` px along the wind, up to 30 px/s of lift, eddies shared with its neighbours, and a random share of its own. It fades over 1.2 s.
- So there is one playhead. Delete runs it forwards, Undo backwards at 1.55x, and the speed eases across zero, so the wind turns round from wherever the dust is.
- About one grain in six is tinted towards the text colour. Without that, a pale card on a white page would vanish.
- The canvas and its GPU context exist only while the dust flies.

## What Copia changed or added
- Works on any children, not only a message.
- A thin ring round the Undo button runs out with the time left. The clock waits while the pointer or keyboard focus is on it, and `onDelete` fires when it runs out.
- Delete and Undo can be pressed at any moment. The focus follows the button that replaces the one you pressed.
- Switching the theme in mid-air changes the colour of the dust.
- Reduced motion and browsers without WebGL 2 get a short fade.

## Known differences from the original
- Speeds are fitted by eye.
- The painter does not draw shadows, inline SVG, radial gradients, pseudo-elements or text cut with an ellipsis. An image without CORS leaves only its background.
