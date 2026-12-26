# Window Transition

## Sources
- Primary: [Masked Window Page Transition](https://www.osmo.supply/resource/masked-window-page-transition) by Osmo. Only the public clip was used, never the code of the members' area.

## Mechanism
- The new page is at its full size from the start. A `clip-path` with round corners is the window, and the page moves with it, so its middle stays in the window.
- Rise until 46%, growth until 50%, opening from 48% on, each with a quintic curve.
- The old page gets 7% bigger and 30% darker.

## What Copia changed or added
- No library and no router: change `page`, and it runs.
- `origin` lets the window start at the button that was pressed.
- The old page cannot be pressed or read while it goes.

## Known differences from the original
- The original moves the old page up. Ours comes a little closer.
