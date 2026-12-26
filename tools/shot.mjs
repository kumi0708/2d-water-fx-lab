// 開発用: node tools/shot.mjs <保存先> '名前|クエリ|コマ数|位置,強さ,何コマ前|幅x高さ|js' ...
import { mkdirSync } from 'node:fs';
import { lab } from './browser.mjs';
const [dir, ...jobs] = process.argv.slice(2), l = await lab(); mkdirSync(dir, { recursive: true });
await Promise.all(jobs.map(async job => {
  const [name, query = '', ticks = '150', hit = '', size = '1600x900', js = ''] = job.split('|');
  const page = await l.open(query, { size: size.split('x').map(Number) });
  await page.evaluate(([n, h, js]) => { if (js) (0, eval)(js); const [x, p, before] = h ? h.split(',').map(Number) : [0, 0, 0]; lab.advance(n - before); if (h) { lab.splash(x, p); lab.advance(before); } }, [+ticks, hit, js]);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${dir}/${name}.png` }); await page.close();
}));
await l.close();
