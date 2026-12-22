# Loading Success

## Sources
- Primary: [Loading Success](https://designbookmark.com/motion/loading-success) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values, our own copy and artwork.

## Mechanism
- The pill's width springs (300 / 22) between 168, 56 and 140px at a height of 56px.
- The label drops 14px as it fades (400 / 30). The spinner grows from 0.6 (300 / 28) and turns 1.4 times a second: a conic gradient cut into a ring by a radial mask.
- Done: the fill turns green (200 / 30), the text rises 12px (220 / 20) and after 150ms the check draws itself (120 / 20, a 22-unit dash).
- It loads for 1.6s and holds the result for 2s. Coming back, the label waits 120ms.

## What Copia changed or added
- `action` can be async. The spinner stays until it answers, and at least `minDuration`.
- Failure: return `false` or reject, and it opens red with a cross, shakes (520 / 16) and says "Try again". Press to retry straight away.
- The pills grow for longer texts, and the button keeps its full width in the layout so nothing around it moves.
- The state is announced, and a round line cap no longer shows before the check draws.
- With reduced motion the shapes change at once and the spinner turns slowly.

## Known differences from the original
- It presses in slightly (scale .97).
- The demo runs a faster loop (700ms loading, 1s done). Once you press it, the normal times apply and every second press fails, to show the retry.
