# Next Word

## Sources
- Copia original (Components, AI interfaces). The stack of likely words comes from the [predictive text](https://www.osmo.supply/resource/predictive-text) of Osmo, seen only as a video.

## Mechanism
- **States**: writing, thinking, choosing, done. At a choice the candidates stack under the caret with their odds, the marker runs through them, and the taken word slides up into the line.
- **Branches**: every option can carry its own `then`, a list of steps. The sentence is a path through a tree, so going back means cutting the path and walking on.
- **Reopening**: chosen words stay marked with a faint line. Pressing one shows its options again, and another pick writes the rest anew.

## What Copia changed or added
- The odds can be hidden. `speed` sets the pace, `explore` turns reopening off, `onComplete` gives the final text.
- Chosen words are real buttons with a list of options. Screen readers get the whole sentence once, not letter by letter.

## Known differences from the reference
- The reference plays a fixed sentence. This one lets the reader take another road.
