# Season Tree

## Sources
- Primary: [the post](https://x.com/Wuraoladesigns/status/2127408034708091191) by Wuraola | Product Designer, found through [DesignBookmark](https://designbookmark.com/inspirations/interface/tree-through-the-seasons-slider-wuraoladesigns). No code was published: this is rebuilt from the clip.

## Measured in the clip
- The tree is a little wider than it is high once the trunk is left out, and the trunk is a fifth of its height.
- The ruler has four ticks a month, about 7 px apart on a 365 px card. It slides under a fixed needle. Ticks get lower and fainter with distance from it.
- Snow until February, blossom from February to June, leaves from March, first orange in August, full colour in September and October, thinning in October, snow in December. Every patch of leaves changes at its own time.
- Autumn is gold and orange in the middle and crimson toward the edges.

## Mechanism
- The branches grow by space colonisation: 3,400 points of "free light" fill a round crown with a flat underside, and every branch grows 0.0135 of the tree's height toward the points nearest to it. A branch is as thick as what grows out of it.
- Foliage gathers in up to 340 boughs. Each twig in a bough carries a whorl of 7 to 10 leaves and up to 12 flowers.
- Light is worked out once per whorl: the side of the crown it is on, its place in the bough, and how many whorls in front of it take its light. This gives the dark gaps that make the crown look deep.
- Each leaf stores three moments: when it opens, turns and drops. The vertex shader compares them with the month, so the whole year is one draw of the same buffers and scrubbing backwards works.
- Three layers: leaves behind, the branches (a painted picture with a second one for snow), leaves in front. Snow melts and settles through a noise threshold.
- The month follows its value on a spring (170 / 26). The pill's width springs (300 / 32) to the new word.

## What Copia changed or added
- Leaves let go one by one. One in fourteen drifts to the ground and lies there until the snow.
- A light breeze (`breeze`).
- A flick on the ruler coasts and settles on a tick, and the ruler pulls back past its ends.
- Slider role with arrows (a week), Page Up and Page Down (a month), Home and End.
- Every colour is a prop.

## Known differences from the original
- The tree is grown by code, so its leaves are sharper and more regular than those in the clip.
- The card uses the theme's surface and has a dark version.
- With reduced motion there is no breeze and the month jumps.
