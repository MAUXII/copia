# View Picker

## Sources
- Started from: [post](https://x.com/kylethacker/status/2106909046880244165) by Kyle Thacker, found on Bencho. Only the clip was used.

## Mechanism
- A tile has two faces: a dashed seat and a solid card that scales from 0.88. The tick scales with it.
- The buttons in the bar enter and leave from 0.4 of their size with a blur of 4 px, and the bar closes up by layout.
- The bar grows to the left. The button that opens the panel never moves.

## What Copia changed or added
- Buttons in the bar can be dragged into another order.
- One view always stays. If you hide the open view, the next one opens.
- Escape and a press outside close the panel.

## Known differences from the original
- The original is part of a Mac app. Ours is a toolbar for the web.
