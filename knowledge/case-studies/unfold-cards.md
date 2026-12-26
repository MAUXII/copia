# Unfold Cards

## Sources
- Primary: [effect 074 of Made With GSAP](https://madewithgsap.com/effects/effect074). Only the video was used. The code is our own, without GSAP.

## Mechanism
- **Hinge**: every card turns round a line just below its foot. From 0 to 180 degrees it falls towards you and hangs, showing its back. From 180 to 360 it folds away behind the pack while the next card falls.
- One number drives all: a card reads how far the pack has gone past it. Only the front, the hanging and the next card are shown.
- **Easing**: slow start, fast fall, long landing (power 3.4 on both sides, meeting at 42%). A card let go halfway skips the slow start.
- **Shade**: the sine of the angle darkens the card, and the next card starts dim under the one in front.

## What Copia changed or added
- Pull a card down by hand, push it back up, or press it. Arrow keys work both ways.
- Controlled or not, with an optional interval that stops when the reader takes over.
- The pack sizes itself to its box with container units.

## Known differences from the original
- The original is a fixed loop of posters. The posters of the demo are our own shapes with free photos of furniture.
