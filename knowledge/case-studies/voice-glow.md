# Voice Glow

## Sources
- Primary: [Voice input by Jakub Antalik](https://x.com/Jakubantalik/status/2123457524070273426), found through
  [bencho.dev](https://bencho.dev/finds/jakubantalik-voice-input). Only the video was used. The code is our own.

## Mechanism
- **Dots**: a canvas with one column every `pitch` pixels. Listening is a hill in the middle, as high as the voice. Thinking is a wave that runs from left to right.
- **Edge of the hill**: three sines of different speeds make it uneven, so no two columns end at the same height.
- **Glow**: the same dots on a second canvas at a third of the size, blurred under the sharp one. This is much cheaper than a shadow for each dot.
- **Buttons**: two circles behind one blur and contrast filter, so one button pulls out of the other. The icons lie above the filter and stay sharp.
- **Voice**: the level rises fast (14 a second) and falls slowly (5 a second), as a meter does.

## What Copia changed or added
- `microphone` listens for real: the level comes from the audio of the browser and the sound never leaves the page.
- The hill leans towards the pointer.
- Stopping throws a third of the lit dots into the button in the corner.
- You can type in the same field, and the button then sends.

## Known differences from the original
- Speech is not turned into words. Pass them in with `transcript`.
