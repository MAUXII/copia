# Location Picker

## Sources
- Primary: [Location Picker](https://kokonutui.com/docs/inputs/location-picker) by Kokonut UI (MIT, code adapted; see `licenses/kokonutui.md`)

## Mechanism
- The town is one 1200x1080 SVG drawn in code: five avenues, six cross streets, one diagonal, a park, a river and seeded lots. No map service. It is moved by two motion values (`cx`, `cy`, the town point under the pin); the pin never moves.
- Every street is sampled about each 6px into stops, except in the river and the park. Letting go looks for the nearest stop and glides both axes there (stiffness 260, damping 32).
- The pin rises 14px on a spring (0.42 s, bounce 0.35). Its shadow stays on the street, narrows to 60% and fades from 0.38 to 0.18.
- Once the map lands the pin drops, and 260 ms later the address replaces "Finding the curb…" with an 8px roll (180 ms). Within 30px of a crossing it names both streets.
- A tap moves the pickup there; arrow keys move it 64 town px.

## What Copia changed or added
- `zoom`, plus `mapHeight`, `showConfirm` and the button texts as props.
- Colours as props. The pin, park, water and confirmed button keep their light and dark pair until you set one.
- Fixed: the pin dropped when the vertical glide ended, even with the map still sliding sideways. It now waits for both.
- Fixed: near the edge of town the map could snap to a stop it cannot centre on, showing blank space.
- Fixed: a second finger took over the drag, and dragging was off inside a scaled parent.

## Known differences from the original
- The demo hides the confirm button and uses zoom 0.8, so the map and the address are the whole piece.
