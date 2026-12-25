# Focus Inbox

## Sources
- Primary: [post](https://x.com/dimtri_G/status/2122411451453419950) by Gabriel Avédikian, found on [DesignBookmark](https://designbookmark.com/inspirations/interface/notification-stack-for-focus-mode-dimtri-g). No code was published: rebuilt from the clip.

## Mechanism
- One loop owns every value: how open each row is, how far each face has flown, its place in the pill, the panel's height. Each is a spring, so a press halfway turns everything round from where it is.
- Rows are 56 px with 8 px gaps and hang from the bottom. A row gives up its space as its face leaves, so the ones above fall toward the switch. The panel's height follows with its own spring (300 / 30) and lags behind, as in the clip.
- Flight: one spring from 0 to 1 (170 / 24, about 370 ms). Sideways runs as `1 - (1 - u)²`, down as `u²`, which draws the curve. The face turns up to 58 degrees and shrinks from 32 to 16 px.
- The oldest leaves first, 150 ms apart; on the way back the newest leaves first, 120 ms apart.
- On landing the face pops (520 / 17), the pill kicks, the number rolls and a glow in the face's colour fades with a 0.42 s constant.
- Faces in the pill stand 10 px apart. The ring that cuts one from the next grows only over the last fifth of the flight.

## What Copia changed or added
- Peek: the pill is a button. Press it and the messages come out while Focus stays on; press again or Escape and they go back.
- A new message while Focus is on shows for 1.1 s, then joins the pill. Messages marked `allowed` stay.
- The whole bottom row takes the press. The switch is a real `role="switch"`, held messages are hidden from screen readers and their number is announced.
- The pill shows five faces and keeps counting.
- Light theme, and pictures instead of faces.

## Known differences from the original
- The original stops at a "Waiting for you" row before pouring out, and ends on "All caught up". Here they come straight out of the pill.
- No grouping of two messages from one sender, and no swipe to dismiss. Taking a message out of `messages` closes its row.
- No hairlines on panel and rows.
