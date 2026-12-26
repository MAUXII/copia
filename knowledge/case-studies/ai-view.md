# AI View

## Sources
- Started from: [post](https://x.com/rpavlini/status/2089857783537524980) by Robert Pavlinić, found on Recent. Only the clip was used.

## Mechanism
- The page is one Markdown text. A small reader makes blocks, and each block has two views in the same grid cell, so nothing moves when they change.
- One CSS variable cuts both views at the same line. The sweep moves it.
- A canvas draws thin streaks and loose signs around that line. Each lives 40 to 150 ms.

## What Copia changed or added
- No second text to keep in step: the machine's view is the source of the page.
- A button copies the Markdown.
- The sweep can turn back in the middle.
- The view that you do not see is `inert`.

## Known differences from the original
- It reads the common part of Markdown. Images and nested lists are not in it.
