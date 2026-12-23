# Genie Save

## Sources
- Primary: [Genie save](https://designbookmark.com/motion/genie-save) by DesignBookmark. The original's code is a paid product and was not used or seen: this was rebuilt from the free public preview video, measured frame by frame.

## Mechanism
- A `<img>` shows at rest. The moment it moves, a canvas takes over and draws the photo one screen pixel row at a time. For each row it solves which row of the photo lands there and how wide the funnel is at that height, so the picture inside bends with the outline.
- The funnel stands still and the photo runs through it. Its narrowing is `smoothstep(y)^3.3`, from the full 264px at the top of the photo to 48px, the button's own width, at the middle of the button. Measured on the video: 6px lost at 156px, 25px at 192px, 71px at 228px, 176px at 276px.
- Two beats on one playhead. In 0.32s (smoothstep) the lower edge is drawn in and drops 25px; then in 0.42s the photo slides down 1:1, with progress `t^1.45`.
- The way out plays the same path backwards in 0.44s, so it can turn round at any point.
- When the last row is in, the button shrinks to about .9 and springs back (480 / 14) and the check rolls in from below (420 / 32).
- Narrow rows read from halved copies of the photo, or the squeezed picture sparkles. The stair on the slopes is removed by cutting the rows with one smooth path (`destination-in`).

## What Copia changed or added
- `buttonOffset`: the button can sit off the middle and the whole funnel bends sideways to it, like a window going to its place in a dock.
- By hand: 70px of pull form the neck, more runs the photo down. The lower edge leans toward the hand. Past the neck the button takes the rest; before it the photo springs home (420 / 19) and flares a little.
- Works controlled or not, with the keyboard, and says pressed or not to screen readers. Reduced motion fades the photo.

## Known differences from the original
- Springs and curves are fitted by eye and by measuring frames. The video does not show the pull by hand, so its feel is ours.
- Our own photo, and the theme's muted surface for the button.
