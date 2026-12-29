# Performance round: The Longest Night

Goal: make the same picture cost less work. No effect, shadow, fur, cloth, particle, snow, polygon or resolution
setting was lowered. No quality tier was changed or lowered. (A later change made Ultra the default tier; see the main README.)

## Environment and limits

All runs used the chat's cloud browser (full browser mode), viewport 1024 x 659, canvas 1024 x 660, DPR 1, with
`?bench=1&q=<tier>&res=1&seed=7&benchSec=20`.

- This browser has no real graphics chip for measurements. It reports
  `ANGLE (NVIDIA, NVIDIA GeForce RTX 2050 ... Direct3D11 ...)`, but frame times are software-rendered class
  (2.5 s to 7 s per frame). **Real graphics chip numbers could not be taken here.**
- The cloud runner restarted once in the middle of this work. The first `before-*.json` runs and all `after-*.json`
  runs therefore crossed two virtual machines. `before-low-samevm.json` and `before-high-samevm.json` repeat the
  unchanged baseline (`origin/main` `7259a17` + benchmark harness only) on the new machine.
- A 20 s window holds only 7 frames on low and 4 frames on high. One slow frame moves the mean by 10-20 %. At these
  sample sizes the 95th percentile (`percentile(0.95)`) is the worst frame in every JSON here. Read the median and
  the raw per-frame values together. A single `boss/sleigh:init` "init took > 20 s" message appears in some runs
  (slow environment, not a render error); it is recorded in the JSON `errors` field.

## What changed, and why it is cheaper

All of these keep the output numbers the same (same math, fewer instructions or skipped zero terms):

1. **Point lights (`src/render/render.js`)**. Every lamp except the player's lantern has decay 2. For decay 2 the
   shader now computes the distance with one `dot` and an `inversesqrt`, and the falloff and cutoff with multiplies
   instead of `pow`. The falloff formula and cutoff are unchanged (`1 / (d*d + 0.5)`, same squared cutoff).
2. **Empty lamp slots (`src/render/render.js`, `src/world/weather.js`)**. A point light whose colour times intensity
   is zero adds nothing. The BRDF loop and the two weather light loops now skip those slots before doing distance,
   falloff or BRDF work. The game has six point-light slots and normally five lit lamps; weather keeps unused slots
   at zero values.
3. **Snow ground in phase 1 (`src/world/snow.glsl.js`)**. The heat, wave, step, boss-glow and knight-outline block
   is multiplied by `uHeat`. When `uHeat == 0` (the whole first phase) the shader skips that block: two lengths, four
   `exp`, two `sin` and three lengths less per ground pixel. The pulse and forgiveness paths stay outside the guard.
4. **Snow glints on low (`src/world/snow.glsl.js`)**. Low quality (`SNOW_LITE`) sets the mip blend `f = 0`, so the
   second glint layer is multiplied by 0.0. The loop now has one step on low and still two on medium/high/ultra.
5. **Depth and AO sizes (`src/render/render.js`, `src/render/shaders.js`)**. The AO and depth passes read the raw
   depth texture size through a uniform that is set once per frame instead of calling `textureSize()` in the
   shader.
6. **Benchmark harness (`src/bench.js`, `src/boot.js`, `src/main.js`, `README.md`)**. `?bench=1` starts the fight
   with the real rules (the knight cannot die, so the window stays in the fight), waits 2 frames, times 20 s
   (`?benchSec=N`), and logs average fps, worst frame and 95th percentile frame time to the console and
   `window.__BENCH`. It is off unless the flag is present. A pause, the letter or the result screen drops the clock
   and the next fight frame primes it again, so a break is never counted as one long frame.

## Numbers

All values are from `window.__BENCH` and the matching JSON files in this folder.

