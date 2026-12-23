# Typewriter Keyboard

## Sources
- Primary: [iOS keyboard as a typewriter](https://x.com/soybonjour/status/2125285106591936993) by Soybean°, seen on [DesignBookmark](https://designbookmark.com/inspirations/interface/ios-keyboard-as-a-typewriter-soybonjour). No code was published: rebuilt from the clip.

## Mechanism
- Measured on the clip: a key is 125 wide on a pitch of 142, in rows 165 apart, with 17 levers a little over a third of a pitch apart. The plate here is 436px, so a key is 36px on a pitch of 41.
- First beat: the key drops about a fifth of its width in 60 ms, shrinks to 95% and darkens to 82%, and is back up about 200 ms after the press. The stem under it goes along.
- Second beat: after the key is up, the lever nearest to it drops 7px in its slot and returns, 170 ms in all.
- Levers, hooks, joints and brackets are one SVG behind the keys. Bars are rects, not strokes, because a gradient on a perfectly vertical stroke has no box to paint in and disappears.
- The paper moves, not the levers: a motion value counts columns in `ch`, so each letter lands over the same guide and the paper steps on (stiffness 900, damping 46). A new line sweeps it back (190, 24).

## What Copia changed or added
- The strip of paper, wound on a roller. A letter is printed when its lever strikes, a hair off the line and with slightly uneven ink.
- A real text field sits behind the keys. Point at the machine and type: your keyboard drives the same keys. Shift, a layer of numbers and signs, delete and return all work.
- `press()` on the ref types from code, and every material is a colour prop.

## Known differences from the original
- No phone, suggestion bar, globe or microphone. A full stop takes the place of the emoji key.
- The lever strikes 220 ms after the press rather than about 330 ms, so the letter does not trail the finger too far. `strikeDelay` changes it.
- The rows are slightly closer together, so the paper fits above.
- The letter face depends on the system: Bookman or Rockwell where installed, Georgia otherwise.
