const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root, p), 'utf8');
const home = read('js/modules/home_v132.js');
const router = read('js/router.js');
const html = read('index.html');
const npcs = read('js/modules/npcs.js');
const scenarios = read('js/modules/scenarios.js');
for (const key of ['beast','angels','wraith','mummy','risen']) {
  assert.match(home, new RegExp('data-scenario-entry="' + key + '"'));
  assert.match(home, new RegExp('entry=' + key));
  assert.match(scenarios, new RegExp('^\\s*' + key + ':', 'm'));
}
assert.match(router, /'#\/scenario': \{ viewId: 'view-scenario'/);
assert.match(html, /id="view-scenario"/);
assert.match(html, /<\/main>\s*<\/section>\s*<section id="view-scenario"/,
  'Scenario dossiers must be siblings of the player sheet, never nested inside the hidden sheet view');
assert.match(html, /js\/modules\/scenarios\.js\?v=2/);
assert.match(npcs, /beast: \{ label: 'Primordial'/);
assert.match(scenarios, /nature: 'angel'/);
assert.match(scenarios, /nature: 'wraith'/);
assert.match(scenarios, /nature: 'mummy'/);
assert.match(scenarios, /nature: 'risen'/);
assert.match(scenarios, /nature=' \+ encodeURIComponent\(entry\.nature\)/);
console.log('CHRONUS additional chronicle dossiers and NPC associations: PASS');
