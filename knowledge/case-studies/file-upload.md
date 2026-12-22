# File Upload

## Sources
- Primary: [File Upload](https://kokonutui.com/docs/inputs/file-upload) by Kokonut UI (MIT, code adapted)

## Mechanism
- A queue runs up to three uploads at once, each with its own AbortController. Without `onUpload` it simulates one in uneven 80ms steps.
- A file dragged anywhere over the window wakes the zone, and a drop that misses it does not make the browser open the file.
- Progress moves with a 200ms linear transition, as in the original, but here it is a `clip-path` rising up a 104 x 132 sheet.
- The sheet falls for 300ms on an accelerating curve from where it was let go. On landing it squashes to 84%, the zone drops 9px and both spring back (520 / 16).
- Done: the original's check draws in 320ms, the fill turns green in 300ms and the sheet hops 9%.

## What Copia changed or added
- The file is the object. Pictures develop from grey to colour with the progress; other files fill with colour under their extension.
- Visual redesign: one borderless drop zone with one file and two lines of text. The list, its limit and the per-file rows come back with `multiple`; the size and type hints show only when you set them.
- With one file, a new one replaces the old. The original stops at its limit and asks you to remove it first.
- `ref` with `add` and `clear`.
- Fixed: the words under a drag changed while they were the drag target, which could leave the zone awake after the file left the window.

## Known differences from the original
- `multiple` is off by default (it was on), and there is no default size limit (it was 5 MB).
- No "Clear all" button; use `clear()`. At most five sheets are drawn; the rows show every file.
- The landing, squash and hop are Copia's; the original grows a row in a list.
