# Password Strength

## Sources
- Primary: [Password Strength](https://designbookmark.com/motion/password-strength) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React and motion with the same spring and timing values, our own copy.

## Mechanism
- Score: 1 for 6 characters, +1 for 8 with both cases, +1 for a number, +1 for a symbol in 10 or more.
- Four bars, each with its own width spring (260 / 24), 60 ms apart. They share one colour: red, orange, yellow, green.
- The word under them rises 6px on 300 / 24.
- The eye runs on 300 / 24: the slash is a 22px dash that draws in or out, and the pupil goes between half and full size.

## What Copia changed or added
- The hint on the right names the next thing missing. The original shows a fixed list of rules.
- Opening the eye sweeps the characters out of their dots, starting from the eye, 28 ms apart; closing sends them back. The real input stays on top with transparent text, so caret, selection, paste and password managers are native.
- A monospaced field, so dots and characters share one width and the caret stays aligned.
- Bars drain from the right when the score drops, and the colour change is eased over 300 ms.
- `rate` accepts any scorer, such as zxcvbn.
- In light mode the word is mixed with black: the bare yellow and green cannot be read on a pale surface.
- Pressing the eye keeps the focus and the caret in the field.

## Known differences from the original
- The label is a heading on a muted card instead of a small line over the field.
- Browsers mask with their own dot. Where that glyph is missing from the mono font, the caret can sit slightly off while the password is hidden.
