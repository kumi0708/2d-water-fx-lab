// 画面のない Chromium でラボを開き、時計を手で進めて撮る
import { chromium } from 'playwright';
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { serve } from './serve.mjs';

function find() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  if (existsSync(chromium.executablePath())) return undefined;
  const root = join(homedir(), 'Library/Caches/ms-playwright');
  for (const dir of existsSync(root) ? readdirSync(root).filter(n => /^chromium-\d+$/.test(n)).sort().reverse() : []) {
    const path = join(root, dir, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
    if (existsSync(path)) return path;
  }
}
export async function lab() {
  const server = await serve(0), base = `http://127.0.0.1:${server.address().port}/`;
  const browser = await chromium.launch({ executablePath: find(), args: ['--headless=new', '--enable-gpu', '--use-angle=metal', '--ignore-gpu-blocklist'] });
  return {
    async open(query = '', { size = [1600, 900], ratio = 1, touch = false } = {}) {
      const context = await browser.newContext({ viewport: { width: size[0], height: size[1] }, deviceScaleFactor: ratio, hasTouch: touch, isMobile: touch });
      const page = await context.newPage(); page.problems = [];
      page.on('pageerror', e => page.problems.push(e.message)); page.on('console', m => { if (['error', 'warning'].includes(m.type())) page.problems.push(m.text()); });
      await page.goto(base + '?' + query);
      await page.waitForFunction(() => window.lab?.advance, null, { timeout: 30000 }).catch(() => {});
      if (page.problems.length) console.log(query, page.problems.slice(0, 3).join('\n'));
      return page;
    },
    async close() { await browser.close(); server.close(); },
  };
}
