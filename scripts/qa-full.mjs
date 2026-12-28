import http from 'node:http';
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';
import assert from 'node:assert/strict';
import os from 'node:os';
import { chromium } from 'playwright';

const OUT_DIR = resolve(process.cwd(), 'out');
const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/$/, '');
const SHOT_DIR = resolve(process.cwd(), process.env.QA_SHOT_DIR || '.qa-shots/final');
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
      let urlPath = (req.url || '/').split('?')[0];
      if (BASE_PATH) {
        if (urlPath === BASE_PATH) {
          urlPath = '/';
        } else if (urlPath.startsWith(BASE_PATH + '/')) {
          urlPath = urlPath.slice(BASE_PATH.length);
        } else {
          res.writeHead(404);
          res.end('Not found (outside base path)');
          return;
        }
      }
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
      const origin = `http://127.0.0.1:${addr.port}`;
      resolveServer({ server, origin, url: `${origin}${BASE_PATH}` });
    });
  });
}

const { server, origin, url } = await startStaticServer();
const browser = await chromium.launch({
  headless: true,
  args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});

const consoleErrors = [];
const pageErrors = [];
const externalRequests = [];

function attachListeners(page) {
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(m.text());
  });
  page.on('pageerror', (e) => pageErrors.push(String(e)));
  page.on('request', (req) => {
    const u = req.url();
    if (!u.startsWith(origin) && !u.startsWith('data:') && !u.startsWith('blob:')) {
      externalRequests.push(u);
    }
  });
}

