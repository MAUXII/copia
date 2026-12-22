# Fan Cards

## Sources
- Primary: [Fan Cards](https://designbookmark.com/motion/fan-cards) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React and motion with the same springs and geometry, our own copy and photos from Lummi.

## Mechanism
- One spring (220 / 18) opens the hand. With `d` = places from the middle: x goes from 6 to 78 px per place, rotation from 3 to 12 degrees, and the outer cards sink 12px. Everything turns around the bottom edge.
- The card under the pointer lifts 22px on 420 / 20, grows to 1.06 on 420 / 22 and comes to the front.
- A press kicks the lift spring upwards at 260 px/s, so the card hops.
- The open hand is 380px wide and shrinks as a whole in narrower places.

## What Copia changed or added
- Picking: the card you choose stays on top when the fan closes (`front`, `defaultFront`, `onPick`).
- Works for any number of cards; more than three share the same width.
- Keyboard: focus opens the fan, the arrows browse, Enter picks, Escape closes.
- Touch: the first tap opens, the next one picks, a tap elsewhere closes. In the original the fan closes as soon as the finger leaves.
- The hit area stays where the card rests while its face lifts. In the original a pointer on the bottom edge loses the card as it lifts, and it flickers.

## Known differences from the original
- The placeholder lines and the number are gone: picture, title and one quiet line.
- A 3px gap in the background colour separates the cards, on top of the original's slight tone steps.
- With reduced motion every state is reached at once and there is no hop.
