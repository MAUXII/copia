# Gooey Filters

## Sources
- Primary: [filter bar by Albia Hossain](https://x.com/AlbiaHossain/status/2119029653763674397), found through
  [bencho.dev](https://bencho.dev/finds/albiahossain-gooey-filter-bar). Only the video was used. The code is our own.

## Mechanism
- **Ink and pockets**: every chip is a solid pill of ink with a pocket of paper on top, a little smaller. What looks
  like an outline is the ink that shows round it. To fill a chip, the pocket shrinks to the right, and its left end
  goes from round to pointed.
- **Reaching over**: the outline of the ink is one half height for every x, from a smooth minimum of the pills. The
  pull between the count and the chosen chip grows to 2.1 em in 70 ms, which draws the two points and the neck. It
  goes back to nothing in 200 ms, so the neck snaps.
- **Words**: each one is drawn twice, dark inside the pocket and light inside the ink, so the colour turns exactly at
  the edge of the liquid.
- **Under the pointer**: the skin of a chip is pressed in by 0.15 em with a loose spring (190, 11). A press sends a
  ring outwards that dies in about 0.4 s.
- **Number**: one value runs from the old count to the new one, and the digits roll along with it.

## What Copia changed or added
- Point at the count while filters are on and it offers to clear. One press lets every filter go.
- It works with any list and any count, keeps its own state or takes yours, and scrolls on a narrow screen.
- Real buttons lie over the drawing, so the keyboard and screen readers work.
- Reach, wobble, speed and both colours are props. Ink and paper follow the theme.

## Known differences from the original
- The demo shows the places under the bar, so the number has something to count.
