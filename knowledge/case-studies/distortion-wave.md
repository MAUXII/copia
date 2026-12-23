# Distortion Wave

## Sources
- Primary: https://libraries.dev/waves by Jakub Antalik. The code is MIT
  (https://github.com/Jakubantalik/Libraries.dev, `packages/distortion-waves`),
  so this is an adaptation of it, with the licence notice kept in the file.
- The shape of the demo (a transfer that is confirmed) comes from the same page.
  The avatar is by Zoish, from DiceBear Notionists (CC0).

## Mechanism
- Both views are live DOM in one grid cell. A clear WebGL 2 canvas lies over
  them and owns only the pixels the wave changes, so the rest stays sharp.
- WebGL cannot read the page, so each view is written out as XHTML with its
  computed styles inline, put in an SVG `<foreignObject>`, loaded as an image
  and uploaded as a texture. Only values that differ from the browser's own
  defaults are written (read once from a blank iframe). Images and fonts travel
  as data URLs.
- Every frame is a pure function of one progress number, so a wave can turn
  back at any point. Vertical, in seconds: 0.5 gathering at the button, 2.28 of
  travel on `cubic-bezier(.22, 1, .36, 1)`, 3.6 in all until the edges clear.
- One shader pass per frame: a signed distance to the front gives the lens
  (34 pt swell over 150 pt), five spectral samples for the colour split, a
  progressive blur from two pre-blurred copies (7 and 18 pt), the colour band
  mixed in OKLab, and the uneven light left on the edges.
- 64 dots hop toward the button while it gathers, then fly with the front.
- On a light surface the colour is 40% fainter, the blur about a third, and the
  edge line and dots turn near-black.
- When the front has left the area, the canvas fades to the real view in 0.12 s.

## What Copia changed or added
- One file instead of six.
- Any number of views. The original has a first and a second one; here `view` is
  a name and the two layers trade places after each wave. Going back to the view
  just left collapses the wave into its source, as in the original.
- `next` mounts and pictures the coming view ahead of time.
- Sliders for speed, distortion, blur, glow, edge, particles and lean, as
  multipliers over each type's own tuning.
- Fixed the picture for pages with a CSS reset such as Tailwind's. The reset
  gives every element `border-style: solid` with a width of 0. The original
  leaves out the 0 because it matches the default, and the copy then draws a
  medium border round every element.
- Text that sits on one line on the page is told to stay on one in the picture.
  At some scales it came out a hair wider than its box and wrapped.

## Known differences from the original
- No scrubbing, custom capture function, live canvases inside a view, or
  imperative handle.
- The demo's avatar becomes the check as the front passes, without the separate
  morph, and its button has no border beam.
- Cross-origin images without CORS, iframes and closed shadow roots stay blank
  in the picture, as in the original.
- Checked in Chromium only.
