# iOS Caret

## Sources
- Primary: [iOS caret for the web by Raphael Salaja](https://x.com/raphaelsalaja/status/2120978574735798507), found through
  [bencho.dev](https://bencho.dev/finds/raphaelsalaja-ios-caret). Only the video was used. The code is our own.

## Mechanism
- **Two layers**: the visible words are a plain block, read letter by letter with a `Range`. An unseen textarea of the same
  size lies on it and holds the text, so typing, undo, spelling keyboards and screen readers are the browser's own.
- **Gestures**: a tap goes to the nearest edge of a word, a tap on the caret opens the menu, two taps take the word, three
  take all. Handles that cross trade places.
- **Loupe**: a second copy of the words at 1.25 times, moved so the point under the finger stays in the middle. 3.5 lines
  wide, 2.6 high, 2.28 lines above the finger, and no frame: only the page colour and a hair of shadow. It grows from the
  finger with a spring (420, 30) while its opacity rises in 240 ms.
- **Glass**: an SVG displacement filter. Its map is drawn on a canvas: straight in the middle, and from half way out it
  looks ever further past the rim (power 2.6). The copy is 30 percent larger than the loupe on every side, or the rim
  would have nothing to pull in and turn into a white band.
- **Handles**: a ball of 0.73 em on a bar of 0.085 em, the selection at 20 percent.
- **Milk glass**: the menu is 74 percent page colour, and only its middle is blurred, so words come through at the edges.
- **Menu**: above the selection, below it when there is no room, and never past the sides.

## What Copia changed or added
- The text can be edited, cut, copied, pasted and undone.
- `actions` adds your own words to the menu. None are shown in the demo.
- Works with a mouse, a finger and the keyboard. Escape closes the menu, then leaves the field.
- Colour, magnification, a flat loupe and a read-only mode are props.

## Known differences from the original
- Safari does not support a picture as a displacement map, so its loupe is flat.
