import http from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import { chromium } from 'playwright';

const OUT_DIR = resolve(process.cwd(), 'out');
const SHOT_DIR = resolve(process.cwd(), '.qa-shots/gate1');
mkdirSync(SHOT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.wasm': 'application/wasm',
  '.json': 'application/json',
};

function startStaticServer() {
  return new Promise((resolveServer) => {
    const server = http.createServer((req, res) => {
      const urlPath = (req.url || '/').split('?')[0];
      let filePath = join(OUT_DIR, urlPath);
      if (existsSync(filePath) && statSync(filePath).isDirectory()) {
        filePath = join(filePath, 'index.html');
      } else if (!existsSync(filePath) && existsSync(filePath + '.html')) {
        filePath = filePath + '.html';
      }
      if (!existsSync(filePath)) {
        res.writeHead(404);
        res.end('Not found');
        return;
      }
      const ext = extname(filePath);
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      createReadStream(filePath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => {
      const addr = server.address();
      resolveServer({ server, url: `http://127.0.0.1:${addr.port}` });
    });
  });
}

const { server, url } = await startStaticServer();
const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

const consoleErrors = [];
const pageErrors = [];

try {
  // 1. Desktop 1440x900 Home
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  page.on('pageerror', (e) => pageErrors.push(String(e)));

  await page.goto(`${url}/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1400);

  const fontInfo = await page.evaluate(() => {
    const h1 = document.querySelector('h1');
    const h1Style = h1 ? getComputedStyle(h1) : null;
    const bodyStyle = getComputedStyle(document.body);
    const loaded = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family}:${f.weight}`);
    return {
      h1Font: h1Style?.fontFamily,
      h1Size: h1Style?.fontSize,
      h1LineHeight: h1Style?.lineHeight,
      bodyFont: bodyStyle.fontFamily,
      loadedFonts: [...new Set(loaded)],
    };
  });
  console.log('Desktop 1440 Font Check:', JSON.stringify(fontInfo));

  await page.screenshot({ path: join(SHOT_DIR, 'home-1440-rest.png') });

  // Click Knock them over -> capture mid-collapse
  await page.getByTestId('hero-knock-btn').click();
  await page.waitForTimeout(2200);
  await page.screenshot({ path: join(SHOT_DIR, 'home-1440-mid.png') });

  // Reset -> wait for staggered reset -> capture restored
  const resetBtn = page.getByRole('button', { name: /Reset|Replay/ });
  if (await resetBtn.isVisible()) {
    await resetBtn.click();
    await page.waitForTimeout(1600);
  }
  await page.screenshot({ path: join(SHOT_DIR, 'home-1440-reset.png') });

  // Scroll to Bento section
  await page.locator('#bento-heading').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(SHOT_DIR, 'home-1440-bento.png') });

  // 2. Desktop 1440x900 Playground
  await page.goto(`${url}/playground/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1400);
  await page.screenshot({ path: join(SHOT_DIR, 'playground-1440.png') });
  await ctx.close();

  // 3. Phone 390x844 Home + Playground
  const mCtx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
  });
  const mPage = await mCtx.newPage();
  mPage.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text()); });
  mPage.on('pageerror', (e) => pageErrors.push(String(e)));

  await mPage.goto(`${url}/`, { waitUntil: 'networkidle' });
  await mPage.evaluate(() => document.fonts.ready);
  await mPage.waitForTimeout(1400);
  const mobileH1 = await mPage.evaluate(() => {
    const h1 = document.querySelector('h1');
    return h1 ? { size: getComputedStyle(h1).fontSize, rect: h1.getBoundingClientRect().toJSON() } : null;
  });
  console.log('Mobile 390 H1:', JSON.stringify(mobileH1));
  await mPage.screenshot({ path: join(SHOT_DIR, 'home-390.png') });

  await mPage.goto(`${url}/playground/`, { waitUntil: 'networkidle' });
  await mPage.evaluate(() => document.fonts.ready);
  await mPage.waitForTimeout(1400);
  await mPage.screenshot({ path: join(SHOT_DIR, 'playground-390.png') });
  await mCtx.close();

  console.log('Console errors:', consoleErrors.length, consoleErrors);
  console.log('Page errors:', pageErrors.length, pageErrors);
} finally {
  await browser.close();
  server.close();
}
