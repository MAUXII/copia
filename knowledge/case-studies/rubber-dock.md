# Rubber Dock

## Sources
- Primary: [Rubber Dock](https://designbookmark.com/motion/rubber-dock) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values, our own copy and artwork.

## Mechanism
- The pill has two edges on separate springs. The edge facing the move is stiff (640 / 38), the other lags (150 / 16), and the gap between them is the stretch. While dragging they run on 1100 / 56 and 320 / 26.
- A longer pill gets thinner: height = 56 / sqrt(width / 56), kept between 66% and 110%.
- Two sets of icons lie on top of each other. The second, in the inverse colour, is cut with `clip-path` to the pill, so icons change colour exactly at its edge.
- Past the first or last tab the drag is damped toward 46px, and the whole dock leans with 35% of it (300 / 18).
- Opening: width on 340 / 21 and height on 230 / 21, so the width lands first and the height overshoots after. Closing: 302 / 20 and 420 / 30. Changing tab while open refits the height on 260 / 20. A fast height change thins the width by up to 4%.
- Panel parts slide 28px from the side of travel (14px up on opening) with a 5px blur, 45 ms apart after 70 ms.
- Icons pop on 520 / 16. On load a single 68px button grows into the dock after 350 ms (220 / 15).

## What Copia changed or added
- `badge` on a tab: a count that changes colour together with its icon as the pill passes.
- Any number of tabs, with a controlled or uncontrolled tab and card.
- The card follows its panel when the content or the window changes size, and its content narrows with it on small screens instead of being cut off.
- Hidden panels cannot be reached by keyboard. Tab goes from the tabs into the open panel, Escape closes from anywhere and returns the focus. Home and End work.
- Arrow keys only act while a tab has the focus, not on the whole page.

## Known differences from the original
- The dock is a normal element, so it grows from wherever the layout holds it: both ways when centred, upwards when pinned to the bottom.
- Pressing an arrow key at either end no longer pops the icon.
- With reduced motion it jumps between states; the original only removes the overshoot.
- Surfaces use the theme's muted colour instead of the original's card greys.
