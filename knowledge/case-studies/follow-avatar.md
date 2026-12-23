# Follow Avatar

## Sources
- Primary: [Follow Avatar](https://designbookmark.com/motion/follow-avatar) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values, our own copy and artwork.

## Mechanism
- Your picture is one element in the card with two homes: 12px inside the button and the front of the stack. A trip value (spring 170 / 20) goes 0 to 1 between them, and `sin(pi * trip) * 26px` lifts it into an arc.
- Follow: it slides 12px into the button (280 / 22) while it scales up from 0 (520 / 16). It leaves after 340ms, and the stack steps right by one 17px slot after 420ms (260 / 24).
- At 97% of the trip it lands: the scale jumps to 1.22 and springs back (520 / 16), and the count goes up.
- Each 24px picture has a radial mask with a 14px hole centred on the one in front of it. The mask reads the live positions, so the ring gap travels with them on any background.
- The count is made of digit drums (300 / 24); each higher place waits 45ms, so a carry ripples left.
- The label rolls 20px: the new one in with 420 / 32, the old one out with 680 / 42, with up to 2px of blur tied to the opacity.
- Unfollow runs the trip backwards; after 550ms the picture sinks into the button.

## What Copia changed or added
- Async follow: `onFollowingChange` may return or resolve to `false`, or reject. The card then goes back, and the picture travels home.
- Controlled or uncontrolled, any count (digits are added when 999 becomes 1,000), any number of pictures.
- Presses are never dropped. The original ignores them for 600ms; here a new press takes over from wherever the picture is.
- With reduced motion everything jumps to its end state.

## Known differences from the original
- Pictures are plain gradients or images, without the grain of the original.
- Uses the site's muted surface instead of the original's white card in light mode.