| Run | Tier | Frames | Measured s | Avg fps | Mean ms | Median ms | p95 / worst ms | Best ms | Draws | Triangles |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `before-low.json` (old VM) | low | 7 | 21.033 | 0.33 | 3004.64 | 2833.2 | 3449.9 | 2633.2 | 117 | 702503 |
| `before-low-samevm.json` (new VM) | low | 7 | 20.649 | 0.34 | 2949.89 | 3066.6 | 3199.8 | 2533.2 | 117 | 702503 |
| `after-low.json` | low | 7 | 22.749 | 0.31 | 3249.86 | 3116.5 | 4166.5 | 2699.9 | 107 | 582849 |
| `before-high.json` (old VM) | high | 4 | 21.683 | 0.18 | 5420.63 | 5433.1 | 5633 | 5183.2 | 123 | 917418 |
| `before-high-samevm.json` (new VM) | high | 4 | 24.699 | 0.16 | 6174.75 | 6099.7 | 6516.4 | 5949.8 | 123 | 917428 |
| `after-high.json` | high | 4 | 25.332 | 0.16 | 6333.07 | 6016.4 | 6816.3 | 5883.1 | 123 | 917404 |

Same-machine comparison (new VM baseline vs after):

- **Low**: median 3066.6 ms before vs 3116.5 ms after (+1.6 %); best 2533 ms vs 2700 ms; mean 2950 ms vs 3250 ms,
  moved by one 4166 ms frame on after. Within run-to-run noise.
- **High**: median 6099.7 ms before vs 6016.4 ms after (-1.4 %); best 5950 ms vs 5883 ms; mean 6175 ms vs 6333 ms
  (+2.6 %), moved by one 6816 ms frame on after. Within run-to-run noise.

So the optimisations above are **performance-neutral within noise in this software-rendered environment**;
no measurable speedup is claimed. The old-VM high before run (0.18 fps) was taken on a faster machine (page load
anchor 346 s vs 485 s on the new VM); the same-VM high baseline matches the after run. No run reached 30 fps here,
and no visual cut was made to chase that number.

The `drawCalls` and `triangles` fields are read from the last sampled frame, so they change a little with the
camera and the boss move. The low after run caught a frame with 107 draws and 582,849 triangles; the baseline frame
had 117 and 702,503. The high pair, which sampled the same view, matches (123 / 917,428 before vs 123 / 917,404 after).
No geometry was removed.

## Where the time goes (measured with `EXT_disjoint_timer_query_webgl2` in the cloud page)

On the low tier, one rendered frame took about 3.0-3.3 s of GPU time. The scene + shadow render was 3.0-3.4 s of
that; the final pass was about 190 ms, present about 42 ms, bloom first about 22 ms. Hiding scene parts in one
paused frame (rough, +-150 ms) gave: snow ground about 0.78 s, boss about 0.55 s, cathedral/far world about 0.54 s,
weather about 0.30 s, wrecks about 0.19 s, player about 0.14 s. Setting all six point lights to zero saved only
about 0.13 s (4 %): the frame is fill-bound in many layers, not in the point-light loop. That is why the light
math rewrite alone cannot show a large change in these numbers.

## Screenshots

`before-low.png`, `after-low.png`, `before-high.png`, `after-high.png` (1024 x 659) were taken by loading the page,
calling `G.seed(7)`, `G.start({skipIntro:true,practice:false,phase:1})`, stepping 480 times with the player protected,
pausing, hiding the UI, calling `G.render.frame(1/60)` and copying the canvas. `before-high.png` was recaptured
from the new-VM baseline page with `G.time = 0` before the reset; `after-high.png` used the same reset.

These are visual-quality references, not a pixel-diff pair. Even with `G.time = 0` and `G.seed(7)`, the live fight
does not reset every internal animation and timer on a second `G.start()` in the same page, so the boss is in a
different move in the two shots. Both sides show the same tier with every effect, shadow, fur layer, cloth, snow and
particle count present. No render errors appeared in any after run; the only logged error in `after-low.json` is the
environment init timeout above.

## Open items

- Real GPU frame rates were not measured. The software-class numbers here are close to 0.2-0.3 fps and are only
  useful for same-machine comparison.
- The micro-optimisations above are neutral within noise on low and high. Larger wins need bigger renderer work
  (for example merging static same-material meshes, cutting overdraw of the fur shells, or splitting the scene
  lighting), which was not done in this round. None of that may lower visual detail.
- Phase 2 (burning names / snow heat path) was checked by reading the guard against the uniform writes, not
  photographed; all benchmark runs and screenshots are phase 1.

# Round 2: draw calls, CPU time of the render step, and cheaper per-pixel work

