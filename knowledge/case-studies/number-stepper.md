# Number Stepper

## Sources
- Primary: [Number Stepper](https://designbookmark.com/motion/number-stepper) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values and our own copy.

## Mechanism
- One spring (260 / 24) holds a position on an endless roll of numbers. Only the two numbers around that position are drawn, each offset by its distance from it and faded by the same amount.
- One press looks as in the original: the new number comes from below (or above, going down) while the old one leaves the other way.
- At the limit nothing changes, but the button is pushed sideways on 600 / 14 and the number on 500 / 16.

## What Copia changed or added
- Hold to keep counting: after 400ms, one step every 140ms, until the wall stops it with one bump.
- The original restarts the roll from 1 on every press, so a quick second press makes the old number jump. Here the position is continuous: fast presses roll through every value and can turn back halfway.
- The push at the wall was multiplied by .06 and .04 in the original, which is under one pixel. It is now about 5px for the button and 4px for the number.
- Arrow keys work anywhere in the group, and any min, max and step.

## Known differences from the original
- Bigger number (32px, was 24px) and buttons (44px, was 40px), on the site's muted surface.
