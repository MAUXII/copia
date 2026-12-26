# Link Card

## Sources
- Started from: [post](https://x.com/pmalay694/status/2132884757394718768) by Malay, found on Bencho. Only the clip was used.

## Mechanism
- One box holds five states. A `ResizeObserver` reads the size of what is inside, and the box follows on a spring (340 / 32). The content fades with 6 px of blur.
- The field has clear letters. A line under it shows the same text with a dark domain and a grey path.
- The waiting text is a gradient, three times as wide, that moves through the letters.
- A pull of more than 72 px turns the pill red. A shorter one goes home.

## What Copia changed or added
- `load` is your own function, and a slow answer for an old link is ignored.
- A pasted link opens at once. A wrong one shakes and says so.
- Undo brings the whole card back without a new request. Delete works on the pill.

## Known differences from the original
- The favicon falls back to the first letter of the site.
