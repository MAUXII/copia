# Sidebar Collapse

## Sources
- Primary: [Sidebar Collapse](https://designbookmark.com/motion/sidebar-collapse) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values, our own copy and artwork.

## Mechanism
- One spring (260 / 24) drives the width between 212 and 64px. The rail is 10px of padding around 44px rows.
- Each label has its own spring (300 / 26) for opacity and a 10px slide. Opening, they start 60ms in and 40ms apart; closing, all leave at once.
- The arrow turns 180 degrees (300 / 22). The same value moves the toggle 4px to the rail's centre and fades the logo out in its first half.
- The highlight slides between rows on 380 / 28 and is as wide as the sidebar, so it folds with it.

## What Copia changed or added
- Unread counts. The badge's place, size and number are read from the width itself, so it lands on the icon's corner as an 8px dot exactly when the sidebar closes, and grows back when it opens.
- Controlled or uncontrolled page and open state, items and logo as props.
- `aria-expanded`, `aria-current`, visible focus rings, and names as native tooltips on the rail. Labels keep naming their buttons while hidden.
- With reduced motion it changes at once.

## Known differences from the original
- Icons come from lucide-react, and the surface is the theme's muted tone.
- The demo's logo is a plain gradient, without the original's grain.
