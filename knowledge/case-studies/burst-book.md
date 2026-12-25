# Burst Book

## Sources
- Primary: [Entrance Animation by Vladislav Ivanov](https://www.spottedinprod.com/vladislav-iv), found on Spotted in Prod. Only the video was used. The code is our own.
- The photos are free pictures from Lummi, credited in `meta.json`.

## Mechanism
- **Book**: three.js. Sixteen planes stand round one spine like the hands of a clock.
- **Pages**: the vertex shader lets a page leave the spine straight and then fall to one side. It gets darker in the fold. Spinning faster bends the pages more.
- **Haze**: the further a page is, the more it takes the colour of the ground. The ground is read from the theme, so it works on light and dark.
- **Entrance**: 2.1 s. It grows from a dot, unwinds by 5.2 radians and starts as pale paper that takes its colours after 1 s.

## What Copia changed or added
- Throw it to spin it, and it settles back to its own speed.
- Press a page and the picture flies flat to the front while the book fades behind it.
- Arrow keys, Enter and Escape, and the name of the picture for screen readers.

## Known differences from the original
- In the original the page behind it, a title and a button, is part of the show. Here they belong to the demo.
