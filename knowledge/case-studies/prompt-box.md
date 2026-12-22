# Prompt Box

## Sources
- Primary: [Prompt Box](https://designbookmark.com/motion/prompt-box) by DesignBookmark (plain HTML, CSS and JS with its own spring loop). Rebuilt in React with the same spring and timing values and our own copy.

## Mechanism
- The field takes the height of its text (420 / 34), up to four lines (88px).
- On send a 30px status line opens above (380 / 30), its label shimmers over 1.4s and its dot pulses every second.
- The arrow turns 90 degrees and shrinks while the stop square grows (520 / 30).
- The field closes 300ms after the prompt leaves. When the answer is ready the dot turns green, and the line closes after 1600ms.

## What Copia changed or added
- The prompt comes back: on Stop, or when the request rejects, it drops into the field again unless you already wrote something new.
- The prompt lifts 28px out of the field and is cut at its edge. The original empties the field from one frame to the next.
- Status labels roll, and the dot pops, instead of swapping.
- A real API: `onSubmit` may return a promise and gets an `AbortSignal`.
- Fixed: a prompt sent while the last outcome was still showing had its status line closed halfway. Enter no longer sends while a Japanese, Chinese or Korean keyboard is composing. Text over four lines scrolls.

## Known differences from the original
- Uses the site's muted surface, a 28px radius (was 24px) and a 36px button (was 32px).
