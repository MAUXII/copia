# Emoji Globe

## Sources
- Started from: [post](https://x.com/jh3yy/status/2116321049851908266) by Jhey, found on Recent. Only the clip was used.

## Mechanism
- About 150 points spread evenly over a ball (golden angle). Each emoji is drawn once on a small canvas. After that only pictures move.
- Yaw and pitch turn the ball. For a match, both have a goal on the shorter way round, with a spring.
- The search band is an SVG arc with the text on a path. A real, clear input lies over it with the same shape, so typing, paste and selection work.

## What Copia changed or added
- Up and Down step through the matches, Enter picks, and the name is read out.
- The emoji flies to the end of the message.
- The globe follows the theme. The original is always dark.

## Known differences from the original
- Only the common emojis are in the list. Give `emojis` for the full set.
