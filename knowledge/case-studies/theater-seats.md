# Theater Seats

## Sources
- Primary: [the seat preview by Charles Postiaux](https://x.com/PostiauxCharles/status/2124825172138184760),
  found through the finds of bencho.dev. Only the video is public. The code and the rooms are our own.
- The halls in the demo: Cinépolis JK Iguatemi, São Paulo. The floor plans come from the
  [public seat maps](https://www.cinepolis.com.br/complexos/f0534-cinepolis-jk-iguatemi/), read in December
  2026. The looks come from press photos. Copia is not connected with the cinema.

## The two halls
| | Hall 1, IMAX | Hall 7, VIP |
|---|---|---|
| Places on the map | 380 in 17 rows | 88 in 8 rows, 2 of them for wheelchairs |
| Seats | black leather chairs | brown leather sofas for two, a lamp between |
| Walls | red and brown battens, 5 long lamps a side | copper curtain, 5 square lamps a side |
| Floor | red stairs, way in at rows E and F | dark carpet |

- **Known**: which seats exist, their numbers, the gaps, the way in, the materials.
- **Guessed**: seat pitch (0.6 and 0.96 m), row pitch (1.15 and 2.05 m), rise, and the VIP screen. The IMAX
  screen is reported as about 20 m wide. The same reports say 18 m high, which does not match the photos
  (about 1.9 to 1), so we use 10.5 m.

## Mechanism
- **A plan is text**: one string per row, `o` for a seat and `.` for nothing. Map and room are both built
  from it. Gaps between blocks become stairs.
- **Choosing** looks for the nearest run of free seats, weighted 1.6 on height. Wheelchair spaces and pairs
  split over two sofas cost 0.8 more, so you only get them by pointing right at them.
- **The trip** takes 2.3 s in and 1.5 s out on one playhead. It starts where the seats below are exactly as
  wide as the seats on the map. Height falls faster than the camera moves forward.
- **Walls are paint**: battens or folds, then darkness with holes punched where the lamps are, on one canvas.
- **View offset** shifts the picture up, clear of the controls, so walls stay upright.
- It only renders while something moves.

## What Copia changed or added
- Real floor plans, several halls to switch between, wheelchair spaces and sofas.
- Sold seats have people in them, and every row tells how many degrees of your view the screen fills.
- Arrow keys. They skip a full row rather than jump to the far end of it.

## Known differences from the original
- Softer seats and shadows are baked in there. Ours are plain rounded pads without shadows.

## Lesson
- We only looked at it at 512x320 first. On a real page it stayed 320 px high in an empty stage: a
  percentage height does not resolve inside a stretched flex child. Check the viewer's own shape too.
