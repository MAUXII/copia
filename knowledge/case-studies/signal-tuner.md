# Signal Tuner

## Sources
- Primary: [post](https://x.com/bekhovsgun/status/2118940937317495229) by rebekah farr. No code was published, so this is rebuilt from the clip.
- Found on: [DesignBookmark Inspirations](https://designbookmark.com/inspirations/interface/signal-tuner-rendered-in-splats-bekhovsgun)

## Mechanism
Measured on the 1168 px wide clip; the component draws in the same pixels.

- Case 1056 x 666 with an 88 px corner, a 15 px piping cord, a plate, a 442 x 390 bezel, a dial 312 px across with a 280 px face.
- Four stacked canvases: the still body, the moving parts, a dusk layer, the scope. Only the scope repaints while the wave drifts, and the parts only while they move.
- The knurl is two staggered rows of 84 pyramids. Each side is shaded on its own by a lamp at the upper left, so the glints stay put while the teeth turn. The brushed face is a conic gradient plus 420 short arcs and does not turn either.
- Scale: 2.06 degrees per MHz, 110 straight up.
- Wave: length `12430 / MHz` px (113 px at 110, 151 px at 82), height 51 px each way, drifting left at 53 px/s.
- Power: the lever flips, the glass warms up over about 0.36 s, and the wave swells from a flat line just after. The case darkens at the same time, 20% at the top and 58% at the bottom.
- Springs: dial 520/38, lever 1500/52.

## What Copia changed or added
- `stations`: marks on the scale that the dial falls into when released within 2.5 MHz.
- The dial turns with the hand when held by the rim and follows left and right when held in the middle, as in the clip.
- Keyboard: arrows, Shift with arrows, Page Up and Down, Home and End on the dial; Space or Enter on the switch.
- Every material is a colour prop.
- Reduced motion: no drift, no springs. Nothing is drawn while it is off, off screen or in a hidden tab.

## Known differences from the original
- The original is a 3D scene made of splats that can be orbited and thinned out. This one is seen from the front only and drawn with canvas.
- The name on the front is ours, and the lettering uses the page's own font, squeezed.
- The scale has a mark for every MHz; the clip has uneven ones.
