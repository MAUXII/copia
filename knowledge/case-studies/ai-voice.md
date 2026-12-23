# AI Voice

## Sources
- Primary: [AI Voice](https://kokonutui.com/docs/ai/ai-voice) by Kokonut UI (MIT). The code is adapted, not rewritten; see `licenses/kokonutui.md`.

## Mechanism
- 49 bars, 3 px wide with a 2 px gap, in a 240 px window. The extra bar waits off the right edge, so the row can slide a full 5 px pitch before the samples shift.
- One rAF loop writes `scaleY` to the bars and `translateX` to the row. A new sample enters every 70 ms and the rest level is 0.12. No React render per frame, and it pauses offscreen.
- The simulated voice is a 4.4 Hz syllable wave with a wandering phase, times a gate that eases 35% per sample between phrases (700 to 2300 ms) and pauses (180 to 680 ms).
- The ring behind the button follows the level smoothed by 0.18 per frame: scale up to about 1.19, opacity from 0.4.
- On stop, the take is squeezed to 48 bars, each keeping the peak of its slice. The bars glide there over 500 ms, delayed 6 ms each from right to left.
- Playback is a second, darker row clipped at the playhead with `clip-path: inset()`.
- Mic, stop, play and pause stay mounted and crossfade in 200 ms with scale 0.5 and 3 px of blur, on `cubic-bezier(0.23, 1, 0.32, 1)`.

## What Copia changed or added
- `microphone`: records the real microphone. An `AnalyserNode` drives the bars (`sqrt(rms * 5)`), a `MediaRecorder` keeps the audio, review plays it, and `onSend` receives the `Blob`. A refused permission shows "Microphone unavailable".
- `recordColor` and `waveColor`. Left out, the original light and dark pairs apply. `labels` replaces the texts.
- Fixed: pressing Send or Discard during the demo loop called the parent's callbacks with a fake take, or left the loop running from the keyboard.
- Fixed: Send stayed clickable while fading out, so a double click sent twice.
- Fixed: Pause then Play started over; now it carries on from the playhead.

## Known differences from the original
- `demo` is off by default, so the component works as an input when you drop it in. It can also be switched live.
- The export is `AiVoice` instead of `AI_Voice`.
- The main button no longer has `aria-pressed`: its label already says what it does.
