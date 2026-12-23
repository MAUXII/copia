# Cart Button

## Sources
- Primary: [Cart Button](https://kokonutui.com/docs/buttons/cart-button) by Kokonut UI (MIT, code adapted)

## Mechanism
- "Add" opens into a stepper in place in 320ms, and the + stays where it was, so a second tap lands on it.
- Mouse presses step on pointer down; touch waits for the lift, because the finger may be starting a scroll. Holding waits 380ms, then repeats from 150ms down to 55ms, each wait 0.82 of the last.
- A hold on − stops at one. At one, − becomes a bin.
- Digits roll one by one, keyed from the right (240ms, `cubic-bezier(0.23, 1, 0.32, 1)`).
- At the limit the count shakes and "Limit n per order" shows for 1.6s.

## What Copia changed or added
- The throw: every step up sends an item from the + in a 500ms arc, 84px high. Sideways it slows down (`1 - (1 - p)^1.7`), so it ends falling almost straight into the basket, between the back rim and the front.
- On landing the basket drops 6px, tips 4 degrees and springs back (520 / 16). The count rolls then, not on the press.
- Taking one away while it is still in the air turns it round; otherwise it jumps out toward the −. Quantity changes from the parent throw items too, five at most.
- Visual redesign: one 356 x 92 pill on the muted surface instead of a list of products with a subtotal. `quantity` and `onQuantityChange` are enough to build that list.
- The + is one button in both states, so focus never has to move when the pill opens.
- Fixed: in controlled use, a parent that refused a change left the button counting from the refused number.

## Known differences from the original
- The pill keeps its width and colour when it opens. The original grows from 80 to 108px and turns dark.
- The order sheet (`items`, `currency`, `onCheckout`) is not included.
- With reduced motion nothing flies; the basket and the count change at once.
