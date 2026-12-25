# Tornado Text

## Sources
- Primary: [Tornado Text Reveal by ozzy](https://x.com/ozzyxs1a/status/2081519843161829644), found through
  [memorabl.es](https://memorabl.es/work/tornado-text-reveal). Only the video was used. The code is our own.

## Mechanism
- **Places**: every letter's place comes from the real paragraph with a `Range`, so wrapping, font and size are the page's.
  The letters are drawn on a canvas, and the paragraph itself takes over when the last one has landed.
- **Funnel**: a letter has a height, an angle and a distance from the wall. The radius is
  `.06 + .4u^1.15 + .54u^7`: a thin foot, a long throat, a wide mouth. Letters in front are larger and darker, those behind
  small and faint, and their width follows the turn.
- **Ground**: 12 % of the letters circle in a flat ellipse at the foot and hop.
- **Landing**: a letter lets go shortly after the axis has passed its place, later in lower lines, and flies 0.62 s along a
  small bow.

## What Copia changed or added
- Press the words and you hold the storm: it follows your hand on a spring, lifts what it touches and sets it down behind.
- Extra letters make the funnel dense for a short text too. They fade as the text fills up.
- `run` plays it again, and the words on the page are lifted into the new storm.
- Speed, spin, width and debris are props. With reduced motion the text is simply there.

## Known differences from the original
- It takes about 5.6 s, where the original takes 9.
