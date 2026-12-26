// 本物の時計・本物のポインターで触ってみる。操作ごとに独立したページで、同時に確かめる
import { mkdirSync } from 'node:fs';
import { lab } from './browser.mjs';
const l = await lab(), results = []; mkdirSync('shots', { recursive: true });
const say = (name, ok, note = '') => results.push([ok ? '合格' : '失敗', name, note]);
const spot = (page, x, y) => page.evaluate(([x, y]) => { const c = document.querySelector('canvas').getBoundingClientRect(), v = lab.view, a = c.width / c.height, z = Math.max(v.zoom, a / 3.1); return [c.left + c.width * (0.5 + (x - v.x) / (a / z)), c.top + c.height * (0.5 - (y - v.y) * z)]; }, [x, y]);
const jobs = {
  async 水面のタップ() {
    const p = await l.open('ui=0'); await p.waitForTimeout(1500);
    const drops = await (async () => { await p.mouse.click(...await spot(p, -0.4, 0.05)); await p.waitForTimeout(150); return p.evaluate(() => lab.sim.spray.drops.length); })();
    say('水面タップでしぶき', drops > 20, `粒 ${drops}`); return p;
  },
  async 空と水中のタップ() {
    const p = await l.open('ui=0'); await p.waitForTimeout(1500);
    await p.mouse.click(...await spot(p, -0.4, 0.45)); await p.waitForTimeout(900);
    const h = await p.evaluate(() => Math.max(...lab.sim.water.h.map(Math.abs)));
    say('空タップで水滴が落ちて波になる', h > 0.004, `最大 ${h.toFixed(4)}`);
    await p.mouse.click(...await spot(p, 0.6, -0.2)); await p.waitForTimeout(80);
    const b = await p.evaluate(() => lab.sim.spray.bubbles.length); say('水中タップで泡', b > 8, `泡 ${b}`); return p;
  },
  async 玉を投げる() {
    const p = await l.open('ui=0'); await p.waitForTimeout(2500);
    const at = await p.evaluate(() => [lab.sim.ball.x, lab.sim.ball.y]), [x, y] = await spot(p, ...at);
    await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move(x - 200, y - 220, { steps: 12 }); await p.waitForTimeout(400);
    const up = await p.evaluate(() => [lab.sim.ball.x, lab.sim.ball.y]); say('玉をつかんで持ち上げる', up[1] > at[1] + 0.15 && up[0] < at[0] - 0.15, up.map(v => v.toFixed(2)).join(', '));
    await p.mouse.up(); await p.waitForTimeout(3500);
    const back = await p.evaluate(() => lab.sim.ball.y); say('離すと落ちて浮く', Math.abs(back) < 0.06, `y ${back.toFixed(3)}`); return p;
  },
  async 視点() {
    const p = await l.open('ui=0'); await p.waitForTimeout(500);
    await p.mouse.move(400, 300); await p.mouse.wheel(0, -600); await p.waitForTimeout(100);
    const z = await p.evaluate(() => lab.view.zoom), x0 = await p.evaluate(() => lab.view.x); say('ホイールで拡大', z > 1.5, z.toFixed(2));
    await p.mouse.down(); await p.mouse.move(200, 300, { steps: 6 }); await p.mouse.up(); const x1 = await p.evaluate(() => lab.view.x); say('ドラッグで見わたす', x1 > x0 + 0.05, `${x0.toFixed(2)} → ${x1.toFixed(2)}`);
    await p.focus('canvas'); await p.keyboard.press('ArrowRight'); say('矢印キー', await p.evaluate(() => lab.view.x) > x1); return p;
  },
  async 分解ツアー() {
    const p = await l.open(''); await p.click('#play'); await p.waitForTimeout(600);
    const s0 = await p.evaluate(() => lab.tour.stage); await p.waitForTimeout(8000); const s1 = await p.evaluate(() => lab.tour.stage);
    say('ツアーが進む', s0 === -1 && s1 >= 2 && s1 <= 4, `${s0} → ${s1}`); await p.screenshot({ path: 'shots/tour.png' });
    await p.evaluate(() => lab.advance(1700)); const end = await p.evaluate(() => [lab.tour.stage, lab.tour.done, Object.values(lab.on).every(Boolean)]); say('ツアーが最後まで終わり、全部そろう', end[0] === null && end[1] && end[2], JSON.stringify(end)); return p;
  },
  async 画風と文言() {
    const p = await l.open(''); const n = await p.locator('#looks button').count(); say('画風が 9 つ', n === 9, `${n}`);
    for (let i = 0; i < n; i++) { await p.locator('#looks button').nth(i).click(); await p.waitForTimeout(250); }
    await p.waitForTimeout(1200); say('連打しても最後の画風に落ち着く', await p.evaluate(() => lab.looks[lab.look].id === 'swamp' && lab.values.waterTint === lab.goal.waterTint));
    await p.click('#lang'); say('英語へ切り替わる', (await p.textContent('h1')).match(/^[\x20-\x7e]+$/) !== null && await p.evaluate(() => document.documentElement.lang) === 'en', await p.textContent('h1')); return p;
  },
  async スマホ() {
    const p = await l.open('', { size: [390, 844], ratio: 2, touch: true }); await p.waitForTimeout(1500);
    await p.touchscreen.tap(100, 480); await p.waitForTimeout(150); const d = await p.evaluate(() => lab.sim.spray.drops.length); say('スマホのタップ', d > 15, `粒 ${d}`);
    const wide = await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth); say('スマホで横にはみ出さない', wide);
    await p.tap('#expand'); await p.waitForTimeout(400); await p.screenshot({ path: 'shots/phone-open.png' }); return p;
  },
  async 速さ() {
    const p = await l.open('', { ratio: 2 }); await p.waitForTimeout(1500);
    const r = await p.evaluate(() => new Promise(ok => { const t = []; let last = performance.now(); const f = now => { t.push(now - last); last = now; t.length < 180 ? requestAnimationFrame(f) : ok([t.slice(5).sort((a, b) => a - b)[87], lab.renderer.scale]); }; requestAnimationFrame(f); }));
    return Object.assign(p, { fps: r });
  },
};
// 速さは、ほかの確認が GPU を使っていない時に測る
const { 速さ, ...others } = jobs;
const finish = async f => { const p = await f(); if (p.problems.length) say('コンソールのエラー', false, p.problems[0]); await p.context().close(); return p; };
const { fps } = await finish(速さ); say('実時間の速さ', fps[0] < 21, `中央値 ${fps[0].toFixed(1)} ms/コマ、細かさ ${fps[1].toFixed(2)}`);
await Promise.all(Object.values(others).map(finish));
await l.close();
results.forEach(r => console.log(r.join('  '))); process.exitCode = results.some(r => r[0] === '失敗') ? 1 : 0;
