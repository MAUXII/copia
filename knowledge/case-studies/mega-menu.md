# Mega Menu

## Sources
- Primary: [Mega Navigation with directional hover by Osmo](https://www.osmo.supply/resource/mega-navigation-directional-hover). Only the video was used. The code is our own.

## Mechanism
- **One panel**: all menus share one panel whose height is a spring (0.5 s, no bounce) on the measured height of the content.
- **Direction**: the new index minus the old one gives the side. The new columns come in from it by 44 px, 22 ms apart, while the old ones leave by 36 px the other way. The first opening rises instead.
- **Dimming**: the page is darkened by one shadow with no end, so there is no overlay to stack and no portal.
- **Way down**: a pointer that moves mostly down gets 220 ms before a neighbour may take over.

## What Copia changed or added
- A pill that slides from link to link inside a column.
- Arrow keys between triggers, down into the panel, Escape back to the trigger.
- Container queries: three sizes of the same menu, down to two columns on a phone.
- A column can hold anything, such as a card with a photo.

## Known differences from the original
- Smaller type and padding on narrow containers, so the menu also fits beside other content.
