# Synced Transcript

## Sources
- Primary: [Synced Transcript](https://kokonutui.com/docs/media/synced-transcript) by Kokonut UI (MIT, code adapted; see `licenses/kokonutui.md`)

## Mechanism
- Each segment's time is shared out over its words by length plus one, so long words last longer.
- One highlight sits behind the text. On the same line it slides to the next word in 140 ms with `cubic-bezier(0.23, 1, 0.32, 1)`; on a new line it jumps. Words change colour in 150 ms.
- A new line scrolls to a third of the way down the box. Paragraphs already spoken or still to come get a constant, so only the current one renders again.
- A wheel or a touch stops the following. Once the word is out of view, Back to now rises 8 px in 200 ms, with an arrow that points to it.
- Clicking a word, a timestamp or the bar seeks and follows again. The bar takes arrows (5 s), Home, End and Space.

## What Copia changed or added
- `src`: a real recording plays, and its own clock drives the words. Speed, seeking, media keys and blocked playback are handled. The original only simulated playback.
- `play()`, `pause()` and `seek()` on the ref, and four colour props. The segments are required.
- Restyled on one `bg-muted` surface with 19 px type. The speed button moved next to the bar and the speaker initials are gone.
- Fixed: seeking within the same line after scrolling away left the word out of view; Space at the end did not restart; dragging the scrollbar or using scroll keys fought the following; the highlight stayed behind when the text reflowed and was cut short at the end of a line; `onTimeChange` ran again on every render of the parent.

## Known differences from the original
- The list is 196 px tall instead of 288, and the card 380 px wide instead of 448.
- Word times are still estimated from their length, so a real recording can drift by a word inside a long segment. Shorter segments fix it.
