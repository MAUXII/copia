# Image Compressor

## Sources
- Primary: [image compressor by Gabriel Obholz](https://x.com/gabriell_lab/status/2111073963719684163), found through
  [memorabl.es](https://memorabl.es/work/image-compressor). Only the video was used. The code is our own.

## Mechanism
- **Bag**: one WebGL quad. For every pixel the shader works out where it was before the air went out: the sides are
  pulled in by up to 23 percent below the slot, and noise makes the edges wavy.
- **Wrinkles**: two kinds. Soft folds are the slope of a slow noise. The thin bright creases are the ridge of a
  stretched noise to the power 38, with a dark copy beside them.
- **Machine**: an SVG with gradients and one turbulence filter for brushed metal. The knob is a flattened disc.
- **Landing**: the picture you drag flies to the exact place where the bag will show it, then the two swap.

## What Copia changed or added
- It really compresses. The picture is written again in the browser, and the sizes and the download are real.
- The knob sets the quality. Turn it afterwards and the bag breathes with the new size.
- The screen, blank in the original, shows size, quality and saving. Files can be dropped from the desktop.
- Drag, press or keyboard; Escape empties the machine.

## Known differences from the original
- The machine is drawn, not rendered, so its light is simpler.
