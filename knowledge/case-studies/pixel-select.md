# Pixel Select

## Sources
- Primary: [vibe dropdown by vanjek](https://x.com/vanjek/status/2107120208964116634), found through
  [bencho.dev](https://bencho.dev/finds/vanjek-pixel-select). Only the video was used. The code is our own.

## Mechanism
- **One pixel per cell**: the menu is cut into cells of 4 px. Each has a home, a delay, and a curve to fly along. The
  positions are rounded to the grid and drawn into a tiny picture that is scaled up without smoothing, so thousands
  of them cost almost nothing.
- **Opening**: they start behind the button, go out sideways first and then down. The middle leaves 170 ms before the
  ends, which makes the wing shape. After landing each pixel fades from its colour to the colour of the menu under it.
- **From pixels to words**: the menu is drawn once off screen, from where its words really are. A cell first shows
  one sample of that drawing, a hard block, and then the drawing itself through a mask. The real menu takes over last.
- **Closing**: the lowest row leaves first with a puff downwards, then all of it runs in behind the button. About a
  third come out above it before they are gone.
- **The name in the button** breaks into cells of its own and forms the next name in 0.6 s.

## What Copia changed or added
- Press again halfway and every pixel turns round from where it is. A choice can be pressed before the menu has landed.
- It opens upwards when there is no room below.
- A real select for the keyboard: arrows, Home, End, typing a name, Enter and Escape.
- Pixel size, speed and scatter are props, and each choice brings its own two colours.

## Known differences from the original
- The demo tints the page a little in the colour of the choice.
