'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const sheet = fs.readFileSync('js/modules/sheet_engine.js', 'utf8');
const index = fs.readFileSync('index.html', 'utf8');
const migration = fs.readFileSync('supabase/migrations/20261206180000_character_live_sync.sql', 'utf8');

assert.match(sheet, /\.channel\('chronus-character-sync:'/);
assert.match(sheet, /event: 'UPDATE',[\s\S]*?table: 'characters'/);
assert.match(sheet, /filter: 'id=eq\.' \+ cloudCharacterId/);
assert.match(sheet, /remote\.user_id !== cloudUser\?\.id/);
assert.match(sheet, /Number\(remoteRevision\) <= Number\(cloudVersion \|\| 0\)/);
assert.match(sheet, /saveTimer \|\| cloudSaveTimer \|\| cloudSaving \|\| isSheetDirty\(cloudUser\.id\) \|\| cloudConflict/);
assert.match(sheet, /markIncomingCharacterConflict\(remoteRevision\)/);
assert.match(sheet, /applyRemoteAndReload\(remote\.data, cloudUser\.id, remote\.id, remote\.revision\)/);
assert.match(sheet, /window\.addEventListener\('focus'/);
assert.match(sheet, /document\.addEventListener\('visibilitychange'/);
assert.match(sheet, /subscribeToCharacterUpdates\(\);/);
assert.match(migration, /alter publication supabase_realtime add table public\.characters/i);
assert.match(index, /sheet_engine\.js\?v=192/);

console.log('PASS character live sync: Realtime subscription, RLS-scoped refresh, CAS conflict protection and visibility recovery');
