# Clip Trimmer

## Sources
- Primary: [Clip Trimmer](https://kokonutui.com/docs/media/clip-trimmer) by Kokonut UI. MIT; the code is adapted, not rebuilt. See `licenses/kokonutui.md`.
- Demo photo: [autumn lake](https://unsplash.com/photos/JLl83G_pFpc) by Tobias Reich, cropped wide. It replaces the photo the original uses, which was dull at this size.

## Mechanism
- One wide photo stands in for footage. The preview shows it with `object-fit: cover` and moves `object-position` from 0% to 100% as time passes; the filmstrip is the same photo ten times, each frame at its own position.
- The kept range is a box with a 4 px border and two 20 px handles hanging outside it, so the cut is at the inner edge of a handle.
- What gets cut is dimmed by two layers in 70% of the card colour.
- A handle within 5 screen px of a whole second snaps to it, and that tick on the ruler, when shown, takes the accent colour.
- While you hold a handle the playhead fades out (150 ms), the exact time shows above the handle and the preview shows the frame at the cut. Letting go returns to the start of the range.
- Dragging the middle moves the whole range once you pass 3 px; a tap there moves the playhead instead.
- Playback runs on `requestAnimationFrame` and loops inside the range.

## What Copia changed or added
- Editor keys: the playhead takes focus and moves with the arrows (0.1 s, or 1 s with Shift), and I and O cut the start and the end at the playhead from anywhere in the card.
- A `ref` with `play()`, `pause()` and `trim(part, to, seconds)`, which drags a handle through the same snapping and time label.
- `src` is required, and colours are props: `accentColor`, `gripColor`, `playheadColor`.
- Fixes: `onRangeChange` ran on mount and again whenever the callback changed, not only when the range did; a second lit at the snap point while the minimum length held the handle elsewhere; a second finger could move a drag; trimming with the keys while playing lost the frame being cut; the handles announced 0 to the full length as their limits.

## Known differences from the original
- The photo is served from the project at 1800 x 600.
- `onRangeChange` no longer reports the initial range.

## Visual redesign
- The photo runs edge to edge at the top (2:1) of a `bg-muted` card with a 28 px radius. The time is one blurred pill on it, play one white 44 px button that shrinks to 0.8 while you trim, clear of the time bubble.
- The strip is 52 px high with 20 px grips and a 14 px radius. The film runs 20 px past the clip on both sides, so a handle at either end still sits on film.
- `showRuler`, `showDuration` and `showReset` are off by default. Reset is a pill on the photo that appears only while something is cut.
- The time bubble grows out of the handle, centred on the cut, on the same 520/22 spring as the grip lines, and swells to 1.1 on a second it snaps to, since the ruler no longer shows it.
- The trimmer now depends on `motion` for those springs.
