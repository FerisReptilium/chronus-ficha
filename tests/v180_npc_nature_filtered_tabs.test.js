'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const npcs = fs.readFileSync('js/modules/npcs.js', 'utf8');
const home = fs.readFileSync('js/modules/home_v132.js', 'utf8');
const router = fs.readFileSync('js/router.js', 'utf8');
const css = fs.readFileSync('css/cinematic-npcs-page-v13.css', 'utf8');

const natures = [
  'vampire', 'werewolf', 'mage', 'changeling',
  'promethean', 'geist', 'demon', 'other'
];

for (const nature of natures) {
  assert(home.includes(`data-nature="${nature}" href="#/npcs?nature=${nature}"`),
    `Home category ${nature} must open its own filtered NPC tab`);
}
assert(home.includes('data-nature="mummy" data-scenario-entry="mummy" href="#/scenario?entry=mummy"'), 'the Múmias card must open its dedicated scenario dossier');
assert(home.includes('data-nature="risen" data-scenario-entry="risen" href="#/scenario?entry=risen"'), 'the Ressurgidos card must open a separate scenario dossier');
assert(npcs.includes("risen: { label: 'Ressurgido'"), 'the NPC catalog must support a separate Ressurgidos filter');
const scenarios = fs.readFileSync('js/modules/scenarios.js', 'utf8');
assert(scenarios.includes("nature: 'mummy'") && scenarios.includes("nature: 'risen'") && scenarios.includes("npcLink.href = '#/npcs?nature=' + encodeURIComponent(entry.nature)"),
  'the Mummy dossier must retain a route to its filtered NPC nature tab');

assert(home.includes("nature.href || ('#/npcs?nature=' + encodeURIComponent(choice.dataset.natureChoice))"),
  'the interactive discovery result must preserve the selected nature route, including dedicated scenario dossiers');
assert(home.includes("mummy: { label: 'Múmias'") && home.includes("href: '#/scenario?entry=mummy'") && home.includes("risen: { label: 'Ressurgidos'"),
  'the Mummy discovery choice must open the dedicated Mummy dossier');
assert(home.includes('v144-dossier-dialog') && home.includes('v144-dossier-npcs'),
  'all nature cards must use the shared Desperto-observer dossier and its NPC filter link');
assert(!home.includes('v144-dossier-full') && !home.includes('fullDossierLink'),
  'the shared nature dossier must not add a second full-scenario link; the card itself retains its dedicated route');
assert(router.includes("const queryIdx = hash.indexOf('?')") && router.includes('let cleanHash ='),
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


const nameRow = 'npcs-page-name-row-v19';
assert(npcs.includes(nameRow), 'nature emblem must be grouped directly beside the NPC name');
assert(npcs.includes("nameRow.append(name, buildNatureSeal(natureType, nature.label))"),
  'the skull emblem must render after the NPC name');
assert(!npcs.includes('portrait.appendChild(buildNatureSeal'),
  'the skull emblem must never overlap the NPC portrait');
assert(npcs.includes("setAttribute('viewBox', '0 0 64 68')"),
  'the new compact skull artwork must use a dedicated refined viewBox');
assert(npcs.includes('const NATURE_SIGNS = Object.freeze({'),
  'supernatural natures must have distinct emblem details');
assert(css.includes('.npcs-page-name-row-v19') && css.includes('flex: 0 0 auto'),
  'name and emblem must remain aligned without shrinking on responsive cards');
assert(css.includes('.npcs-page-nature-seal-v19') && css.includes('max-width: 600px'),
  'the emblem must have a dedicated mobile treatment');
assert(css.includes('.npcs-page-portrait-v13 .npcs-page-nature-seal-v18'),
  'legacy oversized portrait emblems must be suppressed');
console.log('CHRONUS v1.9 refined inline NPC skull emblems: PASS');
