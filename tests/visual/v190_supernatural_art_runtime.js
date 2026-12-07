'use strict';

const assert = require('node:assert/strict');
const { chromium } = require('playwright');

const origin = process.env.CHRONUS_PREVIEW_ORIGIN || 'http://127.0.0.1:4173';
const categories = ['mortal','vampire','werewolf','mage','changeling','promethean','geist','demon','other'];
const scenarioEntries = {
  risen: { artwork: 'ressurgidos.avif', title: 'Ressurgidos' },
  mummy: { artwork: 'mumias.jpg', title: 'Múmia: RPG de Crônicas das Trevas' },
  beast: { artwork: 'beasts.jpeg', title: 'Beast: The Primordial' },
  angel: { artwork: 'anjos.jpg', title: 'Anjos: A Divina Comédia de Trevas' },
  wraith: { artwork: 'aparicoes.jpg', title: 'Aparição: O Limbo' }
};
const expectedArtwork = {
  mortal: 'mortais.jpg',
  vampire: 'vampiros.jpeg',
  werewolf: 'lobisomens.jpg',
  mage: 'despertos.webp',
  changeling: 'perdidos.jpeg',
  promethean: 'prometeanos.jpeg',
  geist: 'devoradores-de-pecados.jpeg',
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
      await page.waitForFunction(() => document.querySelectorAll('.v144-nature-card .v144-nature-art').length === 14);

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


      // Verify every card opens its own field dossier and leads to its matching NPC filter.
      for (const category of categories) {
        const card = page.locator(`.v144-nature-card[data-nature="${category}"]`);
        await card.click();
        const dialog = page.locator('dialog.v144-dossier-dialog');
        await page.waitForFunction(() => {
          const node = document.querySelector('dialog.v144-dossier-dialog');
          return Boolean(node && node.open);
        });
        const dossierState = await dialog.evaluate(node => ({
          title: node.querySelector('#v144-dossier-title')?.textContent,
          sections: [...node.querySelectorAll('.v144-dossier-copy section h3')].map(item => item.textContent),
          npcHref: node.querySelector('.v144-dossier-npcs')?.getAttribute('href'),
          image: node.querySelector('.v144-dossier-image')?.getAttribute('src')
        }));
        assert.ok(dossierState.title && dossierState.sections.length === 3,
          `${viewport.name}: ${category} dossier must show a title and its three editorial sections`);
        assert.deepEqual(dossierState.sections, ['O que são', 'O olhar de um Desperto', 'Notas de cautela'],
          `${viewport.name}: ${category} dossier section order must remain consistent`);
        assert.equal(dossierState.npcHref, `#/npcs?nature=${category}`,
          `${viewport.name}: ${category} dossier must link to its matching NPC filter`);
        assert.ok(dossierState.image?.endsWith(expectedArtwork[category]),
          `${viewport.name}: ${category} dossier must reuse its card artwork`);
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => !document.querySelector('dialog.v144-dossier-dialog')?.open);
      }

      // Scenario cards share the same field-dossier modal and retain a link to the full scenario dossier.
      for (const [nature, entry] of Object.entries(scenarioEntries)) {
        const card = page.locator(`.v144-nature-card[data-nature="${nature}"]`);
        const image = card.locator('.v144-nature-art');
        await image.scrollIntoViewIfNeeded();
        await image.evaluate(async img => {
          if (!img.complete) await new Promise((resolve, reject) => {
            img.addEventListener('load', resolve, { once: true });
            img.addEventListener('error', () => reject(new Error(`Image failed: ${img.src}`)), { once: true });
          });
          if (img.decode) await img.decode();
        });
        const src = await image.evaluate(img => img.currentSrc);
        assert.ok(src.endsWith(entry.artwork), `${viewport.name}: ${nature} must use ${entry.artwork}, got ${src}`);
        await card.click();
        const dialog = page.locator('dialog.v144-dossier-dialog');
        await page.waitForFunction(() => {
          const node = document.querySelector('dialog.v144-dossier-dialog');
          return Boolean(node && node.open);
        });
        const dossierState = await dialog.evaluate(node => ({
          title: node.querySelector('#v144-dossier-title')?.textContent,
          sections: [...node.querySelectorAll('.v144-dossier-copy section h3')].map(item => item.textContent),
          npcHref: node.querySelector('.v144-dossier-npcs')?.getAttribute('href'),
          fullHref: node.querySelector('.v144-dossier-full')?.getAttribute('href'),
          fullHidden: node.querySelector('.v144-dossier-full')?.hidden,
          image: node.querySelector('.v144-dossier-image')?.getAttribute('src')
        }));
        assert.equal(dossierState.title, entry.title,
          `${viewport.name}: ${nature} must open its own field dossier`);
        assert.deepEqual(dossierState.sections, ['O que são', 'O olhar de um Desperto', 'Notas de cautela'],
          `${viewport.name}: ${nature} dossier section order must remain consistent`);
        assert.equal(dossierState.npcHref, `#/npcs?nature=${nature}`,
          `${viewport.name}: ${nature} dossier must link to its matching NPC filter`);
        const expectedEntry = nature === 'angel' ? 'angels' : nature;
        assert.equal(dossierState.fullHref, `#/scenario?entry=${expectedEntry}`,
          `${viewport.name}: ${nature} must retain its full scenario dossier link`);
        assert.equal(dossierState.fullHidden, false,
          `${viewport.name}: ${nature} full scenario dossier link must be visible`);
        assert.ok(dossierState.image?.endsWith(entry.artwork),
          `${viewport.name}: ${nature} dossier must reuse its card artwork`);
        await page.keyboard.press('Escape');
        await page.waitForFunction(() => !document.querySelector('dialog.v144-dossier-dialog')?.open);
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
