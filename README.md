# Portfolio — A Minecraft Journey

A Minecraft-themed portfolio with six scroll-snapping sections, a 3D voxel room,
and six playable minigames. The portfolio supports English and Indonesian and
includes an admin panel for managing content.

[Live portfolio](https://www.alpaca.web.id/) · [Screenshots](#screenshots) · [Personal room](#personal-room) · [Minigames](#minigames) · [Achievement Book](#achievement-book) · [Run locally](#running-locally) · [Deployment](#deploy)

## Screenshots

| Nabil’s room at sunset | Nabil’s room at night |
| --- | --- |
| ![Voxel room on a grassy base under a pastel sunset sky](docs/screenshots/personal-room.webp) | ![Voxel room lit by warm lamps beneath the Milky Way](docs/screenshots/personal-room-night.webp) |
| **Laptop minigame library** | **Room Jukebox** |
| ![Six minigames listed on the laptop screen](docs/screenshots/room-laptop.webp) | ![Jukebox showing five music discs, listening notes, and playback controls](docs/screenshots/room-jukebox.webp) |

## Sections

| # | Biome | Content |
|---|---|---|
| 01 | Overworld | Introduction, clickable role titles, profile card |
| 02 | Cave | Education, skills (ore tiers), projects that use each skill |
| 03 | Deep Dark | Projects & achievements (certificate previews) |
| 04 | Nether | Organizations & experiences |
| 05 | The End | Contact & social media |
| 06 | Credits | Closing roll and thanks to registered discoverers |

## Stack

- Vite + React + TypeScript
- Supabase (Postgres, Auth, Storage)
- TanStack Query
- Plain CSS (no UI framework)
- Deploy: Vercel / Netlify

## Running locally

```bash
npm install
npm run dev
```

Open http://localhost:5173

### Environment

Create `.env.local`:

```
VITE_SUPABASE_URL=https://xxxxx.supabase.co
VITE_SUPABASE_ANON_KEY=your-publishable-or-anon-key
```

Without the env vars, the site still runs using fallback content. Admin sign-in
and ticket redemption require a configured Supabase project.

When running the Vite dev server on localhost, the Achievement Book starts
complete. Credits displays a demo discoverer if the Hall of Discovery is empty.

### Alpi’s Jukebox (Vercel)

Append `?jukebox=demo` to the homepage URL for a labeled sample. The widget stays at the top across all portfolio biomes, tinting its glass to match each backdrop, and links to Spotify. It never plays audio or controls the owner’s Spotify account. The demo links the original Mayreel poses from the [Guardian Tales Fan Kit](https://drive.google.com/drive/folders/1J7RQ5xUHAQyahSvyZrsxqArjrOifDgKN), credited to Kong Studios and Kakao Games. The linked PNGs are not bundled or loaded by the live playback mode.

1. Create a Web API app in the [Spotify Developer Dashboard](https://developer.spotify.com/dashboard) using your Spotify Premium account. Register the exact redirect URL `http://127.0.0.1:4389/callback`.
2. On your own computer run `node scripts/connect-spotify.mjs YOUR_SPOTIFY_CLIENT_ID`. Open the printed Spotify URL and approve read-only playback access.
3. Set `SPOTIFY_CLIENT_ID` and `SPOTIFY_REFRESH_TOKEN` as **server-only** variables in your Vercel project, initially for **Preview** only. Set `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` for a dedicated regional [Upstash Redis database](https://upstash.com/docs/redis/features/restapi) in the same environment. The [Vercel Marketplace integration](https://upstash.com/docs/redis/howto/vercelintegration) sets the equivalent `KV_REST_API_URL` and `KV_REST_API_TOKEN`. Use a separate Redis database for Production. Redeploy and open the site without `?jukebox=demo`. Keep these variables out of the frontend and repository.
4. Play a song on Spotify. The widget shows its title, artist, and a Spotify link. Mayreel sings during public playback and sleeps while playback is paused, idle, or private. The widget is hidden when unconfigured. If you later deliberately enable Production variables, site visitors will be able to see that playback information.
5. Spotify [expires refresh tokens after six months](https://developer.spotify.com/blog/2026-06-18-refresh-token-expiration). Re-run the local authorization and update the Vercel token then. To turn the widget off, revoke app access in Spotify or remove the Vercel variables and redeploy.

The playback endpoint shares track and idle snapshots across Vercel instances for five seconds. A shared refresh lease limits Spotify calls while a snapshot is missing. Spotify failures are cached for at least 30 seconds, including longer `Retry-After` intervals. The endpoint returns `502` when shared storage is unavailable. A [Vercel WAF rate limit](https://vercel.com/docs/vercel-firewall/vercel-waf/rate-limiting) on `GET /api/jukebox` can additionally limit inbound traffic.

Jukebox can also show the laptop's work status. In the portfolio's Supabase project, set `JUKEBOX_WORK_TOKEN`, `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (standard token), and `UPSTASH_REDIS_REST_READ_ONLY_TOKEN` (read-only token) as Edge Function secrets before deploying `jukebox-work-presence` with `--no-verify-jwt`. The function uses Redis for the heartbeat and returns only a boolean to visitors. Public reads use the read-only token and share a two-second cache per Edge instance. The old `jukebox_work_presence` table can remain in existing projects.

On the Linux laptop, run `node --env-file=/path/to/work-presence.env scripts/report-jukebox-work.mjs` as the logged-in user, or start the same command from a user service. The env file needs the same `JUKEBOX_WORK_TOKEN` and, for a different Supabase project, `JUKEBOX_WORK_ENDPOINT`. Ghostty, Vim, and Neovim count even in the background. The signal expires within 35 seconds of the last heartbeat if the laptop goes offline.

Run `node --test tests/jukebox.test.js tests/jukebox-work-presence.test.js` for mocked playback, privacy, and work presence checks.

## Supabase setup

1. Create a project (Singapore region).
2. **Settings → API**: note the Project URL + anon/publishable key.
3. **Authentication → Sign In / Providers → Email**: disable **Enable Sign Ups**.
4. **Authentication → Users → Add user**: create an admin, check **Auto Confirm User**.
5. **Storage → New bucket**: name it `media` and keep it private.
6. **SQL Editor** → paste the contents of `supabase/migrations/0001_init.sql` → **Run**.
7. Run `supabase/migrations/0002_achievements.sql` if it has not been applied yet.
8. From the SQL Editor, assign admin based on the **User UID** you verified in Authentication. Replace the placeholder with your account's UUID, make sure exactly one row is updated, then sign out and sign in again so the token refreshes.

```sql
update auth.users
set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"portfolio_admin":true}'::jsonb
where id = '<ADMIN_USER_UUID>'::uuid
returning id;
```

9. Apply the [access restriction migration](supabase/migrations/20261126050913_restrict_portfolio_access.sql) in the SQL Editor. Then deploy the matching frontend. For login protection, check Supabase Auth rate limits and enable leaked password rejection if it is available on the project plan.
10. Before deploying the updated admin, apply [atomic admin reorder](supabase/migrations/20261129033231_atomic_admin_reorder.sql). Reordering uses one admin-only RPC transaction and rejects stale lists. Without this migration, reorder shows an error and leaves the rows unchanged.
11. For lighter certificate cards, apply [achievement thumbnails](supabase/migrations/20261202194402_achievement_thumbnail_urls.sql). It adds the optional `thumbnail_url` column; without it, cards fall back to the full `certificate_url` image.
12. For The Alpaca Protocol, apply the [discovery migration](supabase/migrations/20261204000000_alpaca_protocol.sql) and [discovery moderation migration](supabase/migrations/20261214210000_moderate_discovery.sql), then enable [anonymous sign-ins](https://supabase.com/docs/guides/auth/auth-anonymous). Set `VITE_DISCOVERY_SUPABASE_URL` and `VITE_DISCOVERY_SUPABASE_PUBLISHABLE_KEY` in Ref Manager to this project’s public Supabase credentials. The decoder shows the claim token in Ref Manager. Deep Dark opens after the browser unlocks every achievement. There, participants submit a name for review and can check the decision using the same token. Only an approval under **Admin → Discovery** assigns one of the ten Hall tickets and publishes the name.

13. For the room diary, apply [public diary reads](supabase/migrations/20261212160000_room_diary.sql). It grants public read access only to `settings.room_diary`; existing admin-only writes remain unchanged. **This migration has not been applied or verified against the live database in this session.** Until it is applied, visitors cannot read saved diary pages.

14. Deploy the `portfolio-media` Edge Function with `--no-verify-jwt`, deploy the matching frontend, then apply the [private media migration](supabase/migrations/20261214220000_private_portfolio_media.sql). Public image downloads require a current reference from published content. Admins can preview draft uploads. The migration recognizes existing media URLs from this portfolio's Supabase project. If migrating a different project with existing media URLs, update the legacy origin in the policy before applying it.

Migration `0001` creates the tables, RLS policies, storage policies, and starter content
(3 projects, 8 skills, 3 experiences, 4 socials). `0002` adds the
`achievements` table for competition certificates. The access restriction migration limits content
changes, draft reads, and media uploads to the admin. Draft images and unreferenced uploads stay in private storage.

## Admin

- URL: `/admin`
- Log in with the account created in Supabase Auth.
- Tabs: Profile, Projects, Achievements, Skills, Experience, Socials, Settings, Diary, Discovery.
- Localized fields have **EN** and **ID** tabs.
- **Diary** manages ordered pages with optional titles and plain-text writing in any language. Add, remove, or reorder pages, then **Save & publish**. All saved diary pages are public; there are no private draft fields. Limits: 100 pages, 120 characters per title, and 12,000 characters per page. Paragraph breaks are preserved.
- Set **Profile → Overworld titles** with one title per line. The first title appears
  on load. Click the title to cycle through the list with the Minecraft-style
  enchantment animation. The titles use the same responsive Monocraft size.
- Upload images directly from the browser; they are compressed to WebP (max 1600px) before
  reaching Supabase Storage.
- Changes appear on the site immediately (no rebuild).

Note: Deep Dark shows **all published projects** in a horizontal row — 3 visible
at once on desktop, the rest paged with the ←/→ buttons or by swiping. **3 achievements
per page** (←/→ buttons if there are more than 3).
Use the ↑/↓ buttons to reorder. Certificates are uploaded via
**Admin → Achievements → Certificate image**. When the optional `thumbnail_url`
is set, the grid loads that lighter WebP preview and opens the full certificate;
otherwise it shows the certificate image directly.

Skills in Cave become clickable (↗) when a project's `tech` list contains the same
text as the skill name (case-insensitive). Clicking one opens that skill's project
cards; browse them with ←/→ or by hovering, and select a card to flip it.

## Structure

```
src/
├── main.tsx / App.tsx / Portfolio.tsx
├── data/           # types, fetch, fallback, sections
├── i18n/           # EN/ID dictionary + LanguageProvider
├── components/     # loading, hotbar, music, toast, icons, project cards
├── sections/       # Overworld, Cave, DeepDark, Nether, TheEnd, Credits
├── admin/          # login, dashboard, editors, form components
├── styles/         # site, minigame, and admin styles
└── lib/            # game rules, saves, achievements, and Supabase client

public/
├── fonts/          # Monocraft (SIL OFL)
├── textures/       # generated 16×16 textures
├── img/biomes/     # AVIF + WebP backgrounds (1280/1920/2560)
└── audio/          # music (tracked in Git)

docs/screenshots/   # room, gameplay, and Achievement Book screenshots
```

## Personal room

Select the **room door icon** at the top of the portfolio or press `M`. Drag to look around, scroll or pinch to zoom, and use the sun or moon button to switch the lighting.

- **Laptop** opens a desktop with a **Minigames** shortcut. All six games play inside the laptop screen. The game library also works on devices without WebGL 2.
- **Jukebox** opens from the speaker on the right wall. Browse five tracks and Nabil’s notes, play a song, or choose **Set as room music** to save the selection in this browser and keep listening with the panel closed.
- **Room objects** open close-ups of the lavender, terrarium, and Ship of Theseus model. The green diary on the coffee table opens a paginated book of published entries.

Use `Tab` and `Enter` to open the laptop or interact with objects. See the [personal room documentation](docs/personal-room/README.md) for implementation details.

## Minigames

Open **Minigames** on the laptop and choose a destination. You can reopen the room from a game world to pick another destination. `Esc` exits the current game or steps back through the laptop and room. **Back to portfolio** returns you to the section you left. The hotbar, arrow keys, and `1`–`6` move between portfolio sections.

| Destination | Minigame | Phone controls |
| --- | --- | --- |
| Overworld Lake | [Fishing](#fishing--overworld) | Tap **Cast**, then hold and release **Reel** |
| Cave | [Cave Miner — Ore Rush](#cave-miner--ore-rush) | Tap reachable blocks; switch between Mine and Gear |
| Deep Dark | [Silent Steps](#silent-steps--deep-dark) | Swipe the board or tap a neighboring tile |
| Deep Dark | [Resonance Furnace](#resonance-furnace--deep-dark) | Tap runes to flip them |
| Fortress Workshop | [Nether Brewmaster](#nether-brewmaster) | Tap **Add** and **Vent heat** |
| The End | [The Last Flight](#the-last-flight--the-end) | Hold the sky or **Hold to dive**; release to climb |

Fishing and mining stock the shared Brewing Bag. Brewing can boost fishing or supply a potion for the furnace, where the Echo Shard and Voidsteel help forge the rod that attracts the Echo Fish.

### Fishing — Overworld

![Overworld fishing at the lake with a bite on the line](docs/screenshots/fishing.png)

Cast, wait for the `!` signal, and reel the fish in. Hold to bring it closer and release to lower tension before the line snaps. The lake changes between night, dawn, day, and dusk using the device's local time.

- **Journal** tracks 12 regular species plus the secret **Echo Fish**, including catch counts, best length, and best weight.
- **Chest** stores up to 54 fish. It can be sorted by newest or heaviest, and fish can be released with confirmation.
- **Rods** lets you equip Basic, Sturdy, Lucky, Golden, Prismarine, or the forged Warden Rod. Regular upgrades come from fishing milestones.
- A **Rift catch** can replace a fish with a brewing material. The base chance is 14%, with bonuses from rod luck and Ember Bait. Materials go to the shared **Brewing Bag**.
- The first five Warden Rod casts have a 20%, 40%, 60%, 80%, and 100% chance of an Echo Fish bite, respectively. From the fifth cast onward, the bite is guaranteed until you land the fish.

### Cave Miner — Ore Rush

![Cave Miner during a run with the 7 by 7 mine, pickaxe meter, ore legend, and gear panel](docs/screenshots/cave-miner.png)

Pick a route across a fresh **7 × 7** board. Start on the top row, then dig only into blocks next to ones you have already mined. Deeper rows and consecutive ore or material finds raise the score. Stone, gravel, and lava break the combo. Most blocks cost 1 durability, gravel costs 2, and lava costs 4.

A run lasts up to **45 seconds**. Use **Done mining** to bank your score once you have dug at least one block. Ores go to the **Ore Vault** as you mine them. Quartz (rows 4–7) and Glowstone Dust (rows 6–7) go to the Brewing Bag. **Voidsteel** has a 5% chance per block in row 7 and is used in the furnace.

| Pickaxe | Reach | Durability | Upgrade cost |
| --- | --- | --- | --- |
| Wood | Rows 1–3 | 22 | Starting pickaxe |
| Stone | Rows 1–4 | 27 | 8 Coal |
| Iron | Rows 1–6 | 32 | 8 Iron + 16 Coal |
| Diamond | Rows 1–7 | 38 | 2 Diamond + 10 Iron + 16 Coal |

### Silent Steps — Deep Dark

![Silent Steps maze showing the entrance, wool tiles, pulse warnings, and the Echo Shard](docs/screenshots/silent-steps.png)

Bring the **Echo Shard** (◆) back to the entrance (⚑) within **30 seconds**. The first step starts the timer. Move one tile per beat using the arrow keys, by clicking an adjacent tile, or with the phone controls. Amber warns of an incoming red pulse, and wool tiles give you a safe place to wait. Two hits wake the Warden. Retry until you bring the shard back.

Amber tiles glow before the next pulse. Quiet warning/pulse cues follow the tile you occupy and respect music mute/volume. Two alarms darken the board with a short Warden/heartbeat sequence; a timeout has its own message. Reduced motion skips the wait before retry. The clock pauses while the tab is hidden. After the first clear, replay is practice with no extra rewards.

### Resonance Furnace — Deep Dark

![Resonance Furnace with a 3 by 3 rune puzzle and the moves remaining](docs/screenshots/resonance-furnace.png)

Forge the **Warden Rod** once you have the Echo Shard, one Voidsteel, one Potion of Resonance, and all six hidden artifacts. Enable **Soul Flame** in Nether Brewmaster to light the furnace.

Light all nine runes in **five moves or fewer**. Each press flips the selected rune and its neighbors directly above, below, to the left, and to the right. A failed attempt keeps your ingredients. Forging spends the Voidsteel and potion. Equip the finished rod in the Overworld's **Rods** tab.

### Nether Brewmaster

![Nether Brewmaster during a round with the brewing stand, temperature meter, and timing controls](docs/screenshots/nether-brewmaster.png)

Catch Rift materials in the Overworld or mine Quartz and Glowstone Dust in Cave. The six materials are Nether Wart, Glowstone Dust, Nether Quartz, Magma Cream, Blaze Powder, and Ghast Tear. Claim the one-time starter kit to try the first recipe.

Each **36-second** round uses three ingredients and gives you nine pours. Press **Add** (`Space`) when the marker enters the gold zone. Use **Vent heat** (`V`) to keep heat in the 25–75% safe zone. Precision and time spent at a safe temperature raise the score. Closing an unfinished brew or finishing with Failed quality refunds all three ingredients. Clumsy refunds the first ingredient.

| Recipe | Unlocks after | Reward at Good quality |
| --- | --- | --- |
| Experience | Available at start | Ember Bait for 5 casts |
| Fire Resistance | 1 completed round | Ember Bait for 8 casts |
| Strength | 3 completed rounds | Potion of Luck for 5 casts |
| Luck | 5 completed rounds | Potion of Luck for 8 casts |
| Resonance | 8 completed rounds | 1 Potion of Resonance for the furnace |

Ember Bait improves material odds, and Potion of Luck improves fish rarity rolls. Both apply automatically and are consumed when a cast starts. A Perfect brew adds a Nether Ember and extends any fishing bonus reward by two casts. Five Perfect brews unlock the **Soul Flame** toggle below the brewing panel.

### The Last Flight — The End

![Journey mode of The Last Flight with the dragon, End pillars, and mode selector](docs/screenshots/last-flight.png)

Hold the sky or `Space` to dive and release to climb. Fly between the pillars and pass through gold rings for a two-second tailwind.

- **Journey** has three legs and nine pillar gaps. If you hit a pillar, the dragon carries you back to the last checkpoint. Reaching the Overworld lake unlocks the **Dragon Scale** keepsake in the book.
- **Infinity** has one life. The gaps alternate high and low, get narrower, and come faster as you progress. Your score is distance + 200 per cleared gap + 350 per ring. The browser saves your best score.

<details>
<summary>Infinity mode screenshot</summary>

![Infinity flight with alternating pillar gaps and a live score counter](docs/screenshots/last-flight-infinity.png)

</details>

## Achievement Book

![Achievement Book showing artifact progress, filters, and unlocked entries](docs/screenshots/achievement-book.png)

Open the book icon at the top or press `E`. The **29 achievements** can be browsed under **All**, **Artifacts**, or **Minigame**. The Deep Dark section's portfolio achievements and certificates are a separate collection managed through the admin panel.

<details>
<summary>Full achievement checklist (includes game spoilers)</summary>

| Group | Achievement | How to unlock |
| --- | --- | --- |
| Artifact | First Steps | Find the Overworld chest |
| Artifact | Miner's Luck | Find the Cave diamond artifact |
| Artifact | Deep Listener | Find the Deep Dark sculk sensor |
| Artifact | Hot Trail | Find the Nether blaze powder artifact |
| Artifact | Pearl Hunter | Find the ender pearl in The End |
| Artifact | Final Spark | Find the nether star in Credits |
| Exploration | Curious Explorer | Find all six hidden artifacts |
| Fishing | First Catch | Catch your first fish |
| Fishing | Patient Angler | Catch 25 fish |
| Fishing | Rod Collector | Unlock all 6 rods |
| Fishing | Full Collection | Discover all 12 regular fish |
| Fishing | Echo from Below | Catch the Echo Fish with the Warden Rod |
| Fishing | Through the Rift | Fish up your first Nether material |
| Materials | Well Stocked | Discover all 6 brewing materials |
| Cave | First Strikes | Mine your first ore |
| Cave | Ore Hoarder | Mine 100 ores in total |
| Cave | Full Cart | Discover all 7 Cave ores, including Voidsteel |
| Cave | Fully Upgraded | Upgrade to the diamond pickaxe |
| Cave | Diamond in the Rough | Mine a diamond |
| Cave | Chain Reaction | Reach a combo of 8 in one run |
| Cave | No Lava, No Problem | Finish a run without hitting lava |
| Cave | Deep Geologist | Mine both Quartz and Glowstone Dust |
| Brewing | First Brew | Make your first brew at Good quality or better |
| Brewing | Just Right | Make your first Perfect brew |
| Brewing | Brewmaster | Make 5 Perfect brews |
| Brewing | Recipe Collector | Unlock all 5 recipes by completing 8 rounds |
| Brewing | A Full Shelf | Brew all 5 recipes at Good quality or better |
| Brewing | Not a Drop Spilled | Hit all 9 pours in one round without overheating |
| Flight | Dragon Scale | Complete The Last Flight in Journey mode |

</details>

### Credits and completion

Complete every entry in the book and stay on the Credits screen for **47 seconds**
with the tab visible to reveal a hidden message. It rises from the bottom and
settles in place. With reduced motion enabled, it appears without the rising animation.
You can scroll back to the previous biome at any point.

The closing roll thanks players who registered for the Hall of Discovery.
The Alpaca Protocol has 10 tickets. Each claim token can be redeemed once.

### Saved progress

Games and advancements use browser storage and can be played without signing in. Progress belongs to the current browser profile. The book has a reset control, and milestones earned from existing game saves can unlock again.

| Progress | Storage key |
| --- | --- |
| Achievement Book | `portfolio-achievements-v1` |
| Fishing, Brewing Bag, cast bonuses, Echo Shard and Warden Rod | `portfolio-fishing-v1` |
| Cave ores, pickaxe, and mining records | `portfolio-cave-v1` |
| Brewing recipes, records, Soul Flame, and Resonance Potions | `portfolio-nether-v1` |
| Infinity best score | `portfolio-end-infinity-best-v1` |

## Music

The files live in `public/audio/` and are deployed because they are tracked in Git. The C418
tracks are copyrighted; if you later want to be safer for public release, replace the files with
licensed audio — file names and the player do not need to change.

Tracks are mapped per biome:

- `minecraft.mp3` → Overworld, Cave, Deep Dark
- `mice-on-venus.mp3` → Nether, The End, Credits

The Silent Steps entrance and board use their own sound design:

- `sculk_clicking1.ogg` → sculk sensors light up for the length of the click
- `emerge.ogg` → Warden emerges, timed to the roar
- `cave14.ogg` → looping cave ambience while the board is open; the biome track is paused

## Assets & credits

- Biome backgrounds: Minecraft screenshots/renders (personal use).
- Font: [Monocraft](https://github.com/IdreesInc/Monocraft) (SIL Open Font License).
- Minecraft is a trademark of Mojang Studios. This project is not affiliated.

## Performance audit

Three cold Chromium 159.0.8154.6 runs per build on one Intel N100 Linux host with Intel Mesa graphics, at 1440 × 900 and DPR 1. The table shows medians for baseline `d86d02c` and optimized build `b148998`. RAM is summed proportional set size (PSS) across the Linux Chromium process tree. CPU is the sum from Chrome DevTools Protocol (CDP) process counters, expressed as a percentage of one logical core. FPS and frame time are based on browser animation-frame callbacks. [Per-run results](docs/performance/2026-12-19-intel-n100.json)

| Scenario | Browser RAM (MiB) | FPS | Browser CPU (% of one core) | p95 frame time (ms) |
| --- | ---: | ---: | ---: | ---: |
| Overworld idle | 290.56 → 287.26 | 60.00 → 60.00 | 35.22 → 33.21 | 16.80 → 16.80 |
| Scroll through all six biomes | 371.82 → 324.63 | 59.61 → 59.61 | 177.33 → 149.14 | 16.70 → 16.80 |
| Personal Room opening | 771.70 → 530.61 | 42.77 → 45.66 | 126.32 → 111.08 | 16.80 → 16.70 |
| Personal Room settled | 771.53 → 530.58 | 60.00 → 60.00 | 29.89 → 25.76 | 16.70 → 16.80 |
| Fishing in the laptop | 609.37 → 513.63 | 60.00 → 60.00 | 55.68 → 51.44 | 16.80 → 16.80 |
| Overworld after closing the room | 563.13 → 477.30 | 60.00 → 60.00 | 36.13 → 33.22 | 16.70 → 16.80 |

| Scenario | JS heap (MiB) | DOM elements | Long tasks | Long-task time (ms) | GPU process CPU (% of one core) |
| --- | ---: | ---: | ---: | ---: | ---: |
| Overworld idle | 5.79 → 5.78 | 447 → 447 | 0 → 0 | 0 → 0 | 14.92 → 14.11 |
| Scroll through all six biomes | 5.39 → 6.83 | 446 → 446 | 0 → 0 | 0 → 0 | 76.66 → 84.46 |
| Personal Room opening | 155.75 → 13.86 | 468 → 470 | 2 → 2 | 1,261 → 1,143 | 29.42 → 26.01 |
| Personal Room settled | 155.77 → 13.88 | 468 → 470 | 0 → 0 | 0 → 0 | 9.95 → 8.73 |
| Fishing in the laptop | 10.36 → 21.57 | 514 → 516 | 0 → 0 | 0 → 0 | 26.59 → 25.30 |
| Overworld after closing the room | 10.59 → 21.82 | 447 → 449 | 0 → 0 | 0 → 0 | 15.37 → 14.53 |

- The 30–50% RAM goal was reached during room opening and while the room was settled (31.2%). RAM fell 12.7% across the biome tour and 15.7% during embedded fishing. Overworld idle fell 1.1%.
- During the biome tour, median renderer task time fell from 1,876 to 940 ms. Script time fell from 319 to 100 ms and style recalculation from 1,097 to 255 ms. Layout increased from 18 to 38 ms as neighboring sections were fitted on demand. GPU process CPU rose 10.2% during the tour while browser CPU fell 15.9%. GPU process CPU measures CPU time spent in that process. GPU time and VRAM require a separate hardware profiler.
- The initial resource transfer fell from 1,380 to 1,193 KiB (13.5%) and initial script transfer from 669 to 591 KiB (11.7%). The full tour through embedded fishing transferred 3,084 → 2,667 KiB while requests increased from 24 to 26. The local harness sends uncompressed HTTP responses, so production transfer sizes can differ.
- Room initialization remains the largest stall. It accumulated 1,143 ms across two median long tasks, and the median measured rate during opening was 45.66 FPS. Steady Overworld, Personal Room, and embedded fishing sustained approximately 60 FPS on this host. JavaScript heap figures are point-in-time readings before forced collection. In a separate test with three room and fishing visits, forced collection returned to 652 baseline and 654 optimized DOM nodes and 209 listeners on each close. Retained heap after the third close was 5.51 MiB baseline and 5.56 MiB optimized.

### Changes and trade-offs

- Scrolling updates the progress bar, debug coordinate, and two active seam layers directly. React updates when the selected biome changes. Distant biomes use browser render containment, with a one-viewport preload margin and explicit preparation for keyboard, focus, and hotbar jumps. Their DOM remains mounted so local state, keyboard navigation, and assistive technology can still reach it.
- Canvas scenes, the room renderer, and audio ramps share a frame scheduler. Static thumbnails release their terrain backing surfaces after painting. Fishing and brewing repaint on state changes in reduced-motion mode. Gameplay timers and normal-motion animation cadence are preserved.
- The room writes mesh and UV data directly into Float32 buffers and fills the procedural atlases in batches. The worker loader bounds its pose cache and reuses its vertex upload array. WebGL releases the laptop's offscreen render targets after the camera settles and recreates them at the same size and sample count on the next redraw. The last composited room frame stays visible.
- The room starts preloading the separate minigame bundle during its existing loader. Vite continues to fingerprint imported assets for HTTP cache reuse. The two 2048 × 2048 baked lightmaps use lossless WebP, saving 431,457 bytes (27.3%). Their decoded RGB bytes match the original PNGs. The room's 379,038 visible vertices, lightmap UVs, and both procedural atlas pixel buffers also matched byte for byte.
- The existing Canvas 2D, WebGL 2, and OffscreenCanvas worker paths keep their respective rendering duties. V8 timing and renderer task timing are collected separately from browser process CPU. The measured costs favor reducing layout and rendering work. Rust/Wasm would leave image decoding, layout, compositing, and WebGL calls on the existing paths, so the implementation retains JavaScript and TypeScript.

### Reproduction

Build the baseline at `d86d02c` and the optimized application with the same Node and lockfile. Install Chromium with `npx playwright install chromium` if needed. Set both public Supabase variables to empty when building the benchmark copies to use the bundled portfolio content. The harness serves a local jukebox fixture, uses a fresh Chromium process for each repetition, and writes the runs and summary to `benchmark.json`. Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` if using an existing Chromium installation instead of the Playwright-managed browser.

```bash
# Build the baseline into /tmp/portfolio-before and the optimized build into /tmp/portfolio-after.
VITE_SUPABASE_URL='' VITE_SUPABASE_ANON_KEY='' npm run build -- --outDir /tmp/portfolio-before

# Run both builds using the scripts from the optimized checkout.
PERF_GPU=1 node scripts/perf/benchmark.mjs /tmp/portfolio-before /tmp/results-before 3
PERF_GPU=1 node scripts/perf/benchmark.mjs /tmp/portfolio-after /tmp/results-after 3
PERF_GPU=1 node scripts/perf/regression.mjs /tmp/portfolio-before /tmp/screens-before
PERF_GPU=1 node scripts/perf/regression.mjs /tmp/portfolio-after /tmp/screens-after
```

The screenshot script covers the six biomes, the Cave–Deep Dark seam, room lighting in both modes, and the laptop on desktop and mobile viewports. It also exercises state preservation, achievement collection, all minigame launches, the diary and music dialogs, object inspection, the Credits afterword, and entry to Discovery from a local achievement fixture. Repository tests separately cover gameplay, saved-state migrations, assets, media cleanup, diary validation, and the server handlers.

On Intel Mesa, 17 of 20 before/after screenshots matched exactly. The remaining three room screenshots differed by 5, 11, or 27 pixels around the plush. Repeated captures of the original build also varied in that area. The desktop and mobile screenshot runs use the same scene settings apart from device scale and input emulation.

## Deploy

- **Netlify**: `netlify.toml` already contains the build command + SPA redirect.
- **Vercel**: Pushing to `main` triggers a production deploy. `vercel.json` routes
  `/admin/*` to the SPA.

Add the `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` environment variables
in the hosting dashboard.

Local working files in `_private-imports/` (raw certificate scans and import
scripts) are ignored by both Git and Vercel, so they never reach the repository
or a deployment. Certificate originals are served from Supabase Storage.

## Commands

```bash
npm run dev        # dev server
npm run build      # typecheck + production build
npm run preview    # check the build output
npm run typecheck  # TypeScript only
npm run test:games # game logic and save migration (Node 22.12+)
npm run test:security # security configuration checks
npm run test:media # bitmap cleanup on success and failures
npm run test:assets # asset progress, errors, and cancelled loading
npm run test:room  # baked room asset consistency
npm run test:diary # diary storage validation and content limits
```


## Personal room — session handoff (11 December 2026)

**Current room objects (12 December):** lavender, terrarium, a detailed Ship of Theseus miniature, and the diary on the coffee table are interactive. The tea bottle has been removed. The ship uses the shared rotating inspection and EN/ID text explaining the paradox; its personal reason stays casual: “Why do I like it? I just do, haha.” The wooden model includes plank joints, rigging, curved stitched sails, cabin, railings and an anchor. Run `ROOM_OBJECT=ship` with `scripts/room/check-lavender.mjs`.

**Diary reader and editor:** clicking the green diary opens a Minecraft-style book with cream pixel-edged paper, Monocraft text and top page counters, without a caption underneath. Desktop shows two pages; narrow phones show one. Buttons and arrow keys navigate. Bold titles start each entry, and text that exceeds the available space continues on the next numbered page. The book arrives closed, opens its cover, and closes the cover before shrinking back to the room. The left page travels on the reverse of the cover, preventing a clipped duplicate behind it. Escape during opening queues dismissal; repeated dismissal is ignored. Reduced motion skips these transforms. The close glyph is small and transparent with a 44px target.

**Diary persistence and rollout:** `/admin` → **Diary** writes `settings.room_diary` through the existing admin-protected settings API. The diary starts empty; no sample entries are written to production. Apply the [diary RLS migration](supabase/migrations/20261212160000_room_diary.sql) before expecting public readers to see saved pages. Live migration and live persistence verification remain pending; no Supabase management tool was available in this session.

**Diary validation:** build, diary validation tests and baked-room asset checks pass. `scripts/room/check-diary.mjs` covers reading, pagination, long text, empty state, plain-text safety, dismissal, and admin save failure/retry, creation and ordering with intercepted Supabase responses. `scripts/room/check-diary-motion.mjs` checks desktop/phone lifecycle, early/repeated dismissal, focus restoration, reduced motion, and intermediate opening/closing frames. Browser scripts accept `ROOM_ORIGIN` and `PLAYWRIGHT_CHROMIUM_EXECUTABLE`; mocked persistence tests do not verify the live database.

**Terrarium added (12 December):** the owner requested a little green world with no humans damaging it or cutting down its trees, and still wants to build a real one someday. A cork-topped glass terrarium now sits beside the laptop, with layered soil, moss, a miniature tree, ferns and stones. It shares lavender's object registry and inspection interaction; glass is rendered separately with transparency and edge reflections. EN/ID stories retain the owner's casual tone. Build, baked room assets, desktop rotation/dismissal/fallback/navigation, and touch checks at 390×844, 320×568 and 844×390 passed. Run `ROOM_OBJECT=terrarium` with `scripts/room/check-lavender.mjs` for the same regression checks.

**Lavender and laptop (12 December):** lavender on the coffee table opens a slowly rotating close-up with the owner's elementary-school memory and personal meanings in EN/ID. Owner corrections: preserve room brightness, remove hover/instruction labels and text-card background, remove close/pause buttons, dismiss on any click or Esc, and animate dismissal with a short shrink/fade. Reduced motion remains static. A reusable object registry supplies geometry, bounds, accessible labels and stories; touch hit targets preserve dragging. The supplied castle wallpaper is displayed 90° counterclockwise from its untouched source, the laptop stays on, and its desktop has a Minigames shortcut. Other requested objects and the future novel remain planned; see [the room notes](docs/personal-room/README.md). Build, room/asset tests, and desktop plus 390×844, 320×568 and 844×390 touch inspection checks passed.

**Latest implemented state:** owner's `reference/alpaca-hop-loader-v6.html` is now the source for the room loader, replacing the CSS cuboid draft. Runtime lives in `src/lib/alpacaLoader.js` and `RoomLoader.tsx`; original reference is retained unchanged. Preserves meadow geometry, alpaca, scarf, flowers, leg swing, four-step hop loop and palette. Adds a dedicated OffscreenCanvas worker (with main-thread fallback), React cleanup, hidden-tab pause and static reduced-motion rendering; fixes negative initial animation timestamps. The loading screen hides the unfinished room. Build and loader browser checks passed; final visual acceptance remains with the owner.

**Latest control correction:** exit and light toggle are 40×40px, rounded; sun/moon and exit use centered official `@radix-ui/react-icons` SVGs; exit icon is 17px inside the unchanged rounded frame. Opening the room focuses the dialog itself instead of the exit button, while keyboard focus indicators remain available.

**Daytime correction:** removed the decorative sun and mountain landscape from the window. The window now shows the same sky as the outside backdrop in both modes. Keep the existing daytime sky; do not add an outdoor sun or golden-hour clouds.

**Approved diorama (12 December):** the owner approved the grassy terrain base for `main` before requesting a larger landscape with Minecraft-style mountains. The separate outdoor mesh adds grass, soil, stone, flowers, and small rocks while preserving room lightmaps. Overview framing includes the whole base. Build, room asset checks, and browser checks passed for desktop, portrait/landscape, orbit, lighting, and laptop access. Pre-diorama checkpoint: `d6b1524`.

**Room entry and chair refinement:** retain the original pixel door with cleaner proportions. The entry shares the advancement book's square black border, translucent dark background, inset highlights, and hover styling; the owner chose square corners instead of rounded corners or a library home icon. A localized daylight fill lifts only the darkest wood shadows around the chair base, preserving the baked geometry and night lighting.

**Latest night sky update:** a more visible diagonal Milky Way now crosses the backdrop, with layered star clouds, a winding dust lane, and denser stars along the band. Uses the existing world-space sky shader and lighting transition; sunset skips the galaxy calculations. Production build, room asset checks, and Chromium desktop/mobile checks (orbit, lighting toggle, reduced motion, laptop access) passed. Owner visual review remains open.


Owner brief and implementation tracker. Keep this section updated in future sessions; do not require the owner to repeat the brief. Existing room design is approved overall; preserve it.

| Requested | Implemented in code | Remaining verification / refinement |
| --- | --- | --- |
| Name **Nabil's room**, never Alpi's room | EN/ID title and entry hints updated | Check both languages visually |
| Smaller, slim laptop | Narrower base/display, thinner base and bezel, adjusted keyboard | Lighting regenerated at 96 samples, denoised and packed; room asset test passes. Check camera alignment |
| Soft colorful sunset: cream, peach, lavender, orange | Pastel sky gradient and soft warm/lavender room tint | Owner visual review; preserve existing night palette |
| Window matches outside | Sunset window shares backdrop sky function; lavender hills | Check both modes at multiple orbit angles |
| Mayrell can be pinched/squished | Accessible model-positioned button triggers elastic 3D shader squash/rebound | Currently click/tap, not continuous hold/drag kneading; improve if needed |
| Sun/moon icon controls below Leave room | Icon-only controls with accessible labels | Check narrow screens |
| Door exit icon for Leave room | Door outline with outward arrow added | Check visual alignment |
| Isometric loading animation | CSS 3D cuboid mountain and block llama climbing low to high, looping; reduced-motion support | **NOT FINAL: owner says current loader still looks bad. Defer visual redesign per owner instruction; do not mark complete.** |
| Games stay inside laptop | All six game components render within screen; game-to-game links stay there; native dialogs use nonmodal display when embedded | Verify all six games, keyboard focus/Escape, scrolling and mobile sizing in browser |

**Latest loader clarification:** owner supplied a reference of an isometric mountain made of stacked square columns. Use Minecraft-like mountain blocks and a boxy **3D llama**, not a flat 2D alpaca. Llama climbs from lower rocks to higher rocks. This supersedes the initial minimal three-stone interpretation. Reference saved permanently: [Minecraft mountain loader reference](docs/personal-room/loader-reference.png).

**Validation:** initial implementation passed production build and all 31 game-logic tests. Room asset test correctly flagged stale baked lighting after laptop geometry edits. Full 96-sample day/night lighting rebuild, denoising, packing and room asset test completed successfully. Latest 3D loader production build passed; browser smoke test opened the room without initial page errors, but the Mayrell click check timed out under software WebGL; full interaction checks remain pending. No deployment performed.

**Next-session starting points:** `src/components/PersonalRoom.tsx`, `PersonalRoom.css`, `RoomLoader.tsx`, `src/lib/personalRoom.ts`, `roomGeometry.ts`, and `scripts/room/README.md`. Preserve other pre-existing workspace changes. Do not report visual acceptance or completed browser tests without actually checking them.


**Latest steering:** retain each game's pre-play scene and entrance animations (fishing animation, Deep Dark/Warden, etc.) inside the laptop. Scale the entire game to fit; the laptop must not scroll. Implemented `GameWorld` pre-play stage plus `LaptopViewport` scaling around the game. Production build passes; all-six-game/mobile/no-scroll verification remains required. Loader polish is explicitly deferred by the owner; continue other work first.

**Browser verification update:** desktop 1440×900, reduced-motion setting: room → laptop → fishing preview → playable fishing passed with no page errors. Screenshot confirmed game contained inside laptop frame. Full animated entrances, other games and mobile remain to verify. User requests meaningful commits and GitHub pushes for completed fixes; do not count deferred loader as visually approved.

**Laptop fit correction:** owner rejected large empty margins around game scenes. Selected games now use the entire laptop display, with a compact overlaid Minigames button, no heading/footer padding, and a virtual game canvas that matches the display aspect ratio. Removed redundant world navigation from embedded scenes. Build passes. Initial room/game implementation pushed to `main` as `c814446`; push subsequent completed fixes as meaningful commits.

**In-game navigation correction:** hide the overlaid top-right Minigames button once gameplay starts. Keep it on the pre-play scene; the game's own close button returns to the library during gameplay. Implemented for all laptop games.

**Loader revision resumed by owner:** replaced thin silhouette with a plump six-sided cuboid alpaca: short legs/hooves, tall ears with pink inserts, square muzzle, eye highlights and blush. Corrected CSS opacity animation flattening the 3D animal. Three ascending hops, landing squash and return hop loop; reduced motion remains static. Browser frame checks run through `scripts/room/check-loader.mjs`; preview at `/scripts/room/loader-preview.html`. Visual owner approval still pending; supersedes previous deferral.

**Chair alignment:** owner requests chair centered directly in front of laptop. Seat, cushion, back and legs now use `LAPTOP_BASE.x`; camera stays above the backrest. Rebuild room illumination after this geometry edit before pushing.

**Current owner direction (supersedes older loader notes):** use the soft green four-platform reference saved as `docs/personal-room/loader-pastel-reference.png`: cream block alpaca, grass-green pastel blocks and tiny flowers. Four positions loop A→B→C→D→A with hops and turns; no mountain or teleport reset. Current revised loader passed browser frame checks with no errors; owner visual approval pending.

**Mayrell flower fix:** gold flower centers were excluded from the plush-material deformation. Shader now includes gold vertices within the plush bounds so centers follow the petals while room hardware remains rigid.

**Chair shadow / close-up laptop:** chair now centered; old shadows remain until replacement baked maps are packed. Night bake was interrupted and restarted. Close-up rendering now allows an 8-million-pixel budget, up to 2.5× DPR (minimum 1.5× while at laptop); keyboard key edges are procedural and antialiased instead of magnifying the tiny atlas. Verify close-up quality on real device; preserve overview performance budget.

**Latest loader decision:** owner reports current animation still poor and will supply a preferred HTML file inside this repository. Pause animation redesign and use that file once provided; do not treat current CSS animation as accepted. Loading-state overlap fixed by hiding the canvas (preserving layout/render dimensions) until lighting readiness; loader centered independently. Continue chair shadows, laptop clarity and Mayrell fixes while awaiting the HTML.

**Room controls update:** remove visible Leave room text, retain accessible label/title; use a rounded icon-only exit button. Replace separate sun/moon buttons with one toggle showing the current mode and switching to the other on click.

**Chair illumination completed:** regenerated, denoised and packed both lighting maps after chair alignment. Gold flower-center / laptop-resolution fix pushed as `c812619`. Preferred loader HTML still pending from owner; current animation is not approved.

**Final loading behavior:** minimum 4.5 seconds per room opening, extended only when room assets need more time. Terrain/flowers upload once to the GPU; only animated geometry updates each frame. Worker rendering keeps room mesh construction from blocking loader animation. Changing motion preference or hiding the page cleans up/restarts safely. Fixed development black-screen regression by removing destructive WebGL context loss during StrictMode cleanup. Browser verified worker rendering, reduced motion and no page errors; room controls verified through M. Official Radix icons replace text/CSS-drawn controls.

**No blank loader startup:** an inline image of the reference loader's first frame is visible immediately while WebGL/worker starts. Canvas stays hidden until its first rendered frame is committed, then replaces the image. Slow-start browser check delayed worker loading by one second and verified the alpaca remained visible. No permanent background rendering is needed. `capture-loader-poster.mjs` regenerates the poster from the reference renderer. Minimum 4.5-second loading duration and official Radix controls remain in place.
