# Tracking HUD

## Sources
- Original piece by Copia. The look comes from blob tracking, a well-known effect made with TouchDesigner.
- The photo is by steph, from Lummi, credited in `meta.json`.

## Mechanism
- **Search**: the picture is drawn into a copy 176 px wide. For every pixel the mean of its neighbours is taken away, so what stands out is left over.
- **Islands**: inside a circle round the pointer, bright pixels that lie at most two steps apart are one thing. An island that is too big is searched again with a higher bar, up to five times.
- **Tracks**: every 55 ms each thing goes to the nearest box, so a number stays with what it was given to. The boxes move on springs.
- **Pixels**: the inside of a box is drawn again from the picture, inverted, in black and white, enlarged or as a mosaic.

## What Copia changed or added
- The pixels are really searched. It works on any picture, and on a video frame by frame.
- A press pins the thing under the pointer, and `onPin` tells you where it is.
- It looks around by itself while nobody points. Labels drop out where it gets crowded.

## Limits
- It follows contrast, not meaning. It does not know what a car or a person is.
