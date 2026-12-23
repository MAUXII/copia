# Rain Glass Background

## Sources
- Primary: [Rain Glass Background](https://kokonutui.com/docs/backgrounds/rain-glass-background) by Kokonut UI (MIT, code adapted)

## Mechanism
- Three textures feed one WebGL2 fragment shader: the photo with mipmaps, a water map (0.75 scale) and a clear map (0.5 scale).
- One 64 px drop sprite is a normal map: red and green tilt the surface, blue is thickness. It is stamped for up to 140 drops.
- Fogged glass is mip level 5 mixed 60% with the fog colour. Wiped glass is level 0.6. A drop samples the view bent by its normal, so it shows it upside down.
- Fine mist is hashed in the shader, one bead per 7 px cell, and goes away where the glass is clear.
- A drop of radius 7.5 px or more runs, pulled at `140 + 22r` px/s with random stutter. It swallows drops in its way (up to radius 16), leaves droplets and clears a thin line.
- A wipe is a 64 px round stroke with a 3 px blur on the clear map. Fog returns in steps every 0.25 s, paced by a 9 s constant.

## What Copia changed or added
- `ref.wipe(path, ms)` runs a hand along a path in 0 to 1 coordinates. A real press takes over.
- `fogColor` as a prop. Unset, upstream's light and dark pair applies.
- `src`, `title` and `children` are props with no built-in copy, and `className` sets the height for the content too.
- Fix: the pane stayed an olive tint until the photo loaded. It now fades in with the photo.
- Fix: changing `rain` rebuilt the GPU context and reset the glass. It now applies live.
- Fix: right clicks and second fingers no longer wipe.
- Fix: pointer positions are right under a CSS scale.
- The GPU context is released on unmount and rebuilt if the browser loses it. Without WebGL the photo shows blurred.

## Known differences from the original
- The photo is the same one, by Pietro De Grandi, served locally at 900 px instead of 1800 px.
- Theme and fog colour are read every 100 ms instead of 500 ms.
