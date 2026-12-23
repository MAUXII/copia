# Step Progress

## Sources
- Primary: [Step Progress](https://designbookmark.com/motion/step-progress) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values, our own copy and artwork.

## Mechanism
- The line's length is a spring (160 / 22) toward `step / (steps - 1)`, drawn as a width in percent.
- Every 32px step has four values: green fill (260 / 24), check (140 / 20), current fill (300 / 26) and scale (500 / 14).
- Becoming current sets the scale to 0.7 with a velocity of 6, so the step springs up past 1 and settles.
- The check is a 22-unit dash that draws itself 120ms after the green starts. Its number fades with the green.
- On the last step the finish turns green too, and the main button offers a new start.

## What Copia changed or added
- Press a finished step to go straight back to it. Finished steps are real buttons, in the tab order.
- Controlled or uncontrolled, any number of steps, labels as props, theme colours for the current step.
- Fixed: going back within 120ms left a check on an unfinished step, because the delayed start was never cancelled.
- Fixed: the current step flashed grey before turning green. The green is now mixed over the current fill.
- Fixed: a round line cap showed as a dot at zero length.
- With reduced motion every change is instant.

## Known differences from the original
- It has its own muted surface, pill buttons, and a small rise when the main button's text changes.
- The self-running demo lives in the demo file, not in the component.