The goal of this round is the same picture with fewer draw calls, less CPU work in the render step and less
per-pixel work in snow, fur, weather and the fur shells. No shell, fur layer, shadow, cloth, particle, snowflake,
vertex, triangle, light or resolution level was removed. No quality tier, default tier rule or shadow map size
was changed.

## What changed

1. **Static props merged (`src/world/props.js`)**. The six column-ring sectors and the four grave sectors now
   each become one mesh: 10 draw calls become 2. Column half-vertex ranges are shifted by the vertex count of the
   sectors merged before them, so columns still break and bury in the same way. Geometry and placement are
   unchanged. Because the whole ring is one mesh, sectors that were off screen before are now drawn; the maximum
   triangle count stays the same, the mean can rise slightly.
2. **Bells and garland needles merged (`src/world/bells.js`)**. The four quarter meshes of each rope-dressed kind
   now share one instanced mesh per kind. Roped kinds go from 14 to 5 draw calls, fir needles from 4 to 1; total
   bells draws go from 21 to 9. Instances, geometry and shader are the same. Each merged mesh now has one
   whole-ring bounding sphere, so the four quarters are no longer culled separately (like props, maximum
   triangles stay the same and the mean can rise). Quality thinning of the garland needles still keeps the first
   `count * k` sprigs of each quarter, as it did with four meshes.
3. **Fur shader variants (`src/boss/fur.js`, `src/boss/body.js`)**. The strand discard moved to the start of the
   fragment shader, before the light loop and output work. The normal is `normalize(vNormal)` for these
   FrontSide shells, with no facing branch. Ember (phase 2) and dissolve (his end) are now compile-time defines:
   three small programs (plain, ember, ember + dissolve) replace the `uBEmber > 0.001` and `uBDissolve > 0`
   fragment branches. The two extra variants go through the normal warm-up queue, which compiles them on the
   real scene and draws them once into a 16 x 16 target, so they link behind the loading screen. `syncFurState`
   runs in `body.late()` after all uniform writers and swaps the mesh material only when the state changes. All
   fur layers stay (low 6, high 12, ultra 16), the hit ring, wind, snow, soot and glow math are unchanged, and
   `castShadow` stays false on every shell.
4. **Snow particles and weather lights (`src/world/weather.js`)**. A snowflake that the density test hides now
   leaves the clip volume in the vertex shader before wind, wake, wave and light work; the fragment `alpha` no
   longer repeats that test. `readLights()` clears only the light slots that just went dark. Every visible flake,
   every bright flake and every light is the same.
5. **Benchmark log (`src/bench.js`, `README.md`)**. `?bench=1` now records the CPU time of `G.render.frame()` per
   frame (mean, median, max), draw calls and triangles (mean, max), program count, per-frame samples in
   `window.__BENCH.samples` and the error messages in `errorLog`; the console line shows the new fields too.

Already merged or instanced before this round, and left alone: snow ground (1 draw), cathedral (3 draws), far
world (5 draws), lamps (5 draws), tree (boughs, trunk, wax, glass, chain and star already instanced plus effect
passes), wrecks (3 LOD parts), boss fur (2 draws). Merging these more would remove culling or LOD, or break the
sway, shadow or fur layer counts.

## Round 2 results

The baseline is `main` at `837058b` with only the new `src/bench.js` copied in. Both sides ran in the same cloud
browser as before, 1024 x 660, `?bench=1&q=<tier>&res=1&seed=7&benchSec=20`. Real graphics chip timings still
cannot be taken here; each frame took 2.5-5.8 s in the software-class renderer, so only 7 frames on low and
4 frames on high fit in the window. All raw runs are saved in this folder.

