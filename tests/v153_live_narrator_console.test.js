'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const live = fs.readFileSync('js/modules/chronus_live_v140.js', 'utf8');
const css = fs.readFileSync('css/chronus-live-v140.css', 'utf8');
const app = fs.readFileSync('js/app.js', 'utf8');

for (const id of ['chronus-live-narrator-console', 'chronus-live-copy-session', 'chronus-live-refresh-presence', 'chronus-live-open-dice']) {
  assert(live.includes(id), 'Narrator console must expose ' + id);
}
assert(live.includes('currentIdentity?.role === \'narrator\''), 'console must be restricted to Narrator role');
assert(live.includes('navigator.clipboard.writeText(url)'), 'Narrator must be able to copy the protected session link');
assert(live.includes('applyPresenceState();'), 'Narrator refresh action must reuse the current Realtime presence state');
assert(live.includes('chronus-dice-launcher'), 'Narrator quick action must open the existing dice roller');
assert(live.includes('O acesso continua protegido pelas permissões da mesa'), 'copy confirmation must clarify that session permissions remain enforced');
assert(css.includes('.chronus-live-narrator-console'), 'Narrator console must have dedicated styling');
assert(css.includes('@media (max-width: 720px)'), 'Narrator console must remain usable on mobile');
assert(app.includes('chronus_live_v140.js?v=153'), 'LIVE module must use the v153 cache key');
console.log('LIVE Narrator console checks passed.');
