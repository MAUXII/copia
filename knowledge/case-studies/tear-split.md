# Tear Split

## Sources
- Primary: [Tear to split](https://designbookmark.com/motion/tear-split) by DesignBookmark. Rebuilt from its free public preview video only. The original's code and prompts are a paid product; they were not used or seen.

## Mechanism
- Read from the clip at 20 fps: a 248px receipt, a perforation at mid height with a round notch at each end, a tear that runs left to right in about .6s, then halves that rest about 22px apart, turned about 1° each way, the lower one a few px to the right.
- Both halves are full sheets with their own `clip-path: path()`, rebuilt as the tear moves. They share one ragged line (noise every 2.6px plus two slow waves), so they close without a gap. Behind the tip each edge also curls away: `((tip - x) / width)^1.35 * 8px`.
- A second, slightly darker sheet under each half sticks out up to 2px past the torn part: the fibres of the paper.
- Pull: 76px tears it through. Progress holds at each of 13 holes and slips to the next; the paper follows on 900 / 46. Let go past 62% and it finishes, before that it heals (300 / 30).
- Once through, the halves spring apart (260 / 20) while turning about the point where the tear ended. The half in your hand keeps following it, with a soft limit at 60px.
- The two pictures leave the corner (190 / 21): one slides along the top line, the other drops across the tear to the lower half. The lines of print roll with blur (280 / 27), 45 to 200ms apart.
- Joining runs backwards: the halves meet (420 / 36), then the seam closes from right to left in half a second.
- Small scraps fall from the tip, one or two for each 4.5% of tear.

## What Copia changed or added
- Uneven splits: `share` gives the first person any part. Amounts are counted in the currency's smallest unit, so both halves always add up to the total.
- The pictures travel to their halves. In the clip they are swapped in place.
- Bringing a torn half back to the other one joins them, as well as a tap.
- Controlled or uncontrolled, any currency and locale, Enter and Space, a spoken result, and a plain swap with reduced motion.

## How it differs from Copia's other paper pieces
- `tear-button` swings a small stub off a button, `parallax-ticket` tilts a ticket and `receipt-printer` prints in 3D. Here the whole object is torn in two, both halves stay, and the tear is the calculation. It can also be undone.

## Known differences from the original
- Springs and distances are fitted by eye.
- The paper stays paper in the dark theme, like Copia's other receipts; `paperColor` and `inkColor` change it.
