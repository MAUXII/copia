# AI Tool Approval

## Sources
- Primary: [AI Tool Approval](https://kokonutui.com/docs/ai/ai-tool-approval) by Kokonut UI (MIT). The code is adapted; see `licenses/kokonutui.md`.

## Mechanism
- The pressed pill and the disc are one element. Pills are 44 px tall, so only the width changes (420 / 34 spring). It runs along the bottom first (380 / 31) and rises 90 ms later (260 / 22), so it comes in beside the command and does not cross it. Going back, it drops first and runs across 60 ms later.
- The card closes 100 ms after the press (300 / 26), from 340 px wide to 72 px tall and as wide as the command. Sizes come from a `ResizeObserver`, and springs run on real width and height, so there are no layout animations and any change can be interrupted.
- The command is one element from start to end. The `$` in front of it gives up its place to the disc.
- When the call ends, the disc swells (520 / 16) and knocks the command sideways (420 / 15, velocity 150).
- From the original: the 0.8 s spinner, the 300 ms tick, the state names, and the 900 ms linear hold with a 200 ms way back.

## What Copia changed or added
- The answer becomes the status. The original fades the card out and unfolds a separate line above it.
- The newest output line rolls in under the command while the call runs, and the full output opens at any time.
- `successColor` and `dangerColor`, one shade per theme when left out, and visible focus rings.
- Focus goes from the pressed pill to the closed card, and back to Allow when the card asks again.

## Known differences from the original
- One card per call, so a list is `calls.map(...)`. The trace of earlier calls, the "1 of 3 waiting" line, Replay and the built-in demo are gone.
- `input` is now `command` plus optional `details`. The reason is optional and "Don't ask again" is `allowAlways`.
- The tool name, the icon and tint per tool, and the "Destructive" badge are removed. A destructive call shows in its red, held Allow.
