# Performance round: The Longest Night

Goal: make the same picture cost less work. No effect, shadow, fur, cloth, particle, snow, polygon or resolution
setting was lowered. No quality tier and no default-tier rule was changed.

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
