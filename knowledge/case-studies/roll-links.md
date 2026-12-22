# Roll Links

## Sources
- Primary: [Roll Links](https://designbookmark.com/motion/roll-links) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values and our own copy.

## Mechanism
- Every letter is a 1.1em window over a strip with the letter on it twice. The strip slides up by half its height, so the word ends where it began.
- Each letter has its own spring (380 / 24) and starts 30ms after the one before it. Leaving sends them back in the same order.
- The wait holds back only the new target. The old spring keeps running until a letter's turn comes, so a quick pass over the menu never freezes a letter halfway.
- The other words fade to `#828282` in 220ms, the colour of the numbers. Numbers are 0.32em, medium, tabular.
- Tracking is -0.04em, with 2px between rows.

## What Copia changed or added
- `origin="pointer"`: the roll starts at the letter under the cursor and spreads both ways, 30ms per letter of distance. It leaves from the letter where the cursor left.
- Links render as `<a>` when they have an `href`, as buttons otherwise. `active` rolls a word from code.
- Keyboard focus rolls the word and shows a ring (the original removes the outline). A press dips to .97.
- Touch does not trigger hover, so a tap never leaves a word stuck.
- With reduced motion the letters stay still and only the colours change.

## Known differences from the original
- The windows cut above and below only, so tightly tracked letters are not clipped at their sides.
- The autoplay lives in the demo, not in the component.
