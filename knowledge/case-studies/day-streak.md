# Day Streak

## Sources
- Primary: [adding to a streak by Caleb Wu](https://x.com/calebwu_/status/2035377140024115308), found through
  [bencho.dev](https://bencho.dev/finds/caleb-day-streak). Only the video was used. The code is our own.

## Mechanism
- **One clock**: the flame is a small canvas, and every frame is a function of the time since the last change. Nothing
  is stored, so pressing quickly can never leave a piece behind.
- **A new day**: the flame is gone after 0.12 s. Nine pieces swing down, round the left and into the middle in 0.95 s.
  A white star pops and shrinks until 1.36 s. From 1.28 s the new flame springs out of it, 24 percent taller at first.
- **Embers**: one every 0.46 s. Its number decides where it leaves and how big it is.
- **Number and week**: the changed digit comes from above with a 6 px blur. The week moves one place, and the dot of
  the new day pops 0.16 s later.

## What Copia changed or added
- Every tenth day (or your own number) the flame burns blue, with a bigger burst.
- Miss a day and the flame falls to pieces, and one cold ember stays until you start again.
- Closed, the pill still shows a small flame and the number. It opens by itself when a day is added.
- Four to seven days in the week, every colour is a prop, and it is dark grey on dark pages.

## Known differences from the original
- The pieces are orange from the start, where the original fades them in from black.
