# Word Pickup

## Sources
- Primary: [Feedback you can pick up by Alim Joldaspayev](https://x.com/alimdesigner_/status/2112076284172136933), found through
  [memorabl.es](https://memorabl.es/work/feedback-you-can-pick-up). Only the video was used. The code is our own.

## Mechanism
- **Marking**: every word is its own element. Pressing one and moving marks all words in between; the native text selection is off.
- **Picking up**: the marked words become tiles at the place where they stand. Each tile has its own spring (210 to 390 stiffness) after the same pointer, so they travel as a loose group.
- **Order**: tiles wrap at 16 em and keep their reading order while they fly.
- **Landing**: the quote is already in the composer, invisible, and each tile flies to the exact place of its word there. Then the words take over.
- **Trace**: a dotted line stays under words that were quoted.

## What Copia changed or added
- One reply can hold several quotes, up to `max`, and each can be removed.
- Pressing the marked words, or `Quote all`, does the same without a drag, so it works with a keyboard.
- Let go outside the composer and the tiles return to their words.

## Known differences from the original
- The original shows a design review tool; here it is a plain chat.
