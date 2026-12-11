# Alpi’s personal room

Updated 11 December 2026. The room, first-person laptop, and six minigame destinations are implemented and browser-tested.

Select **Minigames** or press `M` from the portfolio or a game world. Drag to orbit the room, scroll or pinch to zoom, and use **Sunset** or **Night** to change the light. Click the laptop lid, keyboard, or **Open laptop** button. The camera moves to the desk and the laptop powers on. **Back to room** or `Esc` cancels the approach or leaves the laptop. A second `Esc` closes the room.

![The six minigames on the laptop display, with the keyboard visible below](../screenshots/room-laptop.webp)

## Implementation

- [Room geometry](../../src/lib/roomGeometry.ts) defines the furniture, pixel materials, and physical dimensions of the laptop. The [WebGL 2 renderer](../../src/lib/personalRoom.ts) loads when the room opens. It draws the sunset and night skies, window shadows, light shafts, warm lamps, and screen glow.
- [PersonalRoom](../../src/components/PersonalRoom.tsx) positions the interactive library inside the projected screen bounds. Phones get a closer view with readable controls. Reduced motion takes visitors straight to the powered-on laptop. If the renderer cannot load or loses its WebGL context, the same library remains accessible.
- [GameWorlds](../../src/components/GameWorlds.tsx) supplies the six destinations and their previews. [Portfolio](../../src/Portfolio.tsx) handles travel. Each game’s existing provider handles saves, inventory, and unlocks.

## Verification

The production build passed TypeScript, all 31 game-logic tests, and the asset preload, media, security, and jukebox checks. Vite reports a size warning for the main application chunk. The room renderer loads in a separate chunk.

Browser checks ran against the local production build in Chromium with software WebGL and emulated touch viewports.

| Check | Result |
| --- | --- |
| 1440×900 desktop, 390×844 and 320×568 portrait, 844×390 landscape | The Minigames button clears the toolbar with the jukebox shown. All six choices fit or scroll within the laptop screen. English and Indonesian controls were checked. |
| Orbit and laptop | Drag, wheel, pinch, direct tap on the model, and keyboard activation work. The screen follows viewport changes and both lighting settings render. |
| Keyboard and motion | Focus enters the library and returns to its opener. The camera approach can finish, be interrupted, or skip ahead when reduced motion is enabled. |
| Game travel | All six destinations launch, open their game panel, and return to the portfolio. Reopening the room marks the current world. Fishing → Nether → Fishing and Furnace → Silent Steps also work. |
| Fallback | A missing renderer chunk, unavailable WebGL 2, and loss of an active context all leave the games reachable. |

To check locally, run `npm run dev -- --host 127.0.0.1`, enter the portfolio, then follow the steps above. To check the production bundle, run `npm run build` and `npm run preview`.

## Remaining owner content

Personal stories, hobbies, favorite songs, unique experiences, and the reason for liking alpacas are waiting for the owner’s material.

The original design reference is the owner’s local `reference/voxel-room.html`. The feature checkpoint is [b7f814b](https://github.com/SweetAlpac4/alpaca-portfolio/commit/b7f814b).
