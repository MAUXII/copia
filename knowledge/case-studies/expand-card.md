# Expand Card

## Sources
- Primary: [Expand card](https://designbookmark.com/motion/expand-card) by DesignBookmark (one HTML file, own spring loop)

## Mechanism
- Rows are 72 px tall with an 8 px gap, absolutely placed and centered in the list.
- The chosen row rides to the top (300 / 26) while its height grows (240 / 21) to `176 + details + 16`.
- Inside it, the 48 px thumbnail grows to full width and 104 px tall, and its corner radius goes from 12 to 16. The title moves from x 72, y 16 to x 16, y 128, and the price drops with it.
- The details fade in and rise 10 px, starting 160 ms after the row begins to open.
- The other rows fade (300 / 30), shrink to 0.94 and slide 24 px away from the opened one.

## What Copia changed or added
- Items are data: `title`, `subtitle`, `value`, `image` (a URL) or `art` (any CSS background), `description`, `chips` and `action`.
- Keyboard: Enter or Space opens a row and Escape folds it. Hidden rows leave the tab order.
- `open` / `onOpenChange` to control the open row; `placeholderColor` for a row with neither image nor art.
- The list and open heights are measured from the content with a ResizeObserver, not fixed at 280 px.

## Known differences from the original
- Each part has its own Motion spring with the same numbers, instead of one shared progress value.
