# Now Playing

## Sources
- Primary: [Now Playing](https://kokonutui.com/docs/cards/now-playing) by Kokonut UI (MIT, code adapted; see `licenses/kokonutui.md`)

## Mechanism
- 33⅓ rpm is 200°/s, one turn in 1.8 s. At cruise the disc runs as a Web Animation, so it stays smooth when the main thread is busy; off cruise one `requestAnimationFrame` loop drives it.
- Track time follows the angle: 200° is one second. Above cruise speed the gain is `1 + 1.5 * excess^1.5`, so a hard flick crosses more of the song.
- Grabbing stops the disc. Letting go keeps the speed of the last 80 ms, up to 2160°/s, which relaxes to cruise with a time constant of 0.45 s. Play spins up at 0.22 s, pause down at 0.2 s.
- The five level bars are noise read at the track time, so winding back replays the same levels. They attack in 80 ms and fall in 300 ms.
- The seek rail stretches up to 18px past either end and springs back in 450 ms. Changed digits roll in 220 ms, in the direction of time.

## What Copia changed or added
- `variant="record"`: a 208px disc with 36 uneven grooves and three smooth bands between songs. The light is a conic gradient over the disc that does not turn with it, which is what makes it read as vinyl.
- `defaultTime`, and colours for the disc, label, ink and light.
- Fixed: the drop shadow was on the turning disc, so it circled the record. It now stays below.
- Fixed: a new `tracks` list left the old length in the player, and an empty list broke the buttons.

## Known differences from the original
- `tracks` is required. The unused glass button and the `NotificationCenter` alias are gone; `class-variance-authority` and the shared Button and Card are not needed.
- Like the original, it draws a player and plays no audio.
