const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

const root = path.resolve(__dirname, '..');
const sheet = fs.readFileSync(path.join(root, 'js/modules/sheet_engine.js'), 'utf8');
const migration = fs.readFileSync(
  path.join(root, 'supabase/migrations/20261207001718_characters_one_per_player_account.sql'),
  'utf8'
);
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function section(source, start, end) {
  const from = source.indexOf(start);
  assert.notEqual(from, -1, 'missing section start: ' + start);
  const to = source.indexOf(end, from);
  assert.notEqual(to, -1, 'missing section end: ' + end);
  return source.slice(from, to);
}

// Each account resolves exactly one row; duplicate rows are not silently
// hidden by ordering and LIMIT.
const bootstrap = section(sheet, 'async function bootstrapCloudForUser(user)', 'async function getCurrentProfile(user)');
assert.match(bootstrap, /\.eq\('user_id', user\.id\)\s*\.maybeSingle\(\)/);
assert.doesNotMatch(bootstrap, /\.order\('updated_at'/);
assert.doesNotMatch(bootstrap, /\.limit\(1\)/);
assert.match(bootstrap, /insertError\?\.code === '23505'/,
  'simultaneous first logins must load the single row created by the winning tab');
assert.match(bootstrap, /localOwner === user\.id \|\| hasScopedCache\) \? clone\(state\) : clone\(defaultState\)/,
  'a new account must never seed its sheet from another or anonymous account state');

// Every cloud write is bound to both owner and character, with CAS revision.
const writer = section(sheet, 'async function pushStateToCloud()', 'async function pushPortraitToCloud');
assert.match(writer, /\.eq\('id', cloudCharacterId\)[\s\S]*\.eq\('user_id', cloudUser\.id\)[\s\S]*\.eq\('revision', cloudVersion\)/);

// Legacy anonymous data is preserved but never adopted by the first account
// that happens to authenticate on that browser.
const cache = section(sheet, 'async function migrateLegacyStorageForUser(userId)', '// pushStateToCloud com retorno explícito');
assert.match(cache, /legacyDataRejected = Boolean\(!isNarratorView && legacyData\)/);
assert.match(cache, /chronus\.quarantine\.legacy\.' \+ userId/);
assert.match(cache, /quarantineSaved && legacyKey\) safeLocalStorageRemove\(legacyKey\)/,
  'the global legacy source must be removed only after its quarantine copy succeeds');
assert.match(cache, /legacyAlreadyQuarantined/);
assert.doesNotMatch(cache, /safeLocalStorageSet\(scopedKey, legacyData\)/,
  'no global legacy cache may be adopted even when an old release left a matching owner marker');
assert.match(cache, /readSheetBackup\(userId\)/);
assert.doesNotMatch(cache, /readSheetBackup\(null\)/);
assert.doesNotMatch(cache, /anonymousPortrait|legacyPortrait|anonymousFallback/);
assert.match(cache, /window\.__chronusClearPortrait\?\.\(\)/);
assert.match(cache, /loadPortrait\(userId\)/);
assert.match(cache, /!activeSessionUser && !isNarratorView/,
  'a fresh authenticated session must replace pre-auth in-memory state');

// Role must be resolved before any account cache migration.
const auth = section(sheet, 'window.ChronusAuth.onAuthChange', 'return {');
assert.ok(auth.indexOf('currentProfile = profile || await getCurrentProfile(user)') <
  auth.indexOf('migrateLegacyStorageForUser(user.id)'));
assert.match(auth, /currentProfile\?\.role === 'narrator'/);
assert.match(auth, /accountHydrationPromise && accountHydrationUserId === user\.id/,
  'duplicate Auth events for one account must share one hydration task');
assert.match(auth, /cloudReady && cloudUser\?\.id === user\.id/,
  'token refresh events must not restart a completed sheet hydration');
assert.match(auth, /accountHydrationSequence/,
  'a late Auth event must not finish hydration for a superseded account');

// Ensure browsers fetch the new sheet engine instead of a cached older script.
assert.ok(html.includes('js/modules/sheet_engine.js?v=196'), 'the published portal must load the cache-busted sheet engine');

// Database-level invariant: one and only one character row per account.
assert.match(migration, /ALTER COLUMN user_id SET NOT NULL/);
assert.match(migration, /CREATE UNIQUE INDEX IF NOT EXISTS characters_one_per_user_uidx/);
assert.match(migration, /ON public\.characters \(user_id\)/);

console.log('CHRONUS player sheet ownership isolation: PASS');
