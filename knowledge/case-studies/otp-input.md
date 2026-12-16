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
