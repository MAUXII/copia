# Leather Wallet

## Sources
- Primary: [card wallet by Chánh Đại](https://x.com/iamncdai/status/2117279668240044542), found through
  [bencho.dev](https://bencho.dev/finds/iamncdai-card-wallet). Only the video was used. The code is our own.

## Mechanism
- **Layers**: a dark lining, the cards in order, then one SVG path for the front with the thumb notch cut out of its
  rim. Cards that are tucked in still show through the notch.
- **Leather**: turbulence lit from the top left (`feDiffuseLighting`), laid over the colour in soft light, plus a
  light rim and a thread drawn twice, once in black one unit lower.
- **Places**: each card only knows how far its top is from the rim. Looking out it is 2.4 em per card, pulled out
  14.4 em, tucked in just below the rim. A spring (300, 29) goes from one to the other, 55 ms apart when they come out.
- **Room**: pointing at a card moves the ones in front down and the rest up by half an em, so more of it shows.
- **Shine**: a skewed band of white runs over the front card once the wallet has opened, and over each card you take.

## What Copia changed or added
- Cards can be pulled up and pushed back by hand, with speed and a heavy end.
- "Activity" opens the last three payments on the card itself.
- Arrow keys go through the cards, Escape puts one back, a press on the leather tucks everything in.

## Known differences from the original
- The grain is deeper than in the video. `grain={0.2}` comes close to it.
