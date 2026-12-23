# Cookie Bite

## Sources
- Primary: [Cookie bite](https://designbookmark.com/motion/cookie-bite) by DesignBookmark. Rebuilt from its free public preview video only. The original's code and prompts are a paid product; they were not used or seen.

## Mechanism
- Read from the clip at 20 fps: a 340px card with 20px padding, two 44px buttons, and a 44px pill it closes into. Bites land about 280ms apart, the last piece goes about 270ms after the third, and the card closes about 280ms later.
- The cookie is a height map drawn once to a 288px canvas: a dome, two sizes of lumps, fine grain, cracks (thin valleys of a noise), and nine rounded chips with dough pushed up around them. Each pixel is lit from the top left; the browning follows the rim, the high spots and the cracks. A 3% wall under every lower edge gives it thickness.
- A bite is a circle whose radius ripples (`|sin(7a)| * 0.055`), so the edge is scalloped by teeth. Just inside the cut the surface turns to pale, rough crumb.
- Accept: bites at 110, 390 and 680ms. Each one jumps the cookie to .84 and 5px towards the mouth, and a spring (620 / 17) lets it go. Thirteen crumbs per bite fly out with gravity 620px/s² and fade before one second. The last piece shrinks at 960ms and the card closes at 1240ms (320 / 31).
- No thanks: the cookie accelerates left at 760px/s² and turns by distance / radius, so it rolls without slipping. Once its centre is past the card's edge it falls at 1900px/s².

## What Copia changed or added
- The pill is a button: pressing it bakes a fresh cookie and asks again. Consent should be as easy to take back as to give.
- A lit cookie with crumb, chocolate and thickness, where the clip has a flat gradient with dots. Dough and chocolate are colour props.
- Answers can be interrupted: No thanks after two bites rolls the bitten cookie away; Accept while it rolls brings it back and eats it.
- Works controlled or uncontrolled, keeps keyboard focus across the change, announces the answer, and swaps at once with reduced motion.

## Known differences from the original
- Springs, gravity and roll speed are fitted by eye.
- The cookie is 68px instead of 60px, and its light turns with it while it rolls.
- Saving the answer is left to your code (`onChoiceChange`).
