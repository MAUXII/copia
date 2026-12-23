# Context Map

## Sources
- Primary: [context map by Flo](https://x.com/flohoeller/status/2113915401495351697), found through
  [bencho.dev](https://bencho.dev/finds/flohoeller-context-map). Only the video was used. The code is our own.

## Mechanism
- **Layout**: the list is cut where its weight halves, always across the longer side, again and again. The order never
  changes, so a block keeps its neighbours while it grows. A treemap sorted by size would shuffle them.
- **Used and free**: the used part takes its share of the whole box, and the free part is one hatched block. On a tall
  box the free part goes below instead of to the right.
- **Motion**: every block has its own spring (260, 32) for place and size. Labels fade at the right edge, and vanish
  when a block is too small for them.
- **Card**: it opens once the pointer rests for 300 ms, follows it with a stiff spring, stays inside the map, and dims the other blocks to half.

## What Copia changed or added
- Open a block with a press to see what is inside, and drop it from the window.
- A Compact button once the window is nearly full.
- Blocks are buttons with their share in the label, so the map works with a keyboard and a screen reader.

## Known differences from the original
- No menu to pick another agent. The title takes any element, so a menu can go there.
