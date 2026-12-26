# Grid Slideshow

## Sources
- Primary: [Grid to Slideshow Switch Animations](https://tympanus.net/codrops/?p=71899) on Codrops. [Code](https://github.com/codrops/GridToSlider) under MIT. The way it works is used, the code is our own.

## Mechanism
- Every photo has two seats: one in the grid, one in a column where the chosen photo is in the window. A press moves all of them to the other seat.
- 0.95 s, and 18 ms later for each step away from the photo that was pressed. The original uses 1 s and 20 ms.
- Lines of text come up from behind an edge and leave over it.

## What Copia changed or added
- Seats are computed from the size of the box. The original uses the Flip plugin of GSAP.
- Wheel, arrow keys and Escape. A narrow, tall box puts the photo on top.
- Title, text and count for each photo.

## Known differences from the original
- The original has two more versions with other layouts.
