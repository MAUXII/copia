# Elastic Columns

## Sources
- Started from: [Elastic Grid Scroll](https://tympanus.net/codrops/?p=94826) on Codrops, open code under MIT. The idea is used, the code is our own.

## Mechanism
- Each column has a spring that follows the scroll position. The spring is stiff (about 530) in the column under the pointer and soft at the far side.
- The offset is the scroll position minus the spring, at most a third of the window. The page scrolls natively.
- Fast columns get up to 14% longer.

## What Copia changed or added
- No smooth-scroll library and no GSAP. The original needs both.
- The pull starts at the column under the pointer, and it moves there when the pointer moves.
- The last photo of each column grows, so all columns end together.

## Known differences from the original
- The original also has versions with zoom and blur on the photos. They are not here.
