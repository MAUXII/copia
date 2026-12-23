# Keycap Press

## Sources
- Primary: [Keycap](https://designbookmark.com/motion/keycap-press) by DesignBookmark. Rebuilt from the free public preview video. The original's code is a paid product and was not used; every number below was measured on the video, frame by frame, or fitted to it by eye.

## Mechanism
- The key has three parts. The sides are a 240px box in a 252 x 164px socket, the front is a trapezoid, and the 208 x 104px face sits on top with a lighter rim around a dish. All of them are shades of one colour.
- The foot of the key never moves. One value drives the face, and the sides follow at 76% of it while the front path is redrawn, so the skirt gets shorter as the key sinks.
- A press takes the face down 21px in about 50 ms (spring 2400 / 62) and widens it by 2%. It comes back with one clear overshoot (485 / 13), which in the video crosses rest after 85 ms and peaks 50 ms later.
- The label rolls to the next word during the stroke: in with 420 / 32, out with 680 / 42, 2px of blur, masked at both edges.
- One number, how far the caret has got, drives the line above. The caret glides over measured letter positions at 45 ms a letter; each letter is a ghost until the caret reaches it, then hops up 8px (520 / 20).
- The last press turns the key green in 140 ms and it settles 6px lower than before: latched.
- Pressing the sent key runs the caret back over the text at 26 ms a letter.

## What Copia changed or added
- Async sending: while `onSend` is pending the key stays down. It latches when the promise resolves, and springs back up in its own colour if it returns `false` or rejects.
- With a mouse or the keyboard, words are typed on the way down, like a real key. The send waits for the release of the mouse, so sliding off cancels it. On touch everything waits for the tap, so scrolling never types.
- Works at any speed: fast presses queue letters, and the caret catches up.
- A light key for light mode, and a soft light on the rim, the dish and the socket. The original is flat and was only seen in dark.
- Reduced motion shows the same states without travel or a blinking caret.

## Known differences from the original
- Springs are fitted by eye, so they are close and not identical.
- It is not related to the three glass keys on Copia's home page: those are a three.js ornament, this is one wide key in a socket, drawn with HTML and one SVG path, that types.
