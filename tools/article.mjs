// 記事（article/）の表紙と、PNG にした図、3 枚並びをまとめた絵を作る。 node tools/article.mjs
import { lab } from './browser.mjs'; import fs from 'node:fs';
const l = await lab(), b64 = f => `data:image/${f.endsWith('svg') ? 'svg+xml' : 'jpeg'};base64,${fs.readFileSync(f).toString('base64')}`;
const css = `*{box-sizing:border-box;margin:0}body{font-family:"Hiragino Sans",system-ui;-webkit-font-smoothing:antialiased}`;
const shot = async (out, w, h, html, type = 'jpeg', ratio = 2) => { const p = await l.open('ui=0', { size: [w, h], ratio }); await p.setContent(`<style>${css}</style>${html}`); await p.waitForTimeout(500); const el = await p.$('#x'); await el.screenshot({ path: out, type, ...(type === 'jpeg' ? { quality: 88 } : {}) }); await p.context().close(); };
const cover = async () => {
  const p = await l.open('ui=0', { size: [1280, 670], ratio: 2 });
  const bg = await p.evaluate(() => { lab.sim.ball.x = -0.02; lab.advance(300); lab.view.zoom = 1.08; lab.view.x = -0.12; lab.splash(0.46, 1); lab.advance(16); lab.draw(); return document.querySelector('canvas').toDataURL('image/jpeg', .93); }); await p.context().close();
  await shot('article/cover.jpg', 1280, 670, `<div id=x style="position:relative;width:1280px;height:670px;overflow:hidden;color:#fff"><img src="${bg}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover"><div style="position:absolute;inset:0;background:linear-gradient(90deg,rgb(3 28 32/.82),rgb(3 28 32/.5) 40%,transparent 66%)"></div><div style="position:absolute;left:72px;top:150px"><div style="font-size:84px;font-weight:800;line-height:1.28">3Dを使わずに<br>水を描く</div><div style="font-size:30px;font-weight:600;margin-top:34px;line-height:1.6">波・屈折・光・しぶきを<br>平らな絵の重ね合わせで作る</div></div></div>`);
};
const grid = (out, items, cols) => shot(out, 1200, 900, `<div id=x style="width:1200px;padding:14px;background:#0d262b;display:grid;grid-template-columns:repeat(${cols},1fr);gap:14px">${items.map(([f, t]) => `<div style="color:#fff;font-size:20px;font-weight:700;text-align:center"><img src="${b64(f)}" style="width:100%;border-radius:8px;display:block;margin-bottom:8px">${t}</div>`).join('')}</div>`, 'jpeg', 1.5);
await Promise.all([
  cover(),
  ...['wave', 'delay', 'rays', 'blobs', 'curves', 'float'].map(n => shot(`article/fig-${n}.png`, 960, 400, `<img id=x src="${b64(`images/fig-${n}.ja.svg`)}" style="width:960px;display:block">`, 'png')),
  grid('article/passes.jpg', [['backdrop', '岸と空'], ['beams', '光の柱'], ['beneath', '水の中'], ['splash', 'しぶきの濃さ'], ['ids', 'レイヤー番号'], ['waves', '波の履歴']].map(([n, t]) => [`images/pass-${n}.jpg`, t]), 3),
  grid('article/looks.jpg', [['realistic', '本物'], ['cel', 'セル画'], ['ukiyoe', '浮世絵'], ['pixel', 'ドット絵'], ['biolum', '夜光虫'], ['synthwave', 'シンセウェーブ'], ['lava', '溶岩'], ['ice', '氷'], ['swamp', '沼']].map(([n, t]) => [`images/look-${n}.jpg`, t]), 3)]);
await l.close();
