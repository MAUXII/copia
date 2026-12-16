# Command Button

## Sources
- Primary: [Command button](https://designbookmark.com/motion/command-button) by DesignBookmark (React, Tailwind v4, Motion, MIT, one file)

## Mechanism
- One `motion.div` with `layout`: its width goes from `auto` to the `width` prop, on a spring of stiffness 300 and damping `34 - bounce/100 * 20` (bounce 30 gives damping 28).
- Button and field swap inside `AnimatePresence mode="popLayout"`, each fading through `blur(4px)` for 180 ms on `cubic-bezier(.23,1,.32,1)`, the incoming one delayed 60 ms.
- The press is a motion value with a spring on it (520 / 34, mass 0.6) scaling to 0.97, so key and pointer presses never re-render.
- Global `keydown`/`keyup` listeners light the key caps for the held modifiers and key. The physical key is matched too (`e.code`), because Option changes `e.key` on a Mac.
- Only a trusted event takes focus, so a scripted demo never steals the caret.

## What Copia changed or added
- Follows the light and dark theme (`bg-muted`, `text-foreground`, `bg-foreground/[.07]` caps) instead of a fixed dark palette.
- `open` / `onOpenChange` to control it from outside.
- An async `onSearch`: when it returns a promise, a spinner replaces the Esc cap until the promise settles.
- Named export, `cn`, lucide icons.

## Known differences from the original
- Focus moves to the field in an effect after opening, not at the start of the field's animation.
