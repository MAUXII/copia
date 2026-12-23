# Seat Map

## Sources
- Primary: [Seat Map](https://kokonutui.com/docs/inputs/seat-map) by Kokonut UI. MIT; the code is adapted, not rebuilt (`licenses/kokonutui.md`).

## Mechanism
- The fieldset captures the pointer, not the seat, and finds the seat with `elementFromPoint`, so a drag survives crossing gaps. The first seat sets the row and whether the drag adds or removes.
- Every move repaints from the booking as it was at the start, so dragging back undoes.
- A free seat is stranded when it touches the booking and both sides are blocked by the booking, a sold seat or an aisle.
- Chips enter from 8 px above with 2 px of blur in 220 ms, `cubic-bezier(0.23, 1, 0.32, 1)`, and leave in 120 ms.
- One tab stop for the whole map; arrows move between seats.

## What Copia changed or added
- `quickPick`: buttons for 2 to 5 seats together. It scans every run of free seats inside a block, scores 1000 per stranded neighbour plus the distance to the middle of the room, and takes the lowest.
- `selectedColor`, `selectedTextColor` and `warningColor`, and a `pick` handle.
- Fix: a fast drag past the limit added nothing. It now fills up to the limit from where the drag began.
- Fix: starting a page scroll on a seat with a finger left it picked.
- Fix: the "left" count was wrong with unknown or repeated sold ids, and a sold seat could be in the booking.
- Fix: a lone seat across an aisle from the booking was reported as stranded by it.
- Fix: `onChange` fired on every pointer move, and a second finger could take over a drag.
- Fix: removing a chip dropped keyboard focus on the page. It goes to the seat now.

## Known differences from the original
- The limit notice shows over the stranded notice for its two seconds. In the original the stranded notice hid it.
- The show, tiers and sold seats are props without defaults; the demo has its own title.

## Visual redesign
- One soft surface and 28 px seats. Free is the foreground at 9%, sold at 4%, yours solid. The screen is a thin arc with a faint glow.
- A picked seat fills from its middle on a 520 / 22 spring and pushes the seats beside it, which return on 520 / 16. Seats that change together start 55 ms apart, in the order of the drag.
- The line under the title carries the notices: it rolls to "Seat 7 would be left alone" and back.
- One pill. Its count and price sit on digit drums, 45 ms apart per place.
- Now optional and off: `rowLabels`, `tierLabels`, `legend`, `chips`, `seatsLeft`, `screenLabel`, `hint`. The original shows them all, with striped sold seats and numbers that rise 2 px.
