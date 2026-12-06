'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const live = fs.readFileSync('js/modules/chronus_live_v140.js', 'utf8');
const css = fs.readFileSync('css/chronus-live-v140.css', 'utf8');
const app = fs.readFileSync('js/app.js', 'utf8');

assert(app.includes("'js/modules/chronus_live_v140.js?v=155'"), 'LIVE module cache version must match the deployed console');
assert(live.includes('id="chronus-live-narrator-console"'), 'Narrator command console must exist');
assert(live.includes("const isNarrator = currentIdentity?.role === 'narrator'"), 'console must be restricted to the narrator role');
assert(live.includes("consolePanel.hidden = !isNarrator"), 'console visibility must follow authenticated role');
assert(live.includes("getElementById('chronus-live-narrator-access')?.addEventListener"), 'access shortcut must be wired');
assert(live.includes("getElementById('chronus-live-narrator-roll')?.addEventListener"), 'dice shortcut must be wired');
assert(live.includes("panel.scrollIntoView({ behavior: 'smooth', block: 'center' })"), 'access shortcut must focus the session membership panel');
assert(live.includes("const stylesheetUrl = STYLE_HREF + '?v=155'"), 'LIVE stylesheet cache version must be incremented');
assert(css.includes('.chronus-live-narrator-console'), 'console must have dedicated styling');
assert(css.includes('@media (max-width: 720px)'), 'console must remain responsive');
console.log('LIVE narrator console checks passed.');
