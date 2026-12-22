# Contact Sheet

## Sources
- Primary: [Contact Sheet](https://kokonutui.com/docs/media/contact-sheet) by Kokonut UI (MIT). The code is adapted, not rewritten; see `licenses/kokonutui.md`.

## Mechanism
- A click cycles a frame through pick, reject and nothing. P, X and Backspace do the same from the keyboard.
- The circle is a 56-step lopsided ellipse, seeded by the frame's index. It sweeps a full turn plus 0.35 to 0.65 rad and drifts 6% outward, so the ends overlap instead of meeting. It draws in 0.32s with `[0.6, 0, 0.3, 1]`. The cross is two curved strokes 0.2s apart, and the photo under it dims to 35%.
- The loupe is a 136px circle with the same image as its background at 3x. The pointer's place in the shot (after the frame's own crop) becomes the background position. It lifts on click, so you see the mark go down.

## What Copia changed or added
- Only the picks (`picksOnly`, or V on a frame): the picks travel to a new layout with spring 170 / 20, 60ms apart, as large as they fit in the same sheet. The rest shrink to 0.6 (680 / 42) and come back with 260 / 24. It can be interrupted at any point.
- Controlled or uncontrolled marks, and colour props for the marker, loupe and film.
- Fixed: Ctrl+P and Cmd+P on a focused frame marked it instead of printing. P and X now work with Caps Lock.
- Fixed: the circle stayed partly undrawn on larger photos, because `pathLength` and `non-scaling-stroke` measure the path in different units. The mark now has a 3:2 box of its own.
- Fixed: the second stroke of the cross could show as a dot before its turn.
- Fixed: the loupe drifted away from the pointer inside a CSS-scaled parent.

## Known differences from the original
- The marker is about 3px on a 140px photo and grows with the photo. The original is 3px at any size.
- A struck photo also settles at 95% of its size, and photos give way a little when pressed.

## Visual redesign
- By default only the photos are left: three per strip instead of four, on a muted card, with rounded corners and no text. The film strip, title, hint and action row of the original are the optional `film`, `title`, `hint` and `actions`.
