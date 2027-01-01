# Techniques

How the effects people copy are actually made. Each entry: the idea, the
numbers that matter, and where it was seen. Add a section whenever a copy
teaches you something new.

## Progressive blur

**Idea.** Blur that grows smoothly toward an edge, like iOS navigation bars.
`backdrop-filter` cannot vary across one element, so stack layers.

**Single-layer version** (seen in Skiper UI skiper41): one element with
`backdrop-filter: blur(4–6px)` and `mask-image: linear-gradient(<edge>, #000
25–50%, transparent)`. Cheap, but the blur is constant where visible; only its
opacity fades.

**Stacked version** (seen in Motion Primitives): `N` layers. Layer `i` has
`backdrop-filter: blur(i × step)` and a mask that is a band:

```
segment = 1 / (N + 1)
mask(i) = linear-gradient(<direction>,
  transparent  i      × segment,
  black       (i + 1) × segment,
  black       (i + 2) × segment,
  transparent (i + 3) × segment)
```

Neighbouring bands overlap, so the eye sees a continuous ramp. Motion
Primitives uses 8 layers and linear steps (0, 6, 12 … 42px or 0, 0.5, 1 …).

**Improvements used in Copia:** exponential steps (`max × (i/N)²`) look more
natural than linear ones; an optional tint gradient on top hides banding on
busy content; any of the four edges.

**Edge bleed.** `backdrop-filter` samples pixels outside its box, so dark
page color leaks into the corners of a light, rounded container. Make the
container a backdrop root, for example `clip-path: inset(0 round 1rem)`, so
the blur only sees its own content.

**Costs.** Each layer re-samples what is behind it. 6–10 layers is the sweet
spot; more is slower without looking better.

## Morphing container (Dynamic Island)

**Idea.** One shape changes size and corner radius while its content swaps,
so it feels like the same object reshaping.

**Mechanism.** Animate `width`, `height`, `borderRadius` on one element with
`overflow: hidden`. Put each state's content in its own layer inside
`AnimatePresence mode="popLayout"`, absolutely positioned. Enter with
opacity + `filter: blur(4px) → 0` + scale 0.92 → 1 after a short delay;
exit fast (≈0.15 s) so states never overlap visibly.

**Numbers.** Skiper UI uses `{ type: "spring", bounce: 0.35–0.5 }`; Copia
uses bounce 0.35, duration 0.55 for the shape and bounce 0.3, delay 0.08 for
content.

**Seen in.** Apple Dynamic Island; Skiper UI skiper2.

**Pitfalls.** Do not combine Motion's `layout` prop with explicit
width/height animation on the same element. Turn the morph off for reduced
motion.

## Rolling digits

**Idea.** Numbers that change roll vertically like an odometer.

**Mechanism.** Render each digit in a fixed-width, `overflow: hidden` slot.
Key the inner element by the digit value inside `AnimatePresence`; enter from
`y: 100%`, exit to `y: -100%`, optional 2px blur in motion.

**Seen in.** Skiper UI skiper2 timer.

## Shared tooltip (one tooltip, many triggers)

**Idea.** A toolbar has one tooltip that glides to whichever button is
hovered, instead of one tooltip per button.

**Mechanism.** Store the active index and the trigger's center
(`offsetLeft + offsetWidth / 2`). Animate the tooltip's `x` to that center
with a spring; give the inner pill Motion `layout` so its width follows the
label; crossfade labels with `AnimatePresence mode="popLayout"`. Delay only
the first appearance; keep a "warm" flag while the pointer is inside.

**Seen in.** Vercel toolbar; Skiper UI skiper43.

## Distance-based spawning (cursor trails)

**Idea.** Drop elements along a pointer path at even spacing.

**Mechanism.** Compare the pointer position with the last drop and spawn
only after `spacing` pixels (`Math.hypot`). Remove each drop after a fixed
lifetime and cap the count. Distance beats time-based spawning: the trail
looks the same at any speed.

**Seen in.** Agency sites; Skiper UI skiper18.

