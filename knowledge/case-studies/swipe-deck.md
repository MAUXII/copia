# Swipe Deck

## Sources
- Primary: [Swipe Deck](https://designbookmark.com/motion/swipe-deck) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values, our own copy and photos.

## Mechanism
- The top card follows the pointer on 900 / 50 (vertically at 0.6) and turns 0.065 degrees per px, one way if held by its top half and the other way by its bottom half.
- Each level of depth, up to 3, is 16px lower, 5.5% smaller and a step darker. Depth runs on 260 / 22 and eases up to one level as you drag, complete at 1.6 times the threshold.
- Over 110px, or a flick over 700 px/s, throws the card at 1500 px/s or more on a damped 70 / 17. After 0.42s it goes to the back. Otherwise it returns on 280 / 16.
- As a card leaves, the rise of the others is written into their springs, so they do not drop back.

## What Copia changed or added
- Undo: Backspace or `ref.undo()` brings the last card back from the side it left by, also in mid-flight.
- `ref.swipe()`, `onSwipe` and `onUndo`.
- Keys work when the deck has focus. The original listened to the whole page.
- Fixed: holding still and then letting go no longer counts as a flick, a cancelled pointer no longer throws, and a card caught on its way back keeps its tilt.
- The drag follows the pointer under a CSS scale.

## Known differences from the original
- In light mode each level darkens by 7% instead of 22%, which looked muddy on a white page.
- The cover grows when a card has no tags, as in the demo.
- With reduced motion a thrown card goes to the back at once.
- A thrown card flies past the deck, so the page around it should clip sideways overflow.
