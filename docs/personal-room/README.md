# Nabil's personal room

Historical baseline below; see the [current request tracker](../../README.md#personal-room--session-handoff-11-december-2026) for the latest changes and outstanding verification.

Updated 11 December 2026. The room, first-person laptop, and six minigame destinations are implemented and browser-tested.

Select the **room door icon** or press `M` from the portfolio or a game world. Drag to orbit the room, scroll or pinch to zoom, and use **Sunset** or **Night** to change the light. Click the laptop lid or keyboard. Keyboard users can focus the laptop with Tab and activate it with Enter. The camera moves to the desk and the laptop powers on. **Back to room** or `Esc` cancels the approach or leaves the laptop. A second `Esc` closes the room.

![The six minigames on the laptop display, with the keyboard visible below](../screenshots/room-laptop.webp)

The room now uses 64-pixel low-contrast material tiles, subtly rounded block edges, multisample antialiasing, softer shadows and ambient light. Sunset has a cream backdrop; Night shares a subdued blue-gray sky between the backdrop and window, with sparse stars, a faint Milky Way and matching cool ambient light. A Mayreel plush based on the owner’s product photo sits on the bed: a green rounded fleece body, cream face applique, embroidered eyes, small ears and yellow felt flowers, using the [Guardian Tales character](https://guardian-tales.fandom.com/wiki/Divine_Beast_of_Harvest_Mayreel) as a fan-art reference. The room loads two locally bundled illumination maps when opened. They are baked from the original geometry with Blender Cycles and cleaned with OpenImageDenoise.

The lighting rebuild takes its workflow cue from [Sooah’s Room Folio](https://github.com/andrewwoan/sooahs-room-folio), while retaining the block architecture and original room assets. See the [baking instructions](../../scripts/room/README.md) before changing furniture or geometry.

## Implementation

Approved diorama (12 December 2026): `roomTerrain.ts` adds a separate grass, soil, and stone base with a stepped outline, small rocks, and flowers. It uses a small procedural material atlas and the renderer's live lighting and shadow map; the room geometry and baked illumination stay unchanged. The overview camera frames the deeper base. Desktop, portrait, landscape, orbit, lighting toggles, and laptop access were checked in Chromium. The pre-diorama checkpoint is `d6b1524` on `main`; the owner approved this diorama for `main` before expanding the landscape.

The night sky now has a visible diagonal Milky Way with layered star clouds, a winding dark dust lane, and denser fine stars along the galactic plane. It shares world-space coordinates between the backdrop and window, stays fixed as the camera orbits, and fades in with the existing night transition. The procedural shader adds no image downloads and skips galaxy calculations in sunset mode. Verified in Chromium at 1440×900 and 390×844, including orbit, lighting toggles, reduced motion, and laptop access; production build and room asset checks passed.

- [Room geometry](../../src/lib/roomGeometry.ts) defines the furniture, pixel materials, and physical dimensions of the laptop. The [WebGL 2 renderer](../../src/lib/personalRoom.ts) loads when the room opens. It draws the sunset and night skies, soft window shadows, warm lamps, and screen glow.
- [PersonalRoom](../../src/components/PersonalRoom.tsx) positions the interactive library inside the projected screen bounds. Phones get a closer view with readable controls. Reduced motion takes visitors straight to the powered-on laptop. If the renderer cannot load or loses its WebGL context, the same library remains accessible.
- [GameWorlds](../../src/components/GameWorlds.tsx) supplies the six destinations and their previews. [Portfolio](../../src/Portfolio.tsx) handles travel. Each game’s existing provider handles saves, inventory, and unlocks.

## Verification

The production build passed TypeScript, all 31 game-logic tests, and the asset preload, media, security, and jukebox checks. Vite reports a size warning for the main application chunk. The room renderer loads in a separate chunk.

Browser checks ran against the local production build in Chromium with software WebGL and emulated touch viewports.

| Check | Result |
| --- | --- |
| 1440×900 desktop, 390×844 and 320×568 portrait, 844×390 landscape | The room button clears the toolbar with the jukebox shown. All six choices fit or scroll within the laptop screen. English and Indonesian controls were checked. |
| Orbit and laptop | Drag, wheel, pinch, direct tap on the model, and keyboard activation work. The screen follows viewport changes and both lighting settings render. |
| Keyboard and motion | Focus enters the library and returns to its opener. The camera approach can finish, be interrupted, or skip ahead when reduced motion is enabled. |
| Game travel | All six destinations launch, open their game panel, and return to the portfolio. Reopening the room marks the current world. Fishing → Nether → Fishing and Furnace → Silent Steps also work. |
| Fallback | A missing renderer chunk, unavailable WebGL 2, and loss of an active context all leave the games reachable. |

To check locally, run `npm run dev -- --host 127.0.0.1`, enter the portfolio, then follow the steps above. To check the production bundle, run `npm run build` and `npm run preview`.

## Remaining owner content

Personal stories, hobbies, favorite songs, unique experiences, and the reason for liking alpacas are waiting for the owner’s material.

The original design reference is the owner’s local `reference/voxel-room.html`. The feature checkpoint is [b7f814b](https://github.com/SweetAlpac4/alpaca-portfolio/commit/b7f814b).


## Current loader source

The owner supplied [alpaca-hop-loader-v6.html](../../reference/alpaca-hop-loader-v6.html). Its meadow and alpaca renderer is adapted into `src/lib/alpacaLoader.js`, with React mount/unmount cleanup in `RoomLoader.tsx`. Do not revert to the rejected CSS mountain drafts. Preview at `/scripts/room/loader-preview.html`; run `node scripts/room/check-loader.mjs` against the local Vite server to inspect the animation. The source HTML is preserved for comparison.

Loader runs in `alpacaLoader.worker.js` using OffscreenCanvas when supported, with main-thread fallback. Minimum opening duration is 4.5 seconds by owner request. Static terrain stays uploaded; dynamic alpaca geometry updates separately. StrictMode cleanup deletes resources without forcibly losing a reused context. `check-controls.mjs` covers M entry, focus, 40px controls and the single mode toggle. Browser scripts accept `PLAYWRIGHT_CHROMIUM_EXECUTABLE` for an existing Chromium installation.
