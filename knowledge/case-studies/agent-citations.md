# Agent Citations

## Sources
- Primary: [Citations in an answer by stoic](https://x.com/stoicdesignn/status/2123466163103650004), found through
  [bencho.dev](https://bencho.dev/finds/stoic-agent-citations). Only the video was used. The code is our own.

## Mechanism
- **Writing**: one head walks over the words, `speed` words a second. Each word leaves its blur on its own once the head has passed.
- **Light over a sentence**: the words are transparent and show a gradient background (`background-clip: text`). A gradient 2.5 times as wide as the text holds the quiet tone, the accent and the full tone, so moving `background-position` runs the accent along the lines.
- **Card**: it opens over the chip, or under it when there is no room, and is clamped to the sides of the text. Blur, 8 px and a spring bring it in.
- **Quote**: the part that backs the sentence is marked inside the longer passage.

## What Copia changed or added
- A press keeps the card open, a second press or Escape closes it.
- One chip can hold several sources, with arrows and arrow keys to go through them.
- The list of sources under the answer opens, and pointing at a source lights every sentence it backs.
- Keyboard focus opens the card, and with reduced motion the answer is there at once.

## Known differences from the original
- Letters or icons stand in for the logos of the sources.
