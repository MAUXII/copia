# Tape Rack

## Sources
- Primary: [picking a tape by Louis](https://x.com/louis_bcqt/status/2103456252298953188), found through
  [bencho.dev](https://bencho.dev/finds/louis-tape-rack). Only the video was used. The code is our own.

## Mechanism
- **View**: a parallel camera, 34 degrees from the side and 23 from above, read from the slopes in the video. Every
  tape has the same size, so one world unit is always the same number of pixels.
- **Row**: one number says where you are. Each tape works out its distance to it, wraps round the ends and rises when
  the distance gets small. The ones in front step 0.55 of a gap forward, so the raised label shows.
- **Labels**: a canvas per tape with paper, print, window and screws. The two reels are small discs on top.
- **Fading into the page**: the fog has the colour of the page, read from the theme.

## What Copia changed or added
- The player works. A pressed tape rises out of the row, turns to face you and lands in the bay: a parallel camera
  makes the bay's place on the page a place in the scene. Its reels turn, it pauses and it goes back.
- Drag along the row, flick it, use the arrow keys, or press any tape you can see.
- Six printed label designs, or your own picture.

## Known differences from the original
- Made-up records with free photos instead of real ones. No sound: `onPlay` tells you when to play yours.
- The thin frame round the whole screen is left out, so the row fills the stage.
