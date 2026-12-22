# Lens

## Sources
- Primary: [Lens](https://magicui.design/docs/components/lens) by Magic UI (MIT, code adapted; see `licenses/magicui.md`)
- Demo photo: [Slava Auchynnikau](https://unsplash.com/photos/a-group-of-tents-sitting-on-top-of-a-mountain-6-XmefpXK3k) on Unsplash, cropped

## Mechanism
- The content is drawn twice. The second copy sits inside a round window, scaled by `zoomFactor` around the pointer, so the point under the pointer stays put.
- An SVG filter bends that copy. A canvas draws a displacement map of a lens once per size: over the outer 46% of the radius the glass curves like a squircle, and Snell's law (index 1.5) gives how far each ray lands from where it went in. `feDisplacementMap` moves the pixels by that amount.
- The bend runs three times, once per colour channel at slightly different strengths, and the results are screened together. That is the colour fringe.
- Because the filter works on a copy and not on the page behind (`backdrop-filter`), it does not depend on a Chromium-only feature.
- `isStatic` pins the lens, and `defaultPosition` gives it a place to rest when nothing points at it.

## What Copia changed or added
- The glass itself. The original is a flat enlarged circle; this one refracts, has a lit rim and a shadow.
- The lens trails the pointer on a spring, draws out along fast moves like a drop, and swells while pressed.
- `refraction`, `dispersion` and `lightColor`.
- Tab shows the lens, arrows move it by 12 px (48 with Shift) and Escape hides it. A finger can drag it sideways while the page still scrolls up and down.
- Under reduced motion it only fades and follows exactly.
- Fixed: the copy was read twice by screen readers and took focus and clicks; the lens showed up at its last place for a moment; it drifted from the pointer inside a CSS scale.

## Known differences from the original
- `lensColor` and `duration` are gone.
- The original demo uses a different photo of a mountain camp. Its Unsplash page could not be confirmed, so the demo uses one whose page could.
