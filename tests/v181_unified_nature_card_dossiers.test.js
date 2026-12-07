const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const home = fs.readFileSync(path.join(root, 'js/modules/home_v132.js'), 'utf8');
const styles = fs.readFileSync(path.join(root, 'css/supernatural-line-cards-v144.css'), 'utf8');

for (const nature of ['mummy', 'risen', 'beast', 'angel', 'wraith']) {
  assert.match(home, new RegExp('^\\s*' + nature + ': \\{', 'm'));
  assert.match(home, new RegExp('data-scenario-entry', 'g'));
}
assert.match(home, /O olhar de um Desperto/);
assert.match(home, /data-dossier-mage/);
assert.match(home, /v144-dossier-full/);
assert.match(home, /fullDossierLink\.href = '#\\/scenario\\?entry='/);
assert.doesNotMatch(home, /if \(card\.dataset\.scenarioEntry\) \{[\\s\\S]*?return;[\\s\\S]*?const natureId/);
assert.match(styles, /\.v144-dossier-actions/);
assert.match(styles, /\.v144-dossier-full\[hidden\]/);
console.log('CHRONUS unified nature-card dossier interaction: PASS');
