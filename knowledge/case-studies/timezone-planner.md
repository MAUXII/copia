# Time Zone Planner

## Sources
- Primary: [Time Zone Planner](https://kokonutui.com/docs/inputs/timezone-planner) by Kokonut UI (MIT). The code is adapted; see `licenses/kokonutui.md`.

## Mechanism
- Every bar is the same 24 hours on the first person's clock. Offsets come from `Intl` at noon of the planned day, so daylight saving is right.
- The puck is a motion value in minutes. The clocks only re-render when it crosses a quarter of an hour.
- On release it coasts for 0.14 s of its speed, at most two hours, then settles on the quarter hour with a 500 ms spring (bounce 0.15).
- Digits are wheels: a column of 0 to 9 that moves in 300 ms with `cubic-bezier(.23, 1, .32, 1)`.
- A work block rests 7 px inside its bar. While the whole meeting is inside it, it swells to fill the bar on a 420 / 17 spring. When the last person comes in, the blocks kick 60 ms apart and the puck stretches.
- "Best time" tries every quarter hour and keeps the one with the most people at work, then the fewest minutes outside working hours.

## What Copia changed or added
- `hour12` for 12-hour times.
- Dragging past midnight pulls back like a rubber band (a quarter of the distance).
- Fixed: pressing away from the meeting and moving before it arrived made it jump to the pointer. Now it keeps gliding while it follows.
- Fixed: a second finger could take over a drag.
- `workColor` and `nowColor`. Left out, `workColor` keeps the original pair.

## Known differences from the original
- Straight bars instead of a round dial, so the meeting stops at midnight instead of turning past it.
- The ends of the meeting are not draggable, because an hour is about 12 px here. Use `resizable` or the + and - keys.
- Off by default: `title` (with the day and "Best time"), `resizable`, `showNames`, `showStatus`, `showNight` and `showNow`.
- Removed: the count of people in working hours (screen readers still hear it), the hour marks, the offset labels and the hover hand.
- `people` has no made-up default.
