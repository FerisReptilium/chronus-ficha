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
    await page.goto('http://127.0.0.1:4173/tests/fixtures/dice_arcane_preview.html', {
      waitUntil: 'networkidle',
      timeout: 60000
    });
    await page.waitForFunction(() =>
      document.querySelector('#chronus-dice-stage')?.classList.contains('is-arcane-3d'), null, { timeout: 30000 });
    await page.waitForTimeout(3100);

    const state = await page.evaluate(() => ({
      canvas: Boolean(document.querySelector('#chronus-dice-stage canvas')),
      active: document.querySelector('#chronus-dice-stage').classList.contains('is-active'),
      input: JSON.parse(window.__officialVisualInput)
    }));
    assert.ok(state.canvas, 'Arcane renderer must mount a WebGL canvas');
    assert.ok(state.active, 'dice animation must remain active through the reveal');
    assert.deepEqual(state.input.map(die => [die.sides, die.value]), [[4,4],[6,6],[8,8],[10,10],[12,12]],
      'visual test must retain the five predetermined values');

    await fs.promises.mkdir(path.join(root, 'artifacts/dice-arcane-integration'), { recursive: true });
    await page.screenshot({ path: path.join(root, 'artifacts/dice-arcane-integration/desktop.png') });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.evaluate(() => {
      const dice = JSON.parse(window.__officialVisualInput);
      window.dispatchEvent(new CustomEvent('chronus:dice-result', { detail: { dice } }));
    });
    await page.waitForTimeout(3100);
    await page.screenshot({ path: path.join(root, 'artifacts/dice-arcane-integration/mobile.png') });
    // Confirma que a cena permanece ativa durante a leitura e se encerra após o fade completo.
    await page.waitForTimeout(8500);
    const finalStage = await page.evaluate(() => ({
      active: document.querySelector('#chronus-dice-stage').classList.contains('is-active'),
      canvas: Boolean(document.querySelector('#chronus-dice-stage canvas')),
      baseRing: document.querySelector('#chronus-dice-stage').dataset.arcaneBaseRing,
      canvasVisibility: document.querySelector('#chronus-dice-stage canvas')?.style.visibility
    }));
    assert.equal(finalStage.active, false, 'dice and arcane effects must leave the stage after the 7s reading window and fade');
    assert.equal(finalStage.baseRing, 'hidden', 'the persistent golden base ring must also disappear after the fade');
    assert.ok(finalStage.canvas, 'renderer canvas remains mounted for the next roll');
    assert.equal(finalStage.canvasVisibility, 'hidden', 'the WebGL canvas must be hidden after cleanup so no stale yellow line can remain');
    assert.deepEqual(errors, [], 'Arcane dice integration must not emit browser errors');
    console.log('PASS CHRONUS Arcane 3D integration desktop/mobile:', JSON.stringify({
      canvas: state.canvas, dice: state.input.length
    }));
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
