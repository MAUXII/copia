# Stream Text

## Sources
- Primary: [Streaming text by Kubai](https://x.com/Kubai087/status/2132276886772269225), found through
  [bencho.dev](https://bencho.dev/finds/kubai087-stream-text). Only the video was used. The code is our own.

## Mechanism
- **One head, many letters**: a playhead moves at `speed` letters per second. How far a letter is behind it says
  how settled it is. Letters more than `tail` behind are left alone, so a long reply stays cheap.
- **Soft edge**: opacity on a smooth step, and a colour that runs from the front colour to the near one and then to
  the text colour.
- **Decode**: the real letter keeps its box but is transparent, and a stand-in is drawn over it in `::after`. It
  changes every 55 ms.
- **Pixels**: the letter is drawn very small on a canvas and scaled back up without smoothing. The pixel shrinks
  from 0.21 to 0.07 of the text size, and each letter sheds two specks.
- **Blur and rise**: by time instead of distance. 420 ms, 0.28 em of blur, or a 0.55 em rise.

## What Copia changed or added
- `text` may keep growing while it is written, as a real stream does. A text that does not start with the old one
  starts over.
- Words are kept whole from the first frame, so a word never jumps to the next line half written.
- `skip` shows everything at once, and so does reduced motion. Screen readers get the plain text.

## Known differences from the original
- No chat around it: only the text. The "Thinking" line and the composer are left to the page.