## Animated input text

**Idea.** A number input whose digits animate as you type.

**Mechanism.** Keep a real `<input>` on top with `color: transparent` and a
visible caret; render the value underneath as characters keyed by
`index-char` inside `AnimatePresence`, entering from below with blur.

**Seen in.** Aave swap; Skiper UI skiper22.

## Cover flow

**Idea.** A row where the active item is big and flat and neighbours turn
away in 3D.

**Mechanism.** Absolutely position every item at the center and animate from
its signed, wrapped distance to the active index: `x = offset × size ×
spacing`, `scale` down per step, `rotateY = -offset × ~22°` inside a
`perspective` parent, dim off-center items, hide beyond ±2.

**Seen in.** Apple Cover Flow; Skiper UI skiper47.

## Sticky stacking

**Idea.** Cards stick and pile up while scrolling.

**Mechanism.** `position: sticky; top: base + i × peek` on each card; drive
scale/brightness of buried cards from the container's scroll progress.

**Seen in.** Skiper UI skiper16.

## Clip-path reveal (menus, panels)

**Idea.** A panel unrolls from an edge without layout jumps.

**Mechanism.** Animate `clip-path: inset(0 0 100% 0 round R)` to
`inset(0 0 0% 0 round R)` with an ease-out-expo curve (`[0.22, 1, 0.36, 1]`);
stagger children in after ~150 ms; reverse order on exit.

**Seen in.** Nike; Skiper UI skiper13.

## Border beam (light travelling around a border)

**Idea.** A short comet of light runs around an element's rounded border.
**Mechanism.** Ring = transparent border + `mask: linear-gradient(transparent,transparent) padding-box, linear-gradient(#000,#000) border-box; mask-composite: intersect`. Inside it, a square with `linear-gradient(to left, from, to, transparent)` rides `offset-path: rect(0 auto auto 0 round R)` while `offset-distance` goes 0% → 100% linearly. Alternative: `@property --angle` + `conic-gradient(from var(--angle))` on the border box.
**Numbers.** Magic UI: 50 px beam, 6 s lap, linear, 1 px border. Copia: 60 px, 4 s, 3x on hover eased with ~180 ms time constant; halo = same beam blurred 14 px at 45% behind an opaque face.
**Seen in.** Magic UI Border Beam; Copia `glow-border-button`.
**Pitfalls.** To change speed without a jump, drive `offset-distance` from `useAnimationFrame` instead of changing a Motion `duration` (that restarts the loop). An inset `box-shadow` on an `isolate` parent paints under its negative-z children, so put the resting ring on the face layer.

## Arc dial (curved wheel picker)

**Idea.** A list laid on a circle: drag, flick or scroll and the options slide along the arc, the one in the middle is the value.
**Mechanism.** One float `position` MotionValue (index units). Each option: `angle = clamp((i - position) * spacing / radius, ±1.5)`, `along = r·sin(angle)`, `bend = r·(1 - cos(angle))`; for `side="right"` translate `(-bend, along)` and `rotate(angle)`, origin left center. Opacity falls off past `visibleCount / 2`. Crossing a detent while the gesture is live publishes that value in order (never skip). Drag velocity is smoothed (`v = 0.35·v + 0.65·new`) and on release the target is `nearest(position + v · 0.18 s)`, then a spring settles it. Wheel deltas set `position` directly (trackpads already carry momentum) and a 120 ms idle timer snaps. A concentric inner arc (`radius - inset`, shifted by `inset` along the normal) carries the tick dial.
**Numbers.** Settle spring 360 / 32 / mass 0.6; bracket spread spring 700 / 50 / 0.5; brackets 4 px gap + 6 px spread while active, `scaleY(0.92)`; edges masked `transparent → black 12% … 88% → transparent`. Copia depth: scale `1 - 0.22·depth·t`, blur up to `2.4·depth` px.
**Seen in.** Be UI Arc Picker (Saurabh); Copia `arc-picker`.
**Pitfalls.** Render the options after mount: server-serialized motion transforms differ from the client's first frame and React reports a hydration mismatch. Re-measure label widths after they mount. A drag that ends on an option must swallow its click (`onClickCapture`). Release the wheel at either end so the page can scroll.