| Run | Tier | Frames | Avg fps | Mean ms | Median ms | p95 / worst ms | CPU mean / median / max ms | Draws mean (max) | Triangles mean (max) | Programs | Errors |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `round2-before-low.json` | low | 7 | 0.32 | 3087.97 | 2949.9 | 4066.6 | 4.214 / 3.8 / 6.1 | 114.9 (118) | 668327 (702585) | 165 | 1 |
| `round2-after-low.json` | low | 7 | 0.33 | 3040.34 | 2999.8 | 3416.5 | 5.243 / 3.9 / 13.7 | 97.7 (98) | 702501 (702602) | 161 | 0 |
| `round2-after-low-run2.json` | low | 7 | 0.34 | 2947.5 | 2933.3 | 3299.8 | 5.157 / 3.4 / 11.8 | 97.7 (98) | 702507 (702602) | 161 | 0 |
| `round2-after-low-final.json` | low | 7 | 0.33 | 3061.77 | 3233.3 | 3683.3 | 4.0 / 4.0 / 5.0 | 96.3 (98) | 685390 (702585) | 167 | 0 |
| `round2-before-high.json` | high | 4 | 0.19 | 5358.13 | 5183.2 | 5633 | 47.125 / 3.5 / 173.9 | 122.5 (123) | 917199 (917418) | 159 | 0 |
| `round2-after-high.json` | high | 4 | 0.18 | 5712.25 | 5716.5 | 5816.4 | 11.2 / 3.9 / 32.6 | 102.5 (103) | 917194 (917410) | 161 | 1 |

- **Draw calls** fell by 18.6 on low (114.9 -> 96.3, -16 %) and by 20.0 on high (122.5 -> 102.5, -16 %),
  and the per-frame counts are steady (88-98 on low, 101-103 on high). This is the clear, repeatable gain.
- **Render-step CPU time** did not show a repeatable median gain in this software browser. Low medians read
  3.9 ms (run 1), 3.4 ms (run 2) and 4.0 ms (final build) against 3.8 ms before; high read 3.9 ms against 3.5 ms
  before, with only four samples and one 32.6 ms outlier after (173.9 ms before). The first one or two frames of
  an after run can contain a warm-up tail (11.8 ms and 7.5 ms on low run 2), so the mean is not a good measure
  here; the median and the raw `samples[]` are. The CPU saved by 17-20 fewer draws is small next to the fixed
  cost of about 15 full-screen post passes, and the scatter between runs is of the same size.
- **Triangles**: high mean and max are the same (917,199 -> 917,194; max 917,418 -> 917,410). Low final max
  is the same as baseline (702,585); low final mean rose (668,327 -> 685,390, with one 582,843 frame when the
  camera culled more) because the merged column ring, graves and bell quarters are no longer culled sector by
  sector or quarter by quarter. No geometry was deleted.
- **FPS and frame time** are noise in this software renderer: low 0.32 -> 0.34 fps, high 0.19 -> 0.18 fps. No
  speedup is claimed from these.
- **Programs**: the final low build counted 167 = 165 baseline + the two fur variants; the high after run
  counted 161 = 159 baseline + the same two variants (the earlier after-low runs counted 161, so not all queued
  variants had finished compiling in those windows). Program count is not used as a gain here.
- **Errors**: 0 in all three after-low runs, with an empty `errorLog` in the final run. The before-low and
  after-high runs each have `errors: 1`; those two JSON files store only the count. The bench now saves the
  messages in `errorLog`.

## Visual check and limits

`round2-before-low.png`, `round2-after-low.png` and `round2-after-low-final.png` show the same low-tier
phase 1 scene with columns, gifts, wreaths, bells, fur, snow and particles present; the boss pose differs because the live fight is not reset
between captures. The screenshots are visual references, not a pixel-diff pair. High tier was measured but not
photographed in round 2 (round 3 below has high phase 2 and dissolve photos). Round 2 did not photograph
phase 2 or the end dissolve; round 3 below does. The ember and dissolve cut-offs use the same
`> 0.001` and `> 0` tests as before, including the dissolve guard at exactly zero.

`round2-after-low-final.json` and `round2-after-low-final.png` come from the final tree after the last two
small exactness fixes (per-quarter thinning of the merged garland needles, and the `sign()` guards for the
ember and dissolve cut-offs): 7 frames, `errors: 0`, empty `errorLog`. `round2-after-low-run2.json`,
`round2-after-high.json` and the two earlier low screenshots were taken before those fixes; their JSON files
do not have the `errorLog` field. High tier was not run again after the two fixes, and its after run was not
photographed this round.

## Open items after round 2

- Real graphics chip numbers are still not available here. On a real graphics chip the 17-20 fewer draw calls
  should matter more than in this software browser, but that must be measured on real hardware.
- Render-step CPU medians improve on low and are noise on high with four frames. A longer bench on real hardware
  is needed to confirm the CPU gain at high.
