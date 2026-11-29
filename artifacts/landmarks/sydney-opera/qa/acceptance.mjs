import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const require = createRequire('file:///C:/Users/qsr/.codex/tmp/landmark-qa/');
const { chromium } = require('playwright-core');

const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:3000/';
const outDir = path.resolve(
  'C:/Users/qsr/night-web/artifacts/landmarks/sydney-opera/evidence',
);
const shotDir = path.resolve(
  'C:/Users/qsr/night-web/artifacts/landmarks/sydney-opera/screenshots/acceptance',
);
await mkdir(outDir, { recursive: true });
await mkdir(shotDir, { recursive: true });

const browser = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
  args: [
    '--use-angle=d3d11',
    '--ignore-gpu-blocklist',
    '--enable-webgl',
    '--disable-background-timer-throttling',
    '--disable-renderer-backgrounding',
  ],
});

const context = await browser.newContext({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  reducedMotion: 'no-preference',
});

await context.addInitScript(() => {
  const state = {
    calls: 0,
    triangles: 0,
    frameCount: 0,
    lastFrame: { calls: 0, triangles: 0 },
    frames: [],
  };
  Object.defineProperty(window, '__glPerf', { value: state });
  const counted = (mode, count, instances = 1) => {
    let triangles = 0;
    if (mode === 0x0004) triangles = count / 3;
    if (mode === 0x0005 || mode === 0x0006) triangles = Math.max(0, count - 2);
    state.calls += 1;
    state.triangles += Math.max(0, triangles) * instances;
  };
  const wrap = (prototype, name, countFrom) => {
    if (!prototype || !prototype[name]) return;
    const original = prototype[name];
    prototype[name] = function wrapped(...args) {
      countFrom(...args);
      return original.apply(this, args);
    };
  };
  for (const prototype of [
    window.WebGLRenderingContext?.prototype,
    window.WebGL2RenderingContext?.prototype,
  ]) {
    if (!prototype) continue;
    wrap(prototype, 'drawArrays', (mode, _first, count) =>
      counted(mode, count),
    );
    wrap(prototype, 'drawElements', (mode, count) => counted(mode, count));
    wrap(prototype, 'drawArraysInstanced', (mode, _first, count, instances) =>
      counted(mode, count, instances),
    );
    wrap(
      prototype,
      'drawElementsInstanced',
      (mode, count, _type, _offset, instances) =>
        counted(mode, count, instances),
    );
  }
  const sample = () => {
    state.frameCount += 1;
    state.lastFrame = { calls: state.calls, triangles: state.triangles };
    if (state.calls > 0) {
      state.frames.push({
        at: performance.now(),
        calls: state.calls,
        triangles: state.triangles,
      });
      if (state.frames.length > 240) state.frames.shift();
    }
    state.calls = 0;
    state.triangles = 0;
    requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
});

const page = await context.newPage();
const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];
const badResponses = [];
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});
page.on('pageerror', (error) => pageErrors.push(error.message));
page.on('requestfailed', (request) => {
  failedRequests.push({
    url: request.url(),
    failure: request.failure()?.errorText ?? 'unknown',
  });
});
page.on('response', (response) => {
  if (response.status() >= 400) {
    badResponses.push({ status: response.status(), url: response.url() });
  }
});

const wait = (ms) => page.waitForTimeout(ms);
const canvas = page.locator('[data-testid="landmarks-3d-canvas"]');
const shot = (name) =>
  page.screenshot({
    path: path.join(shotDir, name),
    animations: 'disabled',
  });
const canvasHash = async () =>
  createHash('sha256')
    .update(await canvas.screenshot({ animations: 'disabled' }))
    .digest('hex');
