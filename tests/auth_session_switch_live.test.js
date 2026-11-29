'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const auth = fs.readFileSync('js/services/auth.js', 'utf8');
const live = fs.readFileSync('js/modules/chronus_live_v140.js', 'utf8');

assert(auth.includes('function notifyAuthSessionListeners(user)'), 'immediate session notifier missing');
assert(auth.includes('function onAuthSessionChange(cb)'), 'session listener registration missing');
assert(auth.includes('notifyAuthSessionListeners(currentUser);\n        const eventUserId'), 'SIGNED_IN must notify before profile lookup');
assert(auth.includes('currentProfile = null;\n        notifyAuthSessionListeners(null);'), 'SIGNED_OUT must notify immediately');
assert(auth.includes('onAuthSessionChange,\n    handleLogin'), 'session listener API must be public');

{
  const start = auth.indexOf('  function notifyAuthSessionListeners(user) {');
  const end = auth.indexOf('  async function notifyAuthListeners(user, profile)', start);
  assert.ok(start >= 0 && end > start, 'auth session notification helpers must remain independently testable');
  const sandbox = {
    currentUser: null,
    authSessionListeners: [],
    lastNotifiedAuthSessionUserId: undefined,
    console
  };
  vm.createContext(sandbox);
  vm.runInContext(auth.slice(start, end), sandbox);
  const observed = [];
  sandbox.onAuthSessionChange(user => observed.push(user?.id || null));
  sandbox.notifyAuthSessionListeners({ id: 'account-a' });
  sandbox.notifyAuthSessionListeners({ id: 'account-a' });
  sandbox.notifyAuthSessionListeners({ id: 'account-b' });
  sandbox.notifyAuthSessionListeners(null);
  assert.deepEqual(observed, [null, 'account-a', 'account-b', null],
    'listeners must receive immediate identity changes once, including sign-out');
}

{
  const start = live.indexOf('  function handleAuthSessionChange(user) {');
  const end = live.indexOf('  function init() {', start);
  assert.ok(start >= 0 && end > start, 'LIVE auth switch handler must remain independently testable');
  const sandbox = {
    currentIdentity: { userId: 'account-a', displayName: 'Jogador A' },
    state: { participants: [
      { id: 'account-a:tab-a', userId: 'account-a', isLocal: true },
      { id: 'account-c:tab-c', userId: 'account-c', isLocal: false }
    ] },
    disconnected: 0,
    cleared: 0,
    feedUnmounted: 0,
    disconnectPresence() { sandbox.disconnected += 1; },
    clearLocalPresenceIdentity() {
      sandbox.cleared += 1;
      sandbox.currentIdentity = null;
      sandbox.state.participants = sandbox.state.participants.filter(item => !item.isLocal);
    },
    window: { ChronusNarrativeLive: { unmountSharedRollFeed() { sandbox.feedUnmounted += 1; } } }
  };
  vm.createContext(sandbox);
  vm.runInContext(live.slice(start, end), sandbox);

  sandbox.handleAuthSessionChange({ id: 'account-a' });
  assert.equal(sandbox.disconnected, 0, 'same-account token refresh must not tear down presence');

  sandbox.currentIdentity = { userId: 'account-a', displayName: 'Jogador A' };
  sandbox.handleAuthSessionChange({ id: 'account-b' });
  assert.equal(sandbox.disconnected, 1, 'switching accounts must disconnect the previous presence channel');
  assert.equal(sandbox.cleared, 1, 'switching accounts must clear the old local identity immediately');
  assert.equal(sandbox.feedUnmounted, 1, 'switching accounts must unmount the previous account roll feed');
  assert.deepEqual(sandbox.state.participants.map(item => item.userId), ['account-c'],
    'the previous account must disappear without removing other participants');

  sandbox.currentIdentity = { userId: 'account-b', displayName: 'Jogador B' };
  sandbox.state.participants.push({ id: 'account-b:tab-b', userId: 'account-b', isLocal: true });
  sandbox.handleAuthSessionChange(null);
  assert.equal(sandbox.disconnected, 2, 'logout must disconnect the current account presence');
  assert.equal(sandbox.cleared, 2, 'logout must clear the local participant');
  assert.equal(sandbox.feedUnmounted, 2, 'logout must unmount the previous account roll feed');
  assert.deepEqual(sandbox.state.participants.map(item => item.userId), ['account-c']);
}

assert(live.includes('onAuthSessionChange?.(handleAuthSessionChange)'),
  'LIVE must subscribe to immediate Supabase identity changes');

console.log('PASS: immediate Auth identity notifications and LIVE presence/feed cleanup on account switch');
