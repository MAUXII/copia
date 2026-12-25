# Liquid Metal

## Sources
- Primary: [Metal by Jakub Antalik](https://libraries.dev/metal), MIT. Its look and behaviour were studied on the page and in the
  published code.
- Material: adapted from the `liquidMetal` shader of [Paper Shaders](https://github.com/paper-design/shaders), Apache License 2.0.
  The notice and the list of changes are at the top of the file.

## Mechanism
- **Material**: stripes of light and dark run over the shape, bent by noise and by the distance to its edge. Red and blue
  are shifted a little, which gives the coloured seams.
- **Ring**: the distance to a rounded box. Everything between the edge and `thickness` is metal. The radius is read from
  the button inside, so any shape works.
- **Lamp**: a light wanders round the ring. It sets the halo outside, and the elements in `neighbours` get a thin line of
  light on the side that faces it.
- **Lean**: the outline is pulled up to 9 px towards the pointer on a loose spring, so it wobbles when it lets go.
- **Words**: the text is drawn on a canvas and its distance to the outline goes to the same material.

## What Copia changed or added
- `poured`: the metal runs in from the ring in waves and fills the button, calm in the middle so the label can be read.
- Light theme, where the bright parts of the words get a dark outline. The original is for dark pages.
- One file and no packages. The original is a library with the shader as a dependency.

## Known differences from the original
- Three presets, chrome, silver and gold, and one `tintColor` for your own.
