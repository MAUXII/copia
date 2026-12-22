# Marking Menu

## Sources
- Primary: [Marking Menu](https://kokonutui.com/docs/navigation/marking-menu) by Kokonut UI. MIT; the code is adapted, not rebuilt. See `licenses/kokonutui.md`.

## Mechanism
- One gesture, two outcomes. Hold 180 ms without moving and the disc opens under the finger; move more than 36 px first and it never opens, the direction of the stroke alone picks.
- The pick is `atan2` of the offset, turned so 0 is up, divided by `360 / count` and rounded. Inside 24 px nothing is picked, and letting go there cancels.
- The disc has a 112 px radius, icons sit at 78 px and the hub is 30 px. It is nudged so it stays 8 px inside the surface.
- The highlighted slice is one ring sector (1.5 degrees trimmed on each side) rotated by a motion value on a spring (520 / 36), always the short way round. The tick on the hub follows the pointer with no spring.
- Icons fly out from 55% of the ring on a spring (600 / 34), 15 ms apart, and the picked one leans out 7 px.
- The stroke is an SVG path whose points die after 260 ms. A flick shows its result for 0.9 s where it ended.
- Right click and the Menu button open the same disc as a sticky menu, picked with a click, the arrows, Enter or 1 to 8.

## What Copia changed or added
- `disabled` items: dimmed, skipped by the arrows, impossible to pick. The slice stays, so muscle memory for the others holds.
- Colours as props: `highlightColor`, `selectedColor`, `trailColor`. Unset, the original light and dark pairs apply. `buttonLabel` names the button.
- Reduced motion: movement is instant, fades stay.
- Fix: a menu opened with right click never took focus, so Escape and the arrows did nothing, and pressing elsewhere on the page left it open.
- Fix: Android sends `contextmenu` during a long press, which turned the held menu into a sticky one, so letting go picked nothing.
- Fix: the Menu button said `aria-expanded` but could not close the menu.
- Fix: pointer positions were off when a parent scales the surface.
- Fix: the label after a flick was cut off near the edges.

## Known differences from the original
- The demo surface is 272 px tall where the stage is small; the component's default is still 440 px.
- The Android fix follows from how the events arrive; it was not tried on a phone.
