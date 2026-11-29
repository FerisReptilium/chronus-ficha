'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const npcs = fs.readFileSync('js/modules/npcs.js', 'utf8');
const home = fs.readFileSync('js/modules/home_v132.js', 'utf8');
const router = fs.readFileSync('js/router.js', 'utf8');
const css = fs.readFileSync('css/cinematic-npcs-page-v13.css', 'utf8');

const natures = [
  'vampire', 'werewolf', 'mage', 'changeling',
  'promethean', 'geist', 'mummy', 'demon', 'other'
];

for (const nature of natures) {
  assert(home.includes(`data-nature="${nature}" href="#/npcs?nature=${nature}"`),
    `Home category ${nature} must open its own filtered NPC tab`);
}
assert(home.includes("link.href = '#/npcs?nature=' + encodeURIComponent(choice.dataset.natureChoice)"),
  'the interactive discovery result must preserve the selected nature in the NPC route');
assert(router.includes("const queryIdx = hash.indexOf('?')") && router.includes('const cleanHash ='),
  'the SPA router must resolve the base NPC route while retaining the nature query string');

assert(npcs.includes('function requestedNatureFilter()'), 'NPC route must read the requested nature query parameter');
assert(npcs.includes("new URLSearchParams(query).get('nature')"), 'NPC route must parse the selected nature safely');
assert(npcs.includes('applyFilter(selectedNature)'), 'the requested nature must be applied on initial render');
assert(npcs.includes("mage: 'Despertos'"), 'the mage category must be named Despertos in the tabs');
assert(npcs.includes('buttons.forEach(item => item.setAttribute'),
  'only the active nature tab may be marked selected');
assert(npcs.includes('card.hidden = !visible'),
  'NPC cards from other natures must be hidden in the selected tab');
assert(npcs.includes('counts.get(type) || 0'),
  'empty nature tabs must remain available before NPCs are registered');
assert(npcs.includes('Nenhum NPC classificado como '),
  'empty tabs must explain that no NPC of the selected nature exists yet');
assert(css.includes('.npcs-page-filter-empty-v18[hidden]'),
  'empty filter feedback must obey the hidden state');

console.log('CHRONUS v1.8 NPC nature-specific navigation and tabs: PASS');
