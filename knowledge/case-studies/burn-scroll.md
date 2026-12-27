# Burn Scroll

## Sources
- Copia original (Components collection). The idea of a section that burns away comes from the [burn scroll transition](https://www.osmo.supply/resource/burn-scroll-transition) of Osmo, seen only as a video.

## Mechanism
- **Stage**: the block is as tall as all its sections and holds one sticky stage. It measures the box that scrolls, not the window, so it also works inside a scrolling panel.
- **Edge**: five lines of layered noise climb the page. Four are filled with char, ember, flame and glow. The fifth is a `clip-path` on the next section, so the new page starts exactly where the fire ends.
- **Layers**: every line has its own thickness along the way, so the bands pinch and swell. Tongues are squared noise that is only added while the fire is fed.
- **Heat**: scroll speed feeds the fire fast (rate 9) and lets it die slowly (rate 2.6). Standing still leaves a thin band of embers. Sparks are at most 36 circles.
- 16% of every section is rest, so a section is whole before the next one starts to burn.

## What Copia changed or added
- Four colours, heat, thickness and sparks are props. Any content can be a section.
- Tab into a covered section scrolls to it. Reduced motion keeps a still edge that follows the scroll.

## Known differences from the reference
- The reference burns once between two images. This one goes through any number of sections, both ways.
