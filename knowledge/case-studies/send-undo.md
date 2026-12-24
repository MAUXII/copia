# Send Undo

## Sources
- Primary: [send and undo by Dharmeesh Rathod](https://x.com/Dharmeesh_dev/status/2119495164653932555), found through
  [bencho.dev](https://bencho.dev/finds/dharmeesh_dev-send-undo). Only the video was used. The code is our own.

## Mechanism
- **Pill**: the width goes from 4.86 to 19.6 em with a spring (420, 30). The words inside always have the full width
  and are only uncovered, so nothing in them moves.
- **Swap**: arrow and words trade places through a 5 px blur, the leaving one in 120 ms and the new one 120 ms later.
- **Clock**: a ring that empties over five seconds, driven by a frame loop so that it can wait.
- **End**: the pill closes, turns green and draws a check, and 1.5 s later it is the arrow again.

## What Copia changed or added
- The message itself: a draft you can type in. It lifts off and turns blue when sent, drops back when undone, and
  flies away when delivered.
- The clock waits while the pointer rests on Undo, and the line below counts the seconds.
- Enter sends, Escape and Ctrl+Z take it back, and the focus goes along. `onDeliver` only fires when time is over, so
  the undo is a real one. An empty message shakes.

## Known differences from the original
- On dark pages the button is white with dark words. The original only shows the light page.
