# Focal Point Picker

## Sources
- Primary: [Focal Point Picker](https://kokonutui.com/docs/media/focal-point-picker) by Kokonut UI (MIT, code adapted; see `licenses/kokonutui.md`)
- Demo photo: Samuel Ferrara on Unsplash, the original's own photo

## Mechanism
- The point is two fractions of the photo. A crop's window is `min(1, ratio / imageRatio)` wide and `min(1, imageRatio / ratio)` tall, centred on the point and clamped to the edges.
- That window becomes an `object-position` of `left / (1 - w)` and `top / (1 - h)`, so every preview is the same image with plain CSS.
- The point sits on a full-size layer moved by `translate(x%, y%)`, so dragging skips layout.
- A click glides the point and the crops in 280 ms with `cubic-bezier(0.23, 1, 0.32, 1)`. A drag has no transition.
- Hovering a crop draws its window in 200 ms; a 9999 px shadow at 55% black dims the rest.
- Arrow keys move by 1%, or 10% with Shift.

## What Copia changed or added
- `thirds`: rule-of-thirds lines while the point moves. The point snaps to them within 2.5% of the photo, and the line it sits on is brighter. Off by default.
- `moveTo(point, seconds)` and `showCrop(index)` on the ref.
- `pointColor` and `markColor`.
- `imageRatio` is read from the photo when left out.
- Fixed: an inline `onValueChange` ran after every parent render and could loop; grabbing the point off-centre made it jump; the crop window moved in steps of 1%; a tap did not show a crop's window; a shorter `crops` list could crash the picker; reduced motion was ignored.

## Known differences from the original
- `src` and `alt` are required and the point starts in the centre.
- `onValueChange` is no longer called on mount.

## Visual redesign
- The photo runs edge to edge in a `bg-muted` card with a 28 px radius. The crosshair became a 24 px puck with a 3 px ring; it lifts to 1.3 while it moves and lands on a 520/16 spring, which overshoots a little.
- The crops keep their true ratios at one height, with a 14 px radius. `showLabels`, `hint` and `showValue` are off by default; each crop keeps its name for screen readers.
- A crop's window has 18 px corners and a 55% dim; the outline and the corner brackets are gone.
- The thirds lines are fainter (20%, and 80% for the one the point sits on).
- The demo photo is cropped to 1000 x 526, so the photo and the crops fit one small card.
