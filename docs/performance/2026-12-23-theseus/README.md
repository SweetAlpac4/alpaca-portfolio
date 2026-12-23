# Project Theseus · Intel N100 · 23 December 2026

[Branch](https://github.com/SweetAlpac4/alpaca-portfolio/tree/perf/portfolio-theseus) · [Application diff](https://github.com/SweetAlpac4/alpaca-portfolio/compare/e678dac...f2edada) · [Earlier reference](../2026-12-19-intel-n100.json)

## Three fresh Chromium processes per build

Compare main at e678dac with the application at f2edada. Both are production-mode Vite builds with the bundled content and a local jukebox fixture. The historical December 19 numbers are excluded from these comparisons. Linux, Intel N100, Chromium headless shell 159.0.8154.6, Intel Mesa 26.0.8, 1440 × 900 at DPR 1, en-US, Asia/Jakarta, Node 24.22.3. The tests ran sequentially on a shared desktop. See [before](before.json) and [after](after.json) for every sample and median.

| Scenario | PSS MiB before → after | CPU % of a core | Render engine % | FPS | Missed 60 Hz intervals |
|---|---:|---:|---:|---:|---:|
| Home | 301.15 → 296.4 | 17.47 → 27.39 | 0.92 → 0.95 | 60 → 60 | 0 → 0 |
| Five jumps | 342.47 → 332.61 | 123.16 → 148.88 | 47.02 → 56.44 | 55.77 → 59.61 | 11 → 1 |
| Entry | 541.29 → 444.14 | 90.05 → 95.08 | 12.71 → 8.9 | 41.41 → 55.12 | 88 → 24 |
| Room idle | 541.16 → 444.08 | 19.49 → 9.97 | 0.43 → 0.04 | 60 → 60 | 0 → 0 |
| Laptop fishing | 524.26 → 477.18 | 44.88 → 26.99 | 12.52 → 5.96 | 60 → 60 | 0 → 0 |
| After close | 487.33 → 456.58 | 27.39 → 29.48 | 1.09 → 0.94 | 60 → 60 | 0 → 0 |

### Ranges across runs

| Scenario | PSS MiB before → after | CPU % before → after | FPS before → after |
|---|---:|---:|---:|
| home | 300.04–305.27 → 277.13–301.48 | 16.18–28.12 → 14.55–32.71 | 60–60 → 60–60 |
| scroll | 337.48–351.72 → 312.96–338.17 | 95.22–126.98 → 94.66–150.17 | 48.41–58.83 → 58.44–59.61 |
| roomEntry | 538.16–548.3 → 442.58–464.96 | 84.28–100.28 → 71.19–106.94 | 41.34–42.46 → 55.09–55.5 |
| room | 538.13–548.34 → 438.14–464.99 | 17.83–22.86 → 4.99–10.79 | 60–60 → 60–60 |
| fishing | 519.12–530.02 → 475.51–480.47 | 38.65–51.86 → 16.6–32.39 | 59.58–60 → 60–60 |
| afterRoom | 482.91–493.49 → 455.08–460.12 | 21.18–35.31 → 15.39–30.35 | 60–60.01 → 60–60 |

The Linux process tree supplies PSS, RSS and USS (private clean plus dirty). Summed RSS counts shared pages multiple times. CDP provides process CPU, renderer timing, DOM counters and JS heap. GPU process CPU and i915 render-engine utilization are separate metrics. The latter uses differences in render nanoseconds per unique GPU-process DRM client and excludes other engines. Neither measures VRAM. FPS and missed refresh intervals use animation callbacks, so they cannot verify actual display presentation. Each phase spans at least 2.4 seconds. Blocking sums time beyond 50 ms per long task. The raw results include p95 and p99.

Room-entry blocking fell from 1,302 to 264 ms. Frame p99 fell from 83.3 to 49.9 ms, while p95 stayed at 16.8 ms. The existing 4.5-second minimum loader remains. The measured transition window **increased** from 4,775 to 4,917 ms. It includes automation and time waiting for readiness. Rendering was smoother during entry, but these runs do not establish faster access to the room. Home, room and post-exit memory remain above the aspirational targets.

## What changed

- A CPU profile of the original generator identified box vertex calculation and repeated typed-buffer writes. Indexed grids share vertices only within a surface. A scalar loop avoids transient point, normal and UV arrays. Mesh bytes dropped from 19,711,560 to 6,865,656 including indices. Tests expand all 379,074 indices including the shadow roof, and compare SHA-256 digests of the original vertices, visible light UVs and material atlas. The offline exporter also expands indices. The geometry source fingerprint was refreshed after equivalence testing. Neither baked image changed.
- The render path waits for lighting before drawing a hidden frame, caches uniform locations, uploads object ranges without concatenating, and releases offscreen attachments after 500 ms of quiet or immediately for a settled laptop or hidden tab. It keeps the composited frame. Redrawing recreates the same size, format, multisampling and lighting. Shadow rendering now binds a safe texture on unit zero. The original binding produced GL_INVALID_OPERATION when drawing object shadows.
- One short-lived worker builds the mesh, terrain and non-DOM props, transferring buffers without cloning. It terminates on completion, error, unmount or timeout. The same functions work on the main thread if workers fail. Generating RGBA bytes directly removes two temporary atlas canvases. Clamping is necessary for bright texels. A trial with wrapping byte writes failed the atlas digest and was discarded. The diary cover still uses document fonts.
- The room poster moved out of the initial bundle. Offscreen or fully covered decorative loops pause. The visible homepage still shows the same artifact and hint animations. Cached terrain, the shared animation scheduler, 24 FPS world effects, reduced-motion handling, game clocks and credit timing remain in place.

## Retention and lifecycle

[Baseline cycles](before-cycles.json) and [optimized cycles](after-cycles.json) each use one fresh browser with 20 consecutive room → laptop → fishing → exit visits. Reduced motion shortens camera movement. Each visit samples after 800 ms, then collects garbage in DevTools only. The next visit starts from that collected state. These results are distinct from the normal-motion tour with no explicit collection.

| Across exits 1–20 | Baseline | Optimized |
|---|---:|---:|
| PSS before GC, median (range), MiB | 456.43 (399.72–477.77) | 438.07 (390.85–446.24) |
| PSS after GC, median (range), MiB | 373.87 (322.34–399.56) | 414.63 (366.88–425.50) |
| Post-GC JS heap at exit 1 → 20, MiB | 4.95 → 6.23 | 4.45 → 5.69 |
| Post-GC nodes / listeners / detached roots | 654 / 209 / 2 | 654 / 209 / 2 |
| Timers / live workers | 4 / 0 | 4 / 0 |

Every measured exit balanced creation and deletion calls for main-window WebGL 2 buffers, vertex arrays, programs, shaders, textures, framebuffers and renderbuffers. This counts calls, not driver reclamation. The loader has a separate worker context. Stable DOM counts and zero live workers argue against accumulating mounted trees. They cannot rule out retained closures, individual JS objects or native memory. The optimized renderer's post-GC PSS plateaued near 180–189 MiB after warmup, while the baseline renderer and GPU PSS dropped sharply late in the run. The **post-GC PSS regression** needs to be distinguished from the lower normal-exit PSS. No garbage collection is forced in the application.

## Rust experiment

The isolated [Rust kernel](../../../scripts/perf/experiment/grid.rs) batches grid descriptors into one call using views into WASM memory. It writes indices directly into the output. The comparison checks every index in 11 alternating full mesh builds under Node. [Raw trial data](wasm.json) at 95725e9 show median TypeScript 86.31 ms, hybrid 89.23 ms and WASM kernel 0.20 ms. Instantiation from local bytes took 2.26 ms. The binary was 3,638 bytes and linear memory 2,686,976 bytes versus 1,520,000 bytes for the TS index allocation. These are capacities, not process RSS. No benefit was demonstrated for the full generator, so the prototype stopped before browser integration. It adds no build dependency or deployed WASM. Other kernels and a full Rust renderer were not benchmarked.

## CPU, assets and services

The full runs showed higher home, scroll and entry CPU. To check order effects, six additional cold runs stopped after scrolling, in optimized / baseline / baseline / optimized / optimized / baseline order. [Alternating samples](alternating.json) give 33.10 → 32.71% home CPU, 137.04 → 138.18% scroll CPU, 59.12 → 59.09% scrolling GPU render utilization and 59.23 → 58.83 scroll FPS. Home style recalculation fell from 68.13 to 46.84 ms. There is no reliable overall home or scroll CPU win. The 15% home target was missed. The strongest repeatable benefits were in the room.

First contentful paint fell from 588 to 436 ms and navigation through the scripted Play click and font readiness from 2,534 to 2,430 ms. The local server sends uncompressed assets. Initial transfer fell from 1,193.39 to 1,080.73 KiB. The fallback entry JS shrank from 604.68 to 489.13 kB (251.93 to 163.56 kB gzip). The room loads an 86.98 kB poster and a 27.86 kB worker on demand. Through fishing, median JS transfer fell from 725.04 to 640.45 KiB, while total recorded resources were essentially flat (2,667.30 to 2,668.12 KiB, 26 to 28 requests). Resource Timing can omit unfinished media streams. One optimized run recorded 6,182.83 KiB. Do not use these totals to estimate all audio traffic or CDN bytes.

The configured build includes Supabase and is larger than the fallback build. The entry fonts and responsive hero remain prioritized. Room audio already uses one element with preload disabled, sets the selected source on play and clears it on unmount. Background tracks use two elements for crossfades. The visible jukebox polls with abort on hide and cleanup. Site content keeps its five-minute stale time, and diary reads stay fresh on mount. The benchmark never changes data or signs in. Authenticated diary writes, cross-device synchronization, moderation, actual Spotify playback and full game completion remain outside this verification.

## Reproduction

Use separate checkouts at the two application revisions with the locked dependencies. Run both sets of tools from the final checkout. Use a Linux Chromium executable matching the host. Omit the executable override if using the browser bundled with Playwright.

```bash
# Run once in each worktree with a different destination
VITE_SUPABASE_URL='' VITE_SUPABASE_ANON_KEY='' npm run build -- --outDir /tmp/before
# Set BUILD and OUT separately for each run
export PERF_GPU=1 BUILD=/tmp/before OUT=/tmp/before-results
node scripts/perf/benchmark.mjs "$BUILD" "$OUT" 3
PERF_CYCLES=20 node scripts/perf/benchmark.mjs "$BUILD" "$OUT"
PERF_CYCLES=3 PERF_PRESSURE=1 node scripts/perf/benchmark.mjs "$BUILD" "$OUT/diagnostic"
PERF_TOUR_ONLY=1 node scripts/perf/benchmark.mjs "$BUILD" "$OUT/tour-1" 1
node scripts/perf/regression.mjs "$BUILD" "$OUT/screens"
node scripts/perf/smoke.mjs "$BUILD"
# For the earlier WASM trial use 95725e9 for both scripts and the TS reference
rustc --target wasm32-unknown-unknown --crate-type cdylib -O -C panic=abort -C strip=symbols scripts/perf/experiment/grid.rs -o /tmp/grid.wasm
node scripts/perf/experiment/compare.mjs /tmp/grid.wasm
```

Use the regression script at 5f8a022 for the historical build, since the newer GL assertion catches the existing feedback loop. Run the improved script on the candidate. Compare same-named PNGs using ImageMagick `compare -metric AE`. Use Rust 1.93.1 only for the isolated experiment. Run the deployment smoke script with an HTTPS origin. The protected preview needs an authorized Playwright storage state outside the repository via PERF_STORAGE_STATE and PERF_PREVIEW_FALLBACK=1 for this project's unconfigured service responses. Never set that flag for production.

## Follow-up checks

A separate three-visit diagnostic found only 882,577 → 651,902 bytes of reported backing storage after collection. After five seconds idle, a critical pressure notification in the test browser reduced baseline PSS from 375.93 to 368.24 MiB and candidate PSS from 408.01 to 398.01 MiB. [Before](before-pressure.json) and [after](after-pressure.json) show the native difference persisted. The observations are consistent with additional native allocations or pooled memory but cannot identify a unique cause. Investigate renderer allocation traces and driver resident surfaces before changing texture formats or keeping a permanent worker. The main remaining entry stall includes GPU setup and uploads. Avoid lowering resolution or sample counts.

All 40 repository tests passed. Chromium's desktop and mobile regressions passed all six biomes and seam, persistent player-card state, achievement, book, debug keys, night/sunset switching, laptop, desktop game launches and closes, and the local Discovery gate. Desktop also checked diary, music, lavender, ship and terrarium. A blocked mesh worker exercised the main-thread fallback. Playwright Firefox 162 passed desktop and mobile smoke tests, including all six desktop launches. Headless Ladybird 2026.51.2 via WebDriver loaded the page, entered play, found six biomes and reached the room ready state via the map button. That is a basic compatibility result only.

[Pixel counts](screens.txt) show 15 of 20 initial captures exactly equal. The four room frames differed by 1–19 pixels. Mobile Overworld differed at 108,293 pixels with a maximum change of 3/255 per channel. Reversing capture order reproduced the latter variation on the baseline itself and produced matching before/after captures. No design or lighting settings were changed. These are sampled views, not exhaustive equivalence.

[Application preview](https://alpaca-portfolio-hdvnfe1vg-sweetalpac4s-projects.vercel.app) was READY on Vercel at f2edada. Desktop and mobile passed. The pre-change preview at 5f8a022 and the candidate both lacked Supabase configuration and returned 404 for the jukebox API. The candidate displayed the unconfigured admin screen. Live Supabase reads returned 200 in a separate configured build. Audio range requests returned 206 and the desktop room player advanced. The public production domain is [alpaca.web.id](https://alpaca.web.id). Rollback reference is the prior [production deployment](https://vercel.com/sweetalpac4s-projects/alpaca-portfolio/5PtpRTPFkcNi4twHZm66v8hU5X3m) at e678daceaeb916bc289985dd16fa91f1257424f3. Check the pull request for the merge SHA and post-merge deployment verification.

## Change history

| Revision | Work |
|---|---|
| 5f8a022 | Process, GPU, timing and repeated teardown instrumentation |
| 6d2f3f0 | Indexed room mesh, equivalence checks and bake export |
| 95725e9 | Isolated WASM comparison |
| 8e2ae30 | Idle attachments, shadow pass, uniform and upload changes |
| 1e6a70e | Worker, transfer and cancellation |
| dfe344c | Offscreen decorative animation suspension |
| f2edada | Deferred room poster |
| 8ac6201 | Browser and deployment checks |
| 72ecd59 | Alternating workload and pressure diagnostics |
