# Springy Input

## Sources
- Primary: [Springy Input](https://designbookmark.com/motion/springy-input) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values, our own copy and artwork.

## Mechanism
- The real input stays on top with transparent text, so typing, selection, paste and autofill are native. Under it, one span per letter.
- Each change is compared with the previous text from both ends. New letters drop in over 500 ms (from 14px, -16deg, half size, 3px blur), 18 ms apart in a paste. Removed ones float up 18px over 340 ms from where they were.
- The caret runs on 700 / 32 and gets up to 7px longer with speed / 80, trailing behind the direction of travel. It blinks after 550 ms at rest.
- The label floats on 420 / 26, to 70% size and 13px up.
- Wrong value: letters shake 14 ms apart over 460 ms and the field gets a 420 px/s push on 700 / 10.
- Right value: letters fly up 28px, 16 ms apart; then the field closes to 232px on 300 / 20 and the check draws itself. It opens again on 240 / 20.

## What Copia changed or added
- `onSubmit` may return a promise: the arrow pulses while it waits, and a message (or a rejection) shakes the letters like any other error.
- `validate` for other kinds of values, and `resetAfter`, which can also keep the pill.
- The caret follows the arrow keys. The original uses an email input, which hides its selection from scripts, so its caret always stayed at the end.
- Emoji stay whole, the pill grows for longer texts, and the error colour is darker in light mode so it can be read.

## Known differences from the original
- With reduced motion letters appear in place, without bounce, shake or stretch.
- The email check runs in the component; the input itself is a text input with the email keyboard.
- Surfaces use the theme's muted colour instead of the original's card greys.
