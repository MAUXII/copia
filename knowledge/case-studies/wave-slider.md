# Wave Slider

## Sources
- Copia original (Components). The bars that dip under a finger come from [a wave slider by Shiv](https://x.com/shiv_visual/status/2018612499625787881), seen only as a video.

## Mechanism
- **Water**: one row of heights and one of speeds. Every step each bar is pulled towards the mean of its neighbours and towards a valley around the finger. The step is 4 ms.
- A drag pushes the water ahead of it in step with its speed, so a fast throw leaves ripples that run to the end and come back.
- **Drawing**: all bars are one SVG path with one gradient, so 56 bars cost one element. The number floats at the bottom of the valley.
- The loop stops when the water is flat.

## What Copia changed or added
- A real slider: `min`, `max`, `step`, `format`, controlled or not, with arrow keys, Page Up, Page Down, Home and End.
- `splash` sets how lively the water is, `alwaysOpen` keeps the number in view.

## Known differences from the reference
- The reference is a volume control in a phone frame. This is a plain field for any number.
