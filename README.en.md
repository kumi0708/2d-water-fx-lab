# 2D Water FX Lab

[日本語](README.md) | English

[![A splash in a forest pond with an orange ball floating nearby](images/hero.jpg)](https://kumi0708.github.io/2d-water-fx-lab/?lang=en)

**Water drawn without any 3D.** There are no 3D models, no camera and no depth buffer. The waves, refraction, reflections and spray all come from stacking flat pictures.

### ▶ [Play in your browser](https://kumi0708.github.io/2d-water-fx-lab/?lang=en)

Nothing to install. It works on phones too. There is also an [illustrated article in Japanese](article/README.md).

| Do this | See this |
| --- | --- |
| Tap the water | A splash, and waves that spread |
| Tap the sky | A drop of water falls in |
| Tap underwater | Bubbles rise and the fish scatter |
| Drag the ball | Throw it or hold it under |
| Drag the background, scroll or pinch | Look around and zoom |
| **Take it apart** | Start from flat color and add eleven effects one at a time |

<table>
<tr>
<td width="60%"><img src="images/splash-realistic.gif" alt="A splash in the realistic look"></td>
<td><img src="images/splash-ukiyoe.gif" alt="A splash in the ukiyo-e look"><br><img src="images/splash-biolum.gif" alt="A splash in the bioluminescent look"></td>
</tr>
</table>

![The demo screen. The panel on the right toggles effects, tunes settings and shows the passes](images/screen.en.jpg)

---

## Contents

- [How it works at a glance](#how-it-works-at-a-glance)
- [The eleven effects](#the-eleven-effects)
- [The main techniques, in pictures](#the-main-techniques-in-pictures): [waves](#1-the-waves-are-one-row-of-points) · [distance](#2-distance-is-a-time-delay) · [light shafts](#3-light-shafts) · [spray](#4-spray) · [depth color and reflection](#5-depth-color-and-reflection) · [the ball](#6-the-floating-ball)
- [Nine looks](#nine-looks)
- [The scenery is code too](#the-scenery-is-code-too)
- [Shortcuts that 2D allows](#shortcuts-that-2d-allows)
- [Run it, change it](#run-it-change-it)

---

## How it works at a glance

You are looking at a pond sliced open from the side. The screen has three parts.

1. **Top: sky and shore**
2. **Middle: the surface.** A thin strip shows the water reaching to the far shore
3. **Bottom: the cut face.** Here you see the bed, weeds, fish and shafts of light

Each frame is built from these six pictures. Open **Look inside → Passes** in the demo to watch them live.

| | | |
| --- | --- | --- |
| ![Only the forest shore](images/pass-backdrop.jpg)<br>**Shore and sky**<br>Reflections and spray reuse this one picture | ![White streaks](images/pass-beams.jpg)<br>**Light shafts**<br>Sunlight bent by the surface, added up | ![Pond bed and fish](images/pass-beneath.jpg)<br>**Underwater**<br>Bed, weeds and fish before refraction |
| ![Pale blue dots](images/pass-splash.jpg)<br>**Spray density**<br>Blurred dots, added up | ![Parts in different colors](images/pass-ids.jpg)<br>**Layer numbers**<br>They decide where outlines go | ![V-shaped pattern](images/pass-waves.jpg)<br>**Wave history**<br>Across is place, up is time |

The last steps lay these along the shape of the waves, then add bloom and color grading.

![The finished frame](images/pass-final.jpg)

## The eleven effects

![Effects being added one by one to flat color](images/build.gif)

Left is before, right is after. Both sides show the same instant.

### 1. Transparency
![](images/layer-bed.jpg)
The flat color goes away and the underwater picture shows through. It does not look like water yet.

### 2. Absorption
![](images/layer-depth.jpg)
Light fades as it travels through water. In blue-green water red goes first, so deeper parts take on the color of the water. The light left is `exp(-distance × decay)`.

### 3. Reflection
![](images/layer-reflection.jpg)
The shore picture is flipped at the waterline and laid on top. No second camera is needed.

### 4. Fresnel
![](images/layer-fresnel.jpg)
Water acts more like a mirror at shallow angles. The far part of the strip reflects more, and the near part lets you see the bed.

### 5. Waves
![](images/layer-waves.jpg)
A row of points tug on their neighbors. The same motion drives the reflection, the refraction and the light.

### 6. Refraction
![](images/layer-refraction.jpg)
Where the surface tilts, the picture below shifts by the same measure.

### 7. Caustics
![](images/layer-caustics.jpg)
Waves gather light like a lens. Where rays overlap you get shafts, and a net of light on the bed.

### 8. Fine ripples
![](images/layer-micro.jpg)
Ripples too small to simulate are added as a pattern of tilts. Far away, ripples smaller than a pixel would flicker, so they fade out.

### 9. Glints
![](images/layer-glints.jpg)
Only spots tilted just right to mirror the sun light up.

### 10. Foam
![](images/layer-foam.jpg)
Rough water stores an amount of air, which drains away over time. Where it beats a fine pattern, the water turns white.

### 11. Spray
![](images/layer-spray.jpg)
Hundreds of drops fly out, and neighbors merge into bodies of water.

---

## The main techniques, in pictures

The waves and rays in these figures come from the same simulation code as the demo ([tools/diagrams.mjs](tools/diagrams.mjs)).

### 1. The waves are one row of points

![A point pulled by its neighbors, and waves spreading after a hit](images/fig-wave.en.svg)

The surface is 768 heights. Each point moves toward the average of its two neighbors. That one rule carries a wave outward from wherever you hit the water.

Three additions keep it well behaved.

- **A weak pull back to level.** One-dimensional waves leave a step behind them. This removes it.
- **Viscosity.** Neighbors share their speed, which prevents jagged edges.
- **Absorbing ends.** Waves weaken toward the edges, so nothing bounces back.

Code: [docs/js/waves.mjs](docs/js/waves.mjs)

### 2. Distance is a time delay

![Past wave shapes stacked into the distance become a surface](images/fig-delay.en.svg)

This idea is the heart of the demo.

A wave that starts near you reaches the far water a little later. So **the far surface can simply show what the near surface looked like a moment ago**. The last 256 frames of the wave are stored in one texture, and farther rows read older entries. You see waves spread across the pond without simulating its whole area.

Two more steps shape the strip.

- **Scale per row.** Farther rows are squeezed more. It is the same row-by-row perspective as "Mode 7" on old game consoles.
- **Near hides far.** Each pixel takes 22 steps from near to far and draws the first surface it meets. Halving the range five more times pins down the exact spot.

Code: `climb` and `main` in [docs/js/water.glsl.mjs](docs/js/water.glsl.mjs)

### 3. Light shafts

![Strips of light bend below the waves and gather into bright lines](images/fig-rays.en.svg)

The demo sends 900 thin strips of light through the surface. The two edges of each strip bend separately, following **Snell's law**.

Below a crest the edges move closer and the strip narrows. The amount of light stays the same, so a narrower strip is drawn brighter. Add all the strips and the crowded places become shafts. Strips under the ball are darkened, which gives it a shadow.

The net of light on the bed is made differently. Scattered points each claim the area closest to them, and the borders glow (a Voronoi diagram).

Code: `beamVertex` in [docs/js/scene.glsl.mjs](docs/js/scene.glsl.mjs)

### 4. Spray

![Blurred dots added and cut at a threshold join into one shape](images/fig-blobs.en.svg)

Drawn as they are, drops look like loose dots. Instead each one is drawn blurred, the blurs are added, and only places denser than 0.42 count as water. Close drops join and separating drops snap apart. The technique is called **metaballs**.

A splash throws drops in the shape of two fins. About 0.2 seconds later, a thin jet rises from the middle. The drops that leave first are the fastest, so each fin stays connected from base to tip.

The clear look comes from the slope of the density. Shifting the shore picture along that slope bends the view behind the water.

Code: `Spray` in [docs/js/actors.mjs](docs/js/actors.mjs)

### 5. Depth color and reflection

![Light fading by color, and reflection growing with distance](images/fig-curves.en.svg)

The left plot shows the light left after a distance underwater. **The more of a color the water tint contains, the slower that color fades.** Pick a single tint and you get believable depth, from blue ice to green swamp.

The right plot shows how strongly each part of the strip reflects.

Code: `through` and `paintSurface` in [docs/js/water.glsl.mjs](docs/js/water.glsl.mjs)

### 6. The floating ball

![Submerged area and lift](images/fig-float.en.svg)

The ball is pushed up by the area under water (**Archimedes' principle**). It weighs 0.4 times as much as water, so it settles with 40% submerged.

As it sinks, it lifts the surrounding surface by the water it displaces. The ball makes waves, and the waves rock the ball.

---

## Nine looks

![The nine looks in turn](images/looks.gif)

**All nine share the same water and the same shaders.** Only the settings differ, so switching blends smoothly from one to the next. They live in [docs/js/looks.mjs](docs/js/looks.mjs).

| | | |
| --- | --- | --- |
| [![](images/look-realistic.jpg)](https://kumi0708.github.io/2d-water-fx-lab/?lang=en&look=realistic)<br>**Realistic**<br>All eleven effects together | [![](images/look-cel.jpg)](https://kumi0708.github.io/2d-water-fx-lab/?lang=en&look=cel)<br>**Cel-shaded**<br>No reflections. The net of light rises to the surface and gets a hard edge | [![](images/look-ukiyoe.jpg)](https://kumi0708.github.io/2d-water-fx-lab/?lang=en&look=ukiyoe)<br>**Ukiyo-e**<br>Lines follow equal wave height, with ink outlines and paper grain |
| [![](images/look-pixel.jpg)](https://kumi0708.github.io/2d-water-fx-lab/?lang=en&look=pixel)<br>**Pixelated**<br>Drawn small from the start, in 32 colors with a checker pattern | [![](images/look-biolum.jpg)](https://kumi0708.github.io/2d-water-fx-lab/?lang=en&look=biolum)<br>**Bioluminescent**<br>Sparks light up only where waves are steep | [![](images/look-synthwave.jpg)](https://kumi0708.github.io/2d-water-fx-lab/?lang=en&look=synthwave)<br>**Synthwave**<br>Set the jitter in the net of light to zero and it becomes a straight grid |
| [![](images/look-lava.jpg)](https://kumi0708.github.io/2d-water-fx-lab/?lang=en&look=lava)<br>**Lava**<br>Rock floats on top, and the net of light becomes the cracks | [![](images/look-ice.jpg)](https://kumi0708.github.io/2d-water-fx-lab/?lang=en&look=ice)<br>**Ice**<br>Waves and time stop, and the net of light turns into fractures | [![](images/look-swamp.jpg)](https://kumi0708.github.io/2d-water-fx-lab/?lang=en&look=swamp)<br>**Swamp**<br>Dark, absorbing water under duckweed that parts when you splash |

Outlines need a trick. A 3D renderer would look for jumps in depth, but there is no depth here. Instead each part of the picture carries a **layer number**, and lines are drawn where the number changes.

## The scenery is code too

There is not a single image file in the demo. Trees, leaves, ferns, rocks, sand and fish are all painted by code at startup.

The basic tool is a brush whose stroke is a thin, curved band. Change its width and bend and it becomes a leaf, a blade of grass or a branch.

The paintings store no color. They hold brightness, material, a little tint variation and shape. Color is chosen at display time, so the same tree can stand in a sunny forest, a dark night or fresh snow.

Code: [docs/js/painter.mjs](docs/js/painter.mjs)

## Shortcuts that 2D allows

These parts look right without being physically exact.

| What you see | What really happens |
| --- | --- |
| Waves spreading into the distance | Past shapes of the near wave, lined up. No wave ever comes back from the far side |
| Reflections | The shore picture, flipped. The ball and spray are not reflected |
| A round ball | A circle, lit as if it were a sphere |
| Solid-looking spray | Slopes read from a flat picture of density |
| Refraction | The picture is sampled a little to the side. No rays are traced |

In return it runs fast. On an Apple M2, a 1600 × 900 frame took 7 to 10 milliseconds to draw. If a device struggles, the demo lowers its resolution by itself.

---

## Run it, change it

There are no runtime dependencies and no build step. Any static server can host `docs/`. You need [Node.js](https://nodejs.org/) 22 or later.

```bash
git clone https://github.com/kumi0708/2d-water-fx-lab.git
```

```bash
cd 2d-water-fx-lab && npm start
```

Run the tests with `npm test`. The browser checks and the README images need `npm install` first.

| Command | What it does |
| --- | --- |
| `npm start` | Opens a local server |
| `npm test` | Checks that waves stay calm, the ball floats and no setting is missing |
| `npm run check` | Taps and drags in a real browser |
| `npm run bench` | Measures drawing time per frame |
| `npm run media` | Rebuilds the photos and animations in this README |
| `npm run article` | Rebuilds the cover and figures of the article |

| File | Role |
| --- | --- |
| [waves.mjs](docs/js/waves.mjs) | Wave simulation and its history |
| [actors.mjs](docs/js/actors.mjs) | Ball, spray, bubbles, fish |
| [painter.mjs](docs/js/painter.mjs) | The brush that paints the scenery |
| [scene.glsl.mjs](docs/js/scene.glsl.mjs) | Sky and shore, underwater, light shafts |
| [water.glsl.mjs](docs/js/water.glsl.mjs) | Surface and cut face, the core of the demo |
| [finish.glsl.mjs](docs/js/finish.glsl.mjs) | Bloom, outlines, pixels, paper grain |
| [renderer.mjs](docs/js/renderer.mjs) | Drawing order |
| [settings.mjs](docs/js/settings.mjs) | Every slider |
| [looks.mjs](docs/js/looks.mjs) | The nine looks |

**To add a look**, append one entry to `looks.mjs` with only the settings that differ from the defaults. Its button appears by itself. Code comments are in Japanese.

The URL can set the state too: [`?look=ukiyoe`](https://kumi0708.github.io/2d-water-fx-lab/?lang=en&look=ukiyoe), [`?layers=bed,depth,waves`](https://kumi0708.github.io/2d-water-fx-lab/?lang=en&layers=bed,depth,waves), [`?ui=0`](https://kumi0708.github.io/2d-water-fx-lab/?ui=0) (hides the controls)

## Inspiration and references

This project was inspired by [dxu/wobble-fx](https://github.com/dxu/wobble-fx) (MIT). Splitting water into eleven layers and offering nine looks both come from its `realistic-water` and `stylized-water`. The original is 3D and built with three.js. This is a 2D remake, and all of its code was written from scratch.

- Matthias Müller, *Fast Water Simulation for Games Using Height Fields* (GDC 2008): water as heights, and objects displacing it
- James F. Blinn, *A Generalization of Algebraic Surface Drawing* (1982): metaballs
- Craig W. Reynolds, *Flocks, Herds, and Schools* (1987): the fish
- Steven Worley, *A Cellular Texture Basis Function* (1996): the pattern behind the net of light
- Mark Jarzynski and Marc Olano, *Hash Functions for GPU Rendering* (JCGT 2020): random numbers
- Krzysztof Narkowicz, *ACES Filmic Tone Mapping Curve* (2016): the final color curve

## License

[MIT](LICENSE)
