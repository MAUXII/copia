# Plucked Text

## Sources
- Primary: [Plucked Text](https://kokonutui.com/docs/texts/plucked-text) by Kokonut UI (MIT, code adapted; see `licenses/kokonutui.md`)

## Mechanism
- The string is a sum of 4 to 24 standing waves. Each is a damped oscillator solved exactly, so no frame rate can blow it up.
- Base frequency is `1500 * tension / (2 * length)` Hz. No mode goes past 22 Hz, which a 60 Hz screen would alias.
- Damping is `(0.9 + 0.012 n²) * sqrt(tension)`: high modes die first, so a sharp pluck rounds into a slow sway.
- A pull sets the modes to the Fourier series of a triangle with its apex under the pointer. A sweep across the line adds speed to the modes there (gain 0.55, at most 2400 px/s).
- The drawn curve goes through `max * tanh(x / max)` with max = 0.6 of the font size, so a hard pull never throws the letters off.
- Letters move by the curve's height and turn by 0.85 of its slope, around their baseline. The previous frame's path stays at 30% opacity as motion blur.
- The loop stops below an energy of 0.02. With reduced motion a released string eases flat in 260 ms.

## What Copia changed or added
- `sound`: each pluck or strum plays a note. The pitch is the string's own frequency seven octaves up, and the overtones are the modes at the moment of release. Off by default.
- `pluck(at, pull, seconds)` on the ref, and Enter or Space on the focused line.
- `textColor` and `stringColor`; left out, the original's light and dark pairs stay.
- Fixed: under a CSS scale the letters and the string used different units; a hidden string (width 0) could fill the modes with NaN; the loop could run off screen after a tab switch, and the opening strum was lost if the page loaded in a background tab; the first move after a drag could strum from a stale position; a change of the reduced-motion setting was ignored.

## Known differences from the original
- `text` is required, and the line can be focused as a button.