## Hover reel (one frame, rolling strip)

**Idea.** A project list where a picture follows the cursor and, between rows, the pictures roll past inside one frame instead of swapping.
**Mechanism.** A single absolutely positioned frame per list, moved by a rAF lerp (`x += (tx − x)·k`) that stops when close, clamped inside the list. Inside, a strip of all pictures stacked vertically, `translate: 0 −100%·active`. Open/close by scaling the frame's inner box from 0. Lean = clamp(dx·0.35, ±tilt) from the per-frame step.
**Numbers.** k 0.16; inset 16 px; scale 0.4 s and roll 0.5 s on `cubic-bezier(0.76, 0, 0.24, 1)`; other rows at 35% opacity.
**Seen in.** Dennis Snellenberg's work list; Olivier Larose's Project Gallery tutorial; Copia `hover-reel`.
**Pitfalls.** Reset the position on pointerleave or the frame slides in from the last exit. Gate the follow to `pointerType === "mouse"`; on touch show inline thumbnails. Put the scale on an inner box so the outer translate (written every frame) never fights a CSS transition.

## Flex-basis accordion (spines)

**Idea.** Panels that widen one at a time without measuring anything.
**Mechanism.** Animate only `flex-basis`: closed `var(--spine)`, open `100%`, everyone `flex-shrink: 1` and floored by `min-width: var(--spine)`. Flex hands the open panel all the remaining space for any count. Inside a `@container`, switch `flex-direction` under a breakpoint and the same rule stacks. Sideways titles via `writing-mode: vertical-rl` + `rotate(180deg)`.
**Numbers.** 700 ms `cubic-bezier(0.22, 1, 0.36, 1)`; spine 4rem; picture inset 0.75rem; cross-fade 700 ms.
**Seen in.** Crafter UI Spine Accordion; Copia `spine-accordion`.
**Pitfalls.** Keep every picture mounted (opacity only) or opening waits on decode. Open on hover only for mouse pointers. Give the container a height.

## Gooey (liquid shapes)

**Idea.** Shapes that fuse when close and stretch apart like liquid.
**Mechanism.** SVG filter on the wrapper: `feGaussianBlur` (stdDeviation 8–14) → `feColorMatrix` alpha row `0 0 0 a b` with a ≈ 20, b ≈ −9 to harden the blurred edge → `feComposite operator="atop"` with the source to keep colours crisp. Same-coloured solid blobs inside; text and icons in a layer above.
**Numbers.** stdDeviation 10 with `20 −9` is a good start; springs with bounce 0.3–0.45.
**Seen in.** Lucas Bebber's Codrops "Creative Gooey Effects" (2015); Copia craft pieces.
**Pitfalls.** Text inside the filter smears; gradients and borders turn to mud; filters repaint every animated frame, so keep the area small; ids must be unique per instance (`useId`).

## Row-by-row warp (genie)

**Idea.** A picture pours into a point, and what is inside bends with the outline.
**Mechanism.** Swap the `<img>` for a canvas while it moves. For each screen pixel row, find the source row that lands there and the funnel's width at that height, then draw that one row with `drawImage`. The funnel stands still and the picture runs through it.
**Numbers.** Narrowing `smoothstep(y)^3.3`; 0.32 s to form the neck, 0.42 s to slide; back in 0.44 s.
**Seen in.** `genie-save`.
**Pitfalls.** Narrow rows sparkle: read them from halved copies. Slopes show stairs: cut the result with one smooth path (`destination-in`).

## Simulate once, scrub as a film (crumpled paper)

