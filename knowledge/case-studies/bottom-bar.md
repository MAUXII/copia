# Bottom Bar

## Sources
- Primary: [Bottom Bar](https://designbookmark.com/motion/bottom-bar) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring values and sizes, with our own demo.

## Mechanism
- Every tab is 44px tall: a 22px icon with 13px on each side, then a name whose width starts at 0. Each name has its own width spring (300 / 26), so while one opens the other closes and the tabs between them move over.
- The name's opacity is `open * 1.4 - 0.4`, so it only shows in the last 70% of the opening, and its 8px gap to the icon opens with it.
- The pill has springs for position and width (340 / 28). Their target is the picked tab's live `offsetLeft` and `offsetWidth`, read on every frame, so the pill chases a tab that is itself still moving.
- On a pick the icon drops to .72 with an upward speed of 6 and springs back on 520 / 14: that is the pop.
- Icon and name colours cross in 250 ms.
- When its container is too narrow, the whole bar scales down, with 12px kept free on each side.

## What Copia changed or added
- `color` on a tab: its icon, its name and the pill take that colour, and the pill crosses from one colour to the next as it travels.
- Controlled or uncontrolled, with a callback. The original only plays its own demo.
- It is a `nav` of buttons with `aria-current`. Arrow keys, Home and End move the focus, Enter picks.
- Names are measured again when a font loads or the text changes, and the loop sleeps once everything is at rest.
- Pressing the tab you are on still pops its icon.

## Known differences from the original
- The bar uses the theme's muted surface, and the pill is a 12% (light) or 16% (dark) wash of the picked colour instead of a fixed grey.
- It sits in the layout instead of being placed in the middle of the page, so pinning it to the bottom is up to you.
- With reduced motion it jumps to its new shape; the original only removes the overshoot.
