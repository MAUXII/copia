# Pull Cord

## Sources
- Primary: [Pull Cord](https://kokonutui.com/docs/buttons/pull-cord) by Kokonut UI. MIT; the code is adapted, not rebuilt. See `licenses/kokonutui.md`.

## Mechanism
- The cord is a Verlet chain: 12 links of 8.5 px, stepped at 120 Hz with gravity 1400 and damping 0.992. A link never moves more than 4 px in one step, so a stretched cord does not fly into the shade.
- 14 constraint passes per step pull each link back to its length. A second constraint keeps points two links apart at least 1.9 links from each other (stiffness 0.8), so the cord bends in curves instead of kinks.
- You hold the link nearest to where you grabbed. Past its length the cord stretches by `34 * (1 - exp(-d / 34))`, so it slows down instead of hitting a wall.
- The switch clicks during the pull, at 22 px of stretch, and re-arms when the stretch falls under 40% of that.
- Each frame writes one smoothed path (quadratic curves through the midpoints) to the cord and to a 22 px wide invisible copy that catches the pointer. The bead turns with the last link.
- The loop sleeps after 24 frames with less than 0.015 px of movement. React only renders when the switch clicks.
- Colours cross-fade in 300 ms.

## What Copia changed or added
- A `ref` with `pull()`: an unseen hand takes the bead 64 px down and 12 px sideways in 0.34 s through the same simulation, so the cord stretches, clicks and swings back. You can take the cord from it. Under reduced motion it only flips the switch.
- Colours as props: `bulbColor`, `litColor`, `unlitColor`, `shadeColor`, `cordColor`, `beadColor`. `status` replaces the second line of text.
- Fixes: a second finger on the card moved or dropped a cord held by the first; the reduced motion setting was read only once; under reduced motion the simulation kept running after release.

## Known differences from the original
- The card is white when the lamp is on and near black when it is off, in both themes, as in the original: the lamp lights its own card. Set `litColor` and `unlitColor` to change that.
