# Liquid Arrow Button

## Sources
- Started from: [post](https://x.com/koppkev/status/2118648019490934950) by Kopp, found on Memorables. Only the clip was used.

## Mechanism
- Two shapes, a pill and a drop, go through a blur of 6 px and an alpha curve of 24 / -11. Text stays outside the filter, so it never melts.
- At rest the drop is 12 px inside the pill, which draws the neck. Pointed at, it goes 12 px away: the neck gets thin and snaps on the way.
- The arrow turns by 45 degrees on the same spring (340 / 21).

## What Copia changed or added
- The drop leans to the pointer.
- A press fires the arrow and the next one comes in from behind.
- Works as a button or a link, with the keyboard and with your own icon.

## Known differences from the original
- The pill of the original stays white. Ours follows the theme.
