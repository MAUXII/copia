# Notification Stack

## Sources
- Primary: [Notification Stack](https://kokonutui.com/docs/cards/notification-stack) by Kokonut UI (MIT, code adapted)

## Mechanism
- Every card is absolutely placed in a list whose height animates. In the pile each card sits 10px lower and 5% smaller than the one in front, two deep; open, they stack with 8px gaps. Both use a 300ms `cubic-bezier(0.23, 1, 0.32, 1)`.
- Heights are measured with a ResizeObserver, so cards of different heights still line up at the bottom of the pile.
- A swipe locks to an axis after 6px and writes straight to the element. It dismisses past 100px or on a flick over 0.11 px/ms, read from the last 80ms.
- A card that stays springs back critically damped (stiffness 520) with the speed it was released at. A dismissed one leaves at its own speed, at least 1400 px/s, gaining 4200 px/s².
- Delete, Backspace and the close button throw the card too, and focus moves to the next card.

## What Copia changed or added
- `stagger`: cards leave the pile front first and return back first, 45ms apart. `stagger={0}` gives the original's single move.
- New notifications: the original reads its list once. Here a new item at the front lands on the pile.
- `open` to control the fan; Escape or a press outside gathers it.
- Visual redesign: borderless 28px cards on the muted surface, one icon, one title and one line. The cards behind get a darker tone instead of a border and shadow. The heading with "Show all" and the time are optional, and the sample notifications moved to the demo.
- Fixed: the close button's Delete and Backspace keys no longer dismiss through the card; a tap opens and closes the pile on touch (focus kept it open); an emptied stack no longer computes a height that is 10px short.

## Known differences from the original
- One line of body text instead of two.
- The close button is inside the card, on the right, and does not show on touch screens, where you swipe.
- Ids must be unique over time: a dismissed id stays dismissed.
