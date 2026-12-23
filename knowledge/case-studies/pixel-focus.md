# Pixel Focus

## Sources
- Primary: [Pixel plant that grows on hover](https://x.com/Amin_Ankward/status/1898061834747257167) by Amin Ankward, seen on [DesignBookmark](https://designbookmark.com/inspirations/web/pixel-plant-that-grows-on-hover-amin-ankward). No code was published: rebuilt from the clip.
- Photo: [Lush Green Fern](https://www.lummi.ai/photo/lush-green-fern-xd15j) by Clemara Studio, Lummi License. The background was removed and the highlights on the pot toned down.

## Mechanism
- Measured on the clip (1280px wide): a block is about 10.8px, the square about 290px with a 1px grey line.
- One canvas. Each block is the average of 4 x 4 samples of the picture, so its colour is right and thin leaves do not flicker.
- The square follows the pointer on a spring of 150/21 and cuts the sharp picture exactly at its edge.
- A block next to the square breaks in 0.26 s: into 2 x 2 pieces, then 4 x 4. Four in ten pieces jump out by about a block and come back; the rest stay as a base, so no holes show. It mends in 0.42 s, more slowly than it broke.
- Wind shifts whole rows by a slow wave that grows towards the top and leaves the pot alone.

## What Copia changed or added
- A press brings the whole picture into focus: the square grows from the pointer and everything on the way breaks first. Another press lets go.
- Arrow keys move the square, Enter or Space presses.
- A handle to move the square from code, and props for block, square, scatter and wind.

## Known differences from the original
- Another plant, since the clip's picture is not ours to use.
- The square stays where the pointer left it instead of fading out.
