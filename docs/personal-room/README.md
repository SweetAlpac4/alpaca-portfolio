# Nabil's personal room

Historical baseline below; see the [current request tracker](../../README.md#personal-room--session-handoff-11-december-2026) for the latest changes and outstanding verification.

Updated 12 December 2026. The room, first-person laptop, and six minigame destinations are implemented and browser-tested.

Select the **room door icon** or press `M` from the portfolio or a game world. Drag to orbit the room, scroll or pinch to zoom, and use **Sunset** or **Night** to change the light. The laptop stays on with the owner's wallpaper. Click the laptop lid or keyboard, or focus it with Tab and press Enter, to approach the desktop. Open its **Minigames** shortcut to reach the six games. `Esc` steps back through the game, library, desktop and room; it can also cancel the approach.

![The six minigames on the laptop display, with the keyboard visible below](../screenshots/room-laptop.webp)

The room now uses 64-pixel low-contrast material tiles, subtly rounded block edges, multisample antialiasing, softer shadows and ambient light. Sunset has a cream backdrop; Night shares a subdued blue-gray sky between the backdrop and window, with sparse stars, a faint Milky Way and matching cool ambient light. A Mayreel plush based on the owner’s product photo sits on the bed: a green rounded fleece body, cream face applique, embroidered eyes, small ears and yellow felt flowers, using the [Guardian Tales character](https://guardian-tales.fandom.com/wiki/Divine_Beast_of_Harvest_Mayreel) as a fan-art reference. The room loads two locally bundled illumination maps when opened. They are baked from the original geometry with Blender Cycles and cleaned with OpenImageDenoise.

The lighting rebuild takes its workflow cue from [Sooah’s Room Folio](https://github.com/andrewwoan/sooahs-room-folio), while retaining the block architecture and original room assets. See the [baking instructions](../../scripts/room/README.md) before changing furniture or geometry.

## Implementation

Lavender prototype (12 December 2026): a small lavender pot sits on the coffee table. Click or tap the flowers, or focus them with Tab and press Enter, to open a slowly rotating close-up. The room keeps its brightness behind a soft blur; the personal story appears directly over it without a card. Click anywhere, press Enter/Space, or press Esc to dismiss only the close-up with a short shrink/fade animation. There are no visible close/pause buttons, hover labels, or room instruction text. Reduced motion disables rotation and entrance/exit animations. The story recalls the owner's morning walks to elementary school, what they remember learning about mosquitoes, and the meanings they associate with lavender.

`roomHotspots.ts` registers the model, placement, bounds, accessible name and localized story. `lavenderGeometry.ts` supplies the same procedural model to the room and `RoomObjectInspect`; a separate colored-mesh renderer keeps the existing baked furniture and illumination intact. Pointer picking preserves orbit drags and pinch gestures, and inspection uses a native modal with focus restoration. Failed close-up rendering leaves the story readable.

The owner subsequently supplied the laptop wallpaper. `src/assets/room/laptop-wallpaper.jpg` preserves that original image; WebGL sampling and the desktop image rotate it 90° counterclockwise without regenerating the art. The screen stays lit during room orbit, approach and return. The desktop exposes a Minigames shortcut; the existing library and games remain behind it.

Terrarium (12 December 2026): a cork-topped glass jar sits at the back-right of the desk, beside the laptop. It contains drainage stones, charcoal/soil layers, moss, a branching miniature tree, ferns and rocks. `terrariumGeometry.ts` supplies opaque contents and a separate glass shell; the shared object renderer draws the transparent back/front faces with depth testing and a soft edge reflection, without adding opaque glass to the shadow map. It uses the same inspection, rotation, dismissal, accessibility and reduced-motion behavior as lavender. The owner's EN/ID story explains liking its greenery and miniature world, jokes about having no humans damaging it or cutting down trees, and keeps making a real terrarium as a future wish.

Ship of Theseus (12 December 2026): the tea bottle has been removed and replaced by a detailed wooden display ship on the desk. It shares lavender's rotating inspection, with EN/ID explanations of replacing every plank and rebuilding another ship from the old material. The personal reason is simply liking the paradox. The model includes individually colored planks and joints, deck railings, cabin windows, anchor, rigging and curved stitched sails.

Owner's remaining ideas: top-three favorite books and music, additional diary content (favorite color, hobbies, Mayrell/alpaca stories), and a future novel shortcut. These are recorded for later work.

Browser verification: `ROOM_ORIGIN=http://127.0.0.1:5175 PLAYWRIGHT_CHROMIUM_EXECUTABLE=/path/to/chromium node scripts/room/check-lavender.mjs`. Screenshots default to `/tmp/room-lavender`.
Set `ROOM_OBJECT=terrarium` to run the same desktop, mobile, motion, context-loss and navigation checks for the terrarium; its screenshots go to `/tmp/room-terrarium`.
Set `ROOM_OBJECT=ship` for the ship inspection. Screenshots go to `/tmp/room-ship`.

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

## Diary

The coffee-table book has a green titled leather cover and an accessible hit target. Clicking it opens a Minecraft-style reader with cream pixel-edged paper, Monocraft text, brown binding, top page counters and bottom corner navigation. There is no caption underneath. Desktop shows two pages; narrow phones show one. Titles appear in bold. Text that exceeds the available space continues on the next numbered page, before the next admin entry. Arrow keys and buttons navigate, and Escape, the close control or backdrop dismisses the book. The close glyph is 14px within a transparent 44px target, with a keyboard-only focus outline.

The diary arrives closed (340 ms), opens its cover (820 ms), and enables reading controls when open. Dismissal closes the cover (640 ms), then shrinks/fades the closed book (300 ms). Escape during arrival/opening queues dismissal; repeated dismissal is ignored. Reduced motion bypasses the staged sequence. The static left half stays hidden throughout folding; the same page is rendered on the reverse of the turning cover. The two surfaces swap only when flat, eliminating clipped strips and duplicated text behind the cover.

### Admin and database

**Admin → Diary** edits ordered plain-text pages with optional titles and stable IDs. Add, remove or reorder pages, then **Save & publish**. Edits remain available after a failed save; leaving with unsaved changes prompts before discarding them. Limits are 100 pages, 120 title characters and 12,000 body characters. The owner supplies all entries; no sample data is seeded.

Public reading and admin editing use `settings.room_diary`. Every saved page is public; no private draft fields are stored. Existing admin-claim RLS protects writes. Apply [the diary migration](../../supabase/migrations/20261212160000_room_diary.sql) to allow public reads for this key only. **The live migration and live persistence verification are still pending:** no Supabase management connection was available in this session. Without the migration, saved pages are not visible to public readers.

### Validation

- `npm run build`, `npm run test:diary`, and `npm run test:room` validate the build, stored content shape/limits, and baked assets.
- `scripts/room/check-diary.mjs` covers desktop, phone and landscape layouts; reading, page bounds, long text, empty state, plain-text safety and dismissal; and mocked admin save failure/retry, create and reorder. It intercepts Supabase responses and does not modify production data.
- `scripts/room/check-diary-motion.mjs` covers desktop/phone phase ordering, early/repeated dismissal, focus restoration and reduced motion. Six opening poses and three closing poses are captured with mock content to check that no strip of the stationary left page leaks behind the turning cover.

Run browser checks against a local Vite server, setting `ROOM_ORIGIN` (default `http://127.0.0.1:5175`) and `PLAYWRIGHT_CHROMIUM_EXECUTABLE` when using an existing Chromium binary. Screenshots go to `/tmp/room-diary` and `/tmp/room-diary-motion`. Browser checks have passed; they do not replace live RLS/persistence verification.
