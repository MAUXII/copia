# Source Map

## Sources
- Primary: [Source map component, where each field came from](https://x.com/flohoeller/status/2128439382818345045) by Flo. The DesignBookmark page links no code, so it was rebuilt from the clip.
- Also studied: [its page on DesignBookmark](https://designbookmark.com/inspirations/interface/source-map-component-flohoeller).

## Mechanism
- The gap between the panels is about 9% of the whole. A thread leaves the message panel at the height of its words, not at the words themselves, and lands at the middle of its field: one cubic curve, level at both ends, with a small ring on each end.
- When the words wrap over two lines the thread leaves from the middle of both.
- Reading, about every 650 ms: the words get their colour, the thread draws across in 0.42 s, then its rings pop in, the field's name takes the colour and the value sharpens out of a 5px blur over its placeholder.
- Pointing at a field fades everything else to a quarter, thickens the thread and lights its row.

Threads that would leave within 9px of each other are spread to 9px apart, in the order they land.

## What Copia changed or added
- The state comes from the data: a field without a value is still being read, `null` is not in the message. Fill values as a model returns them and each one plays its own thread.
- Point at the words as well as at the field, in either direction.
- A press pins the pair, for touch and keyboard. Escape or a second press lets go.
- On narrow screens the panels stack and the colours alone join the pairs.

## Known differences from the original
- No headers, types, pager or play button: the piece is only the message, the threads and the fields.
- One soft panel per side instead of a panel inside a white card.
- The demo reads faster than the clip, a field every 430 ms.
