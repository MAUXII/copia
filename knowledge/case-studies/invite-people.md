# Invite People

## Sources
- Primary: [Invite people](https://designbookmark.com/motion/invite-people) by DesignBookmark. It is a Pro piece, so only its 3 s preview video was studied; the code was not used.

## Mechanism (from the preview)
- A card titled "Share project" with "5 people" on the right.
- A row of five gradient avatars, each overlapping the next and cut out by a ring in the card's colour.
- A pill email field and a white Invite pill.
- The page describes each added person popping in as a face in the stack; the preview does not show that moment, so Copia designed it.

## Copia's version
- A valid email pops in as a new avatar at the end of the stack: scale 0 → 1 and 8 px up on a bouncy spring (520 / 16). The other avatars shift on a softer layout spring (380 / 30).
- The count rolls: the old number leaves upward and the new one rises in, both with a 3 px blur.
- Each avatar gets a three-spot gradient picked from a palette by a hash of the email, so the same person always has the same face.

## What Copia added
- Email validation: a bad address or a duplicate shakes the field, outlines it in `errorColor` and opens a hint.
- Async `onInvite` that can refuse an address.
- Names on hover in a small tooltip, with the hovered face lifted.
- `maxAvatars`, after which the rest fold into a +N bubble.

## Known differences from the original
- The adding animation is Copia's own design, not a copy.
