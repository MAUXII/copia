# Dot Field Image

## Sources
- Primary: [Image Generation, Dot Field Loader by Yogi Suria](https://uimaxx.ing/#image-gen-loader).
  All rights reserved, so we only filmed the public demo. The shader is our own.

## Mechanism
- **Dots** sit on staggered rows (`gap * 0.866` apart). Everything is measured at the middle of a dot, so
  each dot has one colour.
- **Waves**: the distance from a drifting middle, bent by noise, minus how far the wave has come. Two run
  half a cycle apart, each from a new place.
- **Colour across a wave** goes warm, bright, cool. The profile is `exp(-(d / w)^4)`: its flat top makes the
  colours touch. Three separate bells left dark gaps between them.
- **The picture** follows a last wave from the middle. Its dots grow until they close up, then sharpen.

## What Copia changed or added
- A light theme: the crest takes the theme's text colour.
- The field bulges under the pointer. The push is zero right at the pointer, otherwise the field tears.
- Edge colours, gap and speed as props, and a plain `<img>` at the end.

## Known differences from the original
- The reference shows hints of the picture before it is done. Ours waits for the last wave.
