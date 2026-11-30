'use strict';

const assert = require('assert');
const fs = require('fs');

const roller = fs.readFileSync('js/modules/dice_roller_v135.js', 'utf8');
const app = fs.readFileSync('js/app.js', 'utf8');
const css = fs.readFileSync('css/dice-roller-v135.css', 'utf8');
const visual = fs.readFileSync('js/modules/dice_arcane_v1.mjs', 'utf8');
const shapes = fs.readFileSync('dice-lab/dice-shapes.js', 'utf8');

assert(roller.includes("new CustomEvent('chronus:dice-result'"), 'official roller must publish a visual-only result event');
assert(roller.includes('value: item.value'), 'visual event must receive the already calculated face value');
assert(roller.includes('sides: item.sides'), 'visual event must receive the official die size');
assert(roller.includes('determination: Boolean(item.determination)'), 'visual event must preserve Determination die styling');
assert(roller.includes("stage.classList.contains('is-arcane-3d')"), 'official SVG fallback cleanup must not remove the 3D canvas');
assert(app.includes("import('./modules/dice_arcane_v1.mjs')"), 'optional 3D adapter must load after the official roller');
assert(app.includes('mantendo a animação SVG'), 'failed 3D loading must retain the SVG fallback');
assert(css.includes('.chronus-dice-stage.is-arcane-3d .chronus-dice-fall'), 'SVG dice must hide only when WebGL adapter is active');
assert(css.includes('.chronus-dice-stage canvas'), '3D canvas must fill the existing dice stage');

for (const marker of [
  "window.addEventListener('chronus:dice-result'",
  "window.matchMedia('(prefers-reduced-motion: reduce)')",
  'new THREE.WebGLRenderer',
  'new CANNON.World',
  'gsap.delayedCall',
  'finalOrientation(item)',
  'item.value',
  'createDieDefinition(kind)',
  'renderer?.dispose?.()'
]) {
  assert(visual.includes(marker), `Arcane adapter contract missing: ${marker}`);
}
assert(!visual.includes('ChronusNarrativeRules'), 'visual adapter must never evaluate narrative outcomes');
assert(!visual.includes('ChronusDiceRollerV135.engine'), 'visual adapter must never call the official dice engine');
assert(!visual.includes('crypto.getRandomValues'), 'visual adapter must never generate official die results');
assert(shapes.includes('export function createDieDefinition'), 'shared polyhedral geometry factory must be available');

console.log('v1.7.1 Arcane dice integration boundary QA: PASS');
