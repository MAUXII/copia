# Light Transfer

## Sources
- Primary: [Send Money by Yaël Bienenstock](https://www.spottedinprod.com/yael), found on Spotted in Prod. Only the video was used. The code is our own.

## Mechanism
- **Water**: one WebGL quad behind the keys. Each press leaves a spot of light. The ground is looked up through a slow swell, so the spots flow into one pool with a rim in the second colour.
- **Wave**: rings that run away from the button across the whole screen in 1.7 s.
- **Bending**: real HTML, not a picture of it. Every letter is a part, and reads how far the wave is from it to move, turn and stretch. The two account plates are bent by a `clip-path` polygon made of a rounded box, point by point.
- **Leaving and arriving**: parts are marked to stay, go or come. The wave takes the keys and accounts with it, and the receipt appears letter by letter where it has passed.

## What Copia changed or added
- The wave waits for `onSend`. If it fails nothing leaves, and a message says so.
- It knows the balance: too much shakes the amount and says what is there.
- Typing on a real keyboard works, including Backspace and Enter.

## Known differences from the original
- The original runs on a phone. Copia puts the keys beside the amount when the stage is low and wide.
- The light is a little calmer in the dark theme, so the keys stay easy to read.
