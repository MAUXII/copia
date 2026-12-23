# Avatar Picker

## Sources
- Primary: [Avatar Picker](https://kokonutui.com/docs/inputs/avatar-picker) by Kokonut UI (MIT). The code is adapted, not rewritten; see `licenses/kokonutui.md`.

## Mechanism
- A face is a pure function of `name:variant`. The string is hashed (FNV-1a) into a mulberry32 generator that picks 22 shape numbers and four colours. Because features are numbers, two faces can be blended: a new seed morphs every feature with a spring (bounce 0.22, 0.42s).
- The big face and each option share a `layoutId`. Picking one swaps which side draws it, and Motion flies both at once (bounce 0.18, 0.45s).
- The big face is a coin: six grey discs 1px apart behind the face, in 3D. The running angle folds into -90..90 degrees, and the face changes edge-on, so there is no crossfade. One half turn is one face; dragging the coin its own width is half a turn.
- A release projects 0.28s of its speed ahead, at most 10 faces, and settles with a spring (140 / 22). Shuffle uses 50 / 11.
- The eyes follow the pointer by up to 1.8 units and blink every 2.6 to 6s, only while on screen.

## What Copia changed or added
- The landing: the face that flies back shoves its neighbours. The nearest gets 230px/s after 0.24s; each one further gets less, 45ms later, on a 520 / 15 spring.
- `options`, `size`, `palette`, `ink` and `edgeColor` props, and a `ref` with `choose`, `spin` and `shuffle`.
- Fixed: the coin could not be reached or turned with the keyboard. It is a button now: Enter, Space and the arrows.
- Fixed: a second finger took over a drag in progress.
- Fixed: the face flying home passed under the other options.

## Known differences from the original
- The demo uses brighter backgrounds than the original's pastels, which remain the default.

## Visual redesign
- The piece is one 156px avatar and five choices on a muted surface. The original's heading, name field, shuffle button, tick ring and submit button are optional and off. The name and number under the coin are gone.
