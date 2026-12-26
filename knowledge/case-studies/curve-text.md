# Curve Text

## Sources
- Primary: [effect 059](https://madewithgsap.com/effects/effect059) of Made With GSAP. Only the public clip was used, never the paid code.

## Mechanism
- An SVG `textPath` on a sine wave. The scroll moves `startOffset` from the right end of the path to minus the length of the text.
- The wave also walks: its phase turns by 2.2 half turns over the whole scroll, so letters do not repeat the same way.
- The speed of the scroll makes the wave up to 60% higher. It falls back slowly.

## What Copia changed or added
- The swell and the walking wave are ours.
- A plain copy of the text is there for screen readers.
- Works in the page or in any scroller. No GSAP.

## Known differences from the original
- The font is the font of your page.
