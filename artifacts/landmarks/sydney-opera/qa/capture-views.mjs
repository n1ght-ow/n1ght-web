import { createRequire } from 'node:module';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const require = createRequire('file:///C:/Users/qsr/.codex/tmp/landmark-qa/');
const { chromium } = require('playwright-core');

const phase = process.argv[2] ?? 'before';
const baseUrl = process.env.QA_BASE_URL ?? 'http://127.0.0.1:3000/';
const outDir = path.resolve(
  `C:/Users/qsr/night-web/artifacts/landmarks/sydney-opera/screenshots/${phase}`,
);
await mkdir(outDir, { recursive: true });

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

const page = await browser.newPage({
  viewport: { width: 1440, height: 900 },
  deviceScaleFactor: 1,
  reducedMotion: 'reduce',
});

const consoleErrors = [];
const pageErrors = [];
const failedRequests = [];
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

const snap = async (name, element) => {
  const target = element ?? page;
  await target.screenshot({
    path: path.join(outDir, name),
    animations: 'disabled',
  });
};

const wait = (ms) => page.waitForTimeout(ms);

await page.goto(`${baseUrl}#landmarks`, {
  waitUntil: 'networkidle',
});
await page.waitForSelector('[data-testid="landmarks-3d-canvas"]', {
  state: 'visible',
});
await page.locator('[data-landmark-id="sydney-opera"]').click();
await page.waitForSelector(
  '[data-testid="landmarks-3d-canvas"][data-mode="building:sydney-opera"]',
);
await wait(1400);
await snap('00-page-default-dossier.png');

const closeDossier = page.getByRole('button', { name: '收起介绍' });
if (await closeDossier.isVisible().catch(() => false)) {
  await closeDossier.click();
  await wait(500);
}

const canvas = page.locator('[data-testid="landmarks-3d-canvas"]');
await snap('01-overview.png', canvas);

await page.getByRole('button', { name: '仰视' }).click();
await wait(900);
await snap('02-low.png', canvas);

await page.getByRole('button', { name: '俯视' }).click();
await wait(900);
await snap('03-top.png', canvas);

await page.getByRole('button', { name: '全景' }).click();
await wait(900);
for (let i = 0; i < 10; i += 1) {
  await page.keyboard.press('ArrowLeft');
}
await wait(500);
await snap('04-side-90deg.png', canvas);

for (let i = 0; i < 10; i += 1) {
  await page.keyboard.press('ArrowLeft');
}
await wait(500);
await snap('05-back-180deg.png', canvas);

await page.getByRole('button', { name: '全景' }).click();
await wait(900);
const canvasBox = await canvas.boundingBox();
if (canvasBox) {
  await page.mouse.move(
    canvasBox.x + canvasBox.width * 0.62,
    canvasBox.y + canvasBox.height * 0.48,
  );
  await page.mouse.wheel(0, -1800);
  await wait(700);
}
await snap('06-closeup.png', canvas);

const hotspotNames = [
  '十四片球面帆壳',
  '北向青铜玻璃幕墙',
  '120 毫米方砖与人字纹',
  '棕红花岗岩台基与大台阶',
  '壳下预制肋与支座',
  'Bennelong 小壳组',
];
for (const [index, label] of hotspotNames.entries()) {
  const hotspot = page.locator(`[aria-label="查看结构细节：${label}"]`);
  if (await hotspot.count()) {
    await hotspot.evaluate((element) => element.click());
    await wait(650);
    const prefix = String(7 + index).padStart(2, '0');
    await snap(`${prefix}-hotspot-${index + 1}.png`, canvas);
  }
}

await page.getByRole('button', { name: '全景' }).click();
await wait(650);
for (let i = 0; i < 3; i += 1) {
  await page.keyboard.press('ArrowRight');
}
await wait(450);
await snap('13-front-elevation.png', canvas);

const fps = await page.evaluate(
  () =>
    new Promise((resolve) => {
      const samples = [];
      let previous = performance.now();
      const tick = (now) => {
        samples.push(now - previous);
        previous = now;
        if (samples.length >= 120) {
          const elapsed = samples.reduce((sum, value) => sum + value, 0);
          resolve({
            frames: samples.length,
            elapsedMs: elapsed,
            averageFrameMs: elapsed / samples.length,
            fps: (samples.length * 1000) / elapsed,
            longFrames: samples.filter((value) => value > 32).length,
          });
          return;
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }),
);

const rendererInfo = await page.evaluate(() => {
  const canvasEl = document.querySelector(
    '[data-testid="landmarks-3d-canvas"] canvas',
  );
  if (!(canvasEl instanceof HTMLCanvasElement)) return null;
  const gl =
    canvasEl.getContext('webgl2') || canvasEl.getContext('webgl');
  if (!gl) return null;
  const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
  return {
    viewport: {
      width: window.innerWidth,
      height: window.innerHeight,
      dpr: window.devicePixelRatio,
    },
    canvas: {
      width: canvasEl.width,
      height: canvasEl.height,
      clientWidth: canvasEl.clientWidth,
      clientHeight: canvasEl.clientHeight,
    },
    renderer: debugInfo
      ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER),
    vendor: debugInfo
      ? gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL)
      : gl.getParameter(gl.VENDOR),
  };
});

console.log(
  JSON.stringify(
    { consoleErrors, pageErrors, failedRequests, fps, rendererInfo },
    null,
    2,
  ),
);

await browser.close();
