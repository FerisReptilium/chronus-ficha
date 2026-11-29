'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const page = fs.readFileSync('js/modules/npcs.js', 'utf8');
const pageCss = fs.readFileSync('css/cinematic-npcs-page-v13.css', 'utf8');
const content = fs.readFileSync('js/services/content.js', 'utf8');
const editorial = fs.readFileSync('js/services/editorial.js', 'utf8');
const narrator = fs.readFileSync('js/modules/narrator_panel.js', 'utf8');
const migration = fs.readFileSync('supabase/migrations/20261129120000_npc_supernatural_nature.sql', 'utf8');

const types = [
  'unknown', 'mortal', 'vampire', 'werewolf', 'mage', 'changeling',
  'geist', 'wraith', 'spirit', 'angel', 'demon', 'fae', 'hunter',
  'promethean', 'mummy', 'other'
];

assert(migration.includes('ADD COLUMN IF NOT EXISTS nature_type TEXT NOT NULL DEFAULT \'unknown\''),
  'existing NPCs must receive a safe explicit unknown classification');
assert(migration.includes('idx_npcs_nature_type'),
  'NPC nature should be indexed for future catalog filtering');
assert(content.includes(".select(baseColumns + ', nature_type')"),
  'the read service must select the NPC nature field while retaining legacy fallback');
assert(content.includes("['42703', 'PGRST204']") && content.includes("nature_type: 'unknown'"),
  'the public NPC catalog must remain readable before the production migration is applied');
assert(editorial.includes('isMissingNpcNatureColumn') && editorial.includes('SCHEMA_MIGRATION_REQUIRED'),
  'NPC writes must safely explain when a selected supernatural type requires the production migration');
assert(editorial.includes('delete legacyPayload.nature_type'),
  'legacy schema fallback may save only unclassified NPCs without silently discarding a selected type');
assert(editorial.includes("'nature_type'") && editorial.includes('ALLOWED_NPC_NATURE_TYPES'),
  'the editorial mutation service must allowlist and validate NPC nature');
assert(narrator.includes("{ name: 'nature_type', label: 'Natureza / Tipo Sobrenatural *', type: 'select'"),
  'the narrator must be able to classify NPCs in the editor');

types.forEach(type => {
  assert(page.includes(type + ': {') || type === 'unknown',
    'NPC nature map must include ' + type);
  assert(pageCss.includes('.nature-' + type),
    'NPC nature must have its own visual identity: ' + type);
});
assert(page.includes("geist: { label: 'Geist / Devorador de Pecados'"), 'Geist: The Sin-Eaters must have its own archetype, separate from Wraith');
assert(narrator.includes("{ value: 'geist', label: 'Geist: The Sin-Eaters / Devoradores de Pecados' }"), 'the narrator form must identify the correct Chronicles of Darkness line');
assert(pageCss.includes('.nature-geist'), 'Geist must have its own visual seal and palette');
assert(page.includes('buildNatureFilters'), 'NPC catalog must offer nature filters');
assert(page.includes('card.dataset.npcType = natureType'), 'cards must expose only normalized nature keys to CSS and filters');
assert(page.includes('card.hidden = value !== \'all\''),
  'nature filters must hide non-matching cards accessibly');
assert(page.includes('nature.sigil + \' \' + (npc.nature_detail || nature.label)'),
  'each dossier must display its nature seal and label');
assert(pageCss.includes('.npcs-page-card-v13[hidden]'),
  'hidden NPC cards must remain hidden despite the card grid display rule');

console.log('CHRONUS v1.7 NPC supernatural archetypes: PASS');

assert(page.includes('function buildNatureSeal'), 'NPC dossiers must render original vector skull seals');
assert(page.includes('portrait.appendChild(buildNatureSeal(natureType, nature.label))'),
  'each NPC portrait must display its nature-specific seal');
assert(page.includes('seal-motif'), 'vector seals must include archetype-specific motifs');
assert(page.includes('motif:'), 'each nature must define an original motif path');
assert(pageCss.includes('.npcs-page-nature-seal-v18'), 'vector skull seals must have responsive visual styling');
console.log('CHRONUS v1.8 original supernatural seals: PASS');

assert(narrator.includes("name: 'nature_detail'") && narrator.includes('Oni, Lich, Súcubo'),
  'the NPC editor must allow naming supernatural beings outside the eight core lines');
assert(editorial.includes("'nature_detail'") && editorial.includes('100 caracteres'),
  'custom supernatural identities must be allowlisted and length-limited');
const natureDetailValidation = editorial.slice(
  editorial.indexOf("case 'nature_detail':"),
  editorial.indexOf("case 'subtitle':")
);
const narrativeValidation = editorial.slice(
  editorial.indexOf("case 'subtitle':"),
  editorial.indexOf("case 'role_occupation':")
);
assert(natureDetailValidation.includes('value.trim().length > 100'),
  'only the custom supernatural identity must have the 100-character limit');
assert(narrativeValidation.includes("typeof value !== 'string'"),
  'long NPC descriptions and relationship notes must accept ordinary text');
assert(!narrativeValidation.includes('100 caracteres'),
  'the 100-character nature-detail validation must not leak into narrative fields');
assert(content.includes('nature_detail') && page.includes('npc.nature_detail || nature.label'),
  'custom supernatural identity must load and appear on the NPC dossier');
assert(narrator.includes('Outros seres sobrenaturais (além das oito linhas)'),
  'the editor must clearly expose the open-ended supernatural category');
console.log('CHRONUS open supernatural category: PASS');


assert(page.includes('const NPC_SKULLS = Object.freeze({'),
  'each supernatural nature must define an original skull silhouette');
const skullBlock = page.match(/const NPC_SKULLS = Object\.freeze\(\{([\s\S]*?)\n  \}\);/);
assert(skullBlock, 'the original skull silhouette catalog must be readable');
const skullEntries = [...skullBlock[1].matchAll(/^\s{4}([a-z]+): '([^']+)'[,]?$/gm)];
assert.equal(skullEntries.length, types.length,
  'every catalog nature, including custom/other categories, must have a skull silhouette');
assert.equal(new Set(skullEntries.map(entry => entry[2])).size, types.length,
  'all nature skull silhouettes must be visually distinct vector paths');
assert(page.includes("path(NPC_SKULLS[type] || NPC_SKULLS.unknown, 'seal-skull')"),
  'the NPC seal renderer must select the matching skull silhouette');
console.log('CHRONUS v1.9 distinct skull silhouettes: PASS');
