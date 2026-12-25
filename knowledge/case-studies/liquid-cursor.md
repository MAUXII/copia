# Liquid Cursor

## Sources
- Original piece by Copia. The idea of named cursors on one board comes from [Figma](https://www.figma.com).

## Mechanism
- **Goo**: all cursors are blurred together in one SVG filter and cut out again where the paint is thick enough. Near shapes run into each other, and their colours mix on the way.
- **Thread**: four drops between the cursor and its tag, each on its own spring. They get thinner as the thread gets longer.
- **Tag**: a spring that comes late and stretches along its way by up to 24%. Near an edge it hangs on the other side.
- **On top**: the arrow and the words are drawn sharp over the goo, so they stay easy to read.

## What Copia changed or added
- Two people who meet melt into each other.
- Press "/" to talk right at the cursor. The tag grows with every letter.
- A press throws drops. New places may come as seldom as thirty times a second, they are smoothed here.

## Limits
- It only draws. Bringing the places from one person to the other is up to your server.
