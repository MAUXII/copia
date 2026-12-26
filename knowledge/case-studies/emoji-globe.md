# Emoji Globe

## Sources
- Started from: [post](https://x.com/jh3yy/status/2116321049851908266) by Jhey, found on Recent. Only the clip was used.

## Mechanism
- About 150 points spread evenly over a ball (golden angle). Each emoji is one small picture, and only the pictures move.
- Yaw and pitch turn the ball. For a match, both have a goal on the shorter way round, with a spring.
- The search band is an SVG arc with the text on a path. A real, clear input lies over it with the same shape, so typing, paste and selection work.

- The emojis are Apple's on every system. Outside macOS and iOS the pictures come from `emoji-datasource-apple` on a CDN, about 6 kB each. They start when the pointer or the focus reaches the field, the front of the globe first, and each one grows in when it is there. If it does not come, the system draws it.
- A text field cannot show pictures. Its letters are clear, and a copy lies over it. In the copy the system's emoji keeps the width and the picture covers it, so the caret stays right.

## What Copia changed or added
- `emojiUrl` takes any other set, and `null` uses the emojis of the system. `EmojiText` shows the same emojis in your messages.
- Up and Down step through the matches, Enter picks, and the name is read out.
- The emoji flies to the end of the message.
- The globe follows the theme. The original is always dark.

## Known differences from the original
- Only the common emojis are in the list. Give `emojis` for the full set.

## Licence note
- The art of these emojis belongs to Apple. No picture is in this repository. For a set with an open licence, point `emojiUrl` at Twemoji or Noto.
