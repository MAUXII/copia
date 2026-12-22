# Lens

## Sources
- Primary: [Lens](https://magicui.design/docs/components/lens) by Magic UI (MIT, code adapted; see `licenses/magicui.md`)
- Demo photo: [Slava Auchynnikau](https://unsplash.com/photos/a-group-of-tents-sitting-on-top-of-a-mountain-6-XmefpXK3k) on Unsplash, cropped

## Mechanism
- The content is drawn twice. The copy on top is scaled by `zoomFactor` around the pointer, so the point under the pointer stays put.
- A radial gradient mask with a radius of half `lensSize` leaves only a circle of the copy.
- The lens appears from scale 0.58 and leaves to 0.8, both with a fade, in 100 ms around the same point.
- `isStatic` pins it, and `defaultPosition` gives it a place to rest when nothing points at it.

## What Copia changed or added
- `ringWidth` and `ringColor`: a ring round the glass, drawn as an inset shadow so it stays inside the mask.
- Tab shows the lens, arrows move it by 12 px (48 with Shift) and Escape hides it. A finger can drag it sideways while the page still scrolls up and down.
- Under reduced motion it only fades.
- Fixed: the copy was read twice by screen readers and took focus and clicks; the lens showed up at its last place for a moment; its edge was jagged; it drifted from the pointer inside a CSS scale; a zoom below 1 crashed the page.

## Known differences from the original
- `lensColor` is gone. It coloured a mask, where only opacity counts, so it changed nothing you could see.
- The original demo uses a different photo of a mountain camp. Its Unsplash page could not be confirmed, so the demo uses one whose page could.
