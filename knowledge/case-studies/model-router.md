# Model Router

## Sources
- Primary: [Model router by Maxim Kuznetsov](https://x.com/disarto_max/status/2106420376548815238), found through
  [bencho.dev](https://bencho.dev/finds/disarto_max-model-router). Only the video was used. The code is our own.

## Mechanism
- **Lines**: one canvas. All routes share a line up to 20% of the width, part with an ease until 50%, and run straight to their model. The band is as thick as the share of requests.
- **Packets**: `density` a second leave the gateway and choose their line by chance, weighted by the shares. Each has its own pace, within 12%.
- **A change of mode** moves the shares with an exponential ease; packets already under way keep their line, so the change travels along the picture.
- **Digits**: every digit is a column of ten that slides to its number.

## What Copia changed or added
- Press a model to take it down. Its line breaks into dots, the packets on it turn red and run back to the fork, and its share goes to the next model that works.
- Price, wait and the difference with what is live follow the real shares.
- Point at a model to dim the others. `Make live` turns the picked mode into the one the rest is compared with.

## Known differences from the original
- The model names are made up.
