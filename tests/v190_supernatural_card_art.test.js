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
  mummy: 'mumias.jpg',
  risen: 'ressurgidos.avif',
  demon: 'demonios.jpg',
  other: 'outras-naturezas.jpg'
};

for (const category of categories) {
  const legacyAsset = `assets/art/nature-${category}-v190.svg`;
  assert.ok(fs.existsSync(legacyAsset), `Missing preserved original supernatural artwork: ${legacyAsset}`);
  const svg = fs.readFileSync(legacyAsset, 'utf8');
  assert.match(svg, /^<svg\b/, `${legacyAsset} must remain a standalone SVG image`);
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
  "mummy: { label: 'Múmias'",
  "demon: { label: 'Demônios'",
  "other: { label: 'Outras naturezas'"
];
for (const label of discoveryLabels) {
  assert.ok(home.includes(label), `Discovery panel label missing or inconsistent: ${label}`);
}
assert.ok(!home.includes("label: 'Changelings'") && !home.includes("label: 'Geists'"), 'Discovery panel must use the approved Portuguese category names');
assert.ok(home.includes("risen: { label: 'Ressurgidos'"), 'Ressurgidos must remain a separate discovery choice from Múmias');
assert.ok(home.includes('src="assets/art/naturezas/naturezas/ressurgidos.avif"'), 'Ressurgidos must use its own uploaded artwork');
assert.ok(home.includes('data-nature="risen" data-scenario-entry="risen"'), 'Ressurgidos must have its own card and scenario route');


assert.ok(home.includes('Mortais, Despertos e criaturas de diferentes naturezas convivem na mesma cidade.'),
  'The nature section must introduce ordinary people alongside supernatural categories');
assert.ok(home.includes('data-nature="mortal"') && home.includes('href="#/npcs?nature=mortal"'),
  'The Mortals card must link to the existing Mortal NPC filter');
assert.ok(home.includes("mortal: { label: 'Mortais'"),
  'The interactive discovery panel must include Mortals');
assert.ok(home.includes('src="assets/art/naturezas/naturezas/mortais.jpg"'),
  'The Mortals card must render the uploaded Mortals artwork');
assert.ok(css.includes('#view-home [data-nature="mortal"]'),
  'The Mortals card must have its own visual accent');
assert.ok(home.includes('aria-label="Abrir dossiê de Múmia"'), 'Múmias must have its own accessible label');
assert.ok(home.includes('aria-label="Abrir dossiê de Ressurgidos"'), 'Ressurgidos must have its own accessible label');


assert.ok(home.includes("css/supernatural-line-cards-v144.css?v=195"),
  'Supernatural card stylesheet must use a cache-busted URL so new artwork is loaded');


// Interactive nature dossiers: nine categories, three editorial perspectives and NPC route.
const dossierIds = ['vampire','werewolf','mage','changeling','promethean','geist','mummy','demon','other'];
for (const id of dossierIds) {
  assert.ok(home.includes(id + ': {\n      title:'), 'Missing field dossier for ' + id);
}
assert.ok(home.includes('function bindNatureDossiers(home)'), 'Nature dossier interaction must be initialized');
assert.ok(home.includes('dialog.showModal()'), 'Nature dossiers must open in an accessible modal dialog');
assert.ok(home.includes('data-dossier-what') && home.includes('data-dossier-mage') && home.includes('data-dossier-caution'),
  'Each dossier must expose definition, awakened perspective and caution sections');
assert.ok(home.includes("'# /npcs?nature='".replace(' ', '')), 'Dossier must link to the matching NPC nature filter');
assert.ok(css.includes('.v144-dossier-dialog::backdrop') && css.includes('@media (max-width: 680px)'),
  'Nature dossier dialog must have a cinematic backdrop and responsive mobile layout');
