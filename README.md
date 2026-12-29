# The Longest Night

**Play the game here: [saintnicholasfight.vercel.app](https://saintnicholasfight.vercel.app)**

It has been night for forty days. One name is left on the list, and Saint Nicholas has come to read it.

One boss, one arena, one long night. He watches how you fight and writes it down: every habit you repeat goes on his list, and he answers it. Break the habit and he strikes it out. The fight was first built by 100 AI agents in one hour. Models, textures, movement, light, sound, voice and music are all made in code, and the page loads nothing from the internet.

## Controls

| action | keyboard and mouse | controller |
|---|---|---|
| walk, look | W A S D, mouse | left stick, right stick |
| swing | left button | RB |
| heavy swing, hold to charge | F | RT |
| guard; just before a blow lands: turn it aside | right button | LB |
| roll | Space | B |
| run | hold Shift (in Firefox: hold Space) | hold B |
| drink | R | X |
| lock on | Q or middle button | press the right stick |
| use | E | A |
| pause | Esc | Start |

Every action can be moved to another key or button under Controls. No mouse? J K L swing and guard, the arrow keys look around.

**Practice**, in the menu, is the whole fight with nothing that can kill you. It tells you what each of his moves is called, how to answer it, and how far off your timing was.

## Graphics quality and URL flags

**Graphics quality** is set in Settings, on the Picture page. Until you choose another level, the game starts on Ultra, the highest level, on every computer. The choices are Auto, Low, Medium, High and Ultra. Auto reads the name of your graphics chip and picks a level. The game saves your choice in the browser. The game also lowers the render resolution for a moment when the fight gets heavy, so the frame rate holds; you can choose a fixed resolution in the same place.

| Level | Shadow map | Edge smoothing | Ambient occlusion, depth of field | Motion blur, god rays | Particles, snow, fur |
|---|---|---|---|---|---|
| Low | 1024 | off | off | off | 45 %, 45 %, 40 % |
| Medium | 1536 | off | on | god rays only | 75 %, 70 %, 70 % |
| High | 2048 | 4x | on | on | 100 % |
| Ultra | 2048 | 4x | on (AO stronger) | on | 100 % |

MSAA is edge smoothing. Ambient occlusion adds soft shadow in corners and folds. Cloth moves at 60 updates per second on Low, 90 on Medium and 120 on High and Ultra. Ultra also has a larger pixel budget than High.

URL flags change how the page starts. Join more than one flag with `&`.

| Flag | What it does |
|---|---|
| `?practice=1` | starts in Practice |
| `?auto=1` | skips the title and starts the fight |
| `?phase=2` | starts in the second half of the fight |
| `?q=low`, `?q=medium`, `?q=high`, `?q=ultra` | starts this visit at a graphics level (low, medium, high or ultra) |
| `?bench=1` | runs the real fight for 20 s and logs frame time, render CPU time, draw calls and triangles to the browser console and to `window.__BENCH` |

`?bench=1` also takes `?benchSec=N` for another length, `?res=1` for a fixed resolution and `?seed=N` to repeat a run. `?perf` shows what each part of a frame costs.

## Run it on your computer

It is a static page with no build step. You need a desktop browser with WebGL 2 and a keyboard and mouse, or a controller. The game is heavy: turn on hardware acceleration and use a reasonably strong graphics card; a weak built-in chip may be too slow. It starts on Ultra; if it is slow, choose a lower level in Settings.

In this folder, run:

    python3 serve.py              (on Windows: py serve.py)

Then open the address it prints: http://localhost:8000/. To use another port, give it as the first argument: `python3 serve.py 8080`. `serve.py` lets 256 connections wait at once. The game asks for hundreds of files in the same moment, and Python's own `python3 -m http.server` lets only five wait, so some files can be lost. Any other static web server works too, for example `npx serve .`.

It was built and tested in Chrome. Edge, Firefox 113 and Safari 16.4 or later have everything it needs, but it has not been played through there.

## What is where

| Path | What is there |
|---|---|
| `index.html`, `src/` | the page and all game code: the knight, the Saint, his moves and his list, the arena, effects, picture, cinematics, sound, music and screens |
| `src/tuning.js` | every number of the fight |
| `assets/` | models, textures, music and sound, all built by the scripts in `notes/` |
| `vendor/` | three.js and five typefaces with their licences; see [LICENSES.md](LICENSES.md) |
| `notes/` | design notes, bake scripts and music tools; the game does not need them |
| `notes/perf/` | the performance report, before and after runs and screenshots |
| `serve.py` | a small local web server for playing on your computer |
| `vercel.json` | static hosting settings for Vercel |
| `LICENSE`, `LICENSES.md` | the MIT licence and the licence notes for other people's work |

## Credits

The game was first published in folder `100-agents-the-longest-night` of [Imaginative-Prompting/santa-boss-fights](https://github.com/Imaginative-Prompting/santa-boss-fights). It was made by 100 AI agents in one hour, in code. This repository holds that game with a few fixes and performance work; the live build is at [saintnicholasfight.vercel.app](https://saintnicholasfight.vercel.app).

The game's own code, models, textures, animation, light, sound, voice, music and words are under the [MIT licence](LICENSE), © 2026 Imaginative Prompting. The libraries and typefaces in `vendor/` and `notes/sculpt/lib/` belong to other people and keep their own licences; see [LICENSES.md](LICENSES.md).

## Performance work

Three rounds of work made the same picture cost less: fewer draw calls and less per-pixel shader work. Draw calls fell by about 16 % in the benchmarks (from about 115 to 96 on Low, and from 123 to 102 on High). No effect, shadow, fur layer, cloth, particle, snowflake, polygon or resolution setting was lowered, and no quality level was changed. The runs were made in a cloud browser with a software-class renderer, so no real graphics chip speed numbers exist yet. The full report, the measurement limits and the before and after JSON files and screenshots are in [notes/perf/README.md](notes/perf/README.md).
