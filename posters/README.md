# Posters

A3 (297 × 420 mm) print-ready posters for the Homunculus project — SVG at 300 DPI with PNG exports alongside.

| Poster | File | What it says |
|---|---|---|
| Identity | `homunculus-identity-a3.svg` | The concept: wordmark, puppet, the four ingredients, the nervous system map, the closing quote |
| The path | `homunculus-path-a3.svg` | How it works: the full signal path from your body to the servos, with the real latency budget |
| Four pillars | `homunculus-modes-a3.svg` | What six joints can learn: imitation, practice, reward, memory — plus the voice band |

## Printing

**Best (exact A3):**

1. Open the SVG in Chrome or Safari
2. `Cmd+P`
3. Paper size **A3**, orientation **portrait**, margins **none**
4. Enable **background graphics**
5. Print or *Save as PDF* — the PDF is vector, so it also scales cleanly to A2/A1 at a print shop

**Quick share:** use the `.png` files (same content, 300 DPI raster).

## Re-rendering the PNGs

After editing an SVG, re-export the PNG with the headless Chromium
sitting in `.e2e` (see the repo root for the harness):

```sh
cd .e2e && node posters.mjs
```

## Editing

The SVGs are hand-laid-out and commented. Colours match the app's design system (`app/src/assets/base.css`):

| Token | Hex | Use |
|---|---|---|
| ink | `#0b0e14` | background |
| bone | `#e8e3d5` | primary text |
| dim | `#8a93a6` | secondary text |
| synapse | `#35d0c2` | accent / highlight |
| dopamine | `#e64ec5` | secondary accent |

Change a colour with find-and-replace on the hex code. The puppet geometry on the identity poster matches `PuppetSVG`'s rig (pose: shoulder 110°, elbow 160°, hip 168°).
