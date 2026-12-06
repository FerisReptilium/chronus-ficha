'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const live = fs.readFileSync('js/modules/chronus_live_v140.js', 'utf8');
const css = fs.readFileSync('css/chronus-live-v140.css', 'utf8');

assert(live.includes('Estado da transmissão'), 'LIVE must expose the operations status panel');
for (const id of ['presence', 'call', 'mic', 'participants']) {
  assert(live.includes('chronus-live-ops-' + id), 'operations panel must expose ' + id);
}
assert(live.includes('function updateOperationsPanel()'), 'status panel must be driven by one state renderer');
assert(live.includes("presenceStatus = status;\n      updateOperationsPanel();"), 'Realtime status changes must refresh the panel');
assert(live.includes("jaasJoined = true;\n          setJaasStatus('Mesa ao vivo'"), 'call joined event must update the call indicator');
assert(live.includes("jaasAudioMuted = Boolean(event.muted);\n          updateLocalControls();\n          updateOperationsPanel();"), 'microphone mute events must refresh the microphone indicator');
assert(css.includes('.chronus-live-ops-grid'), 'operations panel must have dedicated visual styling');
assert(css.includes('@media (max-width: 720px)'), 'operations panel must retain responsive styling');
console.log('LIVE operations status panel checks passed.');
