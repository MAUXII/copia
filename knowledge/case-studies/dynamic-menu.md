# Dynamic Menu

## Sources
- Primary: [Dynamic Menu](https://designbookmark.com/motion/dynamic-menu) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values and our own copy.

## Mechanism
- The bar is 150 x 52 px and opens to 300 px wide and 52 + 4 + 48 per link + 10 px tall. Width and height have separate springs: 320 / 26 and a softer 240 / 22, so it widens first and lands on its height after.
- One 0 to 1 spring (380 / 24) drives the lines and the corners. The two 2 px lines sit 8 px apart, meet in the middle and turn 45 degrees each way, with room for 10% of overshoot. The radius goes from 26 to 22 px.
- Each link has its own spring (260 / 22) for opacity and an 18 px rise. Opening starts them at 80 ms, 50 ms apart from the top; closing drops them 30 ms apart from the bottom.
- Every value is a spring with a moving target, so a press half way turns the motion around without a jump.

## What Copia changed or added
- A highlight behind the links slides to the one under the pointer or the keyboard focus (560 / 34). It appears in place on the first row and slides from there.
- Escape, a press outside, tabbing out and choosing a link close the menu. The original only closed from the bar.
- Closed links are inert, so the keyboard cannot reach them while hidden. Focus returns to the bar on close.
- `open` / `onOpenChange`, `onSelect`, both widths and both colours as props. The bar gives a little when pressed.

## Known differences from the original
- The menu sits in the page's flow and grows from wherever its parent aligns it; the original is always centred on its stage. Position it yourself to float it over content.
- In light mode the bar is the theme's muted grey on the page, where the original is white on grey.
- With reduced motion it opens and closes at once.
