# Receipt Scan

## Sources
- Primary: [Scanning a receipt](https://x.com/Anuar_DesignX/status/2124488075677983063) by Anuar D. The DesignBookmark page links no code, so it was rebuilt from the clip.
- Also studied: [its page on DesignBookmark](https://designbookmark.com/inspirations/interface/glowing-receipt-scan-anuar-designx).

## Mechanism
Seen in the clip:
- The paper leans, gets about 10% wider towards the bottom and kinks at two folds, at 69% and 84% of its height. The panel between them is the darkest. The end is torn in small teeth.
- The light is a band about an eighth of the paper high. It takes about 1.3 s, a little slower at both ends.
- Above it the paper is almost flat white and the key values sit in solid black labels; below it the paper is grey and creased.
- In the band the letters are pulled down into streaks and split by colour. It is cyan on the left, pink on the right, violet below, and spills about a fifth of the paper's width past both edges.

In code it is one WebGL2 fragment shader over two prints of the receipt drawn on a 2D canvas, one plain and one with the labels:
- The outline is seven measured points per edge. Shading is three panels, two layers of flat facets for the creases and a little noise. Light flattens all of it.
- The streaks come from reading the print at 34% of its real height around the light. Red and blue are read up to 1% above and below green.
- On a dark page the spill is added to what is behind it; on a light page it colours it.
- The total is a real element placed exactly over its printed label. When the light has left, it rises first (scale 260 / 19) and crosses over after (150 / 18), while the paper leans away on 170 / 19. The plain print stays behind on the paper.

## What Copia changed or added
- Drag the light up and down the paper: what it passes is read, what it goes back over is not. Let go and it finishes by itself.
- `scan()` and `reset()` from code, `onScan`, and the receipt's content as props. The bars are drawn from the code's digits.
- It works on a light page, with a soft shadow. Where there is no room beside the paper the total lands under it.
- Screen readers get the whole receipt once it is read, and Enter scans.

## Known differences from the original
- Only the receipt and the light: no phone, no camera screen, and the total lifts out instead of the paper opening into an expense form.
- The receipt is shorter, so its print stays readable, and the shop is made up.
- The light takes 1.7 s by default.
- With reduced motion the receipt is read at once.
- Without WebGL2 only the shop's name and the total are shown, on plain paper.
