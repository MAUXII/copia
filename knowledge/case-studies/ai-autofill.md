# AI Autofill

## Sources
- Primary: [AI autofill glow by Noe](https://x.com/noechague/status/2131826425632014566), found through
  [bencho.dev](https://bencho.dev/finds/noechague-ai-autofill). Only the video was used. The shader and the code are our own.
- Photo in the demo: Pietro De Grandi on Unsplash.

## Mechanism
- **The light**: one WebGL pass over the form, at a third of the pixels because it is soft. Five colours are laid
  behind a front that bends with two slow waves. The front fades in quickly and the tail fades out slowly.
- **One line for everything**: the same number that places the light places a mask on the photo and decides which
  fields it has passed. A field is written when the line crosses it, so light and content cannot drift apart.
- **Waiting**: until the model answers, the front breathes just over the bottom edge. The sweep starts from there.

## What Copia changed or added
- `suggest` is a real request. It may take any time, and a failure says so and lets you try again.
- Every field keeps its "AI suggested" mark until you change it. Then the mark becomes a way back to the suggestion.
- Fields are data: text, long text, tags and a select. Fields that wait cannot be reached with the keyboard.
- `wave` swaps the light for another transition. It gets two live forms, one grey and one written, and carries one into
  the other. Copia's [Distortion Wave](distortion-wave.md) fits as it is: `<AiAutofill wave={DistortionWave} … />`. The
  two stay separate files, so only those who want the wave install it.
- With reduced motion there is no light, and the fields just appear.

## Known differences from the original
- The original shows the skeleton first. Here you see an empty form with a button, unless `auto` is set.
