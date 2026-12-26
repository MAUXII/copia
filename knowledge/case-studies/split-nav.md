# Split Nav

## Sources
- Primary: [post](https://x.com/SwamiMalode/status/2094065656648134690) by Swami Malode. No code was found, so this is rebuilt from the clip.
- Found on: [Bencho](https://bencho.dev/finds/swami-moving-pill)

## Mechanism
- The items are one bar with no space between them. Next to the open item the margin grows to 8 px, and the corners on that side go from 0 to 12 px.
- One spring moves margins, corners and padding together (420 / 30). The colour fades in 0.22 s.
- Neighbours share one pixel while they are joined, so no hairline shows.

## What Copia changed or added
- A thin crack opens around the item under the pointer.
- Arrow keys move between items. Items can be links.
- Colour, text colour and gap are props. Light and dark.

## Known differences from the original
- The original shows the bar only on black. Its font and icons are not copied.
