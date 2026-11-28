# World artwork

Minigame worlds and the world map are hand-drawn pixel art in `src/lib/worldArt.ts`, rendered by `src/components/WorldCanvas.tsx`. Terrain is cached on a canvas and the animated layer is drawn at 24 fps. Animations pause behind overlays and while the browser tab is hidden; reduced-motion renders a still scene. No raster backgrounds are used for the minigame worlds or map.

The approved sky and foreground cloud are the only retained imagegen assets. They appear after the loading screen and on returning to the portfolio, not on map travel. Their original built-in imagegen prompts are retained below.

## sky

`public/img/worlds/sky.webp`

Create a full bleed widescreen 16:9 cinematic Minecraft sky background viewed from high in the atmosphere, no ground, no text, no UI. Deep beautiful azure overhead fading into pale turquoise haze at horizon. Several substantial layered white Minecraft cuboid cloud formations, large tangible rectangular cloud blocks with illuminated cream upper faces, cool bluish gray undersides and convincing depth, receding rows of smaller cuboid clouds. Sun peeking from behind cloud in upper right, subtle atmospheric light rays. Foreground clouds in lower corners and side edges framing an open blue center. Peaceful bright airy richly dimensional sky, not sparse empty gradient, not flat pixel art, authentic Minecraft shaders aesthetic.

## Foreground cloud

`public/img/worlds/cloud.webp` (transparent)

A single broad horizontal Minecraft cloud formation isolated on a completely transparent background, no sky, no ground, no text. Beautiful cinematic 3D voxel cloud made of a cluster of large overlapping white rectangular cuboids, viewed slightly from below so the shaded cool blue-gray undersides and warm sunlit ivory top edges are visible. Long wide chunky stepped silhouette, substantial depth and volume, realistic soft ambient light, golden sunlight from upper right. Cloud should stretch almost full image width, shallow height, all edges contained with a little transparent padding. Authentic Minecraft shaders style, crisp rectangular block geometry, soft shading, not flat pixel art. This will be a moving foreground cloud sprite passing in front of a blue Minecraft sky.
