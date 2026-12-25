# Retro Monitor

## Sources
- Primary: [post](https://x.com/emilkowalski/status/2130351007544619146) by Emil Kowalski, found on [DesignBookmark](https://designbookmark.com/inspirations/interface/retro-monitor-onboarding-emilkowalski). No code was used: rebuilt from the clip.

## Mechanism
- One WebGL shader draws the whole object. Case 960 x 870, corner 0.215 of half the width, a well of 0.81 x 0.708 and a glass whose four sides bow out by about 3%.
- The case is a height, not a picture: distance fields give the slope of the rolled edge, the lip and the walls of the well, and one light from the upper left shades them. Shadows on beige go brown, not grey.
- The text is typeset on a canvas, as large as it fits on one to four lines, so it grows and wraps as you type.
- The glass reads that canvas in 52 rows, each sampled at its own middle and drawn as a bar with a gap. Now and then a row slips sideways or leaves a streak to the left.
- The colour runs from a paler tone on the left to a deeper one on the right. Glow comes from blurred copies of the text, and some of it falls on the walls of the well.
- A real, invisible text field sits over the glass, so typing, pasting and phone keyboards work. The caret is drawn on the tube at the field's own position.

## What Copia changed or added
- A power button. Off: the picture falls into a line in 0.13 s, the line into a dot by 0.27 s, and the dot fades. On plays the other way, with a short flash.
- Afterglow: erased letters drop to half and linger for about a third of a second.
- Any colour works as phosphor.

## Known differences from the original
- The original's lettering is its own typeface. We use a heavy slab italic (Rockwell, then Roboto Slab, then Georgia), so it looks different where Rockwell is missing.
- The original case has no button or light.
- The page text and the image download of the original are left out.
- A selected range is not shown on the tube, only the caret.
