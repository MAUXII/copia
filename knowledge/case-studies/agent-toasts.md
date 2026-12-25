# Agent Toasts

## Sources
- Primary: [Agent toasts by Phil Pitus](https://x.com/pitus_/status/2125619571705196849), found through
  [bencho.dev](https://bencho.dev/finds/pitus-agent-toasts). Only the video was used. The code is our own.

## Mechanism
- **Pictures**: small SVGs that draw what happened. Tests light up in a wave, a branch leaves the line and comes back, a deploy stops at the step that failed, the context fills up.
- **Wave**: a lit square is blue first and turns green a moment later, column by column, so the eye follows the work.
- **Pile**: all notices sit on the same line, each 4.5% smaller and 0.6 em higher than the one in front. Opening the pile only changes their distance.
- **Sizes** are in em, so the pile knows its height without measuring.

## What Copia changed or added
- Notices are live: change one and its picture and words change in place. In the demo a failed deploy runs again on `Retry`.
- Swipe a notice away or close it, with a mouse, a finger or the keyboard.
- The data decides the picture, so 52 tests or 5 deploy steps look different.

## Known differences from the original
- The original shows more kinds of notices.
