# Amount Pad

## Sources
- Primary: [Amount Pad](https://kokonutui.com/docs/inputs/amount-pad) by Kokonut UI (MIT). The code is adapted, not rewritten; see `licenses/kokonutui.md`.
- Demo avatar: [Notionists](https://www.dicebear.com/styles/notionists/) by Zoish (CC0), drawn by DiceBear.

## Mechanism
- Every typed character has an id. Commas are keyed by the digit they sit in front of, so they keep their identity while digits move around them.
- A digit drops in from -22 px with 2 px of blur on a 520 / 30 spring (mass 0.8). It leaves 18 px down in 140 ms. Neighbours slide with `layout="position"` on 500 / 40.
- After the point, faint zeros hold the place of the cents still to come.
- The amount is 56 px and scales down on a 380 / 34 spring to stay on one line.
- A refused key shakes the amount: x `0, -10, 9, -6, 4, 0` over 360 ms. The cap message stays 1.8 s.
- After Send the pill folds into a 44 px green circle on a 280 / 22 spring and the tick draws in 300 ms. After 1.6 s the amount clears and the pill opens.

## What Copia changed or added
- Hold delete for 450 ms to clear the whole amount.
- The balance caps the amount too, with its own message. Before, you could send more than you had.
- Fixed: the amount stayed small after deleting. The width was measured with `scrollWidth`, which still counted the digit on its way out; `offsetWidth` does not.
- `successColor`, `errorColor` and `avatarColor`. Left out, the original light and dark pairs apply. Text on `successColor` turns black or white by its lightness.
- Preset buttons have a focus ring like the rest.

## Known differences from the original
- `recipient`, `max` and `balance` have no made-up defaults; the demo passes the original ones. The avatar is a URL you pass, not a call to DiceBear.

## Visual redesign
- From 400 px of container width the keypad moves beside the amount, which aligns left; below that it stacks as before.
- Keys are text on nothing, with a 56 px circle that shrinks to .92 while pressed.
- One quiet line under the amount rolls between the balance, a cap and "Sent to". Send only says Send; its label for screen readers has the amount.
- `presets` is empty by default. The original shows 20, 50 and 100.
