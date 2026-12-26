# Window Shade

## Sources
- Primary: the portfolio of [Mikey Barton](https://x.com/mjbarton_), shown in [this post](https://x.com/cameronmoll/status/2093381356566749569) and found on [Recent](https://recent.design/i/4qrfoic-designer-portfolio-theme-toggle). Only the clip was used; no code was read.

## Mechanism
- One number, 0 to 1, is the shade. The shade, the light on the plastic and the colours of the page all read it.
- The page mixes its own colours with `color-mix(in oklab, day, night N%)` in `onPull`. So half way everything is grey, as in the clip.
- Under 4 px a frame the shade goes to the nearer end. A faster pull goes where it was thrown. Spring 260 / 30.

## What Copia changed or added
- A real switch: arrows, space and a plain click work.
- The shade gives a little past both ends.
- Your own view, size and plastic colour.

## Known differences from the original
- The plastic is made of CSS gradients. The original looks like a 3D render.
