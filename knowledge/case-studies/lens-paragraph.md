# Lens Paragraph

## Sources
- Primary: [Lens Paragraph](https://designbookmark.com/motion/lens-paragraph) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring values and geometry, our own text.

## Mechanism
- Each word is a real inline-block span. The resting layout is read once; every frame works from it, so nothing feeds back.
- Scale of a word: `1 + 0.9 · open · exp(-(dx² + dy²))`, with dx divided by 58 px + 35% of the word's width and dy by 24 px (at 15 px text). Opacity goes from .42 to 1 with the same curve, 1.6 times faster.
- Each line is rebuilt from the scaled widths and slid so the spot under the lens stays under it (the dock trick). The slide is eased by 12% per frame.
- Lines part by 80% of how much their biggest word grew. The block stays centred.
- The lens is critically damped: x 46 / 13.6, y 40 / 12.6, opening 36 / 12. It glides and never snaps.
- Idle, it reads along: across a line in 80% of the time with an eased start and stop, then it half closes (.25) while it drops to the next one.

## What Copia changed or added
- `word` holds the lens on any word, for example the one being spoken.
- The browser breaks the lines instead of canvas measuring, so any font, size and width works. The lens scales with the font size.
- A pointer that rests on a word keeps the lens there. The original walks away after 4 seconds.
- A vertical swipe scrolls the page. The original blocks touch scrolling over the whole paragraph.
- When nothing is reading, the paragraph returns to full contrast instead of staying dim.
- Arrow keys pick up from where the lens is, and Escape closes it.
- A magnified line can never cross the 16px edge, even while its slide is still catching up.

## Known differences from the original
- With reduced motion it does not read along, and the lens follows without gliding.
- The line slide is corrected for frame rate, so it feels the same at 60 and 120 Hz.
