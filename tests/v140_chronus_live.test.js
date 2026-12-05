'use strict';

const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const read = file => fs.readFileSync(file, 'utf8');
const index = read('index.html');
const router = read('js/router.js');
const app = read('js/app.js');
const source = read('js/modules/chronus_live_v140.js');
const sharedMusic = read('js/modules/chronus_shared_music_v141.js');
const ambientAudio = read('js/modules/ambient_audio_v134.js');
const musicMigration = read('supabase/migrations/20261205195847_chronus_live_shared_music.sql');
const css = read('css/chronus-live-v140.css');
const editorialCss = read('css/editorial-v132-rebuild.css');
const preview = read('tests/visual/v140_live_preview.js');

assert(index.includes('href="#/live"'), 'CHRONUS LIVE navigation link missing');
assert(index.includes('<li><a href="#/live" class="nav-link">Ao Vivo</a></li>'), 'desktop CHRONUS LIVE link must not be marked collapsible');
assert(index.includes('id="view-live"'), 'CHRONUS LIVE SPA view missing');
assert(index.includes('id="chronus-live-root"'), 'CHRONUS LIVE mount point missing');
assert(index.includes('aria-labelledby="chronus-live-title"'), 'CHRONUS LIVE view needs an accessible title');

assert(router.includes("'#/live': { viewId: 'view-live'"), 'CHRONUS LIVE route missing');
assert(router.includes("'#/live': { viewId: 'view-live', title: 'CHRONUS LIVE · Sala da Crônica', authRequired: true }"), 'CHRONUS LIVE must require authentication');
assert(router.includes("window.location.hostname !== '127.0.0.1'"), 'local preview must be restricted to loopback');
assert(router.includes("window.location.hostname !== 'localhost'"), 'local preview must be restricted to localhost');
assert(router.includes("new URLSearchParams(query).get('preview') === '1'"), 'local preview opt-in missing');
assert(router.includes("window.ChronusLiveV140?.load?.()"), 'router must load CHRONUS LIVE on navigation');
assert(router.includes("document.body.classList.toggle('in-live-mode', cleanHash === '#/live')"), 'live body mode missing');

