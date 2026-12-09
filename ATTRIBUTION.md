# Attribution

**Project:** Lanterndelve
**Canonical URL:** https://github.com/bboxy450/lanterndelve
**Play:** https://bboxy450.github.io/lanterndelve/
**License:** MIT (see [LICENSE](LICENSE))

## Respectful slop

Lanterndelve was written with heavy use of AI code generation. We keep the credit attached, in both
directions.

**If you reuse anything from this repository** (code, models, shaders, item and skill designs, text):

- Keep the origin notice at the top of each file you take. Every source file carries one, so an
  extract still says where it came from.
- Credit the reuse accurately, with one of these words and a link to the canonical URL above:
  - **Copied from** Lanterndelve: you took it as it is.
  - **Adapted from** Lanterndelve: you changed it.
  - **Translated from** Lanterndelve: you ported it to another language or engine.
  - **Inspired by** Lanterndelve: you wrote your own after reading ours.
- The MIT license requires the copyright and permission notice to stay with copies of the software.
  Credit for independent inspiration is a request, not a legal condition. We ask anyway.

## What Lanterndelve owes others

| What | Credit | License |
| --- | --- | --- |
| The engine: `src/gfx.js` (renderer and pixel-art post-processing), `src/models.js` (every model, as boxes), `src/audio.js`, `src/util.js`, `tools/shot.mjs` | **Copied from** [Lanternmarch](https://github.com/bboxy450/lanternmarch), our own earlier game. This repository began as a copy of it and keeps its history. | MIT |
| `src/zone.js`, `src/view.js`, `src/ui.js`, `style.css`; the elements, their reactions, the foes and the seven lands in `src/data.js` and `src/sim.js` | **Adapted from** Lanternmarch's `world.js`, `worldview.js`, `battle.js`, `ui.js`, `data.js` and `combat.js`: the same world, retold in real time. | MIT |
| The look: a low-resolution, dithered, tilt-shifted diorama lit by small warm lights | **Inspired by** [Cinderwatch](https://github.com/kevintngo/cinderwatch) by Kevin Ngo, by way of Lanternmarch. The shaders and models are our own code. | MIT |
| `tools/shot.mjs`: driving headless Chrome over the DevTools protocol with no dependencies | **Inspired by** Cinderwatch's `tools/cdp.js`. | MIT |
| `vendor/three.module.min.js` | **Copied from** [three.js](https://github.com/mrdoob/three.js) r170, unmodified. | MIT, `vendor/LICENSE-three.txt` |
| `vendor/pixelify-sans-*.woff2` | **Copied from** [Pixelify Sans](https://github.com/eifetx/Pixelify-Sans) by Stefie Justprince, via Fontsource. | SIL OFL 1.1, `vendor/LICENSE-pixelify-sans.txt` |
| `vendor/silkscreen-*.woff2` | **Copied from** [Silkscreen](https://github.com/googlefonts/silkscreen) by Jason Kottke, via Fontsource. | SIL OFL 1.1, `vendor/LICENSE-silkscreen.txt` |
| Genre | The action RPG seen from above (click to walk and strike, packs of foes with champions among them, a town to go home to, waypoints, a belt of potions, items in plain, magic, rare and unique kinds with rolled properties, a harder lap after the last boss) is a set of conventions set by many games over thirty years. Lanterndelve's world, names, heroes, skills, foes, items, art and code are original. | |

## bboxy450 Software License

[bboxy450 Software License 1.0-Draft](LICENSE-bboxy450)
uses the identifier `LicenseRef-bboxy450-Software-License-1.0-Draft`.

This is an additional license for software contributions whose copyright bboxy450 holds. The [existing repository license](LICENSE) and third-party notices continue to apply to the material they cover.

Retain applicable origin and license notices. Identify reused material as
“Copied from”, “Adapted from”, or “Translated from”, with the original source
and what was reused. Credit independent inspiration as “Inspired by” when
possible. Follow the terms of the license governing the material.
