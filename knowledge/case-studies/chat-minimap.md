# Chat Minimap

## Sources
- Primary: [post](https://x.com/raunofreiberg/status/2031794945896378820) by Rauno Freiberg. No code was found, so this is rebuilt from the clip.
- Found on: [Detail](https://detail.design/detail/chat-minimap)

## Mechanism
- At the edge the conversation gets a blur, and a copy of each question starts exactly where the question stands.
- The copies travel to a list at the bottom on one spring (330 / 32).
- On a press the conversation jumps while it is blurred. The copies are measured again and travel to their new places.

## What Copia changed or added
- A tick for each question at the edge, with a longer one for the part you read.
- Opens on touch and with the keyboard. Escape closes it.
- Long lists get tighter, so they always fit.

## Known differences from the original
- The original has no marks at the edge.
