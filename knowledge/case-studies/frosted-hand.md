# Frosted Hand

## Sources
- Primary: [post](https://x.com/nagasawa_item/status/2129172036773900725) by nagasawa, found on [DesignBookmark](https://designbookmark.com/inspirations/motion/hand-behind-frosted-glass-nagasawa-item). No code was used: rebuilt from the clip.

## Mechanism
- The hand is our own 3D shape: 24 tapered capsules melted together as a distance field. Four long bones, two pads, the back of the hand, three bones per finger, thumb, wrist and arm. Proportions were measured from the clip.
- The shader cuts the shape into 36 slices parallel to the glass, close together near it. Each slice becomes a mask whose edge is as soft as its distance (`0.034 + 0.4 z`), and gets fainter with depth. The darkest slice wins. No blur pass is needed, because a distance field already knows how far each pixel is from the edge.
- Touch is what crosses the glass at distance 0. Pressing pushes the hand 0.055 closer, so the contact grows by itself.
- At rest the palm hovers and only the fingertips touch, so the tone runs from black tips to a grey palm. A press lays down the row under the fingers, the thumb mound and the heel. The hollow of the palm stays lighter.
- The fingers find the glass: for each one the curl that brings the tip to the pane is searched in 14 steps.
- It walks. It stays put until the pointer is 0.95 units away, then the palm peels off, the hand flies over, and it lands: middle finger, ring, index, little finger, then palm and thumb.
- The soft hand is worked out on at most 420,000 pixels and scaled up. When nothing moves, nothing is drawn.
- Without WebGL2, or while its context is lost, the same bones are drawn once as blurred SVG strokes. When the context returns, the live hand does too.

## What Copia changed or added
- A print stays on the glass where the hand was and fades in 2.4 s. Pressing leaves a stronger one, sliding leaves none.
- Click, touch or Space presses. Arrow keys move the hand.
- Light and dark glass, any colour, and room for your own words on the front.

## Known differences from the original
- In the original the hand travels with the scroll of a whole page. Here it follows the pointer.
- The original looks filmed or fully modelled. Ours has no creases or nails, its fingers are smoother and more even, and the pressed palm is a simpler shape.
- In dark mode the pane is dim, with one lamp behind it. The original has only a bright page.
