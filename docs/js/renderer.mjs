// 1 コマの絵を作る順番。どの段も「2D の絵を 1 枚描く」だけ。
import { createGL, fullVertex } from './gl.mjs';
import { createPainter, paintScenery } from './painter.mjs';
import { createHistory } from './waves.mjs';
import { HORIZON } from './painter.mjs';
import { settings, isColor, toLinear } from './settings.mjs';
import * as scene from './scene.glsl.mjs';
import * as water from './water.glsl.mjs';
import * as finish from './finish.glsl.mjs';

const MOTES = 150;
export const peeks = ['final', 'backdrop', 'beneath', 'beams', 'splash', 'ids', 'waves'];

export function createRenderer(canvas) {
  const kit = createGL(canvas), { gl } = kit;
  const small = Math.min(screen.width, screen.height) < 700;
  const sheets = paintScenery(createPainter(kit, small ? 2048 : 4096));
  const history = createHistory(kit);
  const full = (name, source) => kit.program(name, fullVertex, source);
  const pass = {
    backdrop: full('backdrop', scene.backdropFragment), beneath: full('beneath', scene.underwaterFragment),
    fish: kit.program('fish', scene.fishVertex, scene.fishFragment), beams: kit.program('beams', scene.beamVertex, scene.beamFragment),
    water: full('water', water.waterFragment), drops: kit.program('drops', water.dropVertex, water.dropFragment), specks: kit.program('specks', water.speckVertex, water.speckFragment),
    shrink: full('shrink', finish.shrinkFragment), widen: full('widen', finish.widenFragment), finish: full('finish', finish.finishFragment), peek: full('peek', finish.peekFragment),
  };
  const image = {
    backdrop: kit.target('rgba16f'), beneath: kit.target('rgba16f'), beams: kit.target('rgba16f'), splash: kit.target('rgba16f'), picture: kit.target('rgba16f'),
  };
  const crisp = kit.target('rgba16f', { filter: gl.NEAREST });
  const glow = Array.from({ length: 6 }, () => [kit.target('rgba16f'), kit.target('rgba16f')]);
  const drops = kit.instances([4, 1], 1200), specks = kit.instances([4, 1], 480), fishes = kit.instances([4, 4], 32);
  const sheetMaps = Object.fromEntries(Object.entries(sheets).flatMap(([key, sheet]) => [[key + 'Map', sheet], [key + 'Range', sheet.range]]));

  let scale = 1;
  // 絵を描く縦の範囲。下端を画素の境目にそろえ、画面と同じ細かさで描く（極端な拡大時だけ粗くする）
  function band(low, high, bottom, texel) {
    const from = bottom + Math.floor((low - bottom) / texel) * texel, rows = Math.ceil((high - from) / texel);
    return { from, tall: rows * texel, rows };
  }
  function layout(pixelSize, view, span) {
    const ratio = Math.min(devicePixelRatio || 1, 2), w = canvas.clientWidth, h = canvas.clientHeight;
    const cap = Math.min(1, Math.sqrt(2.3e6 / Math.max(1, w * h * ratio * ratio))) * ratio * scale;
    const W = Math.max(2, Math.round(w * cap)), HH = Math.max(2, Math.round(h * cap));
    if (canvas.width !== W || canvas.height !== HH) { canvas.width = W; canvas.height = HH; }
    // ドット絵は、あとから粗くするのではなく、最初から小さな絵として描く
    const rows = pixelSize > 1.01 ? Math.min(HH, Math.round(900 / Math.round(pixelSize))) : HH, cols = Math.round(rows * W / HH);
    const texel = span[1] / rows, bottom = view[1] - span[1] / 2, top = bottom + span[1];
    const sky = band(HORIZON - 0.03, Math.max(top, 0.50), bottom, texel), deep = band(Math.min(bottom, -0.42), 0.14, bottom, texel);
    const fit = b => Math.min(b.rows, rows * 1.4);
    image.picture.resize(cols, rows); crisp.resize(cols, rows);
    image.backdrop.resize(cols, fit(sky)); image.beneath.resize(cols, fit(deep));
    const half = pixelSize > 1.01 ? 1 : 0.5;
    image.beams.resize(cols * half, fit(deep) * half); image.splash.resize(cols * half, rows * half);
    glow.forEach((pair, i) => pair.forEach(t => t.resize(cols >> (i + 1), rows >> (i + 1))));
    return { sky, deep, texel };
  }

  function draw({ values, layers, view, span, sim, seconds, peek }) {
    const { sky, deep, texel } = layout(values.pixelSize, view, span);
    const inSky = { view: [view[0], sky.from + sky.tall / 2], span: [span[0], sky.tall] }, inDeep = { view: [view[0], deep.from + deep.tall / 2], span: [span[0], deep.tall] };
    const bag = { ...sheetMaps, waveMap: history, head: sim.water.head, view, span, seconds, clock: sim.water.clock,
      ball: [sim.ball.x, sim.ball.y, sim.ball.angle], canvasSize: [canvas.width, canvas.height],
      sun: [Math.max(-0.32 * span[0], Math.min(0.32 * span[0], values.sunX)), values.sunY] };
    for (const [key] of settings) bag[key] = isColor(values[key]) ? toLinear(values[key]) : values[key];
    for (const key of scene.layerKeys) bag[key + 'Layer'] = layers[key];
    const { backdrop, beneath, beams, splash } = image, picture = values.pixelSize > 1.01 ? crisp : image.picture;

    // 1 岸と空
    kit.blend(null); kit.into(backdrop); pass.backdrop.use({ ...bag, ...inSky }); kit.fill();
    // 2 光の柱
    kit.into(beams, [0, 0, 0, 1]); kit.blend('add'); pass.beams.use({ ...bag, ...inDeep }, { grain: deep.tall / beams.height }); kit.drawEmpty(scene.STEPS * 2, scene.COLUMNS);
    // 3 水の中と魚
    kit.blend(null); kit.into(beneath); pass.beneath.use({ ...bag, ...inDeep }, { beams }); kit.fill();
    if (values.fish > 0) {
      sim.school.fish.forEach((f, i) => fishes.data.set([f.x, f.y, f.size, Math.abs(f.turn) < 0.12 ? 0.12 * Math.sign(f.turn || 1) : f.turn, Math.max(-0.5, Math.min(0.5, f.vy * 2.2 * Math.sign(f.turn))), f.beat, f.koi ? 1 : 0, f.hue], i * 8));
      kit.blend('over'); pass.fish.use({ ...bag, ...inDeep }); fishes.draw(sim.school.fish.length, 24);
    }
    // 4 しぶきの濃さ
    const list = sim.spray.drops;
    kit.into(splash, [0, 0, 0, 1]); kit.blend('add'); pass.drops.use(bag);
    list.forEach((d, i) => drops.data.set([d.x, d.y, d.vx, d.vy, d.r], i * 5)); drops.draw(Math.min(list.length, drops.capacity));
    // 5 水面と断面で 1 枚に
    kit.blend(null); kit.into(picture); pass.water.use(bag, { backdrop, beneath, beams, splash, texel, skyFrame: [sky.from, sky.tall], deepFrame: [deep.from, deep.tall] }); kit.fill();
    // 6 泡と舞うもの
    let n = 0;
    for (const b of sim.spray.bubbles) specks.data.set([b.x, b.y, b.r, 0, 0], n++ * 5);
    if (values.motes > 0) for (let i = 0; i < MOTES; i++) specks.data.set([0, 0, 0, 1, (i + 0.5) / MOTES * 7.13], n++ * 5);
    kit.blend('keep'); pass.specks.use(bag); specks.draw(n);
    kit.blend(null);
    // 7 にじみ: 半分ずつ縮め、足しながら戻す
    let glowMap = glow[0][0];
    if (values.bloom > 0) {
      glow.forEach(([t], i) => { kit.into(t); pass.shrink.use({ map: i ? glow[i - 1][0] : picture, bright: i ? 0 : 1 }); kit.fill(); });
      let sum = glow[5][0];
      for (let i = 4; i >= 0; i--) { kit.into(glow[i][1]); pass.widen.use({ map: glow[i][0], wide: sum }); kit.fill(); sum = glow[i][1]; }
      glowMap = sum;
    }
    // 8 仕上げ
    kit.into(null);
    const mode = { backdrop: [backdrop, 0], beneath: [beneath, 0], beams: [beams, 1], splash: [splash, 2], ids: [picture, 3], waves: [history, 4] }[peek];
    if (mode) {
      const b = { backdrop: sky, beneath: deep, beams: deep }[peek], low = view[1] - span[1] / 2;
      pass.peek.use({ map: mode[0], mode: mode[1], crop: b ? [(b.from - low) / span[1], b.tall / span[1]] : [0, 1] });
    } else pass.finish.use(bag, { picture, glowMap });
    kit.fill();
  }
  return { draw, history, sheets, kit, get scale() { return scale; }, set scale(x) { scale = x; } };
}
