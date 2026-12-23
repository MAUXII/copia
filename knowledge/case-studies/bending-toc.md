# Bending Contents

## Sources
- Primary: [a page navigation whose line bends out for the section you're on](https://x.com/keviduk/status/2125963533821067730) by Kevin. The DesignBookmark page links no code, so it was rebuilt from the clip.
- Also studied: [its page on DesignBookmark](https://designbookmark.com/inspirations/interface/contents-line-that-bends-keviduk).

## Mechanism
Measured on the clip, at 2x:
- Rows are 32px apart with 15px text that starts 18px from the line. The blue piece is 30px long (.94 of a row) and bends out 6px as one raised cosine; the active text moves out by the same 6px.
- A second bend follows the pointer along the line, half as deep and a little longer. Links near it move out by as much as the line does at their height.
- On a press the old bend is gone after about 150 ms, the blue piece slides down the straight line, and the new bend grows in the last row of the way. Position fits a spring of 220 / 30; the way left shrinks to about two thirds every 30 ms.

In code the line is one function of height: the deepest of all bends at that point. The grey path samples it over the whole list and the blue one over its own 30px, every 2px. A row's bend aims at 1 minus the distance to the blue piece in rows, on a spring of 420 / 38, so nothing bends while the piece is passing by.

## What Copia changed or added
- `spy`: the section being read becomes the active one, also in a scrolling box, and the last one at the end of the page. A press scrolls to its section without lighting the ones it passes.
- Every measure follows the text size, and labels may wrap: rows are measured.
- Controlled or uncontrolled, `bend` depth, `aria-current`, visible keyboard focus.
- A lighter blue on dark pages.

## Known differences from the original
- The springs are fitted to the clip, not taken from the author's code.
- Where two bends meet the line takes the deeper one; the clip is too soft to tell whether the original adds them.
- With reduced motion the bend jumps to its place.
