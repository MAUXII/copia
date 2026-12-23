# Lights Out

## Sources
- Primary: [post](https://x.com/emilkowalski/status/2129604970014183800) by Emil Kowalski, found on [DesignBookmark](https://designbookmark.com/inspirations/interface/404-page-that-plays-emilkowalski). No code was used: rebuilt from the clip.

## Mechanism
- The clip looks like two pictures of one room, lamp on and lamp off, with the text on top. Ours is a small three.js model of the room, in metres, measured from the clip's perspective: eye at 1.5 m, desk 1.5 m wide with its front 3.3 m away, lamp panel 1.17 x 0.52 m at 2.6 m.
- The room is lit twice, once by the lamp and once by the screen, into two float textures. Each is the average of many renders (110 and 55), every one with the light at another point of the panel (R2 sequence) and the camera moved by less than a pixel. That gives soft area shadows and clean edges.
- The two textures are added in one last pass. Switching, flickering and tinting the lamp only changes one number there, so it costs nothing.
- The lamp panel is not part of the average. It is drawn afresh every frame, or it would leave a trail while it slides.
- The strike, read off the clip at 60 fps: 0.43, 0.44, 0.24, eight dark frames, up to 0.63, a dip to 0.48, then a climb to 1. 24 frames in all. Switching off takes 5 frames: 0.67, 0.42, 0.22, 0.09, 0. While it is weak the light is grey, and gains its green tint above a third.
- The letters are a texture on a curved mesh, cut into rows. Dusty air and the flare around the panel are drawn in the last pass.

## What Copia changed or added
- Drag sideways and the lamp slides along the ceiling, 1.5 m each way. The shadows swing with it, because the light is real. Arrow keys do the same.
- Everything is a prop: the text, the lamp, the screen's light, the furniture and the carpet.
- It works as a switch for the keyboard and screen readers, and skips the flicker with reduced motion.

## Known differences from the original
- The original is a painted picture with worn surfaces and dust. Our model is cleaner and its far office is simpler.
- The scene is a dark room in both themes. Only the page around it follows the theme.
- Without WebGL the text shows alone, glowing on black.
- Letters use Rockwell where it is installed, then other serifs.
