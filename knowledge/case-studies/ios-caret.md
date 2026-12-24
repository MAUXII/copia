# iOS Caret

## Sources
- Primary: [iOS caret for the web by Raphael Salaja](https://x.com/raphaelsalaja/status/2120978574735798507), found through
  [bencho.dev](https://bencho.dev/finds/raphaelsalaja-ios-caret). Only the video was used. The code is our own.

## Mechanism
- **Two layers**: the visible words are a plain block, read letter by letter with a `Range`. An unseen textarea of the same
  size lies on it and holds the text, so typing, undo, spelling keyboards and screen readers are the browser's own.
- **Gestures**: a tap goes to the nearest edge of a word, a tap on the caret opens the menu, two taps take the word, three
  take all. Handles that cross trade places.
- **Loupe**: a second copy of the words at 1.5 times, moved so the point under the finger stays in the middle. It grows from
  that point with a spring (520, 28).
- **Glass**: an SVG displacement filter. Its map is drawn on a canvas, flat in the middle and steep at the rim (power 3.4).
- **Menu**: above the selection, below it when there is no room, and never past the sides.

## What Copia changed or added
- The text can be edited, cut, copied, pasted and undone.
- `actions` adds your own words to the menu. The demo turns the selection into capitals.
- Works with a mouse, a finger and the keyboard. Escape closes the menu, then leaves the field.
- Colour, magnification, a flat loupe and a read-only mode are props.

## Known differences from the original
- Safari does not support a picture as a displacement map, so its loupe is flat.
