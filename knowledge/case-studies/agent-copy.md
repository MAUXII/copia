# Agent Copy

## Sources
- Primary: [the agent copy button by SubhanHQ](https://x.com/SubhanHQ/status/2132117570451063020),
  found through the finds of bencho.dev. Only the video is public; the code and shader are our own.

## Mechanism
- **The blot** is a fragment shader the size of the pill: distance from the agent, with the edge
  pushed by two noises. One depends on the direction (big lobes), one on the place (small ripples).
  Both drift, so the ink keeps moving while it is held.
- **Colour by depth**: deep at the rim, the agent's colour inside it, pale at the core, with a cloud
  noise moving those borders.
- **Tinting the marks.** The same frame is drawn a second time on a canvas over the agents, blended
  with `screen` in light and `multiply` in dark. White discs stay white, black discs stay black, and
  only the marks take the ink.
- Radius on a spring (46, damping 11.5) out and a stiffer one (64, 15) back.

## What Copia changed or added
- Each agent can have its own text. One prompt rarely fits every agent.
- Pressing copies, the ink floods the pill and the label becomes "Copied for ...". The core stays deep
  once it covers the pill, so white words read on it. The words change back as the ink leaves them.
- `highlight` inks an agent without a pointer, for touch screens and tours.
- Keyboard focus inks too. A refused clipboard is reported.

## Known differences from the original
- The reference also darkens the hovered mark. Ours only tints it.
- The marks in the demo are simple drawings, not the official logos.