**Idea.** A simulation that is too heavy to run live, but must follow a slider both ways.
**Mechanism.** Run it once in short slices between frames, keep every few steps as a frame, then interpolate between frames. For paper, split the sheet into facets: links inside a facet are stiff, links across two are weak.
**Numbers.** 40 x 56 points, 260 facets, stiffness 0.55 inside and 0.012 across, 156 steps, 9 ms per slice, 40 frames kept.
**Seen in.** `crumple-notes`.
**Pitfalls.** The first film takes about a second, so show the resting state until then. Equal stiffness everywhere reads as cloth.

## Shredder (one object, two copies)

**Idea.** Something slides behind a bar and comes out changed.
**Mechanism.** One copy above, clipped at the bar; a second copy below, cut into windows that each show their own slice. Both move at the same speed. Every strip hinges at the slot.
**Numbers.** 12 strips, up to 12 degrees at the edges, fall at 1500 px/s².
**Seen in.** `shred-to-delete`.
**Pitfalls.** Shade every other strip, or the cuts do not read. Make the fall a function of time, so undo plays it backwards.

## One playhead for dust (disintegrate and undo)

**Idea.** An element crumbles into grains that are made of it, and undo puts it back from wherever the grains are.
**Mechanism.** Paint the element's own boxes, images and words to a canvas at their measured places, then upload it as a texture. One WebGL point per grain samples its own bit. A grain's place is a pure function of time and its number, so undo only runs the clock backwards.
**Numbers.** 1.5 px grains, about 17,000 for a 352 px card; 0.62 s sweep with 0.14 s of raggedness; gone after 1.7 s, back at 1.55x.
**Seen in.** `dust-delete`.
**Pitfalls.** The painter must be taught every CSS feature you use (shadows, inline SVG and pseudo-elements are missing). Tint some grains towards the text colour, or a pale card vanishes on a white page.

## Cloth on top of a pose (folding)

**Idea.** A sheet that folds on cue and still feels soft in the hand.
**Mechanism.** Compute the folded pose first. A small cloth then runs on top: every point is pulled to its pose and tied to its neighbours. Grabbing frees the points near the hand.
**Numbers.** 120 steps a second; pull 0.8 while the layers are stacked, 0.34 for a single flap; free within 60 px of the hand, firm again at 250 px.
**Seen in.** `folding-map`.
**Pitfalls.** A regular grid stays too smooth: add a small upward push around the hand so it gathers in folds.

## Relief from drawn text (embossing)

**Idea.** Letters and marks that are really raised, from any font or SVG path.
**Mechanism.** Draw the design on a canvas, take every texel's distance to the outline, and round it into a bevel. The heights move the mesh and give the normals and the shading in the hollows. Metal then only needs a small studio environment to reflect.
**Numbers.** 1024 px canvas, about 70,000 points per face, 256 x 128 environment.
**Seen in.** `embossed-coin`.
**Pitfalls.** Cutting a face costs about 0.3 s of main thread, so cut one at a time. Fade fine texture to plain satin when it gets smaller than a pixel, or it shimmers.

## Letters bend round a frame

**Idea.** Thick type runs round a box of any size and always closes the ring.
**Mechanism.** Trace the glyphs from the page's own font and extrude them. Map each point's distance along the text to a rounded-rectangle path, so letters bend at the corners. Fit a whole number of copies to the length.
**Seen in.** `type-frame`.
**Pitfalls.** One long phrase in a small frame stretches visibly. Short phrases fit best.

## Live DOM as a texture (screen waves)

