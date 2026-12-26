# Feature Panel

## Sources
- Started from: [post](https://x.com/shlok776/status/2118702944694509637) by Shlok Negi, found on Recent. Only the clip was used.

## Mechanism
- The thin line is the clock: one linear animation from 0 to 1. A pointer over the list pauses it, and it goes on from the same place.
- The grey box is one shared element that moves between rows. Text rows open with their height.
- Dots live in groups of 14 on a 5 x 5 grid at the edges. On a change every dot gets a push and a new seat, each with its own spring (60 to 170).
- Nothing is drawn while the panel is out of view.

## What Copia changed or added
- A real tab list: arrows, Home and End work.
- `example` takes any React node.
- Two columns from 440 px, one below that.

## Known differences from the original
- The original has photos behind some panels. Ours are flat colours.
