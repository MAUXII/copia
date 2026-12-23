# Bot Avatar

## Sources
- Primary: the "Avatar motion system" demo in
  [Designing Grok Bot](https://grok.com/news/designing-grok-bot) by xAI. It is an
  inline SVG moved by script. We filmed it through its six states, logged its
  transforms on every frame and read the timings and spring values in the page's
  public script. The code here is our own.
- Also studied, both MIT:
  [Open Bot Avatar](https://github.com/DominikScholz/open-bot-avatar) by Dominik
  Scholz (one path plus an eye position as the whole definition of a bot) and
  [bot-avatars](https://libraries.dev/bots) by Jakub Antalik (custom outlines in
  a fixed box). We rendered the first one with a round body: its grey ribbons and
  its disc that turns edge-on are far from the reference, so we wrote an engine.

## Mechanism
Numbers are in body units: the body is 200 wide.

- **Depth without 3D.** The body is flat. An eye at `x` sits on a ball as wide as
  the body is at that height: `angle = asin(x / half) + yaw`, then
  `x = half * sin(angle)` and its width is multiplied by
  `cos(angle) / cos(rest angle)`. It hides when `cos(angle)` falls below 0.02.
- **Eyes** are pills: middle, half length, half width, tilt. A look mixes into
  the next one on a spring (rate 7), and the tilt takes the short way because a
  pill repeats every 180 degrees. A blink shortens the pill along its own length:
  shut at 0 ms, open 8% too far at 150 ms, settled at 300 ms; 14% are double.
- **Springs** are damped, stepped at 1/120 s: roll 5 (damping 0.9), side 3.5,
  height 4, stretch 10 (0.8), lids 26, glance 13, melt 14, mark to mark 11,
  body to body 10, one turn 6.2.
- **Marks.** The outline becomes a circle in the first 62% of the melt while the
  bot shrinks to 19 units (dots) or 11 (exclamation mark). The side dots leave
  the middle with an overshoot. The hop goes round every 1400 ms. The mark knocks
  every 2.2 s. A bot under 134 px moves in on its mark by up to 1.5 times.
- **Celebration.** 0.24 s of wind-up, 0.3 s of speeding up, 2 s of cruise, 1.25 s
  of braking: nine turns, with three rolls of the whole bot. Then a wobble that
  dies out by 5.49 s. It comes back every 6.2 s.
- **Ribbons.** A turn faster than 5 rad/s sends out four on one tilted circle; a
  celebration sends nine on three circles. Each follows 74 to 94% of the turn and
  keeps a tail of 2.2 to 3.4 rad, drawn as a band half as wide at its end. The
  part with `cos(angle) < 0` goes in a group under the bot. Below 0.9 rad/s they
  draw back in within half a second.

- **Acts.** The reference has a turn, a two-turn spin, a spin with a bounce, a dizzy
  spin and a turn with confetti, and plays them in order when the body changes. The
  bounce is four hops, 42, 24.5, 12.3 and 5.3 units high, in 1.33 s. Its public
  demo has no reaction to a press.

## What Copia changed or added
- `interactive`: the eyes follow the pointer and every press plays the next of
  eleven acts. Five are the reference's; the hop alone, the two flips, the nod, the
  shake and the wink are new. An act that is cut short leaves its turn on a spring,
  so fast presses never jump. Each act puts on one of the reference's own faces:
  round eyes for a flip, a V for a shake, one eye shut for the wink, two sizes when
  it is dizzy.
- `done` celebrates once and then hops or twirls every few seconds. The reference
  spins again every 6.2 s for as long as it lasts. Without ribbons the long spin is
  only a blank ball turning, so `ribbons="none"` skips it.
- A flip is the same ball seen from the side: the eyes go over the top, and the
  ribbons follow them on a circle that stands up.
- `gaze`: the original rests its eyes high on the right for 9 to 16 s at a time. Ours
  rest in the middle by default; `gaze="aside"` gives the original's.
- `path` and `face`: any SVG becomes a bot. The browser measures it, and it is
  centred and fitted. Without `face` the bot looks for the widest solid part near
  the middle, and the size of the eyes follows the room there.
- The demo makes bodies three ways: ready ones, drawn by hand, or imported. Import
  gives a prompt for any AI chat and reads its answer, an Open Bot Avatar
  definition, an SVG file or bare path data. The idea of asking a chat for the
  shape is Open Bot Avatar's; the prompt is ours.
- Twelve ready bodies described as distance functions, so all of them share one
  ring of 120 points and any body morphs into any other.
- Ribbons in the body's colour, in one colour of your own, or none.
- With reduced motion the bot holds still and still shows every state.

## Known differences from the original
- The original has around forty states and twenty-five looks. This has the six
  states of the demo and seventeen looks.
- Bodies that are not round only get a little slimmer when they turn. The original
  has hand-made side views for a few of its bodies.
- A custom path with holes keeps them, except while it melts or morphs.
