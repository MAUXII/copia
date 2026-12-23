# Cat Slider

## Sources
- Primary: [the post](https://x.com/daniildesigns/status/2125250576258883827) by Daniil Ch., found through [DesignBookmark](https://designbookmark.com/inspirations/motion/pixel-cat-stretch-slider-daniildesigns). No code was published: this is rebuilt from the clip.

## Measured in the clip
- The device is 1.39 times as wide as it is high. The screen takes 92% of its width.
- The screen shows about 96 by 48 dots. The marker line moves from column 36 to column 94, and the cat's paws stay two columns behind it.
- The number, the thumb and the cat trail the pointer by about a tenth of a second.
- The device turns with the value: its right side is nearer at 0 and it faces you at 100.
- Above 99% a banner takes the whole top row, flips between solid and outline, and three small stars blink around it.

## Mechanism
- One spring (stiffness 260, damping 26) drives everything: thumb, number, cat, tilt (rotateY -13 to 3 degrees, rotateX 5 to 1.5) and the glare on the glass.
- The cat is not a set of pictures. Its rump, back, belly, head, ears, legs and tail are numbers with five stops (0, 30, 50, 70 and 100%). Each frame reads them for the current stretch and fills a 96 by 48 grid.
- The tail is a bent 3-dot brush stroke that swings from the floor to upright.
- A canvas draws the grid as 4.4 px cells and only touches dots that changed.
- The word follows the value you are heading for, so it changes a beat ahead of the cat.
- Letters are a 5 by 7 dot font. The number uses it at double size.

## What Copia changed or added
- Press the screen to pet the cat: it shuts its eyes, wags faster and sends up two hearts.
- Slider role with arrows, Page Up, Page Down, Home and End, spoken values ("76%, noodle"), a real switch for sound.
- Ticks and a chirp made with Web Audio, off until you turn the switch on.
- Case, glass, dots and accent as props. The print on the case turns white on dark plastic.

## Known differences from the original
- The words, the device name and the drawing of the cat are our own.
- The device stays white in both themes, as an object. Only the page around it changes.
- With reduced motion the device stays flat, the cat jumps to its pose and does not wag or blink.
