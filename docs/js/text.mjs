// 画面の文言。既定は日本語、?lang=en か右上のボタンで英語。
export const words = {
  ja: {
    title: '2D 水面エフェクト実験室', hint: '水面をタップでしぶき ・ 玉をつかんで投げる ・ 背景をドラッグで見わたす',
    play: '分解して見る', pause: '一時停止', resume: '続きから', replay: 'もう一度分解',
    panel: '中身を見る', layers: 'レイヤー', tune: '調整', works: 'しくみ', all: 'すべて表示', none: 'すべて消す', reset: 'この画風に戻す', main: 'おもなつまみ',
    looks: '画風', source: 'ソース', other: 'English', loading: '池を描いています', failed: 'この端末では WebGL2 の浮動小数点描画が使えないため、表示できません。',
    flat: ['ベタ塗り', '効果なし。水はただの青い面。ここから 1 つずつ足していきます。'],
    need: name => `先に「${name}」を入れてください`,
    canvas: '横から見た池。タップでしぶき、玉はドラッグで動かせます。矢印キーで見わたし、スペースでしぶき。',
    worksNote: '1 コマは、下の絵を順に描いて作ります。押すと途中の絵をそのまま表示します。',
    passes: { final: ['完成', 'すべてを重ね、色を整えた絵'], backdrop: ['岸と空', '反射もしぶきも、この絵をずらして使う'], beneath: ['水の中', '屈折でゆらす前の、底と水草と魚'], beams: ['光の柱', '水面で曲がった光を足し合わせた明るさ'], splash: ['しぶきの濃さ', '白い線がしきい値。内側だけが水になる'], ids: ['レイヤー番号', '輪郭線は、この番号の段差をなぞる'], waves: ['波の履歴', '横が場所、縦が時間。奥の水面は過去の行を読む'] },
    ticks: '水面の計算', cells: '個の点 × 2 回 / コマ',
  },
  en: {
    title: '2D Water FX Lab', hint: 'Tap the water to splash · Throw the ball · Drag the background to look around',
    play: 'Take it apart', pause: 'Pause', resume: 'Resume', replay: 'Take it apart again',
    panel: 'Look inside', layers: 'Layers', tune: 'Tune', works: 'Passes', all: 'Show all', none: 'Hide all', reset: 'Reset this look', main: 'Main sliders',
    looks: 'Looks', source: 'Source', other: '日本語', loading: 'Painting the pond', failed: 'This device cannot render to floating-point textures in WebGL2, which the lab needs.',
    flat: ['Flat color', 'No effects. The water is a plain blue shape. The rest is added one step at a time.'],
    need: name => `Turn on "${name}" first`,
    canvas: 'A pond seen from the side. Tap to splash, drag the ball. Arrow keys look around, Space splashes.',
    worksNote: 'Each frame is built from these pictures, in order. Press one to see it as it is.',
    passes: { final: ['Finished', 'Everything combined and graded'], backdrop: ['Shore and sky', 'Reflections and spray shift this picture'], beneath: ['Underwater', 'Bed, weeds and fish before refraction'], beams: ['Light shafts', 'Bent sunlight, added up'], splash: ['Spray density', 'The white line is the threshold. Inside it is water'], ids: ['Layer numbers', 'Outlines follow the steps between them'], waves: ['Wave history', 'Across is place, up is time. Far water reads old rows'] },
    ticks: 'Surface', cells: 'points × 2 steps / frame',
  },
};

// 11 の効果。順番は「分解して見る」で足していく順。図は 24 × 24 の線画
export const layers = [
  ['bed', { ja: ['透明', '水ごしに、底の石や魚が見えるようになる。'], en: ['Transparency', 'The bed, the stones and the fish show through.'] }, 'M2 7q2.5-2 5 0t5 0 5 0 5 0M3 20h18M5 20q1-5 5-5t5 5M15 20q1-3 3-3t3 3'],
  ['depth', { ja: ['光の吸収', '赤は早く、青緑は遅く消える。深いほど水の色になる。'], en: ['Absorption', 'Red fades fast, blue-green slowly. Deep water takes on its own color.'] }, 'M4 4h16M6 8v4M12 8v8M18 8v12'],
  ['reflection', { ja: ['反射', '岸の絵を水際で上下に折り返して、水面に写す。'], en: ['Reflection', 'The shore picture is folded over at the waterline.'] }, 'M2 12h20M5 9l4-6 4 6M5 15l4 6 4-6M16 9V5M16 15v4'],
  ['fresnel', { ja: ['フレネル', '遠くの水面ほど鏡に、足もとほど透明になる。'], en: ['Fresnel', 'Far water turns into a mirror. Near water stays clear.'] }, 'M2 18h20M4 5l8 13 9-5M12 18V8'],
  ['waves', { ja: ['波', '一列に並んだ点がとなりを引っぱり合い、揺れが伝わる。'], en: ['Waves', 'A row of points tug on their neighbors and pass the motion along.'] }, 'M2 9q3-6 6 0t6 0 6 0M2 17q3-3 6 0t6 0 6 0'],
  ['refraction', { ja: ['屈折', '水面の傾きのぶんだけ、水中の絵がずれて見える。'], en: ['Refraction', 'The tilt of the surface shifts the picture below it.'] }, 'M2 10h20M5 2l7 8 3 12M12 10v0'],
  ['caustics', { ja: ['集まる光', '曲がった光が重なる所に、光の柱と網目ができる。'], en: ['Caustics', 'Where bent rays overlap, shafts and nets of light appear.'] }, 'M2 5q5 4 10 0t10 0M4 7l6 14M12 5l-1 16M20 7l-7 14'],
  ['micro', { ja: ['さざ波', '計算するには細かすぎる傾きを、模様で足す。'], en: ['Fine ripples', 'Tilts too small to simulate are added as a pattern.'] }, 'M2 6q2-2 4 0t4 0 4 0 4 0 4 0M2 12q2-2 4 0t4 0 4 0 4 0 4 0M2 18q2-2 4 0t4 0 4 0 4 0 4 0'],
  ['glints', { ja: ['きらめき', '太陽を映す向きに傾いた所だけが、一瞬光る。'], en: ['Glints', 'Only the spots tilted toward the sun flash.'] }, 'M10 3q0 8-8 8 8 0 8 9 0-9 8-9-8 0-8-8zM19 2v5M16.500 4.500h5'],
  ['foam', { ja: ['泡', '水が荒れた場所に空気が残り、少しずつ消える。'], en: ['Foam', 'Rough water traps air, which fades over time.'] }, 'M2 17q3-2 5 0t5 0 5 0 5 0M7 12a2.500 2.500 0 1 0 0-.1M13 9a3 3 0 1 0 0-.1M18 13a1.500 1.500 0 1 0 0-.1'],
  ['spray', { ja: ['しぶき', '粒をぼかして足し、濃い所だけを切り出すと、つながった水になる。'], en: ['Spray', 'Blurred dots are added up. Only the dense parts become water.'] }, 'M2 19h5Q7 10 3 8q6 0 9 7 3-7 9-7-4 2-4 11h5M7 4v.5M12 2v1M17 4v.5'],
];
export const parents = { fresnel: 'reflection', depth: 'bed', refraction: 'bed', caustics: 'bed' };
