# Odometer

## Sources
- Primary: [Odometer](https://designbookmark.com/motion/odometer) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values and our own copy.

## Mechanism
- Each digit is a wheel with its own spring (280 / 22). Its target is `floor(value / 10^place)`, not the digit, so it always turns the right way and carries by itself.
- Four numbers per wheel are drawn on a drum with a radius of .9em: `sin` gives the offset, `cos` the squash and `cos^3` the opacity.
- Each wheel has an SVG blur on the vertical axis only. Its strength is speed x .0032, up to .16em, and the wheel stretches up to 16% with speed.
- Higher wheels wait 70ms each, so a carry ripples left. A jump of more than 25 steps skips whole turns.
- A new wheel grows from no width on 380 / 22 and folds away the same way.

## What Copia changed or added
- Turn a wheel by hand (`editable`): the digit follows the pointer on 900 / 50, higher wheels carry, the rest step back to 30%, and a flick carries on. It is a real spinbutton: left and right pick a wheel, up and down turn it.
- The loop sleeps when nothing moves. The original runs every frame forever.
- Any number of digits, a prefix and text sizes through `className`.

## Compared with Number Ticker
Number Ticker is a flat strip of 0 to 9 that slides to a digit, so 9 to 0 runs backwards through the strip, and it takes Intl formats. Odometer has endless drums, blur, carry, growing wheels and an input mode, and only whole numbers.

## Known differences from the original
- No click to add a jump; dragging replaces it.
