# Heartbeat Fire

## Sources
- Primary: [calorie burn screen by Anuar D.](https://x.com/Anuar_DesignX/status/2120143554244686288), found through
  [bencho.dev](https://bencho.dev/finds/anuar-calorie-burn). Only the video was used. The code is our own.

## Mechanism
- **Flames**: one fragment shader. Three layers of noise give the outline (wide and slow, middle, narrow and fast), and
  stretched noise that climbs cuts it into tongues. White, orange and red are bands of the height at that point.
- **Pace**: heart rate becomes effort from 0 to 1. Effort sets the height, 15 to 38 % of the stage, and the speed.
- **Sparks**: three grids of points that rise at different speeds, each with its own glint.
- **Numbers**: a 5 by 7 dot font drawn as circles. The calories float on the flames with a delay of about 0.17 s, and the
  marks of the scale fade out as the number reaches them.

## What Copia changed or added
- The fire kicks on every heartbeat, a strong beat and a softer one, at the real rate. The heart beats with it.
- The flames flare under your finger, and with a mouse a little under the pointer.
- The left button marks a lap and answers with a flash of flame.
- Zones follow from `maxBpm`. Light theme, where the tips thin out instead of sinking into black.

## Known differences from the original
- No phone frame. The fire takes the width it gets.
