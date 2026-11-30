'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');

const css = fs.readFileSync('css/supernatural-line-cards-v144.css', 'utf8');
const home = fs.readFileSync('js/modules/home_v132.js', 'utf8');
const categories = [
  'vampire', 'werewolf', 'mage', 'changeling', 'promethean',
  'geist', 'mummy', 'demon', 'other'
];

const uploadedArtwork = {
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

for (const category of categories) {
  const legacyAsset = `assets/art/nature-${category}-v190.svg`;
  assert.ok(fs.existsSync(legacyAsset), `Missing preserved original supernatural artwork: ${legacyAsset}`);
  const svg = fs.readFileSync(legacyAsset, 'utf8');
  assert.match(svg, /^<svg\\b/, `${legacyAsset} must remain a standalone SVG image`);
  assert.ok(home.includes(`data-nature="${category}"`), `Home category card missing: ${category}`);
  const uploadedAsset = `assets/art/naturezas/naturezas/${uploadedArtwork[category]}`;
  assert.ok(fs.existsSync(uploadedAsset), `Missing uploaded supernatural artwork: ${uploadedAsset}`);
  assert.ok(home.includes(`src="${uploadedAsset}"`),
    `Category ${category} must render its uploaded artwork as an explicit image element`);
}

assert.match(css, /\.v144-nature-card \.v144-nature-art[\s\S]*?object-fit: cover/,
  'Every supernatural card must render its artwork as a real, cover-sized image element');
assert.match(css, /\.v144-nature-card::after[\s\S]*?linear-gradient/,
  'Contrast overlays must remain above the explicit artwork image');
assert.match(css, /@media \(max-width: 560px\)[\s\S]*?\.v144-nature-card/,
  'Artwork cards must have a mobile layout');
assert.match(css, /prefers-reduced-motion: reduce[\s\S]*?\.v144-nature-card \.v144-nature-art/,
  'Artwork motion must respect reduced-motion preferences');
assert.ok(!css.includes('http://') && !css.includes('https://'),
  'Category artwork must remain locally hosted without third-party hotlinks');

console.log('CHRONUS supernatural category artwork QA: PASS');

assert.ok(css.includes('#view-home .v144-nature-card:focus-visible {') && css.includes('outline: 2px solid #e2c27e;'),
  'Nature cards must expose a visible keyboard focus indicator');
assert.ok(css.includes('@media (max-width: 380px)'),
  'Nature cards must remain readable on narrow mobile screens');
assert.ok(css.includes('@media (forced-colors: active)'),
  'Nature cards must provide a high-contrast mode');

assert.ok(home.includes('<h3>Devoradores de Pecados</h3>'),
  'The Geist category must display its complete Portuguese name');
assert.ok(css.includes('#view-home [data-nature="geist"] h3'),
  'The full Geist category name must receive responsive title sizing');


const discoveryLabels = [
  "vampire: { label: 'Vampiros'",
  "werewolf: { label: 'Lobisomens'",
  "mage: { label: 'Despertos'",
  "changeling: { label: 'Perdidos'",
  "promethean: { label: 'Prometeanos'",
  "geist: { label: 'Devoradores de Pecados'",
  "mummy: { label: 'Ressurgidos'",
  "demon: { label: 'Demônios'",
  "other: { label: 'Outras naturezas'"
];
for (const label of discoveryLabels) {
  assert.ok(home.includes(label), `Discovery panel label missing or inconsistent: ${label}`);
}
assert.ok(!home.includes("label: 'Changelings'") && !home.includes("label: 'Geists'") && !home.includes("label: 'Múmias'"),
  'Discovery panel must use the approved Portuguese category names');


assert.ok(home.includes('Oito tradições centrais e uma categoria aberta a qualquer outra natureza.'),
  'The nature section must explain the eight core traditions plus the open-ended category');
assert.ok(home.includes('aria-label="Abrir dossiês de Ressurgidos"'),
  'The Mummy / Arisen card accessible label must use the approved Portuguese name');
assert.ok(!home.includes('aria-label="Abrir dossiês de Múmias"'),
  'The old Múmias accessible label must not remain');


assert.ok(home.includes("css/supernatural-line-cards-v144.css?v=190"),
  'Supernatural card stylesheet must use a cache-busted URL so new artwork is loaded');
