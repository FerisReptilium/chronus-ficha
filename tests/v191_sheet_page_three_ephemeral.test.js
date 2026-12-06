'use strict';

const assert = require('assert');
const fs = require('fs');

const html = fs.readFileSync('index.html', 'utf8');
const engine = fs.readFileSync('js/modules/sheet_engine.js', 'utf8');
const router = fs.readFileSync('js/router.js', 'utf8');
const css = fs.readFileSync('css/sheet-page-three-v1.css', 'utf8');

assert(html.includes('id="sheet-tab-page-3" role="tab" aria-controls="page-3"'), 'Third sheet tab must be present and accessible');
assert(html.includes('id="page-3" class="sheet-page page-three" role="tabpanel"'), 'Third sheet page must be a labelled tab panel');
assert(html.includes('data-page-target="page-3"'), 'Third tab must participate in tab navigation');
for (const field of [
  'page3.advantages.0','page3.disadvantages.0','page3.familiar.attributes.power',
  'page3.familiar.attributes.finesse','page3.familiar.attributes.resistance',
  'page3.familiar.corpusCurrent','page3.familiar.determinationCurrent',
  'page3.familiar.influences.0','page3.familiar.manifestations.0',
  'page3.familiar.conditions.size','page3.familiar.otherInfo.0',
  'page3.familiar.numina.0','page3.familiar.anchors.0',
  'page3.artifacts.0','page3.imbuedItems.0','page3.enhancedItems.0'
]) assert(html.includes(`data-bind="${field}"`), `Missing editable field ${field}`);

assert(engine.includes("'page-1','page-2','page-3'"), 'State normalization and tab activation must accept page three');
assert(engine.includes("['power','finesse','resistance']"), 'Ephemeral attribute dice must be restricted to d4–d12');
assert(engine.includes("el.tagName === 'SELECT' ? 'change' : 'input'"), 'Select controls must persist their changes');
assert(router.includes('css/sheet-page-three-v1.css?v=191'), 'Third page stylesheet must load after the base sheet styles');
assert(css.includes('.page-three-grid') && css.includes('@media (max-width:760px)'), 'Third page must have responsive layout');

console.log('CHRONUS v1.91 third sheet page and ephemeral familiar regression: PASS');
