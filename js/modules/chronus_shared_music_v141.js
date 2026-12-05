/**
 * CHRONUS LIVE v1.4.1 — trilha ambiente compartilhada por sessão.
 * O Narrador controla uma faixa do YouTube; os membros recebem o estado via
 * Supabase Realtime Broadcast e recuperam o estado persistido ao entrar.
 */
window.ChronusSharedMusicV141 = (function() {
  'use strict';

  const TABLE = 'chronus_live_music';
  const EVENT = 'chronus_music';
  const API_URL = 'https://www.youtube.com/iframe_api';
  let root = null;
  let db = null;
  let channel = null;
  let sessionId = '';
  let identity = null;
  let player = null;
  let playerReady = false;
  let playerVideoId = '';
  let apiPromise = null;
  let syncTimer = null;
  let activated = false;
  let volume = 35;
  let lastUpdate = 0;
  let state = emptyState();

  function emptyState() {
    return { session_id: '', video_id: null, playback_state: 'stopped', position_seconds: 0, started_at: null, updated_at: null, updated_by: null };
  }

  function el(id) { return root?.querySelector('#' + id) || null; }

  function mountUI(container) {
    root = container || document.getElementById('chronus-live-root');
    if (!root || el('chronus-live-music')) return Boolean(root);
    const section = document.createElement('section');
    section.id = 'chronus-live-music';
    section.className = 'chronus-live-music';
    section.setAttribute('aria-labelledby', 'chronus-live-music-title');
    section.innerHTML = `
      <div class="chronus-live-music-heading">
        <div><span>AMBIENTE SONORO</span><h2 id="chronus-live-music-title">Trilha compartilhada</h2></div>
        <small id="chronus-live-music-status" role="status" aria-live="polite">Aguardando o Narrador</small>
      </div>
      <div id="chronus-live-music-narrator" class="chronus-live-music-narrator" hidden>
        <label for="chronus-live-music-url">Link de um vídeo do YouTube</label>
        <div class="chronus-live-music-url-row">
          <input id="chronus-live-music-url" type="url" inputmode="url" autocomplete="off" placeholder="https://www.youtube.com/watch?v=..." maxlength="500">
          <button type="button" id="chronus-live-music-load">Definir faixa</button>
        </div>
        <div class="chronus-live-music-actions">
          <button type="button" id="chronus-live-music-play" disabled>▶ Reproduzir para todos</button>
          <button type="button" id="chronus-live-music-pause" disabled>Ⅱ Pausar</button>
          <button type="button" id="chronus-live-music-stop" disabled>■ Parar</button>
        </div>
      </div>
      <div id="chronus-live-music-player-wrap" class="chronus-live-music-player-wrap" hidden>
        <div id="chronus-live-music-yt" class="chronus-live-music-yt" aria-label="Reprodutor de música compartilhada"></div>
      </div>
      <div id="chronus-live-music-local-controls" class="chronus-live-music-local-controls" hidden>
        <button type="button" id="chronus-live-music-activate" hidden>Ativar áudio</button>
        <label for="chronus-live-music-volume">Seu volume</label>
        <input id="chronus-live-music-volume" type="range" min="0" max="100" value="35">
        <output id="chronus-live-music-volume-value" for="chronus-live-music-volume">35%</output>
      </div>
      <p class="chronus-live-music-note">A faixa e os comandos são compartilhados nesta sessão. Cada participante controla apenas o próprio volume; o navegador pode exigir um clique para liberar o áudio.</p>
    `;
    const stage = root.querySelector('#chronus-live-stage');
    if (stage?.parentNode) stage.parentNode.insertBefore(section, stage);
    else root.appendChild(section);
    bindControls();
    return true;
  }

  function status(message) {
    const node = el('chronus-live-music-status');
    if (node) node.textContent = message;
  }

  function parseVideoId(value) {
    const raw = String(value || '').trim();
    if (!raw || raw.length > 500) return '';
    try {
      const url = new URL(raw);
      const host = url.hostname.toLowerCase().replace(/^www\./, '');
      let id = '';
      if (host === 'youtu.be') id = url.pathname.split('/').filter(Boolean)[0] || '';
      else if (['youtube.com', 'm.youtube.com', 'music.youtube.com', 'youtube-nocookie.com'].includes(host)) {
        if (url.pathname === '/watch') id = url.searchParams.get('v') || '';
        else {
          const parts = url.pathname.split('/').filter(Boolean);
          if (['embed', 'shorts', 'live'].includes(parts[0])) id = parts[1] || '';
        }
      }
      return /^[A-Za-z0-9_-]{11}$/.test(id) ? id : '';
    } catch (_) { return ''; }
  }

  function syncUI() {
    const isNarrator = identity?.role === 'narrator';
    const hasTrack = Boolean(state.video_id);
    const panel = el('chronus-live-music-narrator');
    const load = el('chronus-live-music-load');
    const play = el('chronus-live-music-play');
    const pause = el('chronus-live-music-pause');
    const stop = el('chronus-live-music-stop');
    const activate = el('chronus-live-music-activate');
    const playerWrap = el('chronus-live-music-player-wrap');
    const localControls = el('chronus-live-music-local-controls');
    if (panel) panel.hidden = !isNarrator;
    if (load) load.disabled = !isNarrator || !sessionId;
    if (play) play.disabled = !isNarrator || !hasTrack || state.playback_state === 'playing';
    if (pause) pause.disabled = !isNarrator || !hasTrack || state.playback_state !== 'playing';
    if (stop) stop.disabled = !isNarrator || !hasTrack || state.playback_state === 'stopped';
    if (activate) activate.hidden = activated || !hasTrack;
    if (playerWrap) playerWrap.hidden = !hasTrack;
    if (localControls) localControls.hidden = !hasTrack;
    const slider = el('chronus-live-music-volume');
    const output = el('chronus-live-music-volume-value');
    if (slider && document.activeElement !== slider) slider.value = String(volume);
    if (output) output.textContent = volume + '%';
  }

  function currentPosition() {
    if (playerReady && player?.getCurrentTime) {
      const current = Number(player.getCurrentTime());
      if (Number.isFinite(current) && current >= 0) return current;
    }
    const base = Number(state.position_seconds) || 0;
    if (state.playback_state !== 'playing' || !state.started_at) return base;
    const started = Date.parse(state.started_at);
    return Number.isFinite(started) ? Math.max(0, base + (Date.now() - started) / 1000) : base;
  }

  function applyPlayback() {
    if (!playerReady || !player || !state.video_id) return;
    const videoId = state.video_id;
    const position = currentPosition();
    try {
      if (state.playback_state === 'stopped') {
        player.stopVideo();
        return;
      }
      if (state.playback_state === 'paused') {
        if (playerVideoId !== videoId) {
          player.cueVideoById({ videoId, startSeconds: position });
          playerVideoId = videoId;
        } else {
          player.seekTo(position, true);
          player.pauseVideo();
        }
        return;
      }
      if (state.playback_state === 'playing') {
        if (playerVideoId !== videoId) {
          playerVideoId = videoId;
          player.loadVideoById({ videoId, startSeconds: position });
        } else {
          const actual = Number(player.getCurrentTime?.() || 0);
          if (Math.abs(actual - position) > 2.5) player.seekTo(position, true);
          if (activated) player.unMute();
          else player.mute();
          player.playVideo();
        }
        player.setVolume(volume);
        if (activated) player.unMute();
        else player.mute();
      }
    } catch (error) {
      console.warn('CHRONUS LIVE: falha ao sincronizar a trilha.', error);
      status('Não foi possível sincronizar o vídeo');
    }
  }

  function ensurePlayer() {
    if (player || !state.video_id) return;
    const host = el('chronus-live-music-yt');
    if (!host) return;
    void ensureApi().then(() => {
      if (player || !host.isConnected || !state.video_id) return;
      try {
        player = new window.YT.Player(host, {
          width: '100%',
          height: '180',
          videoId: state.video_id,
          host: 'https://www.youtube-nocookie.com',
          playerVars: { autoplay: 0, controls: 0, disablekb: 1, fs: 0, modestbranding: 1, origin: window.location.origin, playsinline: 1, rel: 0 },
          events: {
            onReady: event => {
              player = event.target;
              playerReady = true;
              player.setVolume(volume);
              applyPlayback();
              if (syncTimer !== null) clearInterval(syncTimer);
              syncTimer = window.setInterval(() => {
                if (!playerReady || state.playback_state !== 'playing') return;
                const target = currentPosition();
                const actual = Number(player.getCurrentTime?.() || 0);
                if (Math.abs(actual - target) > 3) player.seekTo(target, true);
              }, 12000);
              syncUI();
            },
            onStateChange: event => {
              if (event.data === window.YT?.PlayerState?.PLAYING) {
                status(activated ? 'Reproduzindo para a sessão' : 'Reproduzindo · clique em Ativar áudio');
              }
            },
            onError: event => {
              console.warn('CHRONUS LIVE: erro do YouTube na trilha.', event.data);
              status('Vídeo indisponível ou bloqueado pelo YouTube');
            }
          }
        });
      } catch (error) {
        console.warn('CHRONUS LIVE: falha ao criar o reprodutor.', error);
        status('Falha ao abrir o reprodutor do YouTube');
      }
    }).catch(error => {
      console.warn('CHRONUS LIVE: API do YouTube indisponível.', error);
      status('Não foi possível carregar o YouTube');
    });
  }

  function ensureApi() {
    if (window.YT?.Player) return Promise.resolve();
    if (apiPromise) return apiPromise;
    apiPromise = new Promise((resolve, reject) => {
      const previousReady = window.onYouTubeIframeAPIReady;
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        if (window.YT?.Player) resolve();
        else reject(new Error('API do YouTube não disponibilizou o reprodutor.'));
      };
      window.onYouTubeIframeAPIReady = function() {
        if (typeof previousReady === 'function') previousReady();
        finish();
      };
      const existing = document.querySelector('script[src="https://www.youtube.com/iframe_api"]');
      if (!existing) {
        const script = document.createElement('script');
        script.src = API_URL;
        script.async = true;
        script.addEventListener('error', () => {
          apiPromise = null;
          reject(new Error('Falha ao carregar a API do YouTube.'));
        }, { once: true });
        document.head.appendChild(script);
      } else {
        existing.addEventListener('error', () => {
          apiPromise = null;
          reject(new Error('Falha ao carregar a API do YouTube.'));
        }, { once: true });
      }
      window.setTimeout(finish, 10000);
    });
    return apiPromise;
  }

  function applyState(incoming) {
    if (!incoming || incoming.session_id !== sessionId) return;
    const changedAt = Date.parse(incoming.updated_at || '') || Date.now();
    if (changedAt < lastUpdate) return;
    lastUpdate = changedAt;
    state = {
      session_id: incoming.session_id,
      video_id: incoming.video_id || null,
      playback_state: ['playing', 'paused', 'stopped'].includes(incoming.playback_state) ? incoming.playback_state : 'stopped',
      position_seconds: Math.max(0, Number(incoming.position_seconds) || 0),
      started_at: incoming.started_at || null,
      updated_at: incoming.updated_at || null,
      updated_by: incoming.updated_by || null
    };
    const input = el('chronus-live-music-url');
    if (input && document.activeElement !== input) input.value = state.video_id ? 'https://www.youtube.com/watch?v=' + state.video_id : '';
    if (state.video_id) {
      ensurePlayer();
      if (playerReady) {
        if (playerVideoId !== state.video_id) playerVideoId = '';
        applyPlayback();
      }
    } else if (playerReady) {
      try { player.stopVideo(); } catch (_) {}
      playerVideoId = '';
    }
    status(state.playback_state === 'playing' ? 'Reproduzindo para a sessão'
      : state.playback_state === 'paused' ? 'Faixa carregada · pausada' : 'Trilha parada');
    syncUI();
  }

  async function refresh() {
    if (!db || !sessionId || !channel) return;
    try {
      const { data, error } = await db.from(TABLE)
        .select('session_id, video_id, playback_state, position_seconds, started_at, updated_by, updated_at')
        .eq('session_id', sessionId)
        .maybeSingle();
      if (error) throw error;
      if (!channel || !sessionId) return;
      if (data) applyState(data);
      else if (lastUpdate === 0) {
        state = { ...emptyState(), session_id: sessionId };
        status('Aguardando o Narrador');
        syncUI();
      }
    } catch (error) {
      console.warn('CHRONUS LIVE: não foi possível recuperar a trilha.', error);
      status('Falha ao carregar a trilha compartilhada');
    }
  }

  async function publish(next) {
    if (!db || !channel || !sessionId || identity?.role !== 'narrator') {
      status('Somente o Narrador conectado pode controlar a trilha');
      return false;
    }
    const record = {
      session_id: sessionId,
      video_id: next.video_id || null,
      playback_state: next.playback_state,
      position_seconds: Math.max(0, Number(next.position_seconds) || 0),
      started_at: next.started_at || null,
      updated_by: identity.userId,
      updated_at: new Date().toISOString()
    };
    status('Salvando comando da trilha…');
    try {
      const { data, error } = await db.from(TABLE)
        .upsert(record, { onConflict: 'session_id' })
        .select('session_id, video_id, playback_state, position_seconds, started_at, updated_by, updated_at')
        .single();
      if (error) throw error;
      applyState(data);
      const sent = await channel.send({ type: 'broadcast', event: EVENT, payload: data });
      if (sent !== 'ok') {
        console.warn('CHRONUS LIVE: estado salvo; Broadcast não confirmou o envio.', sent);
        status('Trilha salva; aviso ao grupo não confirmou. Atualize a sala se necessário.');
        return true;
      }
      status(next.playback_state === 'playing' ? 'Reproduzindo para todos os participantes'
        : next.playback_state === 'paused' ? 'Faixa pausada para todos' : 'Trilha parada para todos');
      return true;
    } catch (error) {
      console.warn('CHRONUS LIVE: não foi possível publicar a trilha.', error);
      status(error?.message || 'Não foi possível atualizar a trilha');
      return false;
    }
  }

  function bindControls() {
    el('chronus-live-music-load')?.addEventListener('click', async () => {
      const videoId = parseVideoId(el('chronus-live-music-url')?.value);
      if (!videoId) {
        status('Cole um link válido de vídeo do YouTube');
        el('chronus-live-music-url')?.focus();
        return;
      }
      await publish({ video_id: videoId, playback_state: 'paused', position_seconds: 0, started_at: null });
    });
    el('chronus-live-music-play')?.addEventListener('click', async () => {
      if (!state.video_id) return;
      const position = playerReady && playerVideoId === state.video_id ? currentPosition() : Number(state.position_seconds) || 0;
      await publish({ video_id: state.video_id, playback_state: 'playing', position_seconds: position, started_at: new Date().toISOString() });
    });
    el('chronus-live-music-pause')?.addEventListener('click', async () => {
      if (!state.video_id) return;
      await publish({ video_id: state.video_id, playback_state: 'paused', position_seconds: currentPosition(), started_at: null });
    });
    el('chronus-live-music-stop')?.addEventListener('click', async () => {
      if (!state.video_id) return;
      await publish({ video_id: state.video_id, playback_state: 'stopped', position_seconds: 0, started_at: null });
    });
    el('chronus-live-music-activate')?.addEventListener('click', () => {
      activated = true;
      if (playerReady) {
        try {
          player.unMute();
          player.setVolume(volume);
          if (state.playback_state === 'playing') player.playVideo();
        } catch (_) {}
      }
      status(state.playback_state === 'playing' ? 'Áudio ativado neste dispositivo' : 'Áudio liberado neste dispositivo');
      syncUI();
    });
    el('chronus-live-music-volume')?.addEventListener('input', event => {
      volume = Math.max(0, Math.min(100, Number(event.target.value) || 0));
      if (playerReady) player.setVolume(volume);
      const output = el('chronus-live-music-volume-value');
      if (output) output.textContent = volume + '%';
    });
    syncUI();
  }

  function attach(context) {
    if (!context?.db || !context?.channel || !context?.sessionId || !context?.identity) return false;
    if (channel && channel !== context.channel) detach();
    db = context.db;
    channel = context.channel;
    sessionId = context.sessionId;
    identity = context.identity;
    window.ChronusAmbientAudio?.suspendForLive?.();
    channel.on('broadcast', { event: EVENT }, message => {
      const payload = message?.payload || message;
      if (payload?.session_id === sessionId) applyState(payload);
    });
    syncUI();
    return true;
  }

  function detach() {
    if (syncTimer !== null) clearInterval(syncTimer);
    syncTimer = null;
    try { player?.stopVideo?.(); } catch (_) {}
    try { player?.destroy?.(); } catch (_) {}
    player = null;
    playerReady = false;
    playerVideoId = '';
    activated = false;
    lastUpdate = 0;
    state = emptyState();
    db = null;
    channel = null;
    sessionId = '';
    identity = null;
    const host = el('chronus-live-music-yt');
    if (host) host.replaceChildren();
    syncUI();
    window.ChronusAmbientAudio?.resumeAfterLive?.();
  }

  return Object.freeze({ mountUI, attach, refresh, detach });
})();
