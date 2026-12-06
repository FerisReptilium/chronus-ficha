'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');

const engine = fs.readFileSync('js/modules/sheet_engine.js', 'utf8');
const html = fs.readFileSync('index.html', 'utf8');
const migration = fs.readFileSync('supabase/migrations/20261206193000_character_revision_history.sql', 'utf8');

assert(engine.includes('function hasMeaningfulSheetData'), 'sheet content detector must exist');
assert(engine.includes('function narratorWriteGuardError()'), 'Narrator cloud writes must validate their selected target');
assert(engine.includes("cloudUser?.id !== meta.user_id || cloudCharacterId !== meta.character_id"), 'Narrator writes must target the exact selected player and character');
assert(engine.includes("if (!hasMeaningfulSheetData(state))"), 'an empty Narrator snapshot must never overwrite a populated player sheet');
assert(engine.includes('const narratorGuardError = narratorWriteGuardError();'), 'both automatic and confirmed cloud writes must enforce the Narrator guard');
assert(engine.includes('A nuvem está vazia • cópia local preservada'), 'empty cloud must not silently replace a populated local sheet');
assert(engine.includes('const narratorView = new URLSearchParams(location.search).get(\'narratorView\') === \'1\''), 'Narrator view must be detected explicitly');
assert(engine.includes('sessionStorage.setItem(NARRATOR_VIEW_DATA_KEY, JSON.stringify(merged))'), 'Narrator session snapshot must be refreshed before rehydration');
assert(engine.includes('cloudConflict = narratorConflictKey ? localStorage.getItem(narratorConflictKey) === \'1\' : false'), 'Narrator recovery conflict must remain active after bootstrap');
assert(engine.includes('if (remoteHasContent && !localHasContent)'), 'empty local cache must never replace populated cloud data');
assert(migration.includes('CREATE TABLE IF NOT EXISTS chronus_private.character_revision_history'), 'private revision history table must exist');
assert(migration.includes('AFTER INSERT OR UPDATE OR DELETE ON public.characters'), 'inserts, updates and deletes must be journaled');
assert(migration.includes('ON CONFLICT (character_id, revision) DO NOTHING'), 'each revision must be stored once');
assert(migration.includes('FROM public.characters c'), 'existing sheets must be seeded into the recovery journal');
assert(migration.includes('LIMIT 100'), 'history retention must be bounded');
assert(migration.includes('REVOKE ALL ON TABLE chronus_private.character_revision_history'), 'clients must not access private history directly');
assert(html.includes('sheet_engine.js?v=195'), 'sheet engine cache must be bumped');

assert(engine.includes("channel('chronus-character-sync:'"), 'player realtime channel must be installed');
assert(engine.includes('cloudRefreshPending = true'), 'realtime echoes during local CAS writes must be deferred');
assert(engine.includes('if (cloudRefreshPending)'), 'deferred realtime refresh must run after local CAS completion');
assert(engine.includes('if (!cloudConflict) {\n            setSaveStatus(\'Ficha conectada'), 'Realtime status must not hide an active recovery conflict');
assert(engine.includes("filter: 'id=eq.' + cloudCharacterId"), 'realtime subscription must be scoped to the character row');
assert(engine.includes(".eq('user_id', cloudUser.id)"), 'refresh query must remain scoped to the authenticated owner under RLS');
assert(engine.includes("currentProfile?.role !== 'player'"), 'realtime updates must only run in player sessions');
assert(engine.includes("document.addEventListener('visibilitychange'"), 'player sheet must refresh after returning to the tab');
assert(engine.includes('narratorSnapshotMatches = statesEqual('), 'Narrator hydration must compare the stored session snapshot, not derived in-memory state');
assert(engine.includes("JSON.parse(sessionStorage.getItem(NARRATOR_VIEW_DATA_KEY) || 'null')"), 'Narrator session snapshot must be parsed and compared before rehydration');
assert(engine.includes('if (sessionStorage.getItem(appliedKey) === snapshot)'), 'player reload guard must prevent repeated reload loops');

assert(engine.includes("const isNarratorView = new URLSearchParams(location.search).get('narratorView') === '1';\n    if (isNarratorView) return false;"), 'Narrator view must never restore the narrator account backup over the selected player sheet');

console.log('CHRONUS character synchronization integrity checks passed.');

const privilegeMigration = fs.readFileSync('supabase/migrations/20261206194000_public_role_privilege_hardening.sql', 'utf8');
assert(privilegeMigration.includes('FROM PUBLIC, anon'), 'anonymous writes and public grants must be revoked');
assert(privilegeMigration.includes('FROM authenticated'), 'authenticated administrative table privileges must be revoked');
assert(privilegeMigration.includes('ALTER DEFAULT PRIVILEGES FOR ROLE postgres IN SCHEMA public'), 'postgres future object grants must be least-privilege');