- Merged props remove per-sector culling, so hidden sectors cost vertices; this raises the low mean triangle
  count and slightly increases vertex work in the vertex stage, with no change in visible detail.
- The two extra fur programs are compiled during warm-up; the first frame after loading can still be slower
  while the driver finishes its work.
- The tree, cathedral, far world, snow ground and lamps were already merged or instanced enough; merging them
  further would lose culling, LOD, sway or shadow behavior.
- Round 2 did not photograph phase 2, the end dissolve or high; round 3 below closes those checks.

# Round 3: checks on the pushed build (`603a60a`)

All checks used the same cloud browser (software-class renderer, 1024 x 660, DPR 1). No detail was traded for
speed. The only code change after the checks is a small picture-neutral edit (two added lines) in
`src/render/render.js`, described at the end. The full coal-eating moment and that edit were then checked
once more on low, described below.

## New benchmark runs

| Run | Tier | Frames | Avg fps | Mean ms | Median ms | CPU mean / median / max ms | Draws mean (max) | Triangles mean (max) | Programs | Errors |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `round2-before-high.json` | high (before) | 4 | 0.19 | 5358.13 | 5183.2 | 47.125 / 3.5 / 173.9 | 122.5 (123) | 917199 (917418) | 159 | 0 |
| `round3-after-high.json` | high (final) | 4 | 0.17 | 5866.43 | 5699.7 | 49.65 / 3.8 / 183.2 | 102.5 (103) | 917201 (917416) | 161 | 1 |
| `round3-after-ultra.json` | ultra (final) | 4 | 0.17 | 5991.43 | 5966.4 | 52.3 / 3.8 / 197.2 | 102.5 (103) | 995802 (996012) | 161 | 1 |
| `round3-live-bench.json` (Vercel, auto chose high) | high (live) | 4 | 0.17 | 5903.93 | 5616.4 | 12.05 / 3.8 / 34.6 | 102.5 (103) | 917207 (917422) | 160 | 0 |

The single `errors: 1` in the high and ultra runs is recorded in `errorLog` as
`boss/sleigh:init: init took > 20 s` - the slow software environment, not a render error. All four frames of each
run rendered and logged samples. Draw calls stay 20 fewer than the high baseline (-16 %), frame time and CPU
medians still scatter with run noise (high CPU median 3.5 -> 3.8 ms, four samples with one 183.2 ms start-up
spike). Ultra loads and runs with its full settings (`ao: 2`, `fur: 1`, `shadowMap: 2048`, `msaa: 4`) and
995,802 mean triangles. No speedup is claimed from these frames.

## Live site check

Opened `https://saintnicholasfight.vercel.app/?bench=1` in the cloud browser. It selected high, started the
fight, ran the bench and produced output: `window.__BENCH.done: true`, 4 frames, 102.5 mean draw calls,
917,207 mean triangles, 3.8 ms CPU median, `errors: 0`, empty `errorLog`, `window.__errors` empty, `G.errors`
empty, WebGL `getError() = 0`, context not lost. The tab was paused by the browser when it went to the
background after the run (state paused). Console capture started after the run and returned no entries, so the
written console line was not re-read; the bench JSON output above came from the live page.

## Phase 2 and end dissolve photographs

Phase 2 used the game's own switch: `?phase=2` on the low page (fresh tab, full cinematic), and half health
(`boss.hp` set below `phase2At`, which the boss brain turns into `G.phase2.begin()`) on the high page after its
bench. The high page had already stored the full phase 2 as seen, so it played the game's normal short version.
The end dissolve used the real kill cinematic, started by the game's own `boss:death` event; the camera,
dissolve cloud and melt shader are the game's, not a mock.

How the shots and states were captured: after the page loaded, the real simulation was advanced with
`GAME.step(15)` in a loop (fixed 1/60 s steps, no drawing) until the wanted cinematic time or `phase2.active`
state was reached; then `G.paused = true`, `#ui`, `#boot` and `#dev` were hidden, `G.render.frame(1/60)` drew
one frame, and the canvas was read with `canvas.toDataURL('image/png')`. The coal shot stepped the full low
phase 2 until `G.phase2.t` reached about 3.3 s (between the `coal` and `eat` beats). The high phase 2 shot and
the end dissolve shots used the state triggers named above; the dissolve shots stepped the real kill until
`G.kill.t` was near 8.95 s (or 9.49 s for the later low frame). The baseline low shots came from the same
steps against `/tmp/tln-before2` (baseline code) served in the same browser.

