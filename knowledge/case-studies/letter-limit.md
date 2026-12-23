# Letter Limit

## Sources
- Primary: [Letter limit](https://designbookmark.com/motion/letter-limit) by DesignBookmark. Rebuilt from the free preview video only. The original's code is a paid product and was not used or looked at.

## Mechanism
- A real `textarea`. A hidden twin with the same text and box tells where each letter past the limit would have stood.
- That letter becomes its own element there, in red. It hops up at 105 to 150 px/s, drifts a little and falls at 1500 px/s².
- Letters are discs the size of their ink (from `measureText`). Each step moves them, then pushes overlapping pairs apart five times and rubs, at about 180 steps a second. They heap up instead of standing in one column.
- On the ground they roll with their way. Slim ones, such as l and t, turn until they lie down. After 160 ms on the pile the red cools to grey.
- The counter is a ring and a number: grey, amber from 10 left, red at 0. The box dips and the number shrinks a little under each letter that leaves.
- Deleting sends one letter from the top of the pile up into the box for each freed place (0.34 s, 30 ms apart).
- The loop stops when the pile is still.

## What Copia changed or added
- The pile is a button: press it and as many letters as fit fly back to the end of the text, in the order they fell. Without room the pile only jumps.
- `keepFallen` leaves the pile alone when text is deleted.
- Works for paste (everything past the limit rains out), for typing in the middle, for composed input, and counts an emoji as one.
- Typing at the end of a full box never touches the text, so the browser's undo survives there.
- Reduced motion puts letters on the pile without the fall. The limit is announced to screen readers.
- `type`, `erase` and `putBack` on a ref.

## Known differences from the original
- The original's letters land in a narrow, overlapping stack. Ours spread into a heap.
- At most 80 letters are drawn; more are kept and counted.
- After typing in the middle of a full box, undo cannot step back over the cut.
