const fs = require('fs');
const path = require('path');
const root = path.resolve(__dirname, '..');

const art = [
  'chronicle-cover.webp', 'sessions-cover.webp', 'npc-known.webp', 'npc-unknown.webp',
  'npc-threat.webp', 'locations-cover.webp', 'documents-cover.webp', 'library-cover.webp'
];

const cssPath = path.join(root, 'css', 'art-pack-v131.css');
const dashboardPath = path.join(root, 'css', 'dashboard.css');
const homePath = path.join(root, 'js', 'modules', 'home_v132.js');

if (!fs.existsSync(cssPath)) throw new Error('missing css/art-pack-v131.css');
const css = fs.readFileSync(cssPath, 'utf8');
const dashboard = fs.readFileSync(dashboardPath, 'utf8');

if (!dashboard.trimStart().startsWith("@import url('art-pack-v131.css');")) {
  throw new Error('art-pack-v131.css is not loaded globally before dashboard rules');
}

const home = fs.readFileSync(homePath, 'utf8');
if (!home.includes('v144-nature-grid') || !home.includes('data-scenario-entry="beast"') || !home.includes('data-scenario-entry="angels"') || !home.includes('data-scenario-entry="wraith"') || !home.includes('data-scenario-entry="mummy"') || !home.includes('data-scenario-entry="risen"')) {
  throw new Error('Both Múmias and Ressurgidos must be part of the approved Home nature grid alongside the other scenario cards');
}

for (const file of art) {
  const full = path.join(root, 'assets', 'art', file);
  if (!fs.existsSync(full)) throw new Error(`missing art: ${file}`);
  if (fs.statSync(full).size < 3000) throw new Error(`art unexpectedly small: ${file}`);
  if (!css.includes(file)) throw new Error(`art not referenced by art-pack CSS: ${file}`);
}

console.log('v1.3.1 cinematic art pack QA: PASS');
