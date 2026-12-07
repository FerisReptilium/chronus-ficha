const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const panel = fs.readFileSync(path.join(root, 'js/modules/narrator_panel.js'), 'utf8');
const sheet = fs.readFileSync(path.join(root, 'js/modules/sheet_engine.js'), 'utf8');

function section(source, start, end) {
  const from = source.indexOf(start);
  assert.notEqual(from, -1, 'missing section start: ' + start);
  const to = source.indexOf(end, from);
  assert.notEqual(to, -1, 'missing section end: ' + end);
  return source.slice(from, to);
}

// Leaving the sheet through the SPA can preserve narratorView=1 in the URL.
// Every subsequent player selection must therefore change the query string,
// forcing a fresh document/engine hydration instead of reusing the prior sheet.
const panelOpen = section(
  panel,
  "pane.querySelectorAll('.btn-open-readonly-sheet')",
  'players.forEach(p => loadPlayerPortrait(p.id))'
);
assert.match(panelOpen, /targetUrl\.searchParams\.set\('narratorView', '1'\)/);
assert.match(panelOpen, /targetUrl\.searchParams\.set\('sheetOpen', String\(Date\.now\(\)\)\)/);

const engineOpen = section(
  sheet,
  'function openNarratorCharacter(player, character)',
  'async function pullPortraitFromCloudForUser(userId)'
);
assert.match(engineOpen, /url\.searchParams\.set\('narratorView','1'\)/);
assert.match(engineOpen, /url\.searchParams\.set\('sheetOpen', String\(Date\.now\(\)\)\)/);

console.log('CHRONUS narrator sheet switching hydration: PASS');
