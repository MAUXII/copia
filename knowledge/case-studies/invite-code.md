# Invite Code

## Sources
- Primary: [post](https://x.com/MoizArshi29/status/2125111499048071528) by Moiz Arshi, found on [DesignBookmark](https://designbookmark.com/inspirations/interface/invite-code-that-rerolls-moizarshi29). No code was published: rebuilt from the clip, frame by frame.

## Mechanism
- Read from the clip (shown at 2x): a pill 46 px tall and about 220 px wide, a 17 to 18 px code with wide tracking, two 26 px icon buttons.
- Reroll: every character changes face each 50 ms in a random grey (42 to 84%). After 250 ms they settle from the left, 62 ms apart. Each lands from 0.3 em above with 2 px of blur in 160 ms. The arrow turns once in 420 ms.
- Copy: the word "Copied" opens beside the icon and widens the pill by about 32 px on a stiff spring (520 / 36). The copy icon gives way to a tick that draws itself.
- At the same time a highlight crosses the code in 340 ms, holds, and fades in 240 ms. A ripple runs with it: each character lifts 4 px, 34 ms after the one before.
- The confirmation folds away after 1.9 s, or at once when you reroll.

## What Copia changed or added
- `onReroll` can return a promise. The characters tumble until the code arrives, and the old one comes back if it fails.
- `onCopy` for your own copying; nothing is confirmed when copying fails.
- The new code and the copy are announced to screen readers. The icons have names.

## Known differences from the original
- Each character sits in a cell of fixed width, so the pill does not twitch while they tumble. In the clip it moves by a few pixels.
- The demo shows it at 1.7 times its size, and leaves your clipboard alone while it plays by itself.