**Idea.** Bend, blur or split a real interface in WebGL while it stays live.
**Mechanism.** Write the element out as XHTML with computed styles inline, wrap
it in an SVG `<foreignObject>`, load that as an image and upload it. Lay a clear
canvas over the element and give each pixel an "owned" share: 0 where the
effect leaves the page alone, 1 where it moves or blurs it. Take the pictures
before the press, and again when a MutationObserver reports a change.
**Numbers.** Pull 0.5 s, travel 2.28 s on `cubic-bezier(.22, 1, .36, 1)`, hand
over to the real view in 0.12 s. Two pre-blurred copies are enough for a
progressive blur.
**Seen in.** https://libraries.dev/waves, `distortion-wave`.
**Pitfalls.** The image has no stylesheets and no network, so embed fonts and
images as data URLs. Always write border widths of 0 when the style is `solid`
(Tailwind's reset), and force `nowrap` on one-line text. Cross-origin images
without CORS and iframes stay blank. Reduced motion gets a crossfade.

## A flat face that turns (eyes on a ball)

Seen in Grok Bot; used in `bot-avatar`. The body is a flat shape and stays flat.
Treat it as a ball as wide as the body is at the eye's height (`half`):

- `rest = asin(x / half)`, `angle = rest + yaw`.
- New position `half * sin(angle)`, width times `cos(angle) / cos(rest)`, hidden
  when `cos(angle) < 0.02`. Clip the eyes to the body.
- Things that circle the body are points on a tilted circle. Sort each piece by
  `cos(angle)`: behind the body in a group under it, the rest in a group over it.
- For a body of any shape, keep the outline as one radius per angle (120 is
  enough). Any two outlines then morph point by point, and the same ring tells how
  wide the body is at a height.

## Ink that tints what it covers

**Idea.** A colour spreads from one mark and stains its neighbours, but not the discs they sit on.
**Mechanism.** One shader draws a blot: distance from the source, edge pushed by one noise read by direction (lobes) and one read by place (ripples). Copy that frame to a second canvas above the marks and blend it: `screen` over white discs, `multiply` over black ones. The discs keep their colour and only the marks change.
**Numbers.** Lobes 0.95 and ripples 0.42 of the radius; spring 46/11.5 out, 64/15 back.
**Seen in.** `agent-copy`.
**Pitfalls.** Read the source's place from `offsetLeft`, not from a rect, or a scaled preview shifts it. Keep the core deep when white words sit on it.

## Curtain under a line (height without 3D)

**Idea.** A path on a leaning map drops a sheet of light to the ground.
**Mechanism.** Stroke the same path many times, each copy lower and fainter. Quads between points show seams and double up where the path overlaps itself.
**Numbers.** 68 copies, alpha `0.12 * (1 - f)^1.8`, stroke as wide as one step plus 0.45 px.
**Seen in.** `route-tilt`.
**Pitfalls.** 34 copies already show bands on a wide screen.

## Theme colour in a canvas

Give the canvas `text-foreground` and read `getComputedStyle(canvas).color` when drawing. If it only
draws on demand, add `transition: color 1ms` and redraw on `transitionend`: a theme switch then
announces itself, with no observer on the page's class. Used in `route-tilt`.

## Rainbow-edged wave (one flat-topped band)

**Idea.** A wave of light with a warm inner edge, a bright crest and a cool outer edge.
**Mechanism.** `d` is the distance from the wave front. Strength is `exp(-(d / w)^4)`, and the colour runs from warm through bright to cool over the same `d`.
**Numbers.** `w` from 0.17 to 0.32 of the short side as the wave grows.
**Seen in.** `dot-field-image`.
**Pitfalls.** A bell per colour leaves dark gaps between them. The flat top closes them.

## Light on a light page (shaders)

White light cannot be seen on white. Output premultiplied alpha, read whether the theme is dark, and let
the hottest part go to white in dark but to a deeper version of its colour in light. Used in `swipe-to-send`.

## A room painted on one canvas

**Idea.** Walls that look lit without lights: battens or curtain folds, lamps and their pools.
**Mechanism.** Paint the material at full brightness. On a second canvas fill 80% black, then punch radial holes with `destination-out` where the lamps are. Draw that on top, then the lamps with three blurs. Use it on a `MeshBasicMaterial`.
**Numbers.** 2048 px along the wall, pools 2.6 m wide and 1.5 to 1.9 times as tall, blurs 90, 36 and 10.
**Seen in.** `theater-seats`.
**Pitfalls.** Both side walls need the same end at the front: mirror one with `repeat.x = -1`.

## A tail behind a playhead (streamed text)

**Idea.** Do not animate letters one by one. Move one playhead, and let each letter's distance behind it decide its look.
**Mechanism.** Give every letter its box from the start, with whole words that cannot break. Each frame, walk from the
first letter that has not settled and stop at the first one the head has not reached.
**Numbers.** 90 letters per second, a tail of 16 letters, 55 ms per stand-in glyph.
**Seen in.** [stream-text](../../../../knowledge/case-studies/stream-text.md).
**Pitfalls.** Hide the letters from screen readers and give them the plain text once. Keep the stand-in in `::after`, so
it never changes the width of a line.

## One line for light and content (reveal sweep)

**Idea.** When a light "writes" what it passes, both must read the same number.
**Mechanism.** One progress value places the shader's front, the CSS mask of the photo, and the test that says which
fields it has crossed.
**Numbers.** 1.5 s, a band 0.8 of the height, a canvas at a third of the pixels.
**Seen in.** [ai-autofill](../../../../knowledge/case-studies/ai-autofill.md).
**Pitfalls.** Let the front wait at the edge until the data is there. A sweep that starts before the answer has nothing to show.

## Treemap that keeps its order

**Idea.** Sizes that change all the time must not shuffle the blocks.
**Mechanism.** Cut the list where its weight halves, across the longer side, and repeat in each half. Never sort.
**Numbers.** Cut upright when the width is over 1.1 of the height. Springs of 260 and 32.
**Seen in.** [context-map](../../../../knowledge/case-studies/context-map.md).
**Pitfalls.** Blocks are less square than in a sorted treemap, so hide labels by measured size.

## Drawing with a distance field that compiles fast

**Idea.** A shape that turns in space, drawn as dots, must be ready on the first visit.
**Mechanism.** March the ray and read the surface normal in the same loop, with one call to the scene function in the
loop body. Once the ray hits, the next four rounds sample around the hit and add up the normal.
**Numbers.** One loop and one call compile in 0.6 s in a fresh profile on Windows.
**Seen in.** [thought-drawing](../../../../knowledge/case-studies/thought-drawing.md).
**Pitfalls.** Each extra call is copied into the shader by the compiler. Time the first visit, because later ones are cached.

## Words you can pick up

**Idea.** Marked words leave a message as tiles and land in the composer as a quote.
**Mechanism.** Each word is its own element. The tiles are copies that start at the boxes of their words. The quote is
already in the composer, invisible, and each tile flies to the measured box of its word there. Then the words take over.
**Numbers.** The words in the message stay at 40% while their copies are in the air. One spring per tile, 210 to 390.
**Seen in.** [word-pickup](../../../../knowledge/case-studies/word-pickup.md).
**Pitfalls.** Put the handler on an outer span that includes the space, so the gap between two words also grabs. Set
`touch-action: none` only on marked words, or the page no longer scrolls on a phone.

## Paper that unfolds from its own slip

**Idea.** A tiny folded note in a row grows into the full sheet, and nothing is swapped on the way.
**Mechanism.** The slip is the sheet at 15% with both flaps closed. The middle third lies still, the others turn on its
edges under one perspective. Flight and both flaps read parts of one progress value, so folding plays it backwards.
**Numbers.** 850 ms. Flight 0 to 0.46, upper flap 0.36 to 0.76, lower flap 0.6 to 1. A face on edge is 30% darker.
**Seen in.** [invoice-unfold](../../../../knowledge/case-studies/invoice-unfold.md).
**Pitfalls.** Give the shadow to a box that grows with the flaps, or it shows where there is no paper yet.

## A menu made of flying pixels

**Idea.** A menu sprays out of its button as coloured squares that land and turn into words.
**Mechanism.** Cut the menu into cells, each with a home, a delay and a curve. Draw them rounded to the grid in a tiny
canvas and scale it up without smoothing. A landed cell shows one sample of the menu drawn off screen, then the drawing.
**Numbers.** Cells of 4 px. The middle leaves 170 ms before the ends.
**Seen in.** [pixel-select](../../../../knowledge/case-studies/pixel-select.md).
**Pitfalls.** The real menu must take over last, or focus and screen readers have nothing to hold.

## Paper that bends behind the hand

**Idea.** A flat print waves like paper while you drag it, without 3D.
**Mechanism.** Print it once on a canvas. Each frame, draw it again in thin upright slices, each moved up or down along
two sine waves. The slope of the wave sets how dark a slice is, and a change in the hand's speed feeds the wave.
**Numbers.** The hand is a spring of 780 and 44.
**Seen in.** [pass-scanner](../../../../knowledge/case-studies/pass-scanner.md).
**Pitfalls.** Let the wave go flat where something holds the paper, such as a slot.

## Letters that melt towards a drop

**Idea.** A headline behaves like wet ink: letters swell, throw strings to a drop and snap back.
**Mechanism.** Turn the drawn title into a distance field, and merge it with the drop by a smooth minimum. Near the drop,
look the letters up at a shifted place, so they lean and sag. Far from it, show the sharp copy.
**Numbers.** The merge reaches 0.27 em.
**Seen in.** [melting-title](../../../../knowledge/case-studies/melting-title.md).
**Pitfalls.** A distance field rounds thin strokes, so keep the sharp copy wherever nothing melts.

## A lamp that only a line can catch

**Idea.** One piece of a line lights up and glows while the rest stays dim.
**Mechanism.** Draw the same path again on top and stroke it with a radial gradient in `userSpaceOnUse`. Move the centre
of the gradient along the path: only the part of the line inside the circle shows. Blurred copies of it are the glow, and
two more lamps that come later are the tail.
**Numbers.** Radius 13% of the width, at most 64 px. The lamp is a spring of about 143 and 21.
**Seen in.** [glow-chart](../../../../knowledge/case-studies/glow-chart.md).
**Pitfalls.** White light cannot be seen on a light page, so give it a dark middle there.

## Shapes that melt into their neighbours

**Idea.** Things that come close run together like drops, and their colours mix.
**Mechanism.** Put them all in one SVG group with a filter: blur, then a colour matrix that makes thick paint solid and
thin paint nothing. Draw words and sharp edges again on top, outside the group.
**Numbers.** Blur 0.36 em, alpha times 22 minus 9.5.
**Seen in.** [liquid-cursor](../../../../knowledge/case-studies/liquid-cursor.md).
**Pitfalls.** The blur eats thin parts, so make every drop of a thread wider than the blur.

## Recording tip

The preview recorder uses Chrome's screencast, which only sends frames when
the page repaints. Components that pause while hovered (carousels, marquees)
need a `pauseOnHover={false}` demo, or the preview freezes.

## Shader compile tip

On Windows, browsers unroll nested loops that write to local arrays in a
fragment shader, and the page can freeze for seconds on the first visit.
Recompute the value in a function instead. `glass-orb` went from 4.6 s to 0.3 s.
Time the first visit in a fresh browser profile, because later ones are cached.

## Reduced motion tip

`useReducedMotion()` gives the reader's setting on the first client render, but the server never knows it. When the
markup depends on it, React reports a hydration mismatch. Keep the value in a small hook that turns true after mount.

## Clipped box tip

A box with `overflow-hidden` can still scroll when a child gets focus or calls `scrollIntoView`, and an empty strip
shows at one side. Use `overflow-clip` when nothing in the box should ever scroll.

## Template for new entries

```
## <Technique name>

**Idea.** One or two sentences.
**Mechanism.** Layers, properties, formulas.
**Numbers.** Durations, easings, springs, sizes.
**Seen in.** Links.
**Pitfalls.** Performance, browser support, accessibility.
```

## A land of thousands of boxes in one draw call

Give every cell two places (calendar and land) and one height, as instance attributes on a single box in WebGL2. The vertex shader
mixes them with one spring, so 3,710 columns fold, turn and rise without any work per cell in JavaScript. Work out the shade of
valleys once per cell from its neighbours instead of using shadows. Skip the undersides: on a flat board they fight with the tops.
See `commit-terrain`.

## A ribbon that weaves over and under itself

Sample a closed curve, cut it into short pieces, sort them by a height that follows the curve, and draw each piece with a wide
outline and then its body. The outline of an upper piece cuts the lower one, and that is all the weaving there is. See `passport-book`.

## A burning edge from one noise and one clip

Draw several lines of the same slow noise, each with its own thickness along the way, and fill them from dark to bright. Use the last
line as the `clip-path: path()` of the page behind, so the new page starts exactly where the fire ends. Feed the height of the tongues
with scroll speed: rise fast, die slowly. See `burn-scroll`.

## Ink that stays alive

Draw a mark as a filled outline, not a stroke, so it can be light at both ends and uneven on the way. While it stays,
switch between a few fixed seeds a few times a second. New seeds on every frame look like noise. See `scribble-link`.

## A row of bars as water

Keep a height and a speed per bar. Pull each bar towards the mean of its neighbours and towards rest, and let the finger press a valley.
Draw all bars as one path with one gradient. Stop the loop when the speeds are near zero. See `wave-slider`.

## Peeling film

Fold along the line halfway between where the corner was and where the hand is, and mirror everything past it. Cut the shape against that
line for the part that still sticks. Draw the shadow only outside the flap, or clear plastic turns grey. Canvas shadows do not turn
with the canvas, so move the hidden caster in screen space. See `film-button`.

## Cloth that always lands flat

Do not wait for physics to flatten a sheet. Give every point a target and mix the target between flat and crumpled by speed, then let
Verlet steps and distance links add the lag. Return depth slower than the rest, so the sheet arrives first and the folds die after it.
17 by 24 points times nine sheets run on the processor. See `cloth-carousel`.

## Many photos on one mesh

Put the photos in a texture array, one layer each. It keeps mipmaps without the seams of an atlas, and rounded corners can be cut in the
shader. Draw the far half in its own pass before the near half, so soft edges blend over it. See `globe-gallery`.

## One panel for every menu

Measure the content and spring the height of a single panel. Slide columns in from the side of the new index and out the other way.
Give a pointer that moves mostly down some time before a neighbour takes over. See `mega-menu` and `morphing-tooltip`.

## A wire pulled out of a photo's own pixels

Draw round boxes as distances in one shader and join them to a thin line with a smooth minimum. For colour, sample the photo with
its coordinates clamped to the edge, so outside the box the last pixels go on. Give the line the clamped colour of both ends and mix
them along the way. Put all photos on one canvas texture: one sampler, one draw call. See `wire-carousel`.

## A tab that bends round a corner

Treat the edge as one length: flat, quarter circle, down. A function gives the point for a length and a side offset. The outline of a
tab is that function at both sides, with the half width shrinking on a circle in the last 13 px. Animate the two lengths, not the
shape, and the tab flows round the corner. The title is a `textPath` on the same function. See `curved-tabs`.

## Progress with a soft edge that is really empty and really full

Start the edge at minus its softness and end it at the width plus its softness. Otherwise grain stays at 0% and holes stay at 100%.
See `texture-progress`.

## Real page text inside a shader

Walk the text nodes, take the rectangle of every word from a `Range`, and draw it on a canvas with the computed font at its baseline.
The canvas is a texture that lies exactly over the page. Cut the real page away only where the shader draws, and let the effect be zero
at that edge, so nobody sees the change. Keep surfaces in a second texture, so a glow made from the ink does not light up whole boxes.
See `ai-view`.

## Reading the pixels of a picture from another server

Many image servers send the CORS header only when the request has an `Origin`. A plain `<img>` has none, so the browser may cache a copy
that a canvas cannot read, and a later `crossOrigin` request fails with that same copy. When the read fails, ask once more with
`fetch(src, { cache: "reload" })` and draw the blob. In a demo, give the picture its own address (`?<slug>`).
See `loadReadable` in `pixel-reveal`.
