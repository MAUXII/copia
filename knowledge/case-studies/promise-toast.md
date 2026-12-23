# Promise Toast

## Sources
- Primary: [Promise Toast](https://kokonutui.com/docs/feedback/promise-toast) by Kokonut UI. MIT; the code is adapted, not rebuilt. See `licenses/kokonutui.md`.

## Mechanism
- `usePromiseToast()` keeps the list; `show(task, options)` takes the work as a function, so a retry can run it again.
- One ring is the status: a 30% arc turning every 0.9s, it closes in 350ms, then draws the check (250ms) or the mark (200ms) after 200ms.
- Titles swap with 6px of travel and a 2px blur in 220ms.
- The stack is a spring (380 / 34): behind the front, each toast sits 12px higher and 5% smaller; hover or focus fans them out with 8px between.
- A done toast stays 5s. The ring in Undo drains with it and stops while hovered, focused or in a hidden tab.
- Swipe right past 100px, or flick faster than 400px a second, to dismiss.

## What Copia changed or added
- The shape. Each toast is laid out at the size of its text, and the card springs to that size (380 / 27, a little looser than the stack): narrow while it works, wide with Undo, tall with a full-width retry. Behind the front, toasts take the front one's shape until the stack fans out.
- `duration`, button labels, `retrying` and `undo.error` texts, `successColor` and `errorColor`.
- Fix: every step of a count was read out by screen readers. One status line now speaks once per change.
- Fix: retrying after a failed undo ran the task again instead of the undo, and showed the task's error.
- Fix: a task that throws before its first `await` broke `show`; it now fails like any other. A late `report` is ignored.
- Fix: pressing Undo or Retry with the keyboard lost the focus. The toast keeps it, so Escape still works.
- Fix: the empty area around the toasts swallowed clicks meant for the page. It now does so only while the stack is open.
- Fix: toasts hidden behind the front one could still be tabbed to.

## Known differences from the original
- One soft surface with no border or shadow; a 3px gap in the page's colour keeps the toasts apart.
- Counted work fills the whole toast instead of a 2px line at its edge, and the ring has a faint track.
- The result lands with a small knock on the ring (1.16 to 1), and the second line comes 45ms after the title.
- Type is 17 and 13px instead of 14 and 12.5, and toasts are 80px high instead of 64. The close button sits on the corner.
- The original's demo card with three tasks is gone. The demo is one toast; its trigger shows only once the toast has left, and every other run fails once.