assert(app.includes("loadScriptOnce('js/modules/chronus_shared_music_v141.js?v=142')"), 'shared music module must load before CHRONUS LIVE');
assert(/loadScriptOnce\(['"]js\/modules\/chronus_live_v140\.js(?:\?v=\d+)?['"]\)/.test(app), 'CHRONUS LIVE module must load progressively (cache-busting query is allowed)');
assert(sharedMusic.includes("channel.on('broadcast', { event: EVENT }"), 'shared music must listen to session broadcasts');
assert(sharedMusic.includes("channel.send({ type: 'broadcast', event: EVENT, payload: data })"), 'Narrator commands must broadcast to the session');
assert(sharedMusic.includes("identity?.role !== 'narrator'"), 'only the Narrator may issue music commands in the client');
assert(sharedMusic.includes("from(TABLE)"), 'shared music state must be persisted by session');
assert(sharedMusic.includes('Ativar áudio'), 'participants need a manual audio activation control');
assert(ambientAudio.includes('suspendForLive') && ambientAudio.includes('resumeAfterLive'), 'global soundtrack must suspend while the shared session track is active');
assert(musicMigration.includes('chronus_live_music_broadcast_insert_narrator'), 'Realtime broadcast writes must be Narrator-only');
assert(musicMigration.includes('chronus_live_music_select_members'), 'session members must be able to read the shared track');
assert(source.includes("const PREVIEW_MARKER = 'v1.4.0-prototype'"), 'prototype readiness marker missing');
assert(source.includes("mode: 'presence-enabled'"), 'authenticated presence mode contract missing');
assert(source.includes("data.mediaState") || source.includes('dataset.mediaState'), 'media state marker missing');
assert(source.includes('microphone.disabled = true') && source.includes('camera.disabled = true'), 'media controls must remain disabled until an authenticated JaaS room is active');
assert(source.includes('if (jaasApi)') && source.includes("jaasApi.executeCommand('toggleAudio')") && source.includes("jaasApi.executeCommand('toggleVideo')"), 'audio and video controls must operate through the active JaaS API');
assert(source.includes("jaasApi.executeCommand('toggleShareScreen')"), 'screen sharing must be delegated to JaaS');
assert(source.includes("db.functions.invoke('chronus-jaas-token'"), 'JaaS credentials must be issued by the authenticated Supabase Edge Function');
assert(source.includes('jwt: data.token') && source.includes('roomName: data.roomName'), 'JaaS must use the server-issued token and session room');
assert(source.includes('function stopJaasMeeting()') && source.includes('api.dispose()'), 'leaving a room must dispose the JaaS meeting');
assert(source.includes('https://8x8.vc/vpaas-magic-cookie-d0b7243f93614c48a4ec390bdad74907/external_api.js'), 'JaaS external API must be loaded on demand');
assert(!source.includes('JAAS_PRIVATE_KEY') && !source.includes('BEGIN PRIVATE KEY'), 'JaaS private signing key must never be exposed in the browser');
assert(source.includes('db.channel(`chronus-live:session:${sessionId}`, { config: { private: true, presence: { key } } })'), 'session-scoped private room presence subscription missing');
assert(source.includes('function getActiveSessionId()'), 'validated active session selection missing');

// Returning through the plain #/live navigation link must retain the current
// session; only an explicit session parameter may replace or clear it.
{
  const start = source.indexOf('  function getActiveSessionId() {');
  const end = source.indexOf('  function participantById(', start);
  assert.ok(start >= 0 && end > start, 'active session resolver must remain independently testable');
  const resolver = source.slice(start, end);
  const sandbox = {
    activeSessionId: '',
    window: { location: { hash: '#/live?session=123e4567-e89b-42d3-a456-426614174000' } },
    URLSearchParams
  };
  vm.createContext(sandbox);
  vm.runInContext(resolver, sandbox);
  assert.equal(sandbox.getActiveSessionId(), '123e4567-e89b-42d3-a456-426614174000',
    'LIVE must read the selected session from its explicit URL parameter');
  sandbox.window.location.hash = '#/sheet';
  assert.equal(sandbox.getActiveSessionId(), '123e4567-e89b-42d3-a456-426614174000',
    'navigating to the sheet must not discard the active session');
  sandbox.window.location.hash = '#/live';
  assert.equal(sandbox.getActiveSessionId(), '123e4567-e89b-42d3-a456-426614174000',
    'returning through the plain LIVE link must reuse the existing session');
  sandbox.window.location.hash = '#/live?session=';
  assert.equal(sandbox.getActiveSessionId(), '',
    'an explicit empty session parameter must clear the selection');
}
assert(source.includes("activeSessionId = '';") &&
  source.includes("window.location.hash = '#/live';"),
  'manually clearing the session selector must explicitly clear the active session');
assert(source.includes('chronus-live-session-select'), 'authorized session selector missing');
assert(source.includes("channel.on('presence', { event: 'sync' }, applyPresenceState)"), 'presence sync handler missing');
assert(source.includes("channel.on('presence', { event: 'join' }, applyPresenceState)"), 'presence join handler missing');
assert(source.includes("channel.on('presence', { event: 'leave' }, applyPresenceState)"), 'presence leave handler missing');
assert(source.includes('await channel.track({ user_id: user.id, display_name: currentIdentity.displayName, character_name: character })'), 'authenticated participant tracking missing');
assert(source.includes('presenceChannel.presenceState?.()'), 'participant list must use actual Realtime presence');
assert(source.includes('isLocalPreview() ? DEFAULT_PARTICIPANTS.map'), 'fake participants must be restricted to local preview');
assert(source.includes("launcher.click()"), 'existing dice roller integration missing');
assert(source.includes(".from('characters')"), 'existing character data integration missing');
assert(source.includes(".from('portraits')"), 'existing portrait storage integration missing');
assert(source.includes(".download(`${user.id}/portrait`)"), 'current-user portrait path missing');
assert(source.includes("state: participant.camera ? 'camera' : (hasSource ? 'portrait' : 'empty')"), 'missing portraits must render an explicit empty state');
assert(source.includes("local.portrait = null"), 'portrait hydration must clear stale or demonstration portraits');
assert(source.includes("local.cameraArt = null"), 'camera simulation must not retain stale or demonstration art');
assert(source.includes('portraitHydrationId'), 'portrait hydration must reject stale async responses');
assert(source.includes('ainda não possui foto cadastrada na ficha'), 'missing portrait must be explained without claiming a live camera');
assert(source.includes('textContent'), 'dynamic participant content must use textContent');
assert(source.includes('aria-live="polite"'), 'live announcements missing');

for (const forbidden of [
  'getUserMedia(',
  'LIVEKIT_API_SECRET',
  'LIVEKIT_SECRET_KEY',
  'service_role',
  'roomAdmin',
  'MediaRecorder('
]) {
  assert(!source.includes(forbidden), `prototype must not contain production media/secret capability: ${forbidden}`);
}

for (const forbiddenParticipantArt of [
  'assets/art/v132-hero-berlin.webp',
  'assets/art/v132-npc-contact.webp',
  'assets/art/npc-known.webp',
  'assets/art/v132-npc-unknown.webp',
  'assets/art/v132-npc-threat.webp'
]) {
  assert(!source.includes(forbiddenParticipantArt), `LIVE must not use demonstration participant art: ${forbiddenParticipantArt}`);
}



assert(css.includes('#view-live'), 'CHRONUS LIVE stylesheet must be scoped');
assert(!css.includes('#view-sheet'), 'CHRONUS LIVE styles must not touch the digital sheet');
assert(css.includes('@media (max-width: 720px)'), 'mobile layout breakpoint missing');
assert(css.includes('@media (prefers-reduced-motion: reduce)'), 'reduced-motion fallback missing');
assert(css.includes(':focus-visible'), 'keyboard focus treatment missing');
assert(css.includes('.chronus-live-media.is-camera-off'), 'portrait fallback styling missing');
assert(css.includes('.chronus-live-media.is-media-empty'), 'empty portrait state styling missing');
assert(css.includes('.chronus-live-participant.is-speaking'), 'active-speaker styling missing');
assert(css.includes('body.in-live-mode .chronus-dice-launcher'), 'global dice launcher must not overlap the live room');
assert(css.includes('body.in-live-mode .chronus-audio-dock'), 'global audio dock must not overlap the live room');
assert(css.includes('min-width: 0'), 'live grid items need an intrinsic overflow guard');
assert(editorialCss.includes('.nav-links-desktop > .nav-desktop-collapsible'), 'desktop navigation must hide secondary routes semantically');
assert(!editorialCss.includes('.nav-links-desktop > li:nth-child'), 'route visibility must not depend on fragile list positions');
assert(preview.includes("page.route('https://cdn.jsdelivr.net/**'"), 'visual QA must isolate Supabase network access');
assert(preview.includes("page.route('https://www.youtube.com/iframe_api'"), 'visual QA must isolate YouTube network access');
assert(preview.includes("waitUntil: 'domcontentloaded'"), 'visual QA must not wait indefinitely for third-party network idle');

const context = { window: {} };
vm.createContext(context);
vm.runInContext(source, context);
assert.strictEqual(context.window.ChronusLiveV140.mode, 'presence-enabled');
assert.strictEqual(context.window.ChronusLiveV140.marker, 'v1.4.0-prototype');
assert.strictEqual(context.window.ChronusLiveV140.mediaStateFor({ camera: false, portrait: null, cameraArt: null }), 'empty');
assert.strictEqual(context.window.ChronusLiveV140.mediaStateFor({ camera: false, portrait: 'blob:sheet-photo', cameraArt: null }), 'portrait');
assert.strictEqual(context.window.ChronusLiveV140.mediaStateFor({ camera: true, portrait: null, cameraArt: null }), 'camera');


// A permanently closed presence channel must remount the same session with bounded backoff.
assert(source.includes('function schedulePresenceRecovery(sessionId, generation, channel)'), 'closed presence recovery scheduler missing');
assert(source.includes('Math.min(1000 * (2 ** presenceRecoveryAttempt), 30000)'), 'presence recovery backoff must be bounded');
assert(source.includes('presenceRecoveryAttempt = 0;'), 'successful presence reconnect and unmount must reset recovery backoff');
assert(source.includes("schedulePresenceRecovery(sessionId, generation, channel)"), 'CLOSED presence status must schedule automatic recovery');
assert(source.includes("connectPresence(isRecovery = false)"), 'presence reconnect must distinguish automatic recovery from a new session mount');
assert(source.includes('let presenceConnectPromise = null;') && source.includes('presenceConnectPromise && presenceConnectSessionId === requestedSessionId'), 'overlapping LIVE hydration requests must share one pending presence connection');
assert(source.includes('function performConnectPresence(isRecovery = false)'), 'presence validation must run behind the single-flight connection guard');
assert(source.includes('if (!isRecovery && presenceChannel && presenceSessionId === requestedSessionId)'), 'a pending same-session channel must be reused before SUBSCRIBED');
assert(source.includes("'Canal encerrado · tentando restabelecer…'"), 'closed presence channel must show automatic recovery state');
assert(source.includes('let jaasStartGeneration = 0;'), 'JaaS startup generation guard must be initialized');
assert(source.includes('jaasStartGeneration += 1;'), 'stopping JaaS must invalidate pending startup work');
assert(source.includes('startGeneration === jaasStartGeneration'), 'only the newest JaaS startup may create or control the call');
assert(source.includes('jaasStartPromise === startPromise'), 'an older JaaS startup must not clear a newer startup lock');
assert(source.includes("jaasSessionId === sessionId;"), 'JaaS startup must remain valid while the persistent call is docked on another route');

// Multiple tabs for one account must collapse to one participant deterministically.
{
  const start = source.indexOf('  function applyPresenceState() {');
  const end = source.indexOf('  function clearPresenceRecoveryTimer()', start);
  assert.ok(start >= 0 && end > start, 'presence reducer must remain independently testable');
  const reducer = source.slice(start, end);
  const payloads = {
    'z-tab': [{ user_id: 'player-b', display_name: 'Nome da aba Z', character_name: 'Personagem Z' }],
    'a-tab': [{ user_id: 'player-b', display_name: 'Nome da aba A', character_name: 'Personagem A' }],
    'zz-local': [{ user_id: 'player-local', display_name: 'Outro nome', character_name: 'Outro personagem' }]
  };
  let renders = 0;
  const sandbox = {
    presenceChannel: { presenceState: () => payloads },
    presenceKey: 'zz-local',
    currentIdentity: { displayName: 'Minha conta', role: 'player' },
    state: { participants: [], spotlightId: '' },
    renderAll() { renders += 1; }
  };
  vm.createContext(sandbox);
  vm.runInContext(reducer, sandbox);
  sandbox.applyPresenceState();
  assert.equal(sandbox.state.participants.length, 2, 'two tabs from one account must render as one participant');
  const remote = sandbox.state.participants.find(item => item.userId === 'player-b');
  assert.equal(remote.id, 'player-b:a-tab', 'non-local duplicate tabs must use the same deterministic key');
  assert.equal(remote.characterName, 'Personagem A', 'non-local participant details must not depend on event insertion order');
  const local = sandbox.state.participants.find(item => item.isLocal);
  assert.equal(local.id, 'player-local:zz-local', 'the current tab must retain priority for its own account');
  assert.equal(local.playerName, 'Minha conta', 'the local participant must use the authenticated identity');
  assert.equal(renders, 1, 'a presence reconciliation must render once');
}

// Scheduler tests use a virtual clock so no network or real waiting is needed.
{
  const start = source.indexOf('  function schedulePresenceRecovery(');
  const end = source.indexOf('  async function disconnectPresence()', start);
  assert.ok(start >= 0 && end > start, 'presence recovery scheduler must remain independently testable');
  const scheduler = source.slice(start, end);
  const scheduled = [];
  const sandbox = {
    presenceRecoveryTimer: null,
    presenceRecoveryAttempt: 0,
    presenceGeneration: 9,
    presenceChannel: null,
    window: { location: { hash: '#/live?session=session-a' } },
    getActiveSessionId: () => {
      const hash = sandbox.window.location.hash || '';
      const match = hash.match(/[?&]session=([^&]+)/);
      return hash.startsWith('#/live') && match ? decodeURIComponent(match[1]) : '';
    },
    setTimeout(callback, delay) { scheduled.push({ callback, delay }); return scheduled.length; },
    connectPresence: (isRecovery) => { sandbox.recoveryCalls.push(isRecovery); },
    recoveryCalls: []
  };
  vm.createContext(sandbox);
  vm.runInContext(scheduler, sandbox);
  const channel = { id: 'presence-a' };
  sandbox.presenceChannel = channel;
  sandbox.schedulePresenceRecovery('session-a', 9, channel);
  sandbox.schedulePresenceRecovery('session-a', 9, channel);
  assert.equal(scheduled.length, 1, 'only one presence recovery timer may be pending');
  assert.equal(scheduled[0].delay, 1000, 'first presence recovery must wait one second');
  scheduled[0].callback();
  assert.deepEqual(sandbox.recoveryCalls, [true], 'valid recovery must revalidate and reconnect the presence channel');
  sandbox.presenceGeneration = 10;
  sandbox.schedulePresenceRecovery('session-a', 9, channel);
  assert.equal(scheduled[1].delay, 2000, 'subsequent presence retries must use exponential backoff');
  scheduled[1].callback();
  assert.equal(sandbox.recoveryCalls.length, 1, 'stale presence generation must not reconnect');
  sandbox.presenceGeneration = 11;
  sandbox.schedulePresenceRecovery('session-a', 11, channel);
  sandbox.window.location.hash = '#/sheet';
  scheduled[2].callback();
  assert.equal(sandbox.recoveryCalls.length, 1, 'leaving LIVE must prevent a delayed presence reconnect');
}

// A recovered presence must cancel an already scheduled retry.
{
  const start = source.indexOf('  function clearPresenceRecoveryTimer() {');
  const end = source.indexOf('  function schedulePresenceRecovery(', start);
  assert.ok(start >= 0 && end > start, 'presence retry cleanup must remain independently testable');
  const cleanup = source.slice(start, end);
  const cleared = [];
  const sandbox = {
    presenceRecoveryTimer: 41,
    clearTimeout(timer) { cleared.push(timer); }
  };
  vm.createContext(sandbox);
  vm.runInContext(cleanup, sandbox);
  sandbox.clearPresenceRecoveryTimer();
  assert.deepEqual(cleared, [41], 'successful presence must cancel the pending retry timer');
  assert.strictEqual(sandbox.presenceRecoveryTimer, null, 'cleared retry timer must no longer be pending');
  sandbox.clearPresenceRecoveryTimer();
  assert.deepEqual(cleared, [41], 'clearing an absent retry timer must be harmless');
}

// A subscribed channel is not healthy until the participant has been tracked successfully.
{
  const start = source.indexOf("if (status === 'SUBSCRIBED') {");
  const end = source.indexOf("} else if (status === 'CHANNEL_ERROR'", start);
  assert.ok(start >= 0 && end > start, 'presence subscription callback must expose the tracking result path');
  const callback = source.slice(start, end);
  const success = callback.indexOf("if (result === 'ok')");
  const cleanup = callback.indexOf('clearPresenceRecoveryTimer();');
  const reset = callback.indexOf('presenceRecoveryAttempt = 0;');
  assert.ok(success >= 0 && cleanup > success && reset > cleanup, 'successful participant tracking must cancel pending recovery before resetting backoff');
  assert(callback.includes('schedulePresenceRecovery(sessionId, generation, channel);'), 'failed or rejected participant tracking must schedule automatic recovery');
  assert(callback.includes('Tentando publicar presença novamente…'), 'non-ok tracking result must expose its recovery state');
  assert(callback.includes('Tentando restabelecer a presença automaticamente…'), 'rejected tracking promise must expose its recovery state');
}

// Recovery diagnostics must measure the full interruption until presence is tracked again.
assert(source.includes('let presenceInterruptedAt = 0;'), 'presence interruption timestamp must be initialized');
assert(source.includes('if (!presenceInterruptedAt) presenceInterruptedAt = Date.now();'),
  'repeated transport errors must preserve the start of the original interruption');
assert(source.includes('Date.now() - presenceInterruptedAt'),
  'successful tracking must report the elapsed recovery duration');
assert(source.includes("'Conexão recuperada em ' + Math.max(1, Math.round(recoveredAfterMs / 1000)) + 's · presença ativa'"),
  'the room must show a human-readable recovery duration after a real interruption');
assert(source.includes('presenceInterruptedAt = 0;'),
  'new sessions, successful recovery, and disconnect must reset the diagnostic timer');
assert(source.includes("'Aguardando reconexão automática do Supabase'"),
  'temporary Realtime failures must explain that automatic reconnection is in progress');

console.log('v1.4.0 CHRONUS LIVE prototype QA: PASS');
