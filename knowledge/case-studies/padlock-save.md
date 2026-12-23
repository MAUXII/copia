# Padlock Save

## Sources
- Primary: [Padlock Save](https://designbookmark.com/motion/padlock-save) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values, our own copy and photos.

## Mechanism
- The shackle is one spring with its open position at -4 units. It drops on 1300 / 30 and rises on 260 / 24.
- Saving: the lock grows to 1.14 (520 / 16) and the shackle trembles by 0.35 units, for at least 0.5s.
- Saved: 70ms into the drop the body pops from 1.16 (520 / 16) and the pill dips to .97 in 260ms. It opens again after 1.7s.
- Failed: the shackle stops at -0.6, springs back up on 520 / 14, the lock swings (420 / 5, kicked at 260 and back by 220 after 160ms) and the pill shakes (700 / 12). It resets after 1.9s.
- Labels roll 20px: in on 420 / 32, out on 680 / 42, with up to 2px of blur. The width follows on 260 / 24.

## What Copia changed or added
- `onSave` takes a real promise. The shackle trembles until it settles, then locks or rattles. The original faked a failure on every third press.
- `labels` for each state.
- The status is cleared between saves, so a second "Saved" is announced too.
- The label keeps its natural width until the first save, so a font that loads late does not cut it off.

## Known differences from the original
- As in the original, a press during a save waits and saves again afterwards.
- With reduced motion the states change at once, without the tremble, swing or shake.
- The demo shows it at 2.1 times its size.
