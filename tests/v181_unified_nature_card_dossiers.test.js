const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const home = fs.readFileSync(path.join(root, 'js/modules/home_v132.js'), 'utf8');
const styles = fs.readFileSync(path.join(root, 'css/supernatural-line-cards-v144.css'), 'utf8');
const dossierStart = home.indexOf('const NATURE_DOSSIERS');
const discoveryStart = home.indexOf('function bindNatureDiscovery', dossierStart);
assert.ok(dossierStart >= 0 && discoveryStart > dossierStart, 'nature dossier catalog must exist');
const dossiers = home.slice(dossierStart, discoveryStart);

for (const nature of ['mummy', 'risen', 'beast', 'angel', 'wraith']) {
  assert.match(dossiers, new RegExp('^\\s*' + nature + ': \\{', 'm'));
}
assert.equal((home.match(/data-scenario-entry=/g) || []).length, 5,
  'all five scenario cards must retain their dedicated full-dossier route');
assert.match(home, /O olhar de um Desperto/);
assert.match(home, /data-dossier-mage/);
assert.doesNotMatch(home, /v144-dossier-full|fullDossierLink/);
assert.match(home, /Consultar NPCs desta natureza/);
assert.doesNotMatch(home, /if \(card\.dataset\.scenarioEntry\) \{\s*\/\/ Roteamento explícito/);
assert.match(styles, /\.v144-dossier-actions/);
assert.match(styles, /\.v144-dossier-full\[hidden\]/);
console.log('CHRONUS unified nature-card dossier interaction: PASS');
