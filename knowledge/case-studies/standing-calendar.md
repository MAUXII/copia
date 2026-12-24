# Standing Calendar

## Sources
- Primary: [standing calendar by Marcelo Design X](https://x.com/MarceloDesignX/status/2110741031285109012), found
  through [bencho.dev](https://bencho.dev/finds/MarceloDesignX-standing-calendar). Only the video was used. The code is
  our own.

## Mechanism
- **One canvas**: 366 boxes in a parallel view, drawn from the back to the front. The flat calendar is the same scene
  seen from straight above, so standing up only turns the camera: 26 degrees round and down to 28.
- **Growing**: each day has a spring for its place and its height. Days further right start up to 0.4 s later.
- **Heights**: `value^2.2`, so quiet days stay low and the big nights stand out.
- **Fit**: the corners of the ground are projected every frame, and the scale follows them. Nothing is ever cut off.

## What Copia changed or added
- A third view: every day walks to a new place, from the biggest to the smallest.
- The legend is a filter. Press a level and the others sink into the ground, and the total counts only what stands.
- Point at a day or walk with the arrow keys to read it. On phones the flat year breaks into two halves.
- No card around it: it fills the stage.

## Known differences from the original
- The original only switches between two views and has no way to point at a day.
