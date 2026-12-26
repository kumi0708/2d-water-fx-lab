// README と OGP の絵を、デモそのものから撮る。 node tools/media.mjs [名前の一部]
import { writeFileSync, mkdirSync, statSync } from 'node:fs';
import gifenc from 'gifenc';
import { PNG } from 'pngjs';
import { lab } from './browser.mjs';
import { layers } from '../docs/js/text.mjs';
import { looks } from '../docs/js/looks.mjs';

const { GIFEncoder, quantize, applyPalette } = gifenc;
mkdirSync('images', { recursive: true });
const l = await lab(), only = process.argv[2] ?? '';
const save = (path, data) => { writeFileSync(path, Buffer.from(data.split(',')[1], 'base64')); console.log(path, Math.round(statSync(path).size / 1024) + 'KB'); };
// 描いた直後のキャンバスを、縮めて取り出す
const setup = page => page.evaluate(() => {
  window.grab = (w, h, type = 'image/jpeg') => { lab.draw(); const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(document.querySelector('canvas'), 0, 0, w, h); return c.toDataURL(type, 0.86); };
  window.look = (x, y, z) => { lab.view.x = x; lab.view.y = y; lab.view.zoom = z; };
});
const open = async (query, size = [1280, 720]) => { const page = await l.open('ui=0&' + query, { size }); await setup(page); return page; };
function gif(path, frames, delay) {
  const pics = frames.map(f => PNG.sync.read(Buffer.from(f.split(',')[1], 'base64'))), { width, height } = pics[0], out = GIFEncoder();
  // 全コマ共通の色にすると、色がちらつかない
  const all = new Uint8Array(pics.length * Math.ceil(width * height / 8) * 4); let n = 0;
  for (const p of pics) for (let i = 0; i + 3 < p.data.length; i += 32) { all.set(p.data.subarray(i, i + 4), n); n += 4; }
  const palette = quantize(all.subarray(0, n), 256);
  for (const p of pics) out.writeFrame(applyPalette(p.data, palette), width, height, { palette, delay });
  out.finish(); writeFileSync(path, out.bytes()); console.log(path, Math.round(statSync(path).size / 1024) + 'KB');
}

const jobs = {
  async hero() {
    const p = await open('look=realistic', [1600, 900]);
    save('images/hero.jpg', await p.evaluate(() => { lab.advance(300); lab.splash(-0.4, 1); lab.advance(15); return grab(1600, 900); }));
  },
  async og() {
    const p = await open('look=realistic', [1200, 630]);
    save('docs/og.jpg', await p.evaluate(() => { lab.advance(300); lab.splash(-0.4, 1); lab.advance(15); return grab(1200, 630); }));
  },
  async splashes() {
    await Promise.all([['realistic', 600, 338, 32], ['ukiyoe', 400, 225, 24], ['biolum', 400, 225, 24]].map(async ([id, w, h, n]) => {
      const p = await open('look=' + id, [w * 2, h * 2]);
      gif(`images/splash-${id}.gif`, await p.evaluate(([w, h, n]) => { lab.advance(300); const out = []; lab.splash(-0.35, 1); for (let i = 0; i < n; i++) { lab.advance(4); if (i === 14) lab.splash(0.5, 0.7); out.push(grab(w, h, 'image/png')); } return out; }, [w, h, n]), 67);
    }));
  },
  async looks() {
    const shots = await Promise.all(looks.map(async ({ id }) => {
      const p = await open('look=' + id);
      const [big, small] = await p.evaluate(() => { lab.advance(300); lab.splash(-0.4, 1); lab.advance(14); return [grab(800, 450), grab(480, 270, 'image/png')]; });
      save(`images/look-${id}.jpg`, big); await p.context().close(); return small;
    }));
    gif('images/looks.gif', shots, 900);
  },
  async layers() {
    const p = await open('look=realistic', [960, 540]), keys = layers.map(x => x[0]);
    // 効果ごとの見どころ: 着水から何コマ目か、どこを、どれだけ寄って見るか
    const spots = { bed: [0, 0, .08, 1], depth: [0, 0, .08, 1], reflection: [0, -.1, .20, 1.5], fresnel: [0, -.1, .17, 1.5], waves: [10, -.35, .1, 1.6], refraction: [16, -.43, -.19, 2.7], caustics: [22, -.35, -.10, 1.3], micro: [22, .1, .14, 1.9], glints: [22, .35, .13, 1.9], foam: [30, -.35, .06, 2.4], spray: [16, -.35, .11, 2] };
    const list = keys.map((key, i) => ({ key, i, spot: spots[key] })).sort((a, b) => a.spot[0] - b.spot[0]);
    const pics = await p.evaluate(async ([keys, list]) => {
      lab.advance(300); lab.splash(-0.35, 1); let now = 0; const out = [];
      for (const { key, i, spot: [tick, x, y, z] } of list) {
        if (tick > now) { for (const k of keys) lab.on[k] = true; lab.advance(tick - now); now = tick; }
        look(x, y, z);
        const c = document.createElement('canvas'); c.width = 1280; c.height = 356; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1280, 356);
        for (const side of [0, 1]) {
          keys.forEach((k, n) => { lab.layers[k] = n < i + side ? 1 : 0; });
          const img = new Image(); img.src = grab(636, 356, 'image/png'); await img.decode(); g.drawImage(img, side * 644, 0);
          g.font = '700 20px system-ui'; const word = side ? 'ON' : 'OFF', w = g.measureText(word).width + 24;
          g.fillStyle = side ? '#ffb070' : 'rgba(8,28,32,.78)'; g.beginPath(); g.roundRect(side * 644 + 12, 12, w, 32, 16); g.fill(); g.fillStyle = side ? '#1c1206' : '#fff'; g.fillText(word, side * 644 + 24, 35);
        }
        out.push([key, c.toDataURL('image/jpeg', 0.86)]);
      }
      return out;
    }, [keys, list]);
    for (const [key, data] of pics) save(`images/layer-${key}.jpg`, data);
  },
  async build() {
    const p = await open('look=realistic', [960, 540]), keys = layers.map(x => x[0]);
    gif('images/build.gif', await p.evaluate(keys => { lab.advance(300); lab.splash(-0.4, 1); lab.advance(15); const out = []; for (let i = 0; i <= keys.length; i++) { keys.forEach((k, n) => { lab.layers[k] = n < i ? 1 : 0; }); out.push(grab(600, 338, 'image/png')); } out.push(out.at(-1)); return out; }, keys), 800);
  },
  async passes() {
    const p = await open('look=realistic', [960, 540]);
    for (const [key, data] of await p.evaluate(() => { lab.advance(300); lab.splash(-0.4, 1); lab.advance(15); return ['backdrop', 'beams', 'beneath', 'splash', 'ids', 'final', 'waves'].map(k => { lab.peek = k; if (k === 'waves') lab.advance(75); return [k, grab(640, 360)]; }); })) save(`images/pass-${key}.jpg`, data);
  },
  async screens() {
    await Promise.all(['ja', 'en'].map(async lang => { const p = await l.open('lang=' + lang, { size: [1280, 720] }); await p.evaluate(() => { lab.advance(300); lab.splash(-0.4, 1); lab.advance(15); }); await p.waitForTimeout(200); await p.screenshot({ path: `images/screen.${lang}.jpg`, type: 'jpeg', quality: 86 }); console.log(`images/screen.${lang}.jpg`); }));
  },
};
await Promise.all(Object.entries(jobs).filter(([name]) => name.includes(only)).map(([, job]) => job()));
await l.close();
