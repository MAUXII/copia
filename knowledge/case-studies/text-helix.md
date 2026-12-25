# Text Helix

## Sources
- Primary: [Rotating text helix](https://designbookmark.com/motion/text-helix) by DesignBookmark. The original's code is a paid product and was not used or looked at. This was rebuilt only from the public preview clip and the page's text.

## Mechanism
- Measured on the clip (618 x 600): capitals 35 px, helix 250 px wide and about 340 px tall, one turn 105 px, lines 68 px apart. That gives a radius of 2.6 em and a pitch near 2.75 em.
- Each letter is its own element in a `preserve-3d` block. Its place in the line is measured once; its place on the helix is `angle = distance along the sentence / radius + yaw`. Every frame blends the two by how far that letter is wound, turning the nearest way round.
- Winding starts at the last letter and unwinding at the first. The wave takes 0.86 s to cross the sentence and each letter follows on a spring of 190/24, fitted by eye to frames cut at 30 fps (about 1.2 s in all).
- It turns 26 degrees a second, front towards the left. A drag turns it one to one at the radius, and a flick decays at 1.9 per second into the slow turn.
- Real text, no canvas. The letters are hidden from screen readers and the button carries the sentence.

## What Copia changed or added
- Letters at the back fade (`fade`), so the front stays readable. In the clip both sides are the same white and run into each other.
- `progress`: ties the winding to scroll or a slider.
- Arrow keys spin it, Enter and Space wind it. Pressing half way turns the wave round.
- Reduced motion: it changes state at once and does not turn by itself.

## Known differences from the original
- The far letters in the clip look swollen. Ours are plain mirrored letters.
- Springs are fitted by eye.
