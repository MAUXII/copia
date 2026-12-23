# Agent Blob

## Sources
- Primary: [Agent blob by Bryce](https://x.com/_bryceking/status/2101065283712729168), found through
  [bencho.dev](https://bencho.dev/finds/bryce-agent-blob). Only the video was used. The code is our own.

## Mechanism
- **Liquid**: pill, tail, neck and the edge of the page are flat shapes behind one blur and contrast filter. The filter covers only a square around the pill, not the page.
- **Neck**: it reaches from the pill to the edge and gets thinner as it gets longer. At `reach` pixels it breaks. Within 12 pixels of any edge a new one forms.
- **Movement**: a stiff spring in the hand (1500), a soft one after letting go (300). The tail follows late, so a fast move leaves a drop behind.
- **List**: a rounded box grows from the place and size of the pill and fades over it, so the blob seems to swell.

## What Copia changed or added
- When an agent waits for you, a second drop in its own colour drips out with the number.
- It hangs from all four edges, and the arrow keys send it there.
- The list opens with a press or Enter, stays inside the page, and Escape gives the focus back.

## Known differences from the original
- The original floats over the whole desktop; here it stays inside its box.
