// 1 コマの描画時間を測る。GPU の仕事が終わるまで待つので、実際の重さが分かる
import { lab } from './browser.mjs';
const l = await lab();
for (const [size, ratio] of [[[1600, 900], 1], [[1600, 900], 2], [[390, 844], 2]]) for (const look of ['realistic', 'cel', 'lava', 'swamp']) {
  const page = await l.open('ui=0&look=' + look, { size, ratio });
  const r = await page.evaluate(() => {
    lab.advance(60); lab.splash(-0.2, 1); lab.advance(12);
    const { gl } = lab.renderer.kit, wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)), time = f => { const a = []; for (let i = 0; i < 20; i++) { const t = performance.now(); f(); wait(); a.push(performance.now() - t); } return a.sort((x, y) => x - y)[10]; };
    const t = performance.now(); for (let i = 0; i < 120; i++) lab.tick(); const cpu = (performance.now() - t) / 120;
    return { size: [gl.drawingBufferWidth, gl.drawingBufferHeight].join('x'), draw: time(() => lab.draw()).toFixed(1), tick: cpu.toFixed(2), gpu: gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL ?? gl.RENDERER) };
  });
  console.log(look.padEnd(10), r.size.padEnd(10), '描画', r.draw, 'ms / 計算', r.tick, 'ms', r.gpu.slice(0, 60)); await page.context().close();
}
await l.close();
