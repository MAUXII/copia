# Morph Sheet

## Sources
- Primary: [the tray in Family](https://60fps.design/shots/family-dynamic-sheet-morph-interaction), found on 60fps.design. Only the video was used. The code is our own.

## Mechanism
- **Size**: the steps lie on top of each other at the top of the sheet. Each one tells its height, and the sheet follows with a spring of 0.42 s and a little bounce.
- **Words**: the old step fades in half that time, the new one a moment later. A deeper step grows from 96%, a step back comes from 104%, so you feel which way you go.
- **Page behind**: it steps back to 96.5% with round corners, and a thin shade lies over it.

## What Copia changed or added
- `MorphSheetTraveller`: a sign that two steps share travels from the row you pressed into the new title.
- Pull it down to close, or press beside it. Escape goes one step back, then closes.
- Focus stays in the sheet and goes home afterwards. A step can change its own height at any time, and the sheet follows.

## Known differences from the original
- The original is a full wallet app. Only the sheet and three of its steps are shown.
