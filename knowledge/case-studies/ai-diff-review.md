# AI Diff Review

## Sources
- Primary: [AI Diff Review](https://kokonutui.com/docs/ai/ai-diff-review) by Kokonut UI (MIT). The code is adapted; see `licenses/kokonutui.md`.

## Mechanism
- A changed line is a 28 px strip that turns about its top edge (`rotateX`, 500 px perspective). Its row is `28 * cos(angle)` tall, so the lines below close up exactly as it folds. Folding runs on a 260 / 27 spring; coming back runs on 300 / 15, which swings past level and settles.
- Lines wait 60 ms each. The tints of the lines that stay start to draw back to the left edge 140 ms later (260 / 30). Kept lines leave a 3 px mark there.
- The two pills trade width on a 280 / 27 spring: the chosen one says what happened, the other becomes a 44 px circle that puts the change back up for review. Focus moves to that circle, as in the original.
- From the original: the `collapsible` height spring (320 ms, no bounce), lines rising 3 px in 200 ms while `writing`, and the 180 / 120 ms fades.

## What Copia changed or added
- The decision shows in the code itself. The original folds the whole file shut and writes "Accepted" or "Reverted" beside its name; `collapsible` brings the folding shut back.
- `addColor` and `removeColor`. Left out, the original colours apply, with one text shade per theme.
- A visible focus ring on every control, and "Added" and "Removed" read out for screen readers.

## Known differences from the original
- One short hunk instead of three files. The file count with "Undo all" and "Keep all" is `summary`, the toggles are `collapsible`, and line numbers are `lineNumbers`.
- The built-in demo that streams an edit in is gone. Pass `files` as they grow and set `writing`.
- The five-block change bar, the "new" badge and Replay are removed. The counts roll to zero when you undo.
- Reject and Accept are called Undo and Keep. `onDecision` still sends "rejected" and "accepted".
