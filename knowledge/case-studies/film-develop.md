# Film Develop

## Sources
- Started from: [post](https://x.com/dev_ya/status/2118030724955852945) by Yanis Lebzar, found on Memorables. Only the clip was used.

## Mechanism
- A WebGL shader draws the photo. Each point has its own time: progress x 1.75, minus slow noise. When that time passes the brightness of the point, it appears, so dark parts come first.
- The picture is silver on paper until about 60% of the upload. Then the colour fades in.
- The surface moves a little with a second noise until the upload is done. After that nothing runs.

## What Copia changed or added
- The original goes from pale to full with a fade. Ours develops point by point, with a wet edge that travels over the paper.
- Drop or choose a file. The type and the size are checked, and a wrong file gives a message.
- `report` connects it to a real upload. Paper colour is a prop.

## Known differences from the original
- The project editor around the photo in the original is not part of this piece.
