# Pixel Reveal

## Sources
- Primary: [Image by Jakub Antalik](https://libraries.dev/image) (`img-fx`, MIT). We read its README and
  filmed its page. The shader and the states here are our own.

## Mechanism
- **Churn**: two noises bend a third. Where the result folds over (`1 - |2n - 1|`) blocks light up, and
  each one blinks in steps on its own clock.
- **Arrival**: every block has a turn made of 62% chance and 38% noise. On its turn it takes the picture's
  average colour, and a moment later sharpens into the real pixels.
- **Change**: the picture breaks up first, in 45% of the time, then its colours stay in the churning
  blocks until the next one arrives.
- When all is done a plain `<img>` takes over and drawing stops.

## What Copia changed or added
- `preview`: a rough early version tints the blocks, for models that stream partial pictures.
- Blocks wake under the pointer.
- A picture that cannot be read (no CORS) is still shown, without the effect.

## Known differences from the original
- One pattern instead of three, and no built-in pool of pictures or timer.
