// README の図。線は飾りではなく、デモと同じ計算コードを動かして引いている。
//   node tools/diagrams.mjs → images/fig-*.ja.svg / fig-*.en.svg
import { writeFileSync, mkdirSync } from 'node:fs';
import { Water, HALF, N, SPEED } from '../docs/js/waves.mjs';
import { submerged } from '../docs/js/actors.mjs';
import { defaults, toLinear, toHex } from '../docs/js/settings.mjs';
import { looks } from '../docs/js/looks.mjs';

const C = { bg: '#0d262b', card: '#143439', line: '#2f565c', text: '#eaf6f3', soft: '#9fc0bd', water: '#1b8f92', deep: '#0f5a62', light: '#ffe2a0', hot: '#ff9f5a', cool: '#6fd3e8', foam: '#f2fffc' };
const W = 960, r = x => (+x).toFixed(1);
const text = (x, y, s, { size = 15, fill = C.text, at = 'start', weight = 400 } = {}) => `<text x="${r(x)}" y="${r(y)}" font-size="${size}" fill="${fill}" text-anchor="${at}" font-weight="${weight}">${s.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`;
const path = (pts, o = '') => `<path d="M${pts.map(p => p.map(r).join(' ')).join('L')}" fill="none" ${o}/>`;
const area = (pts, o) => `<path d="M${pts.map(p => p.map(r).join(' ')).join('L')}Z" ${o}/>`;
const rect = (x, y, w, h, o) => `<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" ${o}/>`;
const arrow = (x1, y1, x2, y2, color = C.hot) => `<line x1="${r(x1)}" y1="${r(y1)}" x2="${r(x2)}" y2="${r(y2)}" stroke="${color}" stroke-width="2.500" marker-end="url(#${color === C.hot ? 'hot' : 'cool'})"/>`;
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i, i / (n - 1)));
const page = (h, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${h}" font-family="system-ui,-apple-system,'Hiragino Sans','Noto Sans JP',sans-serif"><defs>${[['hot', C.hot], ['cool', C.cool]].map(([id, c]) => `<marker id="${id}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" fill="${c}"/></marker>`).join('')}</defs>${rect(0, 0, W, h, `rx="16" fill="${C.bg}"`)}${body}</svg>\n`;

// 着水させた水面の、n コマ後の高さ
function after(ticks, hits = [[0, 1]]) { const w = new Water(); w.swell = 0; hits.forEach(([x, p]) => w.impact(x, p)); for (let i = 0; i < ticks; i++) w.step(); return w; }

const figures = {
  // 1 次元の波
  wave(t) {
    let s = text(28, 40, t('水面は、横一列の点の高さだけ', 'The surface is just one row of heights'), { size: 20, weight: 700 });
    const heights = [0.012, 0.02, -0.03, 0.045, 0.01].map(h => h * 900), x0 = 70, dx = 64, y0 = 150;
    s += path([[x0 - 30, y0], [x0 + 4 * dx + 30, y0]], `stroke="${C.line}" stroke-dasharray="4 5"`);
    s += path(heights.map((h, i) => [x0 + i * dx, y0 - h]), `stroke="${C.water}" stroke-width="3"`);
    heights.forEach((h, i) => { s += `<line x1="${x0 + i * dx}" y1="${y0}" x2="${x0 + i * dx}" y2="${r(y0 - h)}" stroke="${C.line}" stroke-width="2"/><circle cx="${x0 + i * dx}" cy="${r(y0 - h)}" r="8" fill="${i === 2 ? C.hot : C.cool}"/>`; });
    s += arrow(x0 + 2 * dx, y0 - heights[2] - 14, x0 + 2 * dx, y0 - 30);
    s += text(28, 220, t('両どなりの平均より低い点は、上へ引かれる。', 'A point below its neighbors is pulled up.'), { fill: C.soft });
    s += text(28, 244, t('高ければ下へ。式はこれ 1 本。', 'Above them, it is pulled down. That is all.'), { fill: C.soft });
    s += text(28, 280, 'a = c² · (left + right − 2·h) / dx²', { size: 15, fill: C.light });
    [1, 8, 22, 44].forEach((ticks, row) => {
      const w = after(ticks), y = 76 + row * 62, X = i => 430 + (i / (N - 1) - 0.28) / 0.44 * 490;
      const pts = []; for (let i = Math.ceil(0.28 * N); i < 0.72 * N; i += 2) pts.push([X(i), y - w.h[i] * 430]);
      s += area([...pts, [920, y + 24], [430, y + 24]], `fill="${C.deep}"`) + path(pts, `stroke="${C.foam}" stroke-width="2.500"`);
      s += text(920, y - 14, t(`${ticks} コマ後`, `${ticks} frames`), { size: 13, fill: C.soft, at: 'end' });
    });
    return page(310, s);
  },
  // 奥行きは時間の遅れ
  delay(t) {
    const w = new Water(); w.swell = 0; const rows = [];
    for (let i = 0; i < 130; i++) { if (i === 14) w.impact(-0.2, 1.1); if (i === 74) w.impact(0.35, 0.7); w.step(); rows.push(Float32Array.from(w.h, h => h / (1 + 2.4 * Math.abs(h)))); }
    const ages = [0, 14, 32, 54, 82, 118], colors = ages.map((_, i) => toHex(toLinear(C.foam).map((c, k) => c + (toLinear(C.cool)[k] - c) * i / 5)));
    let s = text(28, 40, t('奥の水面 ＝ 少し前の、手前の水面', 'Far water = near water, a moment ago'), { size: 20, weight: 700 });
    s += text(28, 74, t('覚えておいた 256 コマ', '256 remembered frames'), { fill: C.soft }) + text(520, 74, t('それを奥へ並べた帯', 'The same rows, laid out into the distance'), { fill: C.soft });
    [...ages].reverse().forEach(age => {
      const k = ages.indexOf(age), row = rows[129 - age], y = 280 - k * 34;
      const flat = []; for (let i = Math.ceil(N * 0.2); i < N * 0.8; i += 3) flat.push([28 + (i / N - 0.2) / 0.6 * 330, y - row[i] * 420]);
      s += path(flat, `stroke="${colors[k]}" stroke-width="2.500"`) + text(368, y + 5, age ? t(`${age} コマ前`, `−${age}`) : t('いま', 'now'), { size: 13, fill: colors[k] });
    });
    s += arrow(446, 180, 500, 180);
    // 右: 手前から奥へ狭まる帯。デモと同じ widen() を使う
    const VANISH = 1.54, REACH = 0.78, near = 290, far = 104;
    s += area([[520, near], [932, near], [932, far], [520, far]], `fill="${C.deep}"`);
    const vOf = Z => Z * VANISH / (REACH + Z);
    const curves = ages.map((age, k) => {
      const Z = age / 60 * SPEED, v = vOf(Z) * 1.0, wide = VANISH / (VANISH - v), y = near - Math.min(1, v) * (near - far), pts = [];
      for (let px = 520; px <= 932; px += 4) { const x = (px - 726) / 206 * 0.8 * wide, c = (x + HALF) / (2 * HALF) * (N - 1), i = Math.max(0, Math.min(N - 2, c | 0)); pts.push([px, y - rows[129 - age][i] * 760 / wide * Math.exp(-Z * 0.55)]); }
      return { pts, k };
    });
    curves.reverse().forEach(({ pts, k }) => { s += area([...pts, [932, near + 6], [520, near + 6]], `fill="${C.water}" opacity=".32"`) + path(pts, `stroke="${colors[k]}" stroke-width="2.500"`); });
    s += text(520, 324, t('手前 ↑ 奥。遠い行ほど幅を縮めて描く', 'Near at the bottom, far at the top, squeezed row by row'), { size: 13, fill: C.soft });
    return page(340, s);
  },
  // 光の柱
  rays(t) {
    const w = after(26, [[-0.12, 0.9], [0.42, 0.5]]), top = 104, scale = 700, X = x => 480 + x * 560, level = x => { const c = (x + HALF) / (2 * HALF) * (N - 1), i = c | 0, f = c - i; return w.h[i] * (1 - f) + w.h[i + 1] * f; };
    const bent = x => { const slope = (level(x + 0.007) - level(x - 0.007)) / 0.014, tilt = Math.atan(slope); return Math.tan(tilt + Math.asin(Math.sin(-0.34 - tilt) / 1.333)); };
    let s = text(28, 40, t('光は水面で曲がり、重なった所が明るい', 'Light bends at the surface and piles up'), { size: 20, weight: 700 });
    const line = range(230, (_, u) => { const x = -0.8 + 1.6 * u; return [X(x), top - level(x) * scale]; });
    s += `<clipPath id="c">${rect(28, 60, 904, 270, 'rx="10"')}</clipPath><g clip-path="url(#c)">` + rect(28, 60, 904, 270, 'fill="#17474c"') + area([...line, [932, 340], [28, 340]], `fill="${C.deep}"`);
    const n = 260, dx = 1.7 / n;
    for (let i = 0; i < n; i++) {
      const a = -0.85 + i * dx, b = a + dx, y0 = top - level(a + dx / 2) * scale;
      const cuts = 9; let d = '';
      for (let k = 0; k < cuts; k++) {
        const e0 = 0.42 * k / cuts, e1 = 0.42 * (k + 1) / cuts, p = e => [a + bent(a) * e, b + bent(b) * e], q0 = p(e0).sort((x, y) => x - y), q1 = p(e1).sort((x, y) => x - y);
        const power = Math.min(6, dx / Math.max(0.0012, (q0[1] - q0[0] + q1[1] - q1[0]) / 2)), fat = 0.0009;
        d += area([[X(q0[0] - fat), y0 + e0 * 560], [X(q0[1] + fat), y0 + e0 * 560], [X(q1[1] + fat), y0 + e1 * 560], [X(q1[0] - fat), y0 + e1 * 560]], `fill="${C.light}" opacity="${Math.min(0.9, 0.09 * power * (1 - 0.5 * e0 / 0.42)).toFixed(2)}"`);
      }
      s += d;
    }
    s += path(line, `stroke="${C.foam}" stroke-width="3"`) + '</g>';
    for (const x of [-0.66, 0.05, 0.68]) s += arrow(X(x) + 14, 64, X(x) + 1, top - level(x) * scale - 5);
    s += text(28, 358, t('帯 900 本の右端と左端を、それぞれ sin θ₁ = 1.333 · sin θ₂ で曲げる。幅が半分になった帯は、明るさ 2 倍。', '900 strips. Each edge bends by sin θ₁ = 1.333 · sin θ₂. Squeeze a strip to half its width and it is twice as bright.'), { size: 14, fill: C.soft });
    return page(380, s);
  },
  // しぶき
  blobs(t) {
    const dots = [[0, 0, 40], [44, -16, 34], [84, 6, 30], [150, -8, 20], [30, 34, 24]], LINE = 0.42;
    const m = (x, y) => dots.reduce((sum, [a, b, q]) => { const k = Math.max(0, 1 - ((x - a) ** 2 + (y - b) ** 2) / (q * 1.35) ** 2); return sum + k * k * 1.25; }, 0);
    let s = text(28, 40, t('ぼけた点を足して、濃い所だけ残す', 'Add blurred dots, keep only the dense part'), { size: 20, weight: 700 });
    s += '<defs><radialGradient id="g">' + range(9, (_, u) => `<stop offset="${u.toFixed(3)}" stop-color="${C.cool}" stop-opacity="${((1 - u * u) ** 2 * 0.95).toFixed(3)}"/>`).join('') + '</radialGradient></defs>';
    const centers = [80, 330, 580];
    dots.forEach(([x, y, q]) => { s += `<circle cx="${centers[0] + x}" cy="${140 + y}" r="${q * 1.35}" fill="url(#g)"/>`; });
    // 2 と 3 は同じ濃さを格子で数える
    const step = 4; let glow = '', solid = '';
    for (let y = -64; y < 72; y += step) for (let x = -60; x < 190; x += step) { const v = m(x + 2, y + 2); if (v > 0.03) glow += rect(centers[1] + x, 140 + y, step + 0.3, step + 0.3, `fill="${v > LINE ? C.foam : C.cool}" opacity="${Math.min(1, v > LINE ? 0.55 + v * 0.3 : v * 0.8).toFixed(2)}"`); }
    for (let y = -64; y < 72; y += 2) { let from = null; for (let x = -60; x <= 192; x += 1) { const on = m(x, y) > LINE; if (on && from === null) from = x; if (!on && from !== null) { solid += rect(centers[2] + from, 140 + y, x - from, 2.4, `fill="${C.foam}"`); from = null; } } }
    s += `<g shape-rendering="crispEdges">${glow}${solid}</g>` + arrow(270, 140, 298, 140) + arrow(526, 140, 554, 140);
    [t('1 粒ずつ、ぼかして描く', 'Draw each drop blurred'), t(`足し算し、${LINE} を境に分ける`, `Add them up, cut at ${LINE}`), t('近い粒はつながって見える', 'Neighbors join up')].forEach((c, i) => { s += text(centers[i] - 40, 246, c, { size: 14, fill: C.soft }); });
    const pts = range(170, (_, u) => { const x = -60 + 250 * u; return [800 + u * 132, 190 - Math.min(1.7, m(x, 0)) * 60]; });
    s += area([...pts, [932, 190], [800, 190]], `fill="${C.water}" opacity=".5"`) + path(pts, `stroke="${C.cool}" stroke-width="2.500"`) + path([[800, 190 - LINE * 60], [932, 190 - LINE * 60]], `stroke="${C.hot}" stroke-width="2" stroke-dasharray="5 4"`) + text(866, 246, t('まん中の断面', 'Cross-section'), { size: 14, fill: C.soft, at: 'middle' });
    return page(272, s);
  },
  // 吸収とフレネル
  curves(t) {
    let s = text(28, 40, t('深いほど水の色へ、遠いほど鏡へ', 'Deeper is more colored, farther is more mirror'), { size: 20, weight: 700 });
    const plot = (x, title) => rect(x, 88, 400, 190, `rx="8" fill="${C.card}"`) + text(x, 76, title, { fill: C.soft });
    const decay = (tint, absorb) => { const l = toLinear(tint), top = Math.max(...l); return l.map(c => absorb * (0.45 + 2.5 * (1 - c / top))); };
    const k = decay(defaults.waterTint, defaults.absorb), far = 1.2;
    s += plot(28, t('光の吸収: 進んだ道のりと、残る光', 'Absorption: light left after a distance'));
    ['#ff6b5e', '#6fe07f', '#69aaff'].forEach((c, i) => { s += path(range(60, (_, u) => [28 + 400 * u, 278 - 180 * Math.exp(-k[i] * far * u)]), `stroke="${c}" stroke-width="3"`) + text(420, 278 - 180 * Math.exp(-k[i] * far) - 8, [t('赤', 'red'), t('緑', 'green'), t('青', 'blue')][i], { size: 13, fill: c, at: 'end' }); });
    [['realistic', defaults], ...['ice', 'swamp'].map(id => [id, { ...defaults, ...looks.find(l => l.id === id).settings }])].forEach(([id, v], row) => {
      const d = decay(v.waterTint, v.absorb), tint = toLinear(v.waterTint), look = looks.find(l => l.id === id);
      for (let i = 0; i < 40; i++) { const T = d.map(q => Math.exp(-q * far * i / 39)); s += rect(28 + i * 8, 294 + row * 22, 8.3, 16, `fill="${toHex([0.75, 0.7, 0.6].map((c, n) => c * T[n] + tint[n] * 1.25 * (1 - T[n])))}"`); }
      s += text(360, 307 + row * 22, t(look.ja, look.en), { size: 13, fill: C.soft });
    });
    s += plot(520, t('フレネル: 水面の帯のどこを見るか', 'Fresnel: where you look on the surface'));
    const mirror = v => 0.03 + 0.97 * (1 - (0.70 + (0.07 - 0.70) * v ** 0.75)) ** 3.6;
    s += path(range(60, (_, u) => [520 + 400 * u, 278 - 180 * mirror(u)]), `stroke="${C.light}" stroke-width="3"`);
    s += text(532, 268 - 180 * mirror(0) - 8, t('手前: 底が見える', 'near: see the bed'), { size: 13 }) + text(890, 278 - 180 * mirror(1) - 2, t('奥: 鏡', 'far: mirror'), { size: 13, at: 'end' });
    s += text(520, 306, t('手前', 'near'), { size: 13, fill: C.soft }) + text(920, 306, t('向こう岸', 'far shore'), { size: 13, fill: C.soft, at: 'end' });
    return page(372, s);
  },
  // 浮き球
  float(t) {
    let s = text(28, 40, t('沈んだ面積のぶんだけ、押し上げられる', 'Pushed up by the area under water'), { size: 20, weight: 700 });
    [[-0.45, 0], [-0.156, 1], [0.6, 2]].forEach(([depth, i]) => {
      const R = 56, cx = 150 + i * 300, wl = 165, cy = wl + depth * R, part = submerged(depth * R, R), push = part / 0.40;
      s += rect(cx - 110, wl, 220, 100, `fill="${C.deep}"`) + `<circle cx="${cx}" cy="${r(cy)}" r="${R}" fill="#d8482c"/><clipPath id="u${i}">${rect(cx - 110, wl, 220, 110, '')}</clipPath><circle cx="${cx}" cy="${r(cy)}" r="${R}" fill="${C.light}" opacity=".5" clip-path="url(#u${i})"/>` + path([[cx - 110, wl], [cx + 110, wl]], `stroke="${C.foam}" stroke-width="3"`);
      s += arrow(cx - 14, cy, cx - 14, cy + 48, C.cool) + arrow(cx + 14, cy, cx + 14, cy - 48 * push);
      s += text(cx, 290, t(`沈み ${Math.round(part * 100)}%　浮力は重さの ${push.toFixed(1)} 倍`, `${Math.round(part * 100)}% under · lift ${push.toFixed(1)}× weight`), { size: 14, fill: C.soft, at: 'middle' });
      s += text(cx, 312, [t('→ 落ちる', '→ sinks'), t('→ つり合う', '→ balanced'), t('→ 跳ね上がる', '→ pops up')][i], { size: 14, at: 'middle' });
    });
    return page(334, s);
  },
};
mkdirSync('images', { recursive: true });
for (const [name, draw] of Object.entries(figures)) for (const lang of ['ja', 'en']) writeFileSync(`images/fig-${name}.${lang}.svg`, draw((ja, en) => lang === 'ja' ? ja : en));