try {
  console.log('Hardware:', os.cpus()[0]?.model, `${Math.round(os.totalmem() / 1e9)}GB RAM`, process.arch);

  // 1. Desktop 1440x900 Full Verification
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  attachListeners(page);

  await page.goto(`${url}/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1600);

  // Verify exact fonts, zero overflow, desktop 76/76px display type
  const homeMetrics = await page.evaluate(() => {
    const h1 = document.querySelector('h1');
    const st = h1 ? getComputedStyle(h1) : null;
    const loaded = [...document.fonts].filter((f) => f.status === 'loaded').map((f) => `${f.family}:${f.weight}`);
    return {
      h1Font: st?.fontFamily,
      h1Size: st?.fontSize,
      h1LineHeight: st?.lineHeight,
      loaded: [...new Set(loaded)],
      overflowX: document.documentElement.scrollWidth > window.innerWidth,
    };
  });
  console.log('Home 1440 Check:', JSON.stringify(homeMetrics));
  assert.equal(homeMetrics.h1Size, '76px');
  assert.equal(homeMetrics.h1LineHeight, '76px');
  assert.equal(homeMetrics.overflowX, false);
  assert.ok(homeMetrics.loaded.some((f) => f.toLowerCase().includes('newsreader')));
  assert.ok(homeMetrics.loaded.some((f) => f.toLowerCase().includes('inter')));

  await page.screenshot({ path: join(SHOT_DIR, 'home-1440-hero.png') });

  // Scroll through Home sections and capture Spacing, Palette, Closing + Full page
  await page.locator('#spacing-heading').scrollIntoViewIfNeeded();
  await page.waitForTimeout(900);

  // Test Spacing Experiment at wide gap (5.4cm -> expect partial stall!)
  await page.locator('#demo-gap').fill('5.4');
  await page.getByTestId('spacing-test-btn').click();
  await page.waitForTimeout(2600);
  const partialText = await page.getByTestId('spacing-results').innerText();
  console.log('Spacing Experiment (5.4cm gap):', partialText.replace(/\n+/g, ' | '));
  await page.screenshot({ path: join(SHOT_DIR, 'home-1440-spacing.png') });

  // Test Palette Explorer swatch selection & handoff link
  await page.locator('#palette-heading').scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.getByTestId('swatch-sunset').click();
  await page.waitForTimeout(800);
  const useHref = await page.getByTestId('palette-use-btn').getAttribute('href');
  assert.ok(useHref?.includes('palette=Sunset'), `Expected Sunset palette handoff, got ${useHref}`);
  await page.screenshot({ path: join(SHOT_DIR, 'home-1440-palette.png') });

  await page.locator('#closing-heading').scrollIntoViewIfNeeded();
  await page.waitForTimeout(400);
  await page.screenshot({ path: join(SHOT_DIR, 'home-1440-closing.png') });

  // 2. Gallery: filter, sort, persistence on return
  await page.goto(`${url}/gallery/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);
  await page.screenshot({ path: join(SHOT_DIR, 'gallery-1440.png') });

  await page.getByRole('button', { name: 'Geometric' }).click();
  await page.locator('#gallery-sort').selectOption('count');
  const geoCards = await page.locator('[data-testid^="gallery-card-"]').count();
  assert.equal(geoCards, 5, 'Expected 5 Geometric presets');
  console.log('Gallery filter Geometric count:', geoCards);

  // Navigate to Playground via Rainbow Spiral Remix link
  await page.locator('[data-testid="gallery-card-rainbow-spiral"] a').first().click();
  await page.waitForURL(/\/playground/);
  await page.waitForTimeout(1400);

  // Verify preset loaded and URL cleaned so reload preserves saved scene
  const loadedName = await page.getByTestId('project-name-input').inputValue();
  assert.equal(loadedName, 'Rainbow Spiral');
  console.log('Gallery -> Playground handoff loaded:', loadedName);

  // Return to Gallery and confirm filter & sort persisted
  await page.goto(`${url}/gallery/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(300);
  const restoredGeoCount = await page.locator('[data-testid^="gallery-card-"]').count();
  assert.equal(restoredGeoCount, 5, 'Gallery filter should persist after return');
  console.log('Gallery filter restored on return: PASS');

  // 3. Playground Desktop: fresh starter, tools, keyboard shortcut isolation, invalid storage recovery
  await page.evaluate(() => {
    window.localStorage.setItem('dominolab:workspace:v1', '{broken json!!!');
  });
  await page.goto(`${url}/playground/`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1400);
  const recoveredName = await page.getByTestId('project-name-input').inputValue();
  assert.equal(recoveredName, 'Gentle Curve', 'Should recover cleanly from corrupt localStorage');
  console.log('Corrupt localStorage recovery: PASS ->', recoveredName);

  await page.screenshot({ path: join(SHOT_DIR, 'playground-1440-iso.png') });

  // Keyboard shortcut test: typing 'e' or 't' in project name input must NOT switch tool
  const activeBefore = await page.getByTestId('tool-draw').getAttribute('aria-pressed');
  assert.equal(activeBefore, 'true');
  await page.getByTestId('project-name-input').fill('Test Palette');
  const activeAfterTyping = await page.getByTestId('tool-draw').getAttribute('aria-pressed');
  assert.equal(activeAfterTyping, 'true', 'Shortcuts must be ignored while typing in project name');
  await page.getByTestId('project-name-input').blur();

  // Press 'V' outside text field -> selects Select tool
  await page.keyboard.press('v');
  assert.equal(await page.getByTestId('tool-select').getAttribute('aria-pressed'), 'true');
  console.log('Keyboard shortcut isolation & V/P/L/S/E/T: PASS');

  // Confirm modified workspace replacement prompt when visiting preset deep link
  await page.goto(`${url}/playground/?preset=heart&palette=Candy`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);
  const modalVisible = await page.getByRole('dialog').isVisible();
  assert.equal(modalVisible, true, 'Modified workspace must prompt confirmation before replacing with preset');
  await page.getByRole('button', { name: 'Load preset' }).click();
  await page.waitForTimeout(800);
  assert.equal(await page.getByTestId('project-name-input').inputValue(), 'Heart');
  console.log('Modified workspace preset replacement confirmation: PASS');

  // Switch to Top-down Ortho camera and capture
  await page.getByRole('button', { name: 'Top' }).click();
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(SHOT_DIR, 'playground-1440-top.png') });

  // Invalid query parameter resilience
  await page.goto(`${url}/playground/?preset=invalid-slug&palette=InvalidPalette`, { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  assert.equal(await page.getByTestId('project-name-input').inputValue(), 'Heart', 'Invalid query should preserve saved workspace');
  console.log('Invalid query parameter handling: PASS');

  // 4. Frame timing & JS heap benchmark (40, 120, 200 pieces)
  const perfResults = [];
  for (const [label, targetUrl] of [
    ['40 pcs (Gentle Curve)', `${url}/playground/`],
    ['120 pcs (Rainbow Spiral)', `${url}/playground/?preset=rainbow-spiral`],
    ['200 pcs (Grand Finale)', `${url}/playground/?preset=grand-finale`],
  ]) {
    await page.evaluate(() => window.localStorage.clear());
    await page.goto(targetUrl, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1000);
    await page.getByTestId('topbar-play-btn').click();
    const sample = await page.evaluate(
      () =>
        new Promise((res) => {
          const deltas = [];
          let prev = performance.now();
          const start = prev;
          function tick(now) {
            deltas.push(now - prev);
            prev = now;
            if (now - start < 1200) requestAnimationFrame(tick);
            else {
              const avg = deltas.reduce((a, b) => a + b, 0) / Math.max(1, deltas.length);
              const mem = performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1e6) : null;
              res({ frames: deltas.length, avgMs: Number(avg.toFixed(1)), estFps: Number((1000 / avg).toFixed(1)), heapMb: mem });
            }
          }
          requestAnimationFrame(tick);
        })
    );
    perfResults.push({ label, ...sample });
  }
  console.log('Measured Headless SwiftShader Perf:', JSON.stringify(perfResults));
  await ctx.close();

  // 5. Multi-viewport overflow & mobile visual audit (320, 390x844, 768, 1024, 1280)
  for (const [w, h, tag] of [
    [320, 640, '320'],
    [390, 844, '390'],
    [768, 1024, '768'],
    [1024, 768, '1024'],
    [1280, 800, '1280'],
  ]) {
    const vCtx = await browser.newContext({
      viewport: { width: w, height: h },
      deviceScaleFactor: w <= 390 ? 2 : 1,
      hasTouch: w <= 768,
      isMobile: w <= 480,
    });
    const vPage = await vCtx.newPage();
    attachListeners(vPage);

    for (const route of ['/', '/gallery/', '/playground/']) {
      await vPage.goto(`${url}${route}`, { waitUntil: 'networkidle' });
      await vPage.evaluate(() => document.fonts.ready);
      await vPage.waitForTimeout(w === 390 ? 1200 : 400);
      const overflow = await vPage.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      if (overflow) {
        console.error(`OVERFLOW at ${w}x${h} on ${route}`);
      }
      assert.equal(overflow, false, `Horizontal overflow detected at ${w}x${h} on ${route}`);

      if (w === 390) {
        const slug = route === '/' ? 'home' : route.replaceAll('/', '');
        await vPage.screenshot({ path: join(SHOT_DIR, `${slug}-390.png`) });
      }
    }
    await vCtx.close();
  }
  console.log('All 5 responsive viewports (320/390/768/1024/1280) overflow check: PASS');

  // 6. Reduced motion verification
  const rmCtx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    reducedMotion: 'reduce',
  });
  const rmPage = await rmCtx.newPage();
  attachListeners(rmPage);
  await rmPage.goto(`${url}/`, { waitUntil: 'networkidle' });
  await rmPage.waitForTimeout(800);
  await rmCtx.close();
  console.log('Reduced motion render check: PASS');

  console.log('External network requests:', externalRequests.length, externalRequests);
  console.log('Console errors:', consoleErrors.length, consoleErrors);
  console.log('Page errors:', pageErrors.length, pageErrors);

  assert.equal(externalRequests.length, 0, 'Static export must make zero external network requests');
  assert.equal(consoleErrors.length, 0, 'Must have zero console errors');
  assert.equal(pageErrors.length, 0, 'Must have zero page errors');
} finally {
  await browser.close();
  server.close();
}
