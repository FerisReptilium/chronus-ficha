'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const live = fs.readFileSync('js/modules/chronus_live_v140.js', 'utf8');
const css = fs.readFileSync('css/chronus-live-v140.css', 'utf8');
const app = fs.readFileSync('js/app.js', 'utf8');

assert(live.includes('id="chronus-live-scene-prep"'), 'Narrator scene preparation panel must exist');
assert(live.includes("scenePanel.hidden = !isNarrator"), 'scene preparation panel must be restricted to the narrator');
assert(live.includes('function scenePrepStorageKey()'), 'scene drafts must use a dedicated storage key');
assert(live.includes("'chronus:live:scene-prep:v1:' + userId + ':' + sessionId"), 'scene drafts must be isolated by narrator and session');
assert(live.includes('function loadScenePrepDraft()'), 'scene drafts must be restored from local storage');
assert(live.includes('function saveScenePrepDraft()'), 'scene drafts must autosave locally');
assert(live.includes("window.localStorage.setItem(scenePrepStorageKey(), JSON.stringify(draft))"), 'scene drafts must not require a server write');
assert(live.includes('bindScenePrep();'), 'scene fields must have save handlers');
assert(live.includes('data-scene-field="atmosphere"'), 'scene notebook must include atmosphere notes');
assert(live.includes('data-scene-field="clues"'), 'scene notebook must include clue notes');
assert(live.includes('data-scene-check="consequences"'), 'scene notebook must include a preparation checklist');
assert(live.includes('não é enviado ao Supabase'), 'privacy boundary must be clear to the narrator');
assert(app.includes("'js/modules/chronus_live_v140.js?v=154'"), 'LIVE module cache must be refreshed');
assert(live.includes("const stylesheetUrl = STYLE_HREF + '?v=154'"), 'LIVE stylesheet cache must be refreshed');
assert(css.includes('.chronus-live-scene-prep-fields'), 'scene notebook must have dedicated styling');
assert(css.includes('@media (max-width:720px)'), 'scene notebook must remain responsive');
console.log('LIVE scene preparation checks passed.');

assert(live.includes('id="chronus-live-scene-prep-toggle"'), 'Narrator must have a dedicated scene notebook visibility button');
assert(live.includes('function scenePrepVisibilityKey()'), 'notebook visibility preference must have a dedicated local key');
assert(live.includes("window.localStorage.setItem(scenePrepVisibilityKey(), String(visible))"), 'notebook visibility preference must persist locally');
assert(live.includes("scenePanel.hidden = !isNarrator || !isScenePrepVisible()"), 'notebook must remain hidden for players and respect narrator preference');
assert(live.includes("sceneToggle.setAttribute('aria-expanded', String(isScenePrepVisible()))"), 'visibility button must expose its expanded state accessibly');
assert(css.includes('.chronus-live-scene-prep-toggle-wrap'), 'notebook toggle must have dedicated styling');
