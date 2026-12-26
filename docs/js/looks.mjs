// 9 つの画風。どれも同じ水・同じシェーダーで、違うのは設定だけ。
// 初期値（本物らしい森の池）と違うところだけを書く。
const drawn = { flatLight: 1, filmic: 0, bloom: 0, sprayFlat: 1, foamCut: 1, cloudCut: 1, mist: 0, rays: 0, shafts: 0, chop: 0, sunTint: '#ffffff', motes: 0, glintStrength: 0, mirrorStrength: 0 };

export const looks = [
  {
    id: 'realistic', ja: '本物', en: 'Realistic', swatch: ['#dfeccb', '#4b8f63', '#12757a'],
    about: { ja: '森の奥の池。11 の効果をすべて重ねた姿。', en: 'A pond deep in the woods, with all eleven effects on.' },
    settings: {},
  },
  {
    id: 'cel', ja: 'セル画', en: 'Cel-shaded', swatch: ['#f6fcff', '#1f8ff0', '#1467d8'],
    about: { ja: '反射なしのベタ塗り。集まる光が水面へ上がり、泡の模様になる。', en: 'Flat color, no reflections. The caustics rise to the surface and turn into foam.' },
    settings: {
      ...drawn, transmission: 0.42, flatTint: '#1b78e6', waterTint: '#1a6be0', absorb: 1.1, depthBand: 1,
      causticLift: 1, causticCut: 1, causticTint: '#f6fcff', causticStrength: 1, causticSharp: 13, causticGlow: 0, causticScale: 6.5, causticWarp: 2.4, causticPatches: 0.8, shafts: 0.55,
      foamTint: '#f6fcff', foamLine: 1, shoreWaves: 1, sprayTint: '#f6fcff', spraySize: 1.7,
      stoneTint: '#b9a68a', leafTint: '#58bf45', bedTint: '#ffe7a3', trees: 0, plants: 0.9,
      skyTop: '#1f86ee', skyHorizon: '#b9ecff', clouds: 0, puffs: 1, ridge: 0.42, ridgeTint: '#4fb887', ridgeHaze: 0.35, ridgeCap: '#4fb887',
      outline: 0.35, outlineTint: '#0b3f7a', refractionStrength: 1.4,
    },
  },
  {
    id: 'ukiyoe', ja: '浮世絵', en: 'Ukiyo-e', swatch: ['#f0dfb4', '#2d5f8c', '#dc4a30'],
    about: { ja: '木版画の藍と墨。波の高さごとに線を引き、紙の目に刷る。', en: 'A woodblock print: ink outlines, flat indigo and a line at each step of wave height.' },
    settings: {
      ...drawn, transmission: 0.45, flatTint: '#21507f', waterTint: '#14466f', absorb: 1, depthBand: 1, swellHeight: 1.6,
      causticStrength: 0, contour: 1, contourTint: '#7fabc6', refractionStrength: 0.4,
      foamTint: '#f7edd3', foamLine: 1, shoreWaves: 0.8, sprayTint: '#f7edd3', spraySize: 1.35,
      stoneTint: '#8b8f80', leafTint: '#5d7a55', bedTint: '#9dbab0', trees: 0, firs: 1, plants: 0.55,
      skyTop: '#3f7ba3', skyHorizon: '#f6e3bb', clouds: 0.5, cloudTint: '#fbf0d8', ridge: 0.9, ridgePeak: 1, ridgeTint: '#41658a', ridgeCap: '#f8efdb', ridgeSnow: 0.55, ridgeHaze: 0.35,
      disc: 0.050, sunX: 0.30, sunY: 0.25, discTint: '#d8432c', discLow: '#e2694a',
      outline: 1, outlineTint: '#14233f', paper: 1, bubbles: 0.6,
    },
  },
  {
    id: 'pixel', ja: 'ドット絵', en: 'Pixelated', swatch: ['#a8f0d0', '#2f86d6', '#62a83f'],
    about: { ja: '粗いマス目、32 色、市松模様の混色。昔のゲーム機の画面。', en: 'Big squares, 32 colors and a checker pattern to blend them.' },
    settings: {
      ...drawn, pixelSize: 4, palette: 1, dither: 0.4, outline: 0.75, outlineTint: '#14183a',
      transmission: 0.6, flatTint: '#2f8fe0', waterTint: '#1f8ad4', absorb: 0.7, depthBand: 0.6,
      causticLift: 1, causticCut: 1, causticTint: '#dff6ff', causticSharp: 9, causticGlow: 0, causticScale: 6, causticWarp: 1.6, causticPatches: 0.9, shafts: 0.8,
      foamTint: '#ffffff', foamLine: 1, shoreWaves: 1, sprayTint: '#dff6ff', spraySize: 1.5, glintStrength: 0.35,
      stoneTint: '#8d99ac', leafTint: '#5aa83c', bedTint: '#ffdf9a', trees: 0, firs: 1, plants: 1, flatLight: 0.6,
      skyTop: '#2f86d6', skyHorizon: '#9adcf8', clouds: 0, puffs: 1, ridge: 0.5, ridgeTint: '#3f8f5a', ridgeCap: '#62a83f', ridgeHaze: 0.25,
    },
  },
  {
    id: 'biolum', ja: '夜光虫', en: 'Bioluminescent', swatch: ['#12304e', '#1fa2ff', '#020a17'],
    about: { ja: '夜の海。水が動いたところだけ、小さな光が灯る。', en: 'Night falls. Tiny sparks light up only where the water moves.' },
    settings: {
      waterTint: '#04263f', absorb: 1.5, causticStrength: 0.25, causticTint: '#6fc4ff', shafts: 0.35, glintStrength: 0.8, glintTint: '#a9d4ff',
      rippleLight: 1, rippleTint: '#1f9dff', rippleGlow: 2.6, rippleGrain: 0.85, foamTint: '#3aa8ff', foamGlow: 1.5, foamStrength: 1.3, foamLine: 0.25,
      sprayFlat: 0.8, sprayTint: '#4ab4ff', sprayGlow: 1.8, waterGlow: 0.5, waterGlowTint: '#2d8cff', fishGlow: 0.9,
      skyTop: '#040a1c', skyHorizon: '#173a5a', clouds: 0.25, cloudTint: '#43648f', stars: 0.9, disc: 0.030, discTint: '#f1f7ff', discLow: '#c4dcf5', discGlow: 0.9,
      ridge: 0.45, ridgeTint: '#0a1a2e', ridgeCap: '#0a1a2e', ridgeHaze: 0.35, sunStrength: 0.22, sunTint: '#9fc4ff', ambient: 1.3,
      trees: 0, firs: 1, leafTint: '#2f5a55', stoneTint: '#5d6f80', bedTint: '#5e7488', mist: 0.35, rays: 0,
      motes: 0.5, moteTint: '#7fe0ff', moteGlow: 2, moteSize: 0.9, bloom: 1,
    },
  },
  {
    id: 'synthwave', ja: 'シンセウェーブ', en: 'Synthwave', swatch: ['#0a0220', '#ff2bd6', '#ffd83d'],
    about: { ja: '集まる光の乱れを 0 にすると格子になる。波に乗ってゆれる 80 年代。', en: 'Take the jitter out of the caustics and they become a grid that rides every wave.' },
    settings: {
      transmission: 0, flatTint: '#0d0430', chop: 0, glintStrength: 0,
      causticLift: 1, causticTint: '#ff1fc0', causticCore: '#ffd6f7', causticStrength: 1.6, causticSharp: 30, causticGlow: 0.30, causticScale: 7, causticJitter: 0, causticWarp: 0, causticPatches: 0, causticFace: 0.75, shafts: 0.5,
      skyTop: '#080220', skyHorizon: '#9a2390', clouds: 0, stars: 0.6, disc: 0.135, sunX: 0, sunY: 0.165, discTint: '#ffd83d', discLow: '#ff1f7a', discBands: 1, discGlow: 0.35,
      ridge: 0.45, ridgeTint: '#14062e', ridgeCap: '#7a2bd0', ridgeHaze: 0.08, landGrid: 1, sunStrength: 0.12, sunTint: '#ff9df0', ambient: 0.6,
      trees: 0, plants: 0, stoneTint: '#2a1155', leafTint: '#2a1155', bedTint: '#12052e', fish: 0,
      waterGlow: 0.6, waterGlowTint: '#ff2bc8', mirrorStrength: 1.1, rippleLight: 0.6, rippleTint: '#19e8ff', rippleGlow: 0.9,
      foamTint: '#19e8ff', foamGlow: 0.8, foamCut: 1, foamLine: 0.6, sprayFlat: 1, sprayTint: '#5ff2ff', sprayGlow: 1.6, bloom: 1.1, filmic: 0.3, mist: 0.1, rays: 0, motes: 0,
    },
  },
  {
    id: 'lava', ja: '溶岩', en: 'Lava', swatch: ['#3b1a10', '#ff5a0a', '#120403'],
    about: { ja: '岩の皮が浮かび、割れ目から集まる光がのぞく。', en: 'Rock floats on top, and the caustics burn through the cracks.' },
    settings: {
      transmission: 0, flatTint: '#7a1a04', flow: 0.35, rippleStrength: 0.75, chop: 0.3, glintStrength: 0, mirrorStrength: 0,
      causticLift: 1, causticTint: '#ff3a05', causticCore: '#ffd060', causticStrength: 1.5, causticSharp: 13, causticGlow: 0.18, causticScale: 5.2, causticWarp: 2, causticPatches: 0.6, causticFace: 1, shafts: 0,
      crust: 0.75, crustTint: '#3a302c', crustScale: 7, crustDeep: 0.045, plates: 0.7, melt: 1,
      skyTop: '#120505', skyHorizon: '#a5330f', clouds: 0.85, cloudTint: '#5c2f28', sunStrength: 0.12, sunTint: '#ff9d5c', ambient: 0.55,
      ridge: 0.95, ridgePeak: 1, ridgeTint: '#1f0d0b', ridgeCap: '#ff5a18', ridgeSnow: 0.12, ridgeHaze: 0.3,
      trees: 0, plants: 0, fish: 0, stoneTint: '#33231f', leafTint: '#2c211d', bedTint: '#2b1510',
      waterGlow: 2.2, waterGlowTint: '#ff5210', foamTint: '#ffb03a', foamGlow: 1.6, foamLine: 0.5, sprayFlat: 1, sprayTint: '#ff5a0c', sprayGlow: 1.7, spraySize: 1.15,
      motes: 0.8, moteTint: '#ff7a22', moteRise: 0.8, moteGlow: 3, moteSize: 1, bloom: 1.1, mist: 0.5, rays: 0,
    },
  },
  {
    id: 'ice', ja: '氷', en: 'Ice', swatch: ['#ffffff', '#bfe4f5', '#2f8fc0'],
    about: { ja: '時間が止まる。集まる光はまっすぐな割れ目になり、雪が積もる。', en: 'Time stops. The caustics straighten into cracks under fresh snow.' },
    settings: {
      flow: 0, rippleStrength: 0, swellHeight: 0, chop: 0.22, waterTint: '#2b86ad', absorb: 0.9, refractionStrength: 0.4, glintStrength: 0.7,
      causticLift: 1, causticTint: '#eafaff', causticStrength: 0.9, causticSharp: 34, causticGlow: 0.05, causticScale: 4.6, causticJitter: 0.5, causticWarp: 0.35, causticPatches: 0.6, causticFace: 0.8, shafts: 0.7,
      crust: 0.40, crustTint: '#f4fbff', crustScale: 4.2, crustDeep: 0.022, plates: 0.6,
      skyTop: '#2a6fb5', skyHorizon: '#cfe8f6', clouds: 0.35, ridge: 0.8, ridgeTint: '#5b86aa', ridgeCap: '#ffffff', ridgeSnow: 0.9, ridgeHaze: 0.35, sunTint: '#fff3e0', ambient: 1.05,
      trees: 0, firs: 1, plants: 0.0, fish: 0.6, leafTint: '#3f6b66', stoneTint: '#8fa6b5', bedTint: '#9fc4d4', coat: 1, coatTint: '#f4faff',
      motes: 0.9, moteTint: '#ffffff', moteRise: -0.35, moteSize: 1.5, moteGlow: 0.0, mirrorStrength: 0.55, mist: 0.3, rays: 0, foamLine: 0.3, sprayTint: '#eafaff', bubbles: 0.7,
    },
  },
  {
    id: 'swamp', ja: '沼', en: 'Swamp', swatch: ['#cfcf9f', '#8fae34', '#26300f'],
    about: { ja: '底の見えない濁り水と浮き草の膜。水がはねると道が開く。', en: 'Water too murky to see into, under a skin of duckweed. Splashes clear a path.' },
    settings: {
      waterTint: '#3a4414', absorb: 2.6, flow: 0.4, swellHeight: 0.55, causticStrength: 0.12, chop: 0.55, glintStrength: 0.35, shafts: 0.6,
      crust: 0.56, crustTint: '#86a62c', crustScale: 5, crustPieces: 1, crustDeep: 0.010,
      skyTop: '#35564b', skyHorizon: '#d8d6a4', clouds: 0.45, cloudTint: '#cfd0ac', sunTint: '#fff0b8', sunStrength: 0.75, ambient: 0.75, ridge: 0.3, ridgeTint: '#46604a', ridgeCap: '#46604a', ridgeHaze: 0.6,
      trees: 0.85, reeds: 1, leafTint: '#5f7d2e', stoneTint: '#5c5f45', bedTint: '#5a5a30', coat: 0.35, coatTint: '#5a752c',
      foamTint: '#d3d9a4', sprayFlat: 0.35, sprayTint: '#a9b866', mist: 1, rays: 0.7, motes: 0.6, moteTint: '#f0ff8a', moteGlow: 2.2, moteSize: 1, bloom: 0.6, fish: 0.5,
    },
  },
];