| File | What it shows |
|---|---|
| `round3-phase2-before-low.png` | baseline low, after phase 2 cinematic, ember 0.58, 108 draws |
| `round3-phase2-low.png` | final low, after phase 2, ember 0.72, both fur meshes on the ember variant, 109 draws |
| `round3-phase2-high.png` | final high, after phase 2, ember 0.59, fur shells 12 layers on ember variant, 119 draws |
| `round3-coal-low.png` | final low with the `render.js` edit, full phase 2, `G.phase2.t = 3.368 s`: the coal close-up, 88 draws, 0 errors |
| `round3-dissolve-before-low.png` | baseline low, kill cinematic t = 8.994 s, 99 draws |
| `round3-dissolve-low-match.png` | final low with the `render.js` edit, t = 8.985 s, 87 draws, fur melt patch key confirmed |
| `round3-dissolve-low.png` | final low (`603a60a`), t = 9.489 s, fur on plain variant, 88 draws |
| `round3-dissolve-high.png` | final high (`603a60a`), t = 8.985 s, 12 fur layers, 103 draws |

What the comparisons show:

- **The coal scene (`round3-coal-low.png`)**: the full low cinematic at `G.phase2.t = 3.368 s` shows the glowing
  cracked coal in his gloved hand, his face lit orange, the fur trim of hat and coat, beard, snow on his
  shoulders, candles and cathedral windows behind. Fur strands and snow detail are present; 0 errors, 0
  `G.errors`, 88 draws. No baseline coal image was taken; the changes there are covered by the shader code
  path and the same-scene checks.
- **Low phase 2, before vs after**: the same burning tree, dark red sky, cathedral, columns, wreaths,
  garlands and bells, boss coat and fur, snow ground, falling snow and ember storm are visible. Logged ember
  values were 0.58 before and 0.72 after, and the boss pose is slightly different; every listed element is
  visible in both shots.
- **High phase 2 against the low shots**: the same scene elements are visible (burning antlers, glowing sack,
  red moon, castle, snow, ember light). High logged 12 fur shell layers against low 6, and ran its high AO,
  shadows and DOF. It played the short phase 2 version, so its pose and camera differ from the low shots.
- **End dissolve, final low (t = 8.985 s) against baseline low (t = 8.994 s)**: the two frames are the same
  cinematic moment and match closely: kneeled lower robe with white fur hem on the snow, upper body coming
  apart with the bright burn edge, snow and gold ember cloud, gift box, knight at right, crozier, columns,
  wreaths, forest and mountains. Visible differences are small pose differences and the random shapes of the
  particle cloud; every listed element is in both.
- **End dissolve, final high (t = 8.985 s) and the later low frame (t = 9.489 s) against baseline low**: the
  high frame matches the same moment as the baseline pair. At t = 9.489 s the camera is closer and more of
  the body has gone into the cloud, while the same robe hem, gift, knight, cloud and surroundings remain.
- **Fur variants and melt patch**: low and high phase 2 logged `FUR_EMBER: 1`, `FUR_DISSOLVE: 0` on both shell
  meshes. At the end dissolve `uBEmber` was about 0 and the shells were on the plain variant; on the final
  low page their cache key read `boss-fur-shell|dissolve|camfade`, which confirms the kill cinematic's melt
  patch (`uDisK`) is on the fur material. The final low page (`render.js` edit included) ran the coal frame
  and dissolve frame with 0 errors and empty `G.errors`. High and ultra logged only the slow
  `boss/sleigh:init` message.

No matching baseline high phase 2 or dissolve image was taken (software load time); high was compared with the
baseline low frames at the same kill time and with the shader code path.

## One extra picture-neutral speed change

`src/render/render.js` now sets `matrixWorldAutoUpdate = false` on the fixed full-screen post quad and its fixed
orthographic camera, after calling `updateMatrixWorld(true)` once. Their matrices stay identity, so every post
pass draws the same pixels; the 15-17 post passes no longer run two matrix-world updates each frame. This was
not re-benchmarked in the browser and makes no claim beyond removing redundant JavaScript work.
