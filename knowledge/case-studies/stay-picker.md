# Stay Picker

## Sources
- Primary: [Stay Picker](https://kokonutui.com/docs/inputs/stay-picker) by Kokonut UI. MIT; the code is adapted, not rebuilt. See `licenses/kokonutui.md`.

## Mechanism
- The stay is one bar per week row (44 px in a 52 px row) cut with `clip-path: inset(... round 22px)`, so it grows without layout. Only the true ends are round. It follows on a 0.35 s spring with no bounce.
- Press and drag, or press twice. The day is found with `elementFromPoint`, so a captured pointer still works.
- A stay stops at the first sold-out night, which you can still check out on, and is stretched to the minimum.
- Reserving runs a green copy of the bar from check-in to check-out: 70 ms per day, between 0.32 and 0.7 s, shared over the rows with one cubic ease-out. The last day turns green when the fill arrives, then the check draws in 0.25 s.
- Half a second later the month folds away (the card's height follows on the same spring) and leaves the booking, with the stay as a short bar between its dates.

## What Copia changed or added
- `maxNights`: a longer drag stops at the limit and says so.
- Colours as props for the selection, the booking and the hints. Unset, the original light and dark pairs apply.
- Fix: turning the month back after going forward sent the old month out the wrong way.
- Fix: a second pointer moved the end of the stay during a drag, and a drag could pick a day in another picker on the page.
- Fix: the hint said "a night" even when it added several, and one night read "1 nights".
- Fix: a stay of free nights could not be reserved.

## Known differences from the original
- Restyled surface: one soft tone, no border or divider. The hint line moved over the total, which saves a row; before a stay is picked the total reads "From" and the lowest price instead of a dash. Some hints are shorter to fit.
- `month` and `getNight` are required; the sample prices live in the demo.
