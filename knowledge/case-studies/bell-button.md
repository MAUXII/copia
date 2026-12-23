# Bell Button

## Sources
- Primary: [Bell Button](https://kokonutui.com/docs/buttons/bell-button) by Kokonut UI. MIT; the code is adapted, not rebuilt. See `licenses/kokonutui.md`.

## Mechanism
- The bell and its clapper are two pendulums on one pivot (12, 2.5 in the 24 px icon), stepped at 240 Hz. Bell: stiffness 380, damping 5. Clapper: 150 and 4.
- Only collisions couple them. The clapper may lean 13 degrees from the bell; past that it is put back on the lip, bounces with restitution 0.45 and gives 18% of the hit to the bell.
- A hit faster than 260 deg/s rings out: an arc on that side slides 3 px and fades over 420 ms, brighter for harder hits.
- Subscribing kicks the bell at 600 deg/s in the direction it already moves, a mouse passing by at 160 (at most every 700 ms). Muting kicks it at 300 with the clapper held to the bell, so it shakes without a strike.
- The mute slash is a 26 unit dash drawn over 300 ms. The labels cross over in 200 ms and the count rolls on digit columns in 300 ms.

## What Copia changed or added
- `ring()` on the ref swings the bell from outside, for a new arrival. A muted bell only shakes.
- `activeColor` and `activeTextColor`; hover and press shades are mixed from them. Unset, the original light and dark pairs apply.
- `count` has no default: left out, the pill is not drawn.
- Fix: brushing past the bell called `navigator.vibrate` before any press, which browsers block and log. It now waits for the first real press.
- Fix: with reduced motion the arcs still slid 3 px. They only fade now.

## Known differences from the original
- Restyled surface: one soft tone when off instead of a hairline border, semibold 15 px type, and the button sinks to .97 when pressed. Physics and timing are untouched.