const measureFrames = (count = 150) =>
  page.evaluate(
    (frames) =>
      new Promise((resolve) => {
        const intervals = [];
        let previous = performance.now();
        const tick = (now) => {
          intervals.push(now - previous);
          previous = now;
          if (intervals.length >= frames) {
            const total = intervals.reduce((sum, value) => sum + value, 0);
            resolve({
              frames,
              fps: (frames * 1000) / total,
              averageFrameMs: total / frames,
              p95FrameMs: [...intervals].sort((a, b) => a - b)[
                Math.floor(frames * 0.95)
              ],
              longFrames: intervals.filter((value) => value > 32).length,
            });
            return;
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
    count,
  );

await page.goto(`${baseUrl}#landmarks`, { waitUntil: 'networkidle' });
await page.waitForSelector('[data-testid="landmarks-3d-canvas"]');
await page.evaluate(() => {
  if (window.__glPerf) {
    window.__glPerf.lastFrame = { calls: 0, triangles: 0 };
    window.__glPerf.frames.length = 0;
  }
});
await page.locator('[data-landmark-id="sydney-opera"]').click();
const selectionStarted = await page.evaluate(() => performance.now());
await page.waitForSelector(
  '[data-testid="landmarks-3d-canvas"][data-mode="building:sydney-opera"]',
);
await page.evaluate(
  () =>
    new Promise((resolve) => {
      requestAnimationFrame(() => requestAnimationFrame(resolve));
    }),
);
const loadMs =
  (await page.evaluate(() => performance.now())) - selectionStarted;
await wait(900);

const closeDossier = page.getByRole('button', { name: '收起介绍' });
if (await closeDossier.isVisible().catch(() => false)) {
  await closeDossier.click();
  await wait(300);
}

const orbitBeforeHash = await canvasHash();
const bounds = await canvas.boundingBox();
if (bounds) {
  await page.mouse.move(bounds.x + 580, bounds.y + 420);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 680, bounds.y + 440, { steps: 8 });
  await page.mouse.up();
  await wait(400);
}
const orbitAfterHash = await canvasHash();

await page.getByRole('button', { name: '建筑白模' }).click();
await wait(350);
await shot('01-maquette.png');
await page.getByRole('button', { name: '线框结构' }).click();
await wait(350);
await shot('02-wireframe.png');
await page.getByRole('button', { name: '实体材质' }).click();
await page.getByRole('button', { name: '黄昏' }).click();
await wait(500);
await shot('03-golden.png');
await page.getByRole('button', { name: '夜色' }).click();
await wait(500);
await shot('04-night.png');
await page.getByRole('button', { name: '日照' }).click();
await page.getByRole('button', { name: '全景' }).click();
await wait(350);

const range = page.locator('input[aria-label="建筑结构拆解程度"]');
await range.evaluate((element) => {
  element.value = '100';
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
});
await wait(650);
await shot('05-exploded.png');
await range.evaluate((element) => {
  element.value = '0';
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
});
await wait(500);

const staticFrames = await measureFrames();
const rotateButton = page.getByRole('button', { name: '旋转模型' });
if (await rotateButton.isVisible().catch(() => false)) {
  await rotateButton.click();
  await wait(300);
}
const rotatingFrames = await measureFrames();

const glReport = await page.evaluate(() => {
  const canvasEl = document.querySelector(
    '[data-testid="landmarks-3d-canvas"] canvas',
  );
  const gl =
    canvasEl instanceof HTMLCanvasElement
      ? canvasEl.getContext('webgl2') || canvasEl.getContext('webgl')
      : null;
  const debugInfo = gl?.getExtension('WEBGL_debug_renderer_info');
  const resources = performance
    .getEntriesByType('resource')
    .map((entry) => ({
      name: entry.name,
      type: entry.initiatorType,
      transferSize: entry.transferSize,
      encodedBodySize: entry.encodedBodySize,
      decodedBodySize: entry.decodedBodySize,
    }));
  const byType = resources.reduce((acc, entry) => {
    const key = entry.type || 'other';
    acc[key] ??= { count: 0, transferBytes: 0 };
    acc[key].count += 1;
    acc[key].transferBytes += entry.transferSize || 0;
    return acc;
  }, {});
  const frameSamples = window.__glPerf?.frames ?? [];
  const peakFrame = frameSamples.reduce(
    (best, frame) =>
      !best || frame.triangles > best.triangles ? frame : best,
    null,
  );
  return {
    viewport: { width: innerWidth, height: innerHeight, dpr: devicePixelRatio },
    canvas: canvasEl
      ? {
          width: canvasEl.width,
          height: canvasEl.height,
          clientWidth: canvasEl.clientWidth,
          clientHeight: canvasEl.clientHeight,
        }
      : null,
    renderer: gl
      ? debugInfo
        ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
        : gl.getParameter(gl.RENDERER)
      : null,
    lastFrame: window.__glPerf?.lastFrame ?? null,
    peakFrame,
    resourceTotals: {
      count: resources.length,
      transferBytes: resources.reduce(
        (sum, entry) => sum + (entry.transferSize || 0),
        0,
      ),
      encodedBytes: resources.reduce(
        (sum, entry) => sum + (entry.encodedBodySize || 0),
        0,
      ),
      byType,
    },
    navigation: performance.getEntriesByType('navigation')[0],
  };
});

await page.keyboard.press('Escape');
await wait(300);
const returnedToGlobe = (await canvas.getAttribute('data-mode')) === 'globe';
const focusTag = await page.evaluate(
  () => document.activeElement?.tagName ?? null,
);

// Exercise a fast switch and a repeat visit without reloading.
await page.locator('[data-landmark-id="eiffel"]').click();
await page.waitForSelector(
  '[data-testid="landmarks-3d-canvas"][data-mode="building:eiffel"]',
);
await page.keyboard.press('Escape');
await wait(250);
await page.locator('[data-landmark-id="sydney-opera"]').click();
await page.waitForSelector(
  '[data-testid="landmarks-3d-canvas"][data-mode="building:sydney-opera"]',
);
await wait(450);
const repeatedVisitFrame = await page.evaluate(
  () => window.__glPerf?.lastFrame ?? null,
);

// Narrow-screen acceptance: no horizontal overflow and no canvas errors.
const mobile = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  reducedMotion: 'reduce',
  isMobile: true,
  hasTouch: true,
});
const mobileConsoleErrors = [];
const mobilePageErrors = [];
mobile.on('console', (message) => {
  if (message.type() === 'error') mobileConsoleErrors.push(message.text());
});
mobile.on('pageerror', (error) => mobilePageErrors.push(error.message));
await mobile.goto(`${baseUrl}#landmarks`, { waitUntil: 'networkidle' });
await mobile.waitForSelector('[data-testid="landmarks-3d-canvas"]');
await mobile.locator('[data-landmark-id="sydney-opera"]').click();
await mobile.waitForSelector(
  '[data-testid="landmarks-3d-canvas"][data-mode="building:sydney-opera"]',
);
await mobile.waitForTimeout(800);
const mobileOverflow = await mobile.evaluate(() => ({
  scrollWidth: document.documentElement.scrollWidth,
  innerWidth,
  bodyScrollWidth: document.body.scrollWidth,
}));
await mobile.screenshot({
  path: path.join(shotDir, '06-mobile-390.png'),
  fullPage: true,
  animations: 'disabled',
});

const narrow = await browser.newPage({
  viewport: { width: 320, height: 700 },
  deviceScaleFactor: 1,
  reducedMotion: 'reduce',
  isMobile: true,
  hasTouch: true,
});
await narrow.goto(`${baseUrl}#landmarks`, { waitUntil: 'networkidle' });
await narrow.waitForSelector('[data-landmark-id="sydney-opera"]');
await narrow.locator('[data-landmark-id="sydney-opera"]').click();
await narrow.waitForSelector(
  '[data-testid="landmarks-3d-canvas"][data-mode="building:sydney-opera"]',
);
await narrow.waitForTimeout(500);
const narrowOverflow = await narrow.evaluate(() => ({
  scrollWidth: document.documentElement.scrollWidth,
  innerWidth,
  bodyScrollWidth: document.body.scrollWidth,
}));

const report = {
  generatedAt: new Date().toISOString(),
  baseUrl,
  selectionLoadMs: Math.round(loadMs),
  orbitChangedCanvas: orbitBeforeHash !== orbitAfterHash,
  orbitHashes: { before: orbitBeforeHash, after: orbitAfterHash },
  frames: { static: staticFrames, rotating: rotatingFrames },
  renderer: glReport,
  repeatedVisitFrame,
  returnedToGlobe,
  focusAfterEscape: focusTag,
  overflow: { mobile390: mobileOverflow, mobile320: narrowOverflow },
  consoleErrors,
  pageErrors,
  failedRequests,
  badResponses,
  mobileConsoleErrors,
  mobilePageErrors,
};

await writeFile(
  path.join(outDir, 'acceptance.json'),
  `${JSON.stringify(report, null, 2)}\n`,
  'utf8',
);
console.log(JSON.stringify(report, null, 2));

await browser.close();
