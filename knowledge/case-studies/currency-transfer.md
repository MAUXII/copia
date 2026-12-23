# Currency Transfer

## Sources
- Primary: [Currency Transfer](https://kokonutui.com/docs/cards/currency-transfer) by Kokonut UI (MIT, code adapted; see `licenses/kokonutui.md`)
- Demo portrait: Notionists by Zoish (CC0), drawn by DiceBear

## Mechanism
- One number, steps done, drives the card. It starts at 1, moves every 1100 ms and waits on the last step until the status is `completed`.
- Each digit is a 0-9 strip in a one-line window, moved by 10% per digit in 550 ms with `cubic-bezier(0.23, 1, 0.32, 1)`. Columns are keyed from the right and start 30 ms apart, right-most first.
- The two currency symbols share a grid cell and crossfade in 200 ms with a 3 px blur.
- When a step finishes, the rail scales down to the next in 350 ms with `cubic-bezier(0.77, 0, 0.175, 1)`. The next spinner fades in 250 ms later and turns every 750 ms.
- The tick draws by dash offset in 300 ms. Changed words are keyed, so they blur in over 200 ms. Pill labels share a cell, so the pill keeps its width.

## What Copia changed or added
- Click the rate to read it the other way round (1 USD = 0.92 EUR, 1 EUR = 1.0870 USD).
- `accentColor`, `accentTextColor`, `successColor` and `errorColor`; left out, the original's light and dark pairs stay.
- Accounts are required, and `rate` is worked out from them when left out. The footer shows only what it is given.
- Fixed: amounts always had two decimals, wrong for currencies such as JPY; screen readers heard "Converted" when that step had only started.

## Known differences from the original
- The original fetched a face from DiceBear using the recipient's name. Here the picture is the `avatar` of the account, so no name leaves the page.

## Visual redesign
- The amount is 48 px. The four-step list became one live line whose text rolls on a 420 / 32 spring, over a track of four segments that fill on 260 / 24 and swell for a moment when done.
- On arrival the spinner becomes the tick and travels to the recipient's picture (170 / 20, a shared layout id), and the swell runs back along the track 60 ms per segment.
- On failure the cross and Retry pop in on 520 / 16, and the amount rolls back to the sending currency, because the money was refunded. The original kept the converted amount.
- The narrower currency symbol closes to its own width, so the amount always starts at the left edge.
- Now optional: `showSteps` brings back the original list, `showBadge` the status pill. The footer appears only with `txnId` or `timestamp`.
