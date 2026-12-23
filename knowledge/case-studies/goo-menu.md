# Goo Menu

## Sources
- Primary: [Goo Menu](https://designbookmark.com/motion/goo-menu) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values, our own copy and artwork.

## Mechanism
- Grey blobs sit in one layer under an SVG filter: blur 10, then alpha * 22 - 10, then the source composited atop. Blobs that are close fuse; as they part the neck thins and snaps. Icons live in a clean layer above.
- Four bubbles (48px) go to -160, -117, -63 and -20 degrees at 112px, 45ms apart, on 230 / 15. They return in reverse, 30ms apart, on 520 / 34.
- A bubble stretches along its flight by up to 32% (speed / 2600) and thins across by the same factor.
- The 64px button turns 135 degrees (320 / 20) and gets a velocity kick on its scale (520 / 16) at every change. When closed it breathes by 1.5%.
- Pulling a bubble has a rubber band that approaches 70px (900 / 50 while held). Let go and it wobbles home on 300 / 12.
- A pick closes the menu after 80ms and, at 320ms, the button's width springs (260 / 17) to the message plus 44px. It folds back after 2.6s.

## What Copia changed or added
- `direction`: pour up, down, left or right.
- Any number of actions. Four keep the original's angles; other counts are spread evenly over the same 140 degrees.
- Arrow keys, Home and End move between bubbles, focus returns to the button, and the message is announced. In the original, Tab from the button skipped the bubbles.
- The pull follows the pointer under a CSS scale, and the filter works in sRGB so dark greys keep their exact colour.

## Known differences from the original
- Icons come from lucide.
- With reduced motion the menu opens and closes at once, without the breathing.
