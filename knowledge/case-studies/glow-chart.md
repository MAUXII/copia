# Glow Chart

## Sources
- Primary: [the graph in Revolut](https://60fps.design/shots/revolut-graph-glow-drag-interaction), found on 60fps.design. Only the video was used. The code is our own.

## Mechanism
- **Line**: one path in SVG, drawn six times: the dim line, two blurred copies and three sharp ones.
- **Light**: the bright copies are painted with a round gradient that sits on the line. Only the part of the line inside that lamp is seen. A second and a third lamp come later and make the tail.
- **Lag**: the lamp is a spring with stiffness 143 and little damping, so it runs past the finger and comes back.
- **Smooth corners**: steepness is held back at every peak, so the line never runs past the data.
- **Ranges**: all ranges are brought to 220 steps, so one line can turn into the other.

## What Copia changed or added
- Hold still for half a second and a second line stays there. The change is then read between the two, with a tinted field.
- The keyboard does it too: arrows move, Enter sets the second line, Escape lets go.
- The light has a dark middle on a light page, where white could not be seen.

## Known differences from the original
- The original shows more of the app around it. The coin and its prices here are made up.
