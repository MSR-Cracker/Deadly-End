# Deadly End — النهاية المميتة

A troll platformer where every level is lying to you: collapsing floors, pop-up
spikes, fake doors, inverted controls, lasers, saws and more.

Two modes, 60 levels total, each with its own saved progress and death count:

- **Mode 1: Volcanic Lava** — 30 levels across 3 worlds
  (The Pits · The Spikes · The End).
- **Mode 2: Frozen End** — 30 levels across 3 worlds
  (Frozen Lake · Ice Cave · Storm Peak): slippery ice, speed gates,
  cracking floors, icicle baits, avalanches, grow/shrink gates and
  camera-following wide/tall levels. Unlocks after finishing Mode 1
  (or if you already played the separate Frozen test build).

8 languages, procedural audio, touch controls for phones (landscape).
This website is temporary until the app release. The `mode2-frozen/`
folder keeps the standalone Frozen test build.

Play: open the live site, or run locally below. On a phone, rotate to
landscape — touch buttons (move / jump / restart) appear automatically.

## Run locally

```
npm run build   # generates assets/ from embedded data
npx serve .
# or: python -m http.server 8080
```

Controls: ← → / A D move · ↑ / W / Space jump · R restart · Esc/P pause.
On mobile, touch controls appear in landscape.

**Attribution:** Deadly End is based on
[FableDevil](https://github.com/Leonxlnx/level-devil) by Leonxlnx, used under
the MIT License (full notice in Credits below). The name, identity, art and
presentation were reworked for Deadly End.

## Credits

Original game base: FableDevil by Leonxlnx. MIT License notice:

```
MIT License

Copyright (c) 2026 Leonxlnx

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```
