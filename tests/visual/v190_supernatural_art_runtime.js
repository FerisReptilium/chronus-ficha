'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const origin = process.env.CHRONUS_PREVIEW_ORIGIN || 'http://127.0.0.1:4173';
const categories = ['vampire','werewolf','mage','changeling','promethean','geist','mummy','demon','other'];
const expectedArtwork = {
  vampire: 'vampiros.jpeg',
  werewolf: 'lobisomens.jpg',
  mage: 'despertos.webp',
  changeling: 'perdidos.jpeg',
  promethean: 'prometeanos.jpeg',
  geist: 'devoradores-de-pecados.jpeg',
  mummy: 'ressurgidos.avif',
  demon: 'demonios.jpg',
  other: 'outras-naturezas.jpg'
};

(async () => {
  const browser = await chromium.launch({ headless: true });
  try {
    for (const viewport of [{ name: 'desktop', width: 1440, height: 1000 }, { name: 'mobile', width: 390, height: 844 }]) {
      const context = await browser.newContext({ viewport: { width: viewport.width, height: viewport.height } });
      const page = await context.newPage();
      page.setDefaultTimeout(20000);

      // Keep the test independent from Supabase and other external services.
      await page.route('https://cdn.jsdelivr.net/**', route => route.fulfill({
        status: 200,
        contentType: 'application/javascript',
        body: `window.supabase = { createClient: () => ({ auth: {
          onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }),
          getSession: async () => ({ data: { session: null }, error: null })
        } }) };`
      }));

      const failedAssets = [];
      page.on('response', response => {
        if (response.url().includes('/assets/art/naturezas/naturezas/') && !response.ok()) {
          failedAssets.push({ url: response.url(), status: response.status() });
        }
      });

      const response = await page.goto(`${origin}/#/home`, { waitUntil: 'domcontentloaded', timeout: 30000 });
      assert.equal(response?.status(), 200, `${viewport.name}: portal entry point must load`);
      await page.waitForSelector('.v144-nature-card .v144-nature-art', { state: 'attached' });
      await page.waitForFunction(() => document.querySelectorAll('.v144-nature-card .v144-nature-art').length === 9);

      const results = [];
      for (const category of categories) {
        const image = page.locator(`.v144-nature-card[data-nature="${category}"] .v144-nature-art`);
        await image.scrollIntoViewIfNeeded();
        await image.evaluate(async img => {
          if (!img.complete) await new Promise((resolve, reject) => {
            img.addEventListener('load', resolve, { once: true });
            img.addEventListener('error', () => reject(new Error(`Image failed: ${img.src}`)), { once: true });
          });
          if (img.decode) await img.decode();
        });
        const state = await image.evaluate(img => {
          const rect = img.getBoundingClientRect();
          const style = getComputedStyle(img);
          return {
            src: img.currentSrc,
            complete: img.complete,
            naturalWidth: img.naturalWidth,
            naturalHeight: img.naturalHeight,
            width: rect.width,
            height: rect.height,
            display: style.display,
            opacity: Number(style.opacity),
            visibility: style.visibility
          };
        });
        assert.ok(state.src.includes('/assets/art/naturezas/naturezas/'), `${viewport.name}: ${category} must use the uploaded nature artwork: ${state.src}`);
        assert.ok(state.src.endsWith(expectedArtwork[category]), `${viewport.name}: ${category} must use ${expectedArtwork[category]}, got ${state.src}`);
        assert.ok(state.complete && state.naturalWidth > 0 && state.naturalHeight > 0,
          `${viewport.name}: ${category} artwork did not decode: ${JSON.stringify(state)}`);
        assert.ok(state.width > 0 && state.height > 0 && state.display !== 'none' && state.visibility !== 'hidden' && state.opacity > 0,
          `${viewport.name}: ${category} artwork is not visibly rendered: ${JSON.stringify(state)}`);
        results.push({ category, natural: `${state.naturalWidth}x${state.naturalHeight}`, rendered: `${Math.round(state.width)}x${Math.round(state.height)}` });
      }

      assert.deepEqual(failedAssets, [], `${viewport.name}: artwork requests must return successful responses`);
      console.log(`PASS supernatural artwork runtime ${viewport.name}: ${JSON.stringify(results)}`);
      await context.close();
    }
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
