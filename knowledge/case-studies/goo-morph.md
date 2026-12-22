# Goo Morph

## Sources
- Primary: [Goo Morph](https://designbookmark.com/motion/goo-morph) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values, our own copy and photos.

## Mechanism
- Both words sit in the same place. Over 1.05s, with f eased by smoothstep, the new word gets `blur(8 / f - 8)` (at most 100px) and opacity `f ^ 0.4`; the old word gets the same with 1 - f.
- A colour matrix on the layer above multiplies alpha by 255 and subtracts 140, so only alpha over about 0.55 survives. The two blurs fuse into one shape with a hard edge.
- The matrix is on only while melting, so a word at rest keeps its smooth edges. It rests 1.6s.
- Type is 600 weight, -0.045em tracking, up to 64px.

## What Copia changed or added
- `index`: melt to a given word, so tabs or a scroll position can drive it.
- A press halfway melts back from where it is. The original ignored presses during a melt.
- It is a real button with a press of .97, and autoplay waits while it has keyboard focus.
- The box is as wide as the longest word, so it fits in a line of text. The filter works in sRGB, so any colour stays exact.

## Known differences from the original
- With reduced motion the words crossfade, without blur or threshold.
- The demo shows it at 1.9 times its size.
