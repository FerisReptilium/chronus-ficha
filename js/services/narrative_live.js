/**
 * CHRONUS — Sincronização de rolagens com a Mesa do Narrador
 * Registra rolagens dos jogadores e transmite INSERTs autorizados via Realtime.
 * O banco aplica RLS; o cliente nunca define o nome público do jogador.
 */
(function(root) {
  'use strict';

  const OUTCOME_LABELS = {
    exceptional_success: 'Sucesso excepcional',
    success: 'Sucesso',
    partial_success: 'Sucesso parcial',
    failure: 'Falha',
    critical_failure: 'Falha crítica'
  };

  let channel = null;
  let mountedRoot = null;
  let feedGeneration = 0;
  let feedRecoveryTimer = null;
  let feedRecoveryAttempt = 0;
  let feedHistoryRecoveryTimer = null;
  let feedHistoryRecoveryAttempt = 0;
  const records = new Map();

  function client() {
    return root.ChronusSupabase?.getClient?.() || null;
  }

  function addRecords(incoming, expectedSessionId, generation) {
    if (!expectedSessionId || generation !== feedGeneration || !mountedRoot?.isConnected) return;
    let changed = false;
    (Array.isArray(incoming) ? incoming : []).forEach(record => {
      if (!record?.id || record.session_id !== expectedSessionId || records.has(record.id)) return;
      records.set(record.id, record);
      changed = true;
    });
    if (!changed) return;
    const ordered = [...records.values()]
      .sort((a, b) => new Date(b.created_at) - new Date(a.created_at))
      .slice(0, 20);
    records.clear();
    ordered.forEach(item => records.set(item.id, item));
    renderFeed();
  }

  function addRecord(record, expectedSessionId, generation) {
    addRecords([record], expectedSessionId, generation);
  }

  function renderFeed() {
    if (!mountedRoot?.isConnected) return;
    const list = mountedRoot.querySelector('[data-roll-feed-list]');
    if (!list) return;
    list.replaceChildren();

    if (!records.size) {
      const item = document.createElement('li');
      item.className = 'chronus-live-roll-empty narrator-roll-feed-empty';
      item.textContent = 'Nenhuma rolagem compartilhada nesta sessão ainda.';
      list.appendChild(item);
      return;
    }

    [...records.values()].forEach(record => {
      const item = document.createElement('li');
      item.className = 'chronus-live-roll-event narrator-roll-event';
      const marker = document.createElement('span');
      marker.className = 'chronus-live-feed-marker';
      marker.setAttribute('aria-hidden', 'true');
      const copy = document.createElement('div');
      const player = document.createElement('strong');
      player.textContent = record.player_display_name || 'Jogador';
      const title = document.createElement('p');
      title.textContent = [record.character_name, record.action_label].filter(Boolean).join(' — ');
      const dice = document.createElement('p');
      dice.className = 'chronus-live-roll-dice';
      dice.textContent = (record.dice || []).map(die =>
        'd' + die.sides + ': ' + die.value + (die.determination ? ' (Determinação)' : '')
      ).join(' · ');
      const result = document.createElement('strong');
      result.className = 'chronus-live-roll-result';
      result.textContent = (OUTCOME_LABELS[record.outcome] || record.outcome) +
        ' · Maior ' + record.highest_result + ' · Dif. ' + record.difficulty +
        ' · Margem ' + (record.margin > 0 ? '+' : '') + record.margin;
      if (record.acts_awarded || record.condition_awarded) {
        const consequences = [];
        if (record.acts_awarded) consequences.push('+1 Ato');
        if (record.condition_awarded) consequences.push('1 Condição');
        result.textContent += ' · ' + consequences.join(' · ');
      }
      copy.append(player, title, dice, result);
      const time = document.createElement('time');
      time.dateTime = record.created_at;
      time.textContent = new Date(record.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      item.append(marker, copy, time);
      list.appendChild(item);
    });
  }

  async function publish(record) {
    if (!record || record.type !== 'standard') return { skipped: true, reason: 'not_standard' };
    if (![4, 5, 6, 7].includes(Number(record.difficulty))) {
      return { skipped: true, reason: 'unsupported_difficulty' };
    }

    const sessionId = root.ChronusLiveV140?.getActiveSessionId?.() || '';
    if (!sessionId) return { skipped: true, reason: 'session_not_selected' };
    const db = client();
    if (!db || typeof db.from !== 'function') return { ok: false, reason: 'client_unavailable' };

    const { data: sessionData, error: sessionError } = await db.auth.getSession();
    if (sessionError || !sessionData?.session?.user) {
      return { skipped: true, reason: 'not_signed_in' };
    }

    const userId = sessionData.session.user.id;
    const { data: profile, error: profileError } = await db
      .from('profiles')
      .select('role')
      .eq('id', userId)
      .maybeSingle();

    if (profileError) return { ok: false, reason: 'profile_unavailable' };
    if (profile?.role !== 'player') return { skipped: true, reason: 'not_player' };
    // The selected session may change while Auth/profile checks are in flight.
    // Never publish a late result into a session the player has already left.
    if (root.ChronusLiveV140?.getActiveSessionId?.() !== sessionId) {
      return { skipped: true, reason: 'session_changed' };
    }

    const dice = (record.dice || []).map(die => ({
      sides: Number(die.sides),
      value: Number(die.value),
      determination: die.determination === true
    }));
    const outcome = record.outcome || record.key;
    const titleParts = String(record.title || 'Teste CHRONUS').split(' · ');
    const characterName = record.spec?.characterName || (titleParts.length > 1 ? titleParts.shift() : '');
    const actionLabel = titleParts.join(' · ') || String(record.title || 'Teste CHRONUS');
    const payload = {
      session_id: sessionId,
      character_name: characterName,
      action_label: actionLabel.slice(0, 160),
      roll_mode: record.mode === 'Rolagem rápida' ? 'Rolagem rápida' : 'Teste guiado',
      dice,
      difficulty: Number(record.difficulty),
      highest_result: Number(record.best),
      margin: Number(record.margin),
      outcome,
      narrative_authority: record.narrative?.authority || 'narrator',
      acts_awarded: Number(record.consequences?.acts || 0),
      condition_awarded: record.consequences?.condition === true,
      determination_used: dice.some(die => die.determination)
    };

    const { error } = await db.from('chronus_roll_events').insert(payload);
    if (error) {
      console.warn('CHRONUS: não foi possível compartilhar a rolagem com a mesa.', error);
      return { ok: false, reason: 'insert_failed' };
    }
    return { ok: true };
  }

  async function removeChannelSafely(db, previous, context) {
    if (!previous || typeof db?.removeChannel !== 'function') return;
    try {
      await db.removeChannel(previous);
    } catch (error) {
      // A stale channel must not prevent the next session feed from mounting.
      console.warn('CHRONUS: falha ao remover canal Realtime anterior (' + context + ').', error);
    }
  }

  function scheduleFeedRecovery(container, sessionId, generation) {
    if (feedRecoveryTimer !== null) return;
    const delay = Math.min(1000 * (2 ** feedRecoveryAttempt), 30000);
    feedRecoveryAttempt += 1;
    feedRecoveryTimer = setTimeout(() => {
      feedRecoveryTimer = null;
      if (generation !== feedGeneration || mountedRoot !== container || !container?.isConnected) return;
      void mountSharedRollFeed(container, sessionId);
    }, delay);
  }

  async function mountSharedRollFeed(container, sessionId) {
    if (!container) return;
    if (feedRecoveryTimer !== null) clearTimeout(feedRecoveryTimer);
    if (feedHistoryRecoveryTimer !== null) clearTimeout(feedHistoryRecoveryTimer);
    feedRecoveryTimer = null;
    feedHistoryRecoveryTimer = null;
    feedHistoryRecoveryAttempt = 0;
    const generation = ++feedGeneration;
    const previous = channel;
    channel = null;
    if (previous) await removeChannelSafely(client(), previous, 'troca de sessão');
    if (generation !== feedGeneration) return;
    records.clear();
    mountedRoot = container;
    container.replaceChildren();

    const heading = document.createElement('div');
    heading.className = 'chronus-live-section-title';
    const title = document.createElement('h2');
    title.id = 'chronus-live-feed-title';
    title.textContent = 'Rolagens da mesa';
    const status = document.createElement('span');
    status.className = 'chronus-live-roll-status';
    status.setAttribute('role', 'status');
    status.textContent = 'Conectando…';
    heading.append(title, status);
    const list = document.createElement('ol');
    list.dataset.rollFeedList = 'true';
    list.setAttribute('aria-live', 'polite');
    list.setAttribute('aria-relevant', 'additions text');
    container.append(heading, list);

    if (!sessionId) {
      status.textContent = 'Selecione uma sessão para ver as rolagens';
      return;
    }
    const db = client();
    if (!db || typeof db.from !== 'function') {
      status.textContent = 'Supabase indisponível';
      return;
    }

    let historyLoaded = false;
    let historyHadFailure = false;
    let realtimeConnected = false;
    let historyPromise = null;
    let historyEpoch = 0;

    function scheduleHistoryRecovery(reason) {
      if (feedHistoryRecoveryTimer !== null) return;
      const delay = Math.min(1000 * (2 ** feedHistoryRecoveryAttempt), 30000);
      feedHistoryRecoveryAttempt += 1;
      status.textContent = (reason || 'Falha ao ler histórico') + ' · nova tentativa automática';
      feedHistoryRecoveryTimer = setTimeout(() => {
        feedHistoryRecoveryTimer = null;
        if (generation !== feedGeneration || mountedRoot !== container || !container?.isConnected) return;
        void loadRecentRolls();
      }, delay);
    }

    async function loadRecentRolls() {
      if (historyLoaded) return;
      if (historyPromise) return historyPromise;
      const requestEpoch = historyEpoch;
      const request = (async () => {
        try {
          const { data, error } = await db
            .from('chronus_roll_events')
            .select('id, session_id, player_display_name, character_name, action_label, roll_mode, dice, difficulty, highest_result, margin, outcome, narrative_authority, determination_used, acts_awarded, condition_awarded, created_at')
            .eq('session_id', sessionId)
            .order('created_at', { ascending: false })
            .limit(20);
          if (generation !== feedGeneration || requestEpoch !== historyEpoch || !mountedRoot?.isConnected) return;
          if (error) {
            historyHadFailure = true;
            status.textContent = 'Falha na consulta do histórico';
            console.warn('CHRONUS: falha ao recuperar rolagens recentes.', error);
            scheduleHistoryRecovery('Falha na consulta do histórico');
            return;
          }
          addRecords((data || []).slice().reverse(), sessionId, generation);
          historyLoaded = true;
          status.textContent = realtimeConnected
            ? historyHadFailure ? 'Histórico recuperado · sincronização ativa' : '● Sincronizada'
            : 'Histórico carregado · tempo real indisponível';
          historyHadFailure = false;
          if (feedHistoryRecoveryTimer !== null) clearTimeout(feedHistoryRecoveryTimer);
          feedHistoryRecoveryTimer = null;
          feedHistoryRecoveryAttempt = 0;
        } catch (error) {
          if (generation === feedGeneration && requestEpoch === historyEpoch && mountedRoot?.isConnected) {
            historyHadFailure = true;
            status.textContent = 'Erro ao carregar histórico';
            console.warn('CHRONUS: erro inesperado ao recuperar rolagens recentes.', error);
            scheduleHistoryRecovery('Erro ao carregar histórico');
          }
        }
      })();
      historyPromise = request;
      try {
        await request;
      } finally {
        if (historyPromise === request) historyPromise = null;
      }
    }

    if (typeof db.channel === 'function') {
      channel = db
        .channel(`chronus-rolls:session:${sessionId}`, { config: { private: true } })
        .on('postgres_changes', {
          event: 'INSERT',
          schema: 'public',
          table: 'chronus_roll_events'
        }, payload => addRecord(payload.new, sessionId, generation))
        .subscribe(subscriptionStatus => {
          if (generation !== feedGeneration || !mountedRoot?.isConnected) return;
          if (subscriptionStatus === 'SUBSCRIBED') {
            realtimeConnected = true;
            status.textContent = 'Conexão ativa · sincronizando histórico…';
          } else if (subscriptionStatus === 'CHANNEL_ERROR' || subscriptionStatus === 'TIMED_OUT') {
            realtimeConnected = false;
            status.textContent = 'Conexão perdida · reconectando…';
          } else if (subscriptionStatus === 'CLOSED') {
            realtimeConnected = false;
            status.textContent = 'Canal encerrado · reabra a sala';
          } else {
            status.textContent = 'Conectando…';
          }
          if (subscriptionStatus === 'CHANNEL_ERROR' || subscriptionStatus === 'TIMED_OUT' || subscriptionStatus === 'CLOSED') {
            realtimeConnected = false;
            historyLoaded = false;
            historyEpoch += 1;
            historyPromise = null;
            if (feedHistoryRecoveryTimer !== null) clearTimeout(feedHistoryRecoveryTimer);
            feedHistoryRecoveryTimer = null;
          }
          if (subscriptionStatus === 'SUBSCRIBED') {
            feedRecoveryAttempt = 0;
            void loadRecentRolls();
          } else if (subscriptionStatus === 'CLOSED') {
            status.textContent = 'Canal encerrado · tentando restabelecer…';
            scheduleFeedRecovery(container, sessionId, generation);
          }
        });
    } else {
      status.textContent = 'Histórico disponível · tempo real indisponível';
    }

    await loadRecentRolls();
  }

  async function unmountNarratorFeed() {
    feedGeneration += 1;
    if (feedRecoveryTimer !== null) clearTimeout(feedRecoveryTimer);
    if (feedHistoryRecoveryTimer !== null) clearTimeout(feedHistoryRecoveryTimer);
    feedRecoveryTimer = null;
    feedHistoryRecoveryTimer = null;
    feedRecoveryAttempt = 0;
    feedHistoryRecoveryAttempt = 0;
    const db = client();
    const previous = channel;
    channel = null;
    mountedRoot = null;
    records.clear();
    if (previous) await removeChannelSafely(db, previous, 'saída da sala');
  }

  root.ChronusNarrativeLive = Object.freeze({
    publish,
    mountSharedRollFeed,
    unmountSharedRollFeed: unmountNarratorFeed
  });
})(window);
