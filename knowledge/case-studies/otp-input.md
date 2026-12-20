# OTP Input

## Sources
- Primary: [OTP code](https://designbookmark.com/motion/otp-code) by DesignBookmark (one HTML file with its own spring loop)

## Mechanism
- One hidden `<input autocomplete="one-time-code">` over six boxes takes typing, paste and SMS autofill; the boxes only draw it.
- A new digit starts 14 px up at opacity 0 and drops in on a bouncy spring (stiffness 520, damping 16).
- The active box blends toward a lighter fill (300 / 26), and a caret blinks in it.
- With all six in, a merge spring (260 / 24) closes the 8 px gaps after 250 ms. The boxes widen to fill them and their inner corners go square, so they read as one pill.
- 300 ms later a fill spring (220 / 28) turns the pill green and "Verified" with a check rises in 8 px.

## What Copia changed or added
- Wrong-code state: `onComplete` may return or resolve to `false`. The pill flashes red with "Wrong code", the row shakes (`x` keyframes over 450 ms) and the boxes clear.
- Any `length`, controlled or uncontrolled `value`, and `resetAfter`.
- Colours as props: `successColor`, `successTextColor`, `errorColor`, `errorTextColor`.
- `aria-invalid` and a live region announce the result.

## Known differences from the original
- The gap is animated as the container's `column-gap` with `flex-1` boxes, not as per-box `left`/`width`.
- The caret uses `animate-pulse` rather than a hard blink.

## Fix: rebuilt from the published source (2026-12-16)

The first version guessed the merge with flex `column-gap` and a colour
layer inside every box. Two visible problems came from that: thin lines
between the boxes on the green and red pill (each box's half-transparent
layer stacked over its neighbour's), and boxes that grew wider instead of
sliding together. DesignBookmark publishes the plain HTML/JS source
(`motion-src/otp-code/`), so we read it and followed it:

- Each box is absolutely placed. A `merge` value (spring 260/24) drives
  `left = (W - total) / 2 + i * (box + gap)` with `gap = 8 * (1 - merge)`,
  so the boxes keep their 48px and move together.
- While merging, every box except the last widens by `8 * merge + 1` px,
  covering the gap and 1px of its neighbour, so the grey pill has no seams.
- Inner corners go from 14px to 0; outer corners stay 14px.
- The verdict colour is now one layer the width of the whole pill
  (spring 220/28), not one per box.
- Digits drop from -14px with 520/16 and fade in with 400/28; the active box
  lights with 300/26; the caret blinks instead of pulsing.
- The label fades in with `opacity = clamp(fill * 1.6 - 0.5)` and rises 8px.
- Typing while the pill shows now resets it, as in the source.
