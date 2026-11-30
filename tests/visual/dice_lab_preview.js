'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright');

(async () => {
  const root = path.resolve(__dirname, '../..');
  const browser = await chromium.launch({
    headless: true,
    args: ['--enable-webgl', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader']
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1366, height: 900 }, deviceScaleFactor: 1 });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('http://127.0.0.1:4173/dice-lab/index.html', { waitUntil: 'networkidle', timeout: 60000 });
    await page.waitForSelector('#scene canvas', { timeout: 30000 });

    await fs.promises.mkdir(path.join(root, 'artifacts/dice-lab'), { recursive: true });

    for (const [kind, value] of [['d4', '4'], ['d6', '6'], ['d8', '8'], ['d10', '10'], ['d12', '12']]) {
      await page.selectOption('#die-type', kind);
      const optionCount = await page.locator('#chosen option').count();
      assert.equal(optionCount, Number(kind.slice(1)), kind + ' must offer one selectable value per face');
      await page.selectOption('#chosen', value);
      await page.click('#roll');
      await page.waitForFunction(expected => document.querySelector('#value').textContent === expected, value, { timeout: 10000 });
      assert.match(await page.locator('#status').textContent(), new RegExp('face ' + value + ' foi revelada'));
      await page.screenshot({ path: path.join(root, `artifacts/dice-lab/${kind}.png`), fullPage: true });
    }

    await page.screenshot({ path: path.join(root, 'artifacts/dice-lab/desktop.png'), fullPage: true });

    await page.setViewportSize({ width: 390, height: 844 });
    const mobile = await page.evaluate(() => ({
      bodyWidth: document.body.scrollWidth,
      viewportWidth: document.documentElement.clientWidth,
      canvasWidth: document.querySelector('#scene canvas').getBoundingClientRect().width,
      canvasHeight: document.querySelector('#scene canvas').getBoundingClientRect().height
    }));
    assert.ok(mobile.bodyWidth <= mobile.viewportWidth, 'Dice lab must not overflow horizontally on mobile');
    assert.ok(mobile.canvasWidth > 0 && mobile.canvasHeight > 0, '3D canvas must remain visible on mobile');
    await page.screenshot({ path: path.join(root, 'artifacts/dice-lab/mobile.png'), fullPage: true });
    assert.deepEqual(errors, [], 'Dice lab must not emit browser page errors');
    console.log('PASS CHRONUS dice lab D4/D6/D8/D10/D12 desktop/mobile:', JSON.stringify(mobile));
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
