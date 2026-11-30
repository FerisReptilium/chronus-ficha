'use strict';

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const source = fs.readFileSync('dice-lab/dice-shapes.js', 'utf8');
const html = fs.readFileSync('dice-lab/d8-prototype.html', 'utf8');
const context = {};
vm.createContext(context);
vm.runInContext(
  source.replace('export function createDieDefinition', 'function createDieDefinition') +
    '\nglobalThis.createDieDefinition = createDieDefinition;',
  context
);

for (const kind of ['d4', 'd6', 'd8', 'd10', 'd12']) {
  const sides = Number(kind.slice(1));
  const die = context.createDieDefinition(kind);
  assert.strictEqual(die.faces.length, sides, kind + ' must have the correct face count');
  assert.deepStrictEqual(Array.from(die.values).sort((a, b) => a - b),
    Array.from({ length: sides }, (_, i) => i + 1), kind + ' must label every value once');
  assert(die.inradius > 0, kind + ' must have a positive inradius');
  for (const face of die.faces) {
    assert(face.indices.length >= 3, kind + ' face must have at least three vertices');
    const magnitude = Math.hypot(...face.normal);
    assert(Math.abs(magnitude - 1) < 1e-5, kind + ' face normal must be normalized');
  }
  if (kind !== 'd4') {
    die.faces.forEach((face, index) => {
      const opposite = die.faces.findIndex(other =>
        Math.abs(other.normal[0] + face.normal[0]) < 1e-5 &&
        Math.abs(other.normal[1] + face.normal[1]) < 1e-5 &&
        Math.abs(other.normal[2] + face.normal[2]) < 1e-5);
      assert(opposite >= 0, kind + ' face must have an opposite face');
      assert.strictEqual(die.values[index] + die.values[opposite], sides + 1,
        kind + ' opposite faces must use conventional complementary values');
    });
  }
}

for (const marker of ['d4', 'd6', 'd8', 'd10', 'd12', 'cannon-es', 'three.module.js', 'createDieDefinition']) {
  assert(html.includes(marker), '3D dice lab must include ' + marker);
}
assert(!html.includes('ChronusDiceRollerV135'), 'isolated lab must not invoke the production roller');
console.log('CHRONUS dice lab geometry tests: PASS');
