/**
 * CHRONUS LIVE v1.4.0 — protótipo visual seguro da sala de sessão.
 *
 * Esta fase não acessa getUserMedia, não transmite mídia e não contém chaves
 * externas. O módulo valida layout, estados, acessibilidade e integração com os
 * dados já existentes do jogador antes da escolha definitiva do transporte WebRTC.
 */
window.ChronusLiveV140 = (function() {
  'use strict';

  const STYLE_HREF = 'css/chronus-live-v140.css';
  const PREVIEW_MARKER = 'v1.4.0-prototype';
  const DEFAULT_PARTICIPANTS = Object.freeze([
    Object.freeze({
      id: 'narrator',
      playerName: 'Narrador',
      characterName: 'Operador da K-17',
      role: 'Narrador',
      detail: 'Controle da crônica',
      portrait: null,
      cameraArt: null,
      camera: true,
      microphone: true,
      speaking: false
    }),
    Object.freeze({
      id: 'local',
      playerName: 'Jogador local',
      characterName: 'Desperto 01',
      role: 'Jogador',
      detail: 'Tradição não definida',
      portrait: null,
      cameraArt: null,
      camera: false,
      microphone: true,
      speaking: true,
      isLocal: true
    }),
    Object.freeze({
      id: 'player-02',
      playerName: 'Jogador 02',
      characterName: 'Desperto 02',
      role: 'Jogador',
      detail: 'Contato de campo',
      portrait: null,
      cameraArt: null,
      camera: true,
      microphone: true,
      speaking: false
    }),
    Object.freeze({
      id: 'player-03',
      playerName: 'Jogador 03',
      characterName: 'Desperto 03',
      role: 'Jogador',
      detail: 'Especialista em arquivos',
      portrait: null,
      cameraArt: null,
      camera: false,
      microphone: false,
      speaking: false
    }),
    Object.freeze({
      id: 'player-04',
      playerName: 'Jogador 04',
      characterName: 'Desperto 04',
      role: 'Jogador',
      detail: 'Observador do Véu',
      portrait: null,
      cameraArt: null,
      camera: false,
      microphone: true,
      speaking: false
    })
  ]);

  let initialized = false;
  let rendered = false;
  let portraitObjectUrl = '';
  let portraitHydrationId = 0;
  let presenceChannel = null;
  let presenceSessionId = '';
  let presenceKey = '';
  let presenceGeneration = 0;
  let presenceRecoveryTimer = null;
  let presenceRecoveryAttempt = 0;
  let presenceInterruptedAt = 0;
  let membershipGeneration = 0;
  let sessionSelectionGeneration = 0;
  let presenceStatus = 'Desconectado';
  let presenceConnectPromise = null;
  let presenceConnectSessionId = '';
  let jaasApi = null;
  let jaasSessionId = '';
  let jaasStartPromise = null;
  let jaasStartGeneration = 0;
  let jaasScriptPromise = null;
  let jaasAudioMuted = true;
  let jaasVideoMuted = true;
  let jaasJoined = false;
  let currentIdentity = null;
  let activeSessionId = '';
  let state = createInitialState();

  function createInitialState() {
    return {
      participants: isLocalPreview() ? DEFAULT_PARTICIPANTS.map(participant => ({ ...participant })) : [],
      spotlightId: isLocalPreview() ? 'narrator' : '',
      layout: 'focus',
      screenShare: false
    };
  }

  function ensureStylesheet() {
    let link = document.querySelector('link[data-chronus-live="v140"]');
    if (!link) {
      link = document.createElement('link');
      link.rel = 'stylesheet';
      link.dataset.chronusLive = 'v140';
      document.head.appendChild(link);
    }
    // Sempre sincroniza a versão do CSS, inclusive se o link já existir.
    const stylesheetUrl = STYLE_HREF + '?v=155';
    if (!link.href.endsWith(stylesheetUrl)) link.href = stylesheetUrl;
  }

  function isLocalPreview() {
    const location = window.location;
    if (!location) return false;
    const localHost = location.hostname === '127.0.0.1' || location.hostname === 'localhost';
    const hash = location.hash || '';
    const query = hash.includes('?') ? hash.split('?')[1] : '';
    return localHost && new URLSearchParams(query).get('preview') === '1';
  }

  function getRoot() {
    return document.getElementById('chronus-live-root');
  }

  function getActiveSessionId() {
    const hash = window.location.hash || '';
    if (hash.startsWith('#/live')) {
      const query = hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : '';
      const params = new URLSearchParams(query);
      // A plain #/live link is a return to the room, not a request to discard
      // the selected session. Only an explicit session parameter may replace it.
      if (params.has('session')) {
        const value = params.get('session') || '';
        activeSessionId = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value) ? value : '';
      }
    }
    return activeSessionId;
  }

  function participantById(id) {
    return state.participants.find(participant => participant.id === id) || state.participants[0];
  }

  function createElement(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text !== undefined && text !== null) element.textContent = String(text);
    return element;
  }

  function createIcon(name) {
    const icons = {
      camera: '▣',
      cameraOff: '▧',
      microphone: '●',
      microphoneOff: '○',
      share: '▤',
      grid: '▦',
      focus: '◉',
      leave: '×',
      dice: '◆'
    };
    const icon = createElement('span', 'chronus-live-control-icon', icons[name] || '✦');
    icon.setAttribute('aria-hidden', 'true');
    return icon;
  }

  function mediaDescriptor(participant) {
    const source = participant.camera ? participant.cameraArt : participant.portrait;
    const hasSource = typeof source === 'string' && source.trim().length > 0;
    return Object.freeze({
      source: hasSource ? source : null,
      hasSource,
      hasPortrait: Boolean(participant.portrait),
      state: participant.camera ? 'camera' : (hasSource ? 'portrait' : 'empty')
    });
  }

  function buildShell() {
    const root = getRoot();
    if (!root) return false;

    root.innerHTML = `
      <header class="chronus-live-hero">
        <div class="chronus-live-hero-copy">
          <div class="chronus-live-eyebrow"><span aria-hidden="true"></span> Sonderstelle K-17 · canal protegido</div>
          <h1 id="chronus-live-title">CHRONUS <em>LIVE</em></h1>
          <p>Mesa virtual cinematográfica para narrativa, investigação e decisões em tempo real.</p>
        </div>
        <div class="chronus-live-prototype-badge" role="status">
          <span aria-hidden="true"></span>
          <div><strong>JaaS protegido</strong><small>Áudio, vídeo e tela em sala autenticada</small></div>
        </div>
      </header>

      <div class="chronus-live-room" aria-label="Sala CHRONUS LIVE">
        <main class="chronus-live-stage-column">
          <div class="chronus-live-room-bar">
            <div>
              <span class="chronus-live-room-code">CHRONUS LIVE / SESSÃO</span>
              <strong id="chronus-live-session-heading">Selecione uma sessão</strong>
            </div>
            <label class="chronus-live-session-picker" for="chronus-live-session-select">
              <span>Sessão ativa</span>
              <select id="chronus-live-session-select" aria-label="Selecionar sessão da mesa">
                <option value="">Carregando sessões…</option>
              </select>
            </label>
            <div class="chronus-live-room-state" id="chronus-live-participant-count"><span aria-hidden="true"></span> Aguardando participantes</div>
            <div class="chronus-live-connection-status" id="chronus-live-connection-status" role="status" aria-live="polite">
              <strong>Conectando à mesa</strong>
              <small>Validando sua sessão</small>
            </div>
          </div>

          <section id="chronus-live-session-admin" class="chronus-live-session-admin" hidden aria-labelledby="chronus-live-session-admin-title">
            <div class="chronus-live-session-admin-heading">
              <strong id="chronus-live-session-admin-title">Acesso à sessão</strong>
              <small>Somente o Narrador pode gerenciar os participantes</small>
            </div>
            <div class="chronus-live-session-admin-add">
              <label for="chronus-live-member-player">Adicionar jogador</label>
              <select id="chronus-live-member-player">
                <option value="">Carregando jogadores…</option>
              </select>
              <button type="button" id="chronus-live-member-add">Adicionar</button>
            </div>
            <ul id="chronus-live-session-members" aria-label="Jogadores autorizados"></ul>
            <p id="chronus-live-session-admin-status" role="status" aria-live="polite"></p>
          </section>

          <section id="chronus-live-narrator-console" class="chronus-live-narrator-console" hidden aria-labelledby="chronus-live-narrator-console-title">
            <div class="chronus-live-narrator-console-heading">
              <span>Console de comando</span>
              <strong id="chronus-live-narrator-console-title">Operações do Narrador</strong>
              <small>Atalhos de condução da crônica</small>
            </div>
            <div class="chronus-live-narrator-console-actions">
              <button type="button" id="chronus-live-narrator-access" disabled>Gerenciar acessos</button>
              <button type="button" id="chronus-live-narrator-roll">Abrir rolador</button>
              <a href="#/files">Evidências</a>
              <a href="#/maps">Atlas de locais</a>
            </div>
          </section>

          <div id="chronus-live-scene-prep-toggle-wrap" class="chronus-live-scene-prep-toggle-wrap" hidden>
            <button type="button" id="chronus-live-scene-prep-toggle" aria-controls="chronus-live-scene-prep" aria-expanded="true">Ocultar caderno</button>
          </div>
          <section id="chronus-live-scene-prep" class="chronus-live-scene-prep" hidden aria-labelledby="chronus-live-scene-prep-title">
            <div class="chronus-live-scene-prep-head">
              <div><span>Arquivo reservado · K-17</span><h2 id="chronus-live-scene-prep-title">Caderno de preparação de cena</h2><small>Notas privadas do Narrador, organizadas por sessão</small></div>
              <span id="chronus-live-scene-prep-status" role="status" aria-live="polite">Rascunho local</span>
            </div>
            <div class="chronus-live-scene-prep-fields">
              <label>Nome da cena<input type="text" data-scene-field="title" maxlength="100" placeholder="Ex.: O sinal sob Teufelsberg"></label>
              <label>Local e horário<input type="text" data-scene-field="location" maxlength="140" placeholder="Ex.: Berlim Ocidental · 23h40"></label>
              <label class="is-wide">Objetivo dramático<textarea data-scene-field="objective" rows="2" maxlength="500" placeholder="O que deve mudar ou ser descoberto nesta cena?"></textarea></label>
              <label class="is-wide">Atmosfera e descrição de abertura<textarea data-scene-field="atmosphere" rows="3" maxlength="900" placeholder="Sensações, sons, clima, primeira imagem apresentada aos jogadores…"></textarea></label>
              <label>Pistas e informações<textarea data-scene-field="clues" rows="3" maxlength="700" placeholder="Pistas, revelações e informações que podem surgir…"></textarea></label>
              <label>NPCs e elementos em cena<textarea data-scene-field="npcs" rows="3" maxlength="700" placeholder="Personagens, motivações e detalhes importantes…"></textarea></label>
            </div>
            <div class="chronus-live-scene-prep-checks" aria-label="Lista de preparação da cena">
              <label><input type="checkbox" data-scene-check="ambience"> Atmosfera e trilha conferidas</label>
              <label><input type="checkbox" data-scene-check="clues"> Pistas organizadas</label>
              <label><input type="checkbox" data-scene-check="npcs"> NPCs preparados</label>
              <label><input type="checkbox" data-scene-check="consequences"> Consequências previstas</label>
            </div>
            <p class="chronus-live-scene-prep-note">Salvamento automático somente neste navegador. Este caderno não é enviado ao Supabase nem aparece para os jogadores. Para apresentar materiais, use o compartilhamento de tela da LIVE.</p>
          </section>

          <section id="chronus-live-stage" class="chronus-live-stage" aria-label="Participante em destaque"></section>
          <section id="chronus-jaas-container" class="chronus-jaas-container" aria-label="Videoconferência CHRONUS LIVE" hidden>
            <div class="chronus-jaas-loading" role="status">Preparando canal seguro de áudio e vídeo…</div>
          </section>

          <div class="chronus-live-layout-bar" aria-label="Modos de visualização">
            <span>Participantes</span>
            <div>
              <button type="button" class="chronus-live-layout-btn is-active" id="chronus-live-focus" aria-pressed="true"><span aria-hidden="true">◉</span> Foco</button>
              <button type="button" class="chronus-live-layout-btn" id="chronus-live-grid" aria-pressed="false"><span aria-hidden="true">▦</span> Grade</button>
            </div>
          </div>

          <div id="chronus-live-roster" class="chronus-live-roster" aria-label="Participantes da sessão"></div>

          <nav class="chronus-live-controls" aria-label="Controles da sala ao vivo">
            <button type="button" class="chronus-live-control" id="chronus-live-microphone" aria-pressed="false"></button>
            <button type="button" class="chronus-live-control" id="chronus-live-camera" aria-pressed="true"></button>
            <button type="button" class="chronus-live-control" id="chronus-live-share" aria-pressed="false"></button>
            <button type="button" class="chronus-live-control" id="chronus-live-dice"></button>
            <button type="button" class="chronus-live-control is-danger" id="chronus-live-leave"></button>
          </nav>
        </main>

        <aside class="chronus-live-sidebar" aria-label="Painel da sessão">
          <div class="chronus-live-sidebar-head">
            <span>Registro operacional</span>
            <strong>CASO K-17/001</strong>
          </div>

          <section class="chronus-live-objective" aria-labelledby="chronus-live-objective-title">
            <span>Objetivo atual</span>
            <h2 id="chronus-live-objective-title">Rastrear a origem da transmissão</h2>
            <p>O sinal repete coordenadas de Teufelsberg e uma frequência ausente dos registros oficiais.</p>
            <div><span>Risco elevado</span><span>Berlim · 1990</span></div>
          </section>

          <section class="chronus-live-ops" aria-labelledby="chronus-live-ops-title">
            <div class="chronus-live-section-title"><h2 id="chronus-live-ops-title">Estado da transmissão</h2><span>Monitor</span></div>
            <div class="chronus-live-ops-grid">
              <div class="chronus-live-ops-item" data-state="pending"><span class="chronus-live-ops-led" aria-hidden="true"></span><div><small>Presença</small><strong id="chronus-live-ops-presence">Aguardando</strong></div></div>
              <div class="chronus-live-ops-item" data-state="pending"><span class="chronus-live-ops-led" aria-hidden="true"></span><div><small>Videoconferência</small><strong id="chronus-live-ops-call">Não iniciada</strong></div></div>
              <div class="chronus-live-ops-item" data-state="pending"><span class="chronus-live-ops-led" aria-hidden="true"></span><div><small>Microfone local</small><strong id="chronus-live-ops-mic">Aguardando chamada</strong></div></div>
              <div class="chronus-live-ops-item" data-state="neutral"><span class="chronus-live-ops-led" aria-hidden="true"></span><div><small>Participantes</small><strong id="chronus-live-ops-participants">0 conectados</strong></div></div>
            </div>
            <p class="chronus-live-ops-note" id="chronus-live-ops-note" aria-live="polite">Os indicadores refletem os estados recebidos pelos serviços da sala.</p>
          </section>

          <section id="chronus-live-feed" class="chronus-live-feed" aria-labelledby="chronus-live-feed-title">
            <div class="chronus-live-section-title"><h2 id="chronus-live-feed-title">Pulso da sessão</h2><span>Agora</span></div>
            <ol id="chronus-live-feed-list" aria-live="polite"></ol>
          </section>

          <section class="chronus-live-quick" aria-labelledby="chronus-live-quick-title">
            <h2 id="chronus-live-quick-title">Acesso rápido</h2>
            <div>
              <a href="#/sheet"><span aria-hidden="true">⌁</span><strong>Minha ficha</strong><small>Recursos e condições</small></a>
              <a href="#/files"><span aria-hidden="true">▤</span><strong>Evidências</strong><small>Arquivos autorizados</small></a>
              <a href="#/maps"><span aria-hidden="true">⌖</span><strong>Atlas</strong><small>Locais registrados</small></a>
            </div>
          </section>
        </aside>
      </div>

      <p class="chronus-live-disclaimer">Presença, rolagens, áudio, vídeo e compartilhamento de tela usam a sessão autenticada do CHRONUS. O acesso à videoconferência é emitido individualmente pelo servidor.</p>
      <div id="chronus-live-announcement" class="sr-only" role="status" aria-live="polite"></div>
    `;

    window.ChronusSharedMusicV141?.mountUI?.(root);
    rendered = true;
    bindControls();
    renderAll();
    return true;
  }

  function appendMedia(container, participant, compact = false) {
    const descriptor = mediaDescriptor(participant);
    const media = createElement('div', `chronus-live-media ${participant.camera ? 'is-camera-on' : 'is-camera-off'}${descriptor.hasSource ? '' : ' is-media-empty'}`);
    media.dataset.mediaState = descriptor.state;
    media.dataset.hasPortrait = String(descriptor.hasPortrait);

    if (descriptor.hasSource) {
      const backdrop = document.createElement('img');
      backdrop.className = 'chronus-live-media-backdrop';
      backdrop.src = descriptor.source;
      backdrop.alt = '';
      backdrop.setAttribute('aria-hidden', 'true');
      media.appendChild(backdrop);
    } else {
      media.appendChild(createElement('span', 'sr-only', `${participant.characterName} ainda não possui foto cadastrada na ficha.`));
    }

    if (participant.camera) {
      const liveTag = createElement('span', 'chronus-live-camera-tag', 'CÂMERA · SIMULAÇÃO');
      media.appendChild(liveTag);
    } else if (descriptor.hasSource) {
      const portraitFrame = createElement('div', compact ? 'chronus-live-portrait is-compact' : 'chronus-live-portrait');
      const portrait = document.createElement('img');
      portrait.src = participant.portrait;
      portrait.alt = `Retrato de ${participant.characterName}`;
      portraitFrame.appendChild(portrait);
      media.appendChild(portraitFrame);

      const offTag = createElement('span', 'chronus-live-camera-off-tag', 'Câmera desligada');
      media.appendChild(offTag);
    }

    container.appendChild(media);
  }

  function appendIdentity(container, participant, compact = false) {
    const identity = createElement('div', compact ? 'chronus-live-identity is-compact' : 'chronus-live-identity');
    const copy = createElement('div');
    const characterName = createElement('strong', '', participant.characterName);
    const playerName = createElement('span', '', `${participant.playerName} · ${participant.detail}`);
    copy.append(characterName, playerName);

    const stateIcons = createElement('div', 'chronus-live-state-icons');
    const mic = createElement('span', participant.microphone ? 'is-on' : 'is-off', participant.microphone ? '●' : '○');
    mic.title = participant.microphone ? 'Microfone ligado' : 'Microfone desligado';
    mic.setAttribute('aria-label', mic.title);
    const cam = createElement('span', participant.camera ? 'is-on' : 'is-off', participant.camera ? '▣' : '▧');
    cam.title = participant.camera ? 'Câmera ligada' : 'Câmera desligada';
    cam.setAttribute('aria-label', cam.title);
    stateIcons.append(mic, cam);
    identity.append(copy, stateIcons);
    container.appendChild(identity);
  }

  function renderStage() {
    const stage = document.getElementById('chronus-live-stage');
    if (!stage) return;
    stage.innerHTML = '';
    stage.classList.toggle('is-screen-share', state.screenShare);

    if (state.screenShare) {
      const share = createElement('div', 'chronus-live-shared-file');
      const image = document.createElement('img');
      image.src = 'assets/art/v132-documents.webp';
      image.alt = 'Mesa de investigação com documentos e fotografias de Berlim';
      const overlay = createElement('div', 'chronus-live-shared-file-copy');
      overlay.append(
        createElement('span', '', 'DOCUMENTO COMPARTILHADO'),
        createElement('strong', '', 'Transcrição interceptada · Teufelsberg'),
        createElement('p', '', 'O compartilhamento de tela real será conectado somente após a aprovação desta interface.')
      );
      share.append(image, overlay);
      stage.appendChild(share);
      return;
    }

    const participant = participantById(state.spotlightId);
    if (!participant) {
      stage.classList.remove('is-speaking');
      stage.appendChild(createElement('div', 'chronus-live-empty-stage', 'Entre com sua conta para aparecer na mesa.'));
      return;
    }
    stage.classList.toggle('is-speaking', false);
    const mediaWrap = createElement('div', 'chronus-live-stage-media');
    appendMedia(mediaWrap, participant, false);

    const status = createElement('div', 'chronus-live-stage-status');
    status.append(
      createElement('span', '', participant.role === 'Narrador' ? 'CANAL DO NARRADOR' : 'DESPERTO EM DESTAQUE'),
      createElement('small', '', participant.speaking && participant.microphone ? 'Falando agora' : 'Conectado')
    );
    mediaWrap.appendChild(status);
    appendIdentity(mediaWrap, participant, false);
    stage.appendChild(mediaWrap);
  }

  function renderRoster() {
    const roster = document.getElementById('chronus-live-roster');
    if (!roster) return;
    roster.innerHTML = '';
    roster.classList.toggle('is-grid', state.layout === 'grid');
    if (!state.participants.length) {
      roster.appendChild(createElement('p', 'chronus-live-empty-roster', 'Nenhum participante conectado. Entre com sua conta para aparecer nesta mesa.'));
      return;
    }

    state.participants.forEach(participant => {
      const card = createElement('button', 'chronus-live-participant');
      card.type = 'button';
      card.dataset.participantId = participant.id;
      card.classList.toggle('is-selected', participant.id === state.spotlightId && !state.screenShare);
      card.classList.toggle('is-speaking', false);
      card.setAttribute('aria-pressed', String(participant.id === state.spotlightId && !state.screenShare));
      card.setAttribute('aria-label', `Destacar ${participant.characterName}`);

      appendMedia(card, participant, true);
      appendIdentity(card, participant, true);
      card.addEventListener('click', () => {
        state.spotlightId = participant.id;
        state.screenShare = false;
        updateShareControl();
        renderStage();
        renderRoster();
        announce(`${participant.characterName} está em destaque.`);
      });
      roster.appendChild(card);
    });
  }

  function renderAll() {
    renderStage();
    renderRoster();
    updateLocalControls();
    updateLayoutControls();
    updateParticipantCount();
    updateOperationsPanel();
    updateNarratorConsole();
  }

  function updateNarratorConsole() {
    const consolePanel = document.getElementById('chronus-live-narrator-console');
    if (!consolePanel) return;
    const isNarrator = currentIdentity?.role === 'narrator';
    consolePanel.hidden = !isNarrator;
    const accessButton = document.getElementById('chronus-live-narrator-access');
    const accessPanel = document.getElementById('chronus-live-session-admin');
    if (accessButton) accessButton.disabled = !isNarrator || !accessPanel || accessPanel.hidden;
    const scenePanel = document.getElementById('chronus-live-scene-prep');
    const sceneToggleWrap = document.getElementById('chronus-live-scene-prep-toggle-wrap');
    const sceneToggle = document.getElementById('chronus-live-scene-prep-toggle');
    if (sceneToggleWrap) sceneToggleWrap.hidden = !isNarrator;
    if (scenePanel) scenePanel.hidden = !isNarrator || !isScenePrepVisible();
    if (sceneToggle) {
      sceneToggle.textContent = isScenePrepVisible() ? 'Ocultar caderno' : 'Mostrar caderno';
      sceneToggle.setAttribute('aria-expanded', String(isScenePrepVisible()));
    }
  }

  function scenePrepVisibilityKey() {
    const userId = currentIdentity?.userId || 'narrator';
    return 'chronus:live:scene-prep-visible:v1:' + userId;
  }

  function isScenePrepVisible() {
    try {
      return window.localStorage.getItem(scenePrepVisibilityKey()) !== 'false';
    } catch (error) {
      return true;
    }
  }

  function toggleScenePrepVisibility() {
    const visible = !isScenePrepVisible();
    try {
      window.localStorage.setItem(scenePrepVisibilityKey(), String(visible));
    } catch (error) {
      announce('Não foi possível guardar a preferência de exibição neste navegador.');
    }
    const panel = document.getElementById('chronus-live-scene-prep');
    const button = document.getElementById('chronus-live-scene-prep-toggle');
    if (panel) panel.hidden = !visible;
    if (button) {
      button.textContent = visible ? 'Ocultar caderno' : 'Mostrar caderno';
      button.setAttribute('aria-expanded', String(visible));
    }
    announce(visible ? 'Caderno de preparação exibido.' : 'Caderno de preparação ocultado. As anotações continuam salvas.');
  }

  function scenePrepStorageKey() {
    const userId = currentIdentity?.userId || 'narrator';
    const sessionId = activeSessionId || getActiveSessionId() || 'unassigned';
    return 'chronus:live:scene-prep:v1:' + userId + ':' + sessionId;
  }

  function scenePrepFields() {
    const root = document.getElementById('chronus-live-scene-prep');
    if (!root) return null;
    const fields = {};
    root.querySelectorAll('[data-scene-field]').forEach(input => {
      fields[input.dataset.sceneField] = input.value;
    });
    root.querySelectorAll('[data-scene-check]').forEach(input => {
      fields['check_' + input.dataset.sceneCheck] = input.checked;
    });
    return fields;
  }

  function loadScenePrepDraft() {
    const root = document.getElementById('chronus-live-scene-prep');
    if (!root) return;
    let draft = {};
    try {
      draft = JSON.parse(window.localStorage.getItem(scenePrepStorageKey()) || '{}');
      if (!draft || typeof draft !== 'object' || Array.isArray(draft)) draft = {};
    } catch (error) {
      const status = document.getElementById('chronus-live-scene-prep-status');
      if (status) status.textContent = 'Armazenamento local indisponível';
      return;
    }
    root.querySelectorAll('[data-scene-field]').forEach(input => {
      input.value = typeof draft[input.dataset.sceneField] === 'string' ? draft[input.dataset.sceneField] : '';
    });
    root.querySelectorAll('[data-scene-check]').forEach(input => {
      input.checked = draft['check_' + input.dataset.sceneCheck] === true;
    });
    const status = document.getElementById('chronus-live-scene-prep-status');
    if (status) status.textContent = 'Rascunho desta sessão carregado';
  }

  function saveScenePrepDraft() {
    const draft = scenePrepFields();
    if (!draft) return;
    const status = document.getElementById('chronus-live-scene-prep-status');
    try {
      window.localStorage.setItem(scenePrepStorageKey(), JSON.stringify(draft));
      if (status) status.textContent = 'Salvo neste navegador · ' + new Date().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    } catch (error) {
      if (status) status.textContent = 'Não foi possível salvar neste navegador';
    }
  }

  function bindScenePrep() {
    const root = document.getElementById('chronus-live-scene-prep');
    if (!root || root.dataset.bound === 'true') return;
    root.dataset.bound = 'true';
    root.querySelectorAll('[data-scene-field], [data-scene-check]').forEach(input => {
      input.addEventListener(input.type === 'checkbox' ? 'change' : 'input', saveScenePrepDraft);
    });
    loadScenePrepDraft();
  }

  function seedFeed() {
    const list = document.getElementById('chronus-live-feed-list');
    if (!list || list.children.length) return;
    appendFeed('Sistema', 'Sala protegida preparada para a sessão.', 'agora');
    appendFeed('Narrador', 'Objetivo da cena atualizado.', 'há 1 min');
    appendFeed('Desperto 02', 'Solicitação de teste recebida · Percepção.', 'há 2 min');
  }

  function appendFeed(actor, message, time) {
    const list = document.getElementById('chronus-live-feed-list');
    if (!list) return;
    const item = createElement('li');
    const marker = createElement('span', 'chronus-live-feed-marker');
    marker.setAttribute('aria-hidden', 'true');
    const copy = createElement('div');
    copy.append(createElement('strong', '', actor), createElement('p', '', message));
    const timestamp = createElement('time', '', time);
    item.append(marker, copy, timestamp);
    list.prepend(item);
  }

  function setControlContent(button, iconName, label, detail) {
    if (!button) return;
    button.innerHTML = '';
    button.append(createIcon(iconName), createElement('span', '', label));
    button.title = detail || label;
    button.setAttribute('aria-label', detail || label);
  }


  function setJaasStatus(title, detail) {
    const status = document.getElementById('chronus-live-connection-status');
    if (status?.querySelector('strong')) status.querySelector('strong').textContent = title;
    if (status?.querySelector('small')) status.querySelector('small').textContent = detail || '';
    updateOperationsPanel();
  }

  function ensureJaasScript() {
    if (window.JitsiMeetExternalAPI) return Promise.resolve();
    if (jaasScriptPromise) return jaasScriptPromise;
    jaasScriptPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector('script[data-chronus-jaas]');
      const script = existing || document.createElement('script');
      const cleanup = () => {
        script.removeEventListener('load', onLoad);
        script.removeEventListener('error', onError);
      };
      const onLoad = () => {
        cleanup();
        if (window.JitsiMeetExternalAPI) resolve();
        else reject(new Error('Biblioteca JaaS carregada sem disponibilizar a API.'));
      };
      const onError = () => {
        cleanup();
        jaasScriptPromise = null;
        reject(new Error('Não foi possível carregar a biblioteca JaaS.'));
      };
      script.addEventListener('load', onLoad, { once: true });
      script.addEventListener('error', onError, { once: true });
      if (!existing) {
        script.src = 'https://8x8.vc/vpaas-magic-cookie-d0b7243f93614c48a4ec390bdad74907/external_api.js';
        script.async = true;
        script.dataset.chronusJaas = 'true';
        document.head.appendChild(script);
      }
    });
    return jaasScriptPromise;
  }

  function ensurePersistentCallDock() {
    let dock = document.getElementById('chronus-live-call-dock');
    if (dock) return dock;
    dock = createElement('aside', 'chronus-live-call-dock');
    dock.id = 'chronus-live-call-dock';
    dock.setAttribute('aria-label', 'Chamada CHRONUS LIVE em andamento');
    const heading = createElement('strong', 'chronus-live-call-dock-title', 'CHRONUS LIVE · chamada em andamento');
    const actions = createElement('div', 'chronus-live-call-dock-actions');
    const returnButton = createElement('button', '', 'Voltar à sala');
    returnButton.type = 'button';
    returnButton.addEventListener('click', () => {
      const sessionId = jaasSessionId || activeSessionId;
      window.location.hash = sessionId ? '#/live?session=' + encodeURIComponent(sessionId) : '#/live';
    });
    const endButton = createElement('button', 'is-danger', 'Encerrar chamada');
    endButton.type = 'button';
    endButton.addEventListener('click', () => {
      stopJaasMeeting();
      void disconnectPresence();
      void window.ChronusNarrativeLive?.unmountSharedRollFeed?.();
      dock.remove();
      window.location.hash = '#/home';
    });
    actions.append(returnButton, endButton);
    dock.append(heading, actions);
    document.body.appendChild(dock);
    return dock;
  }

  function moveCallToDock() {
    const container = document.getElementById('chronus-jaas-container');
    if (!container || !jaasSessionId) return;
    const dock = ensurePersistentCallDock();
    if (container.parentElement !== dock) dock.insertBefore(container, dock.querySelector('.chronus-live-call-dock-actions'));
    container.hidden = false;
    dock.hidden = false;
    document.body.classList.add('chronus-call-docked');
  }

  function restoreCallToRoom() {
    const container = document.getElementById('chronus-jaas-container');
    const column = document.querySelector('#chronus-live-root .chronus-live-stage-column');
    const dock = document.getElementById('chronus-live-call-dock');
    if (container && column && container.parentElement !== column) {
      const stage = document.getElementById('chronus-live-stage');
      column.insertBefore(container, stage);
    }
    if (dock) dock.hidden = true;
    document.body.classList.remove('chronus-call-docked');
  }

  function onRouteChange(cleanHash) {
    if (cleanHash === '#/live') {
      restoreCallToRoom();
      return;
    }
    if (jaasApi || jaasStartPromise) moveCallToDock();
  }

  function showJaasMeeting() {
    const container = document.getElementById('chronus-jaas-container');
    const stage = document.getElementById('chronus-live-stage');
    const roster = document.getElementById('chronus-live-roster');
    const layout = document.querySelector('.chronus-live-layout-bar');
    if (container) container.hidden = false;
    if (stage) stage.hidden = true;
    if (roster) roster.hidden = true;
    if (layout) layout.hidden = true;
    updateLocalControls();
    updateShareControl();
  }

  function stopJaasMeeting() {
    // Invalidate every token/script request still in flight. A stale startup
    // must never create a second Jitsi iframe after a newer startup begins.
    jaasStartGeneration += 1;
    const api = jaasApi;
    jaasApi = null;
    jaasSessionId = '';
    jaasStartPromise = null;
    jaasAudioMuted = true;
    jaasVideoMuted = true;
    jaasJoined = false;
    if (api) {
      try { api.dispose(); } catch (error) { console.warn('CHRONUS LIVE: falha ao encerrar a videoconferência.', error); }
    }
    const container = document.getElementById('chronus-jaas-container');
    if (container) {
      container.replaceChildren();
      container.hidden = true;
    }
    restoreCallToRoom();
    document.getElementById('chronus-live-call-dock')?.remove();
    const stage = document.getElementById('chronus-live-stage');
    const roster = document.getElementById('chronus-live-roster');
    const layout = document.querySelector('.chronus-live-layout-bar');
    if (stage) stage.hidden = false;
    if (roster) roster.hidden = false;
    if (layout) layout.hidden = false;
    updateLocalControls();
    updateShareControl();
    updateOperationsPanel();
  }

  async function startJaasMeeting(sessionId) {
    if (!sessionId || !window.location.hash.startsWith('#/live')) return;
    if (jaasApi && jaasSessionId === sessionId) return;
    if (jaasStartPromise && jaasSessionId === sessionId) return jaasStartPromise;
    if (jaasApi || (jaasSessionId && jaasSessionId !== sessionId)) stopJaasMeeting();
    jaasSessionId = sessionId;
    const startGeneration = ++jaasStartGeneration;
    // The Jitsi call intentionally survives route changes; only an explicit
    // stop or a newer session may invalidate this startup.
    const isCurrentStart = () => startGeneration === jaasStartGeneration &&
      jaasSessionId === sessionId;
    const container = document.getElementById('chronus-jaas-container');
    if (!container) return;
    container.replaceChildren(createElement('div', 'chronus-jaas-loading', 'Validando acesso e preparando áudio e vídeo…'));
    showJaasMeeting();
    setJaasStatus('Preparando videoconferência', 'Solicitando autorização individual ao servidor seguro');
    let startPromise;
    startPromise = (async () => {
      try {
        const db = window.ChronusSupabase?.getClient?.();
        if (!db?.functions?.invoke) throw new Error('Cliente Supabase indisponível.');
        const { data, error } = await db.functions.invoke('chronus-jaas-token', { body: { sessionId } });
        if (error) {
          let detail = error.message || 'O servidor recusou a emissão do acesso.';
          try {
            const response = error.context;
            if (response && typeof response.json === 'function') {
              const payload = await response.json();
              if (payload?.error) detail = payload.error;
              if (payload?.missing?.length) detail += ' Configuração ausente: ' + payload.missing.join(', ');
            }
          } catch (_) {}
          throw new Error(detail);
        }
        if (!data?.token || !data?.roomName || !data?.domain) {
          throw new Error(data?.error || 'O servidor não retornou os dados necessários para entrar na sala.');
        }
        if (!isCurrentStart()) return;
        await ensureJaasScript();
        if (!isCurrentStart()) return;
        container.replaceChildren();
        jaasApi = new window.JitsiMeetExternalAPI(data.domain, {
          roomName: data.roomName,
          parentNode: container,
          width: '100%',
          height: '100%',
          jwt: data.token,
          userInfo: { displayName: data.displayName || 'Participante CHRONUS' },
          configOverwrite: {
            prejoinConfig: { enabled: false },
            startWithAudioMuted: true,
            startWithVideoMuted: true,
            disableDeepLinking: true
          },
          interfaceConfigOverwrite: {
            SHOW_JITSI_WATERMARK: false,
            SHOW_WATERMARK_FOR_GUESTS: false,
            MOBILE_APP_PROMO: false,
            HIDE_INVITE_MORE_HEADER: true
          }
        });
        jaasApi.addListener('videoConferenceJoined', () => {
          if (!isCurrentStart()) return;
          jaasJoined = true;
          setJaasStatus('Mesa ao vivo', 'Áudio e vídeo conectados · acesso autenticado');
          announce('Você entrou na videoconferência CHRONUS LIVE.');
        });
        jaasApi.addListener('videoConferenceLeft', () => {
          if (isCurrentStart()) {
            jaasJoined = false;
            setJaasStatus('Você saiu da videoconferência', 'A presença da sessão continua ativa até sair da sala.');
          }
        });
        jaasApi.addListener('audioMuteStatusChanged', event => {
          if (!isCurrentStart()) return;
          jaasAudioMuted = Boolean(event.muted);
          updateLocalControls();
          updateOperationsPanel();
        });
        jaasApi.addListener('videoMuteStatusChanged', event => {
          if (!isCurrentStart()) return;
          jaasVideoMuted = Boolean(event.muted);
          updateLocalControls();
        });
        jaasApi.addListener('readyToClose', () => {
          if (isCurrentStart()) {
            stopJaasMeeting();
            setJaasStatus('Videoconferência encerrada', 'Você pode entrar novamente selecionando a sessão.');
          }
        });
        updateLocalControls();
        updateShareControl();
      } catch (error) {
        if (!isCurrentStart()) return;
        stopJaasMeeting();
        const message = error?.message || 'Falha ao iniciar a videoconferência.';
        setJaasStatus('Não foi possível entrar na LIVE', message);
        announce(message);
        console.warn('CHRONUS LIVE: falha ao iniciar JaaS.', message);
      } finally {
        // An older request must not clear the lock owned by a newer startup.
        if (jaasStartGeneration === startGeneration && jaasStartPromise === startPromise) {
          jaasStartPromise = null;
        }
      }
    })();
    jaasStartPromise = startPromise;
    return startPromise;
  }

  function updateLocalControls() {
    const local = state.participants.find(item => item.isLocal);
    if (jaasApi) {
      const microphone = document.getElementById('chronus-live-microphone');
      const camera = document.getElementById('chronus-live-camera');
      if (microphone) {
        microphone.disabled = false;
        microphone.setAttribute('aria-pressed', String(jaasAudioMuted));
        microphone.classList.toggle('is-off', jaasAudioMuted);
        setControlContent(microphone, jaasAudioMuted ? 'microphoneOff' : 'microphone', jaasAudioMuted ? 'Sem áudio' : 'Microfone', jaasAudioMuted ? 'Ligar microfone' : 'Desligar microfone');
      }
      if (camera) {
        camera.disabled = false;
        camera.setAttribute('aria-pressed', String(jaasVideoMuted));
        camera.classList.toggle('is-off', jaasVideoMuted);
        setControlContent(camera, jaasVideoMuted ? 'cameraOff' : 'camera', jaasVideoMuted ? 'Câmera desligada' : 'Câmera', jaasVideoMuted ? 'Ligar câmera' : 'Desligar câmera');
      }
      return;
    }
    const microphone = document.getElementById('chronus-live-microphone');
    const camera = document.getElementById('chronus-live-camera');
    if (isLocalPreview() && local) {
      if (microphone) {
        microphone.disabled = false;
        microphone.setAttribute('aria-pressed', String(!local.microphone));
        microphone.classList.toggle('is-off', !local.microphone);
        setControlContent(microphone, local.microphone ? 'microphone' : 'microphoneOff', local.microphone ? 'Microfone' : 'Sem áudio', local.microphone ? 'Desligar microfone simulado' : 'Ligar microfone simulado');
      }
      if (camera) {
        const cameraLabel = local.camera ? 'Câmera' : (local.portrait ? 'Retrato' : 'Sem foto');
        camera.disabled = false;
        camera.setAttribute('aria-pressed', String(!local.camera));
        camera.classList.toggle('is-off', !local.camera);
        setControlContent(camera, local.camera ? 'camera' : 'cameraOff', cameraLabel, local.camera ? 'Desligar câmera simulada' : 'Ligar câmera simulada');
      }
      return;
    }
    if (microphone) {
      microphone.disabled = true;
      microphone.setAttribute('aria-pressed', 'false');
      microphone.classList.add('is-off');
      setControlContent(microphone, 'microphoneOff', 'Áudio', 'Áudio ainda não disponível');
    }
    if (camera) {
      camera.disabled = true;
      camera.setAttribute('aria-pressed', 'false');
      camera.classList.add('is-off');
      setControlContent(camera, 'cameraOff', 'Câmera', 'Vídeo ainda não disponível');
    }
  }

  function updateLayoutControls() {
    const focus = document.getElementById('chronus-live-focus');
    const grid = document.getElementById('chronus-live-grid');
    if (focus) {
      focus.classList.toggle('is-active', state.layout === 'focus');
      focus.setAttribute('aria-pressed', String(state.layout === 'focus'));
    }
    if (grid) {
      grid.classList.toggle('is-active', state.layout === 'grid');
      grid.setAttribute('aria-pressed', String(state.layout === 'grid'));
    }
  }

  function updateShareControl() {
    const share = document.getElementById('chronus-live-share');
    if (!share) return;
    if (jaasApi) {
      share.disabled = false;
      share.setAttribute('aria-pressed', 'false');
      share.classList.remove('is-active');
      setControlContent(share, 'share', 'Compartilhar', 'Compartilhar ou interromper sua tela');
      return;
    }
    if (isLocalPreview()) {
      share.disabled = false;
      share.setAttribute('aria-pressed', String(state.screenShare));
      share.classList.toggle('is-active', state.screenShare);
      setControlContent(share, 'share', state.screenShare ? 'Encerrar tela' : 'Compartilhar', state.screenShare ? 'Encerrar compartilhamento simulado' : 'Simular compartilhamento de tela');
      return;
    }
    share.disabled = true;
    share.setAttribute('aria-pressed', 'false');
    share.classList.remove('is-active');
    setControlContent(share, 'share', 'Compartilhar', 'Compartilhamento de tela ainda não disponível');
  }

  function announce(message) {
    const live = document.getElementById('chronus-live-announcement');
    if (live) live.textContent = message;
  }

  function bindControls() {
    const microphone = document.getElementById('chronus-live-microphone');
    const camera = document.getElementById('chronus-live-camera');
    const share = document.getElementById('chronus-live-share');
    const dice = document.getElementById('chronus-live-dice');
    const leave = document.getElementById('chronus-live-leave');
    const focus = document.getElementById('chronus-live-focus');
    const grid = document.getElementById('chronus-live-grid');

    document.getElementById('chronus-live-narrator-access')?.addEventListener('click', () => {
      const panel = document.getElementById('chronus-live-session-admin');
      if (!panel || panel.hidden) {
        announce('O painel de acessos ainda está sendo preparado.');
        return;
      }
      panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
      document.getElementById('chronus-live-member-player')?.focus({ preventScroll: true });
    });
    document.getElementById('chronus-live-narrator-roll')?.addEventListener('click', () => {
      const launcher = document.getElementById('chronus-dice-launcher');
      if (launcher) launcher.click();
      else announce('O rolador ainda está sendo preparado.');
    });
    bindScenePrep();
    document.getElementById('chronus-live-scene-prep-toggle')?.addEventListener('click', toggleScenePrepVisibility);

    setControlContent(share, 'share', 'Compartilhar', 'Compartilhamento de tela ainda não disponível');
    share.disabled = true;
    microphone?.addEventListener('click', () => {
      if (!jaasApi) return;
      jaasApi.executeCommand('toggleAudio');
    });
    camera?.addEventListener('click', () => {
      if (!jaasApi) return;
      jaasApi.executeCommand('toggleVideo');
    });
    share?.addEventListener('click', () => {
      if (!jaasApi) return;
      jaasApi.executeCommand('toggleShareScreen');
    });
    if (isLocalPreview()) {
      microphone?.addEventListener('click', () => {
        const local = participantById('local');
        local.microphone = !local.microphone;
        local.speaking = local.microphone;
        renderAll();
        appendFeed(local.characterName, local.microphone ? 'Microfone simulado ligado.' : 'Microfone simulado desligado.', 'agora');
        announce(local.microphone ? 'Microfone simulado ligado.' : 'Microfone simulado desligado.');
      });
      camera?.addEventListener('click', () => {
        const local = participantById('local');
        local.camera = !local.camera;
        state.spotlightId = local.id;
        state.screenShare = false;
        updateShareControl();
        renderAll();
        announce(local.camera ? 'Câmera simulada ligada.' : 'Câmera desligada; retrato ou quadro vazio exibido.');
      });
      share?.addEventListener('click', () => {
        state.screenShare = !state.screenShare;
        updateShareControl();
        renderStage();
        renderRoster();
        announce(state.screenShare ? 'Compartilhamento simulado iniciado.' : 'Compartilhamento simulado encerrado.');
      });
    }
    setControlContent(dice, 'dice', 'Rolar dados', 'Abrir o rolador CHRONUS');
    setControlContent(leave, 'leave', 'Sair', 'Sair da sala CHRONUS LIVE');

    dice?.addEventListener('click', () => {
      const launcher = document.getElementById('chronus-dice-launcher');
      if (launcher) launcher.click();
      else announce('O rolador ainda está sendo preparado.');
    });

    leave?.addEventListener('click', () => {
      stopJaasMeeting();
      void disconnectPresence();
      void window.ChronusNarrativeLive?.unmountSharedRollFeed?.();
      document.getElementById('chronus-live-call-dock')?.remove();
      document.body.classList.remove('chronus-call-docked');
      window.location.hash = '#/home';
    });

    focus?.addEventListener('click', () => {
      state.layout = 'focus';
      renderRoster();
      updateLayoutControls();
      announce('Visualização em foco selecionada.');
    });

    grid?.addEventListener('click', () => {
      state.layout = 'grid';
      renderRoster();
      updateLayoutControls();
      announce('Visualização em grade selecionada.');
    });

    updateShareControl();
  }

  async function hydrateCurrentParticipant() {
    const hydrationId = ++portraitHydrationId;
    const user = window.ChronusAuth?.getUser?.();
    const profile = window.ChronusAuth?.getProfile?.();
    let local = state.participants.find(item => item.isLocal);

    if (portraitObjectUrl) {
      URL.revokeObjectURL(portraitObjectUrl);
      portraitObjectUrl = '';
    }
    if (!local && user) {
      local = { id: `local:${user.id}`, userId: user.id, playerName: 'Carregando…', characterName: 'Personagem', role: 'Jogador', detail: 'Conectado', portrait: null, cameraArt: null, camera: false, microphone: false, speaking: false, isLocal: true };
      state.participants = state.participants.filter(item => !item.isLocal).concat(local);
    }
    if (!user) {
      if (isLocalPreview()) { renderAll(); return; }
      state.participants = state.participants.filter(item => !item.isLocal);
      const status = document.getElementById('chronus-live-connection-status');
      if (status?.querySelector('strong')) status.querySelector('strong').textContent = 'Entre para acessar a mesa';
      renderAll();
      return;
    }
    if (!local) return;
    local.portrait = null;
    local.cameraArt = null;
    local.playerName = 'Carregando…';
    local.characterName = 'Personagem';
    local.role = 'Jogador';
    local.detail = 'Conectado';

    if (rendered && window.location.hash.startsWith('#/live')) renderAll();

    local.playerName = profile?.display_name || user.email?.split('@')[0] || 'Jogador';

    currentIdentity = { userId: user.id, displayName: local.playerName, role: profile?.role === 'narrator' ? 'narrator' : 'player' };
    if (profile?.role === 'narrator') {
      local.characterName = 'Narrador da Crônica';
      local.role = 'Narrador';
      local.detail = 'Controle da sessão';
      if (rendered && window.location.hash.startsWith('#/live')) renderAll();
      if (window.location.hash.startsWith('#/live')) connectPresence();
      return;
    }

    const client = window.ChronusSupabase?.getClient?.();
    if (!client) {
      if (rendered && window.location.hash.startsWith('#/live')) renderAll();
      return;
    }

    try {
      const { data: character, error } = await client
        .from('characters')
        .select('name, data, updated_at')
        .eq('user_id', user.id)
        .order('updated_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      if (hydrationId !== portraitHydrationId) return;

      const identity = character?.data?.identity || {};
      local.characterName = identity.name || character?.name || local.characterName;
      local.detail = identity.tradition || identity.concept || local.detail;

      const { data: portrait, error: portraitError } = await client.storage
        .from('portraits')
        .download(`${user.id}/portrait`);
      if (hydrationId !== portraitHydrationId) return;
      if (portraitError) {
        const missingPortrait = portraitError.statusCode === '404'
          || portraitError.status === 404
          || /not found|object not found/i.test(portraitError.message || '');
        if (!missingPortrait) {
          console.warn('CHRONUS LIVE: não foi possível carregar a foto da ficha; mantendo o quadro vazio.', portraitError);
        }
      } else if (portrait) {
        portraitObjectUrl = URL.createObjectURL(portrait);
        local.portrait = portraitObjectUrl;
        local.cameraArt = portraitObjectUrl;
      }
    } catch (error) {
      console.warn('CHRONUS LIVE: dados do personagem indisponíveis; mantendo o quadro sem foto.', error);
    }

    if (rendered && window.location.hash.startsWith('#/live')) renderAll();
    if (window.location.hash.startsWith('#/live')) connectPresence();
  }

  function updateParticipantCount() {
    const count = document.getElementById('chronus-live-participant-count');
    if (count) count.textContent = state.participants.length === 1 ? '1 participante conectado' : `${state.participants.length} participantes conectados`;
    updateOperationsPanel();
  }

  function updateOperationsPanel() {
    const root = document.querySelector('.chronus-live-ops');
    if (!root) return;
    const setItem = (key, value, stateName) => {
      const item = root.querySelector(`#chronus-live-ops-${key}`)?.closest('.chronus-live-ops-item');
      const label = root.querySelector(`#chronus-live-ops-${key}`);
      if (label) label.textContent = value;
      if (item) item.dataset.state = stateName;
    };
    const presenceLabels = {
      'SUBSCRIBED': ['Sincronizada', 'good'],
      'CHANNEL_ERROR': ['Instável', 'bad'],
      'TIMED_OUT': ['Tempo esgotado', 'bad'],
      'CLOSED': ['Desconectada', 'bad'],
      'Prévia local': ['Prévia local', 'neutral'],
      'Não autenticado': ['Login necessário', 'bad'],
      'Desconectado': ['Aguardando', 'pending']
    };
    const presence = presenceLabels[presenceStatus] || (presenceStatus === 'SUBSCRIBED' ? ['Sincronizada', 'good'] : [presenceStatus || 'Aguardando', 'pending']);
    setItem('presence', presence[0], presence[1]);
    setItem('call', jaasJoined ? 'Conectada' : (jaasApi ? 'Conectando' : 'Não iniciada'), jaasJoined ? 'good' : (jaasApi ? 'pending' : 'neutral'));
    setItem('mic', !jaasApi || !jaasJoined ? 'Aguardando chamada' : (jaasAudioMuted ? 'Desligado' : 'Ligado'), !jaasApi || !jaasJoined ? 'neutral' : (jaasAudioMuted ? 'warning' : 'good'));
    const participantLabel = root.querySelector('#chronus-live-ops-participants');
    if (participantLabel) participantLabel.textContent = `${state.participants.length} ${state.participants.length === 1 ? 'conectado' : 'conectados'}`;
    const note = root.querySelector('#chronus-live-ops-note');
    if (note) note.textContent = jaasJoined
      ? 'Videoconferência autenticada; microfone conforme o controle local.'
      : 'Presença da sessão e videoconferência são serviços independentes.';
  }

  function applyPresenceState() {
    if (!presenceChannel) return;
    const next = [];
    const seenUsers = new Set();
    const presence = presenceChannel.presenceState?.() || {};
    // When this account is connected from multiple tabs, prefer this tab's key
    // before deduplicating by user id so the local participant keeps its identity.
    Object.entries(presence)
      .sort(([leftKey], [rightKey]) => {
        const leftIsLocal = leftKey === presenceKey;
        const rightIsLocal = rightKey === presenceKey;
        if (leftIsLocal !== rightIsLocal) return leftIsLocal ? -1 : 1;
        // Other tabs for the same account must resolve identically on every
        // viewer, regardless of the order Realtime happened to deliver keys.
        return leftKey.localeCompare(rightKey);
      })
      .forEach(([key, entries]) => {
      (entries || []).forEach(entry => {
        const userId = typeof entry.user_id === 'string' ? entry.user_id : '';
        if (!userId || seenUsers.has(userId)) return;
        seenUsers.add(userId);
        // Presence payload fields are client-supplied; use our random channel key
        // (not user_id or role from the payload) to identify this browser tab.
        const isLocal = key === presenceKey;
        const existing = state.participants.find(item => item.id === `${userId}:${key}`);
        next.push({
          id: `${userId}:${key}`,
          userId,
          playerName: isLocal ? currentIdentity.displayName : (String(entry.display_name || 'Participante').slice(0, 80)),
          characterName: String(entry.character_name || (isLocal ? 'Personagem' : 'Participante')).slice(0, 80),
          role: isLocal && currentIdentity.role === 'narrator' ? 'Narrador' : 'Participante',
          detail: isLocal ? 'Você' : 'Conectado',
          portrait: isLocal ? (existing?.portrait || null) : null,
          cameraArt: null,
          camera: false,
          microphone: false,
          speaking: false,
          isLocal
        });
      });
    });
    state.participants = next;
    if (!next.some(item => item.id === state.spotlightId)) state.spotlightId = next.find(item => item.isLocal)?.id || next[0]?.id || '';
    renderAll();
  }

  function clearPresenceRecoveryTimer() {
    if (presenceRecoveryTimer !== null) clearTimeout(presenceRecoveryTimer);
    presenceRecoveryTimer = null;
  }

  function schedulePresenceRecovery(sessionId, generation, channel) {
    if (presenceRecoveryTimer !== null) return;
    const delay = Math.min(1000 * (2 ** presenceRecoveryAttempt), 30000);
    presenceRecoveryAttempt += 1;
    presenceRecoveryTimer = setTimeout(() => {
      presenceRecoveryTimer = null;
      if (generation !== presenceGeneration || presenceChannel !== channel ||
          getActiveSessionId() !== sessionId) return;
      void connectPresence(true);
    }, delay);
  }

  async function disconnectPresence() {
    window.ChronusSharedMusicV141?.detach?.();
    presenceGeneration += 1;
    clearPresenceRecoveryTimer();
    presenceRecoveryAttempt = 0;
    presenceInterruptedAt = 0;
    const old = presenceChannel;
    presenceChannel = null;
    presenceSessionId = '';
    presenceKey = '';
    if (old) {
      try { await window.ChronusSupabase?.getClient?.()?.removeChannel(old); }
      catch (error) { console.warn('CHRONUS LIVE: falha ao sair da presença.', error); }
    }
  }

  function clearLocalPresenceIdentity() {
    currentIdentity = null;
    presenceKey = '';
    state.participants = state.participants.filter(item => !item.isLocal);
    renderAll();
  }

  function setPresenceValidationFailure(title, detail = '') {
    clearLocalPresenceIdentity();
    const statusEl = document.getElementById('chronus-live-connection-status');
    if (statusEl?.querySelector('strong')) statusEl.querySelector('strong').textContent = title;
    if (statusEl?.querySelector('small') && detail) statusEl.querySelector('small').textContent = detail;
  }

  function connectPresence(isRecovery = false) {
    const requestedSessionId = getActiveSessionId();
    // Collapse overlapping hydration/load requests into one validation and one
    // Realtime subscription per session. Returning from a character sheet can
    // trigger more than one hydration before Supabase reports SUBSCRIBED.
    if (!isRecovery && presenceChannel && presenceSessionId === requestedSessionId) {
      if (presenceStatus === 'SUBSCRIBED') applyPresenceState();
      return Promise.resolve();
    }
    if (presenceConnectPromise && presenceConnectSessionId === requestedSessionId) {
      return presenceConnectPromise;
    }
    presenceConnectSessionId = requestedSessionId;
    const pending = performConnectPresence(isRecovery);
    const guarded = Promise.resolve(pending).finally(() => {
      if (presenceConnectPromise === guarded) {
        presenceConnectPromise = null;
        presenceConnectSessionId = '';
      }
    });
    presenceConnectPromise = guarded;
    return guarded;
  }

  async function performConnectPresence(isRecovery = false) {
    const requestedSessionId = getActiveSessionId();
    // Keep the existing Realtime channel even while its subscription is
    // pending; a second caller must not replace it during that window.
    if (!isRecovery && presenceChannel && presenceSessionId === requestedSessionId) {
      if (presenceStatus === 'SUBSCRIBED') applyPresenceState();
      return;
    }
    clearPresenceRecoveryTimer();
    if (!isRecovery) {
      presenceRecoveryAttempt = 0;
      presenceInterruptedAt = 0;
    }
    const adminPanel = document.getElementById('chronus-live-session-admin');
    if (adminPanel) adminPanel.hidden = true;
    const generation = ++presenceGeneration;
    const db = window.ChronusSupabase?.getClient?.();
    const previous = presenceChannel;
    presenceChannel = null;
    presenceSessionId = '';
    if (previous && typeof db?.removeChannel === 'function') {
      try { await db.removeChannel(previous); }
      catch (error) { console.warn('CHRONUS LIVE: falha ao substituir presença anterior.', error); }
    }
    if (generation !== presenceGeneration) return;
    const statusEl = document.getElementById('chronus-live-connection-status');
    if (statusEl?.querySelector('strong')) statusEl.querySelector('strong').textContent = 'Validando acesso à sessão';
    if (statusEl?.querySelector('small')) statusEl.querySelector('small').textContent = 'Conferindo autenticação e vínculo';
    if (isLocalPreview()) {
      // Local visual QA has no authenticated session by design. Keep its demo
      // participants interactive and never initialize Realtime or clear them.
      presenceStatus = 'Prévia local';
      if (statusEl?.querySelector('strong')) statusEl.querySelector('strong').textContent = 'Prévia demonstrativa';
      if (statusEl?.querySelector('small')) statusEl.querySelector('small').textContent = 'Modo local · sem conexão com uma sessão real';
      return;
    }
    const sessionId = getActiveSessionId();
    if (!sessionId) {
      setPresenceValidationFailure('Selecione uma sessão válida', 'A sala não usa mais um canal global');
      return;
    }
    if (!db || typeof db.channel !== 'function') {
      if (statusEl) statusEl.querySelector('strong').textContent = 'Serviço indisponível';
      return;
    }
    let authResult;
    try { authResult = await db.auth.getSession(); }
    catch (authError) {
      if (generation !== presenceGeneration || !window.location.hash.startsWith('#/live')) return;
      console.warn('CHRONUS LIVE: não foi possível validar a sessão autenticada.', authError);
      setPresenceValidationFailure('Falha ao validar autenticação', 'Tente atualizar a sala');
      return;
    }
    const { data, error } = authResult;
    if (generation !== presenceGeneration || !window.location.hash.startsWith('#/live')) return;
    const user = data?.session?.user;
    if (error || !user) {
      presenceStatus = 'Não autenticado';
      setPresenceValidationFailure('Entre para acessar a mesa', 'Faça login para entrar na sessão');
      return;
    }
    if (statusEl) statusEl.querySelector('strong').textContent = 'Validando perfil';
    let profileResult;
    try {
      profileResult = await db.from('profiles').select('display_name, role').eq('id', user.id).maybeSingle();
    } catch (profileLookupError) {
      if (generation !== presenceGeneration || !window.location.hash.startsWith('#/live')) return;
      console.warn('CHRONUS LIVE: falha inesperada ao consultar o perfil.', profileLookupError);
      setPresenceValidationFailure('Falha ao validar perfil', 'Tente atualizar a sala');
      return;
    }
    if (generation !== presenceGeneration || !window.location.hash.startsWith('#/live')) return;
    const { data: profile, error: profileError } = profileResult || {};
    if (profileError) {
      console.warn('CHRONUS LIVE: falha ao validar o perfil.', profileError);
      setPresenceValidationFailure('Falha ao validar perfil', 'Não foi possível consultar sua conta');
      return;
    }
    if (!profile || !['player', 'narrator'].includes(profile.role)) {
      setPresenceValidationFailure('Perfil sem acesso à mesa', 'Verifique se sua conta está cadastrada como jogador ou Narrador');
      return;
    }
    if (statusEl) statusEl.querySelector('strong').textContent = 'Validando vínculo com a sessão';
    let sessionResult;
    try {
      sessionResult = await db.from('campaign_sessions').select('id').eq('id', sessionId).maybeSingle();
    } catch (sessionLookupError) {
      if (generation !== presenceGeneration || !window.location.hash.startsWith('#/live')) return;
      console.warn('CHRONUS LIVE: falha inesperada ao consultar a sessão.', sessionLookupError);
      setPresenceValidationFailure('Falha ao validar sessão', 'Tente atualizar a sala');
      return;
    }
    if (generation !== presenceGeneration || !window.location.hash.startsWith('#/live')) return;
    const { data: liveSession, error: sessionError } = sessionResult || {};
    if (sessionError) {
      console.warn('CHRONUS LIVE: falha ao validar a sessão.', sessionError);
      setPresenceValidationFailure('Falha ao validar sessão', 'Não foi possível consultar esta sessão');
      return;
    }
    if (!liveSession) {
      setPresenceValidationFailure('Sem acesso a esta sessão', 'Peça ao Narrador para liberar seu acesso');
      return;
    }
    currentIdentity = { userId: user.id, displayName: profile.display_name || user.email?.split('@')[0] || 'Participante', role: profile.role, sessionId };
    void startJaasMeeting(sessionId);
    if (profile.role === 'narrator') void initializeSessionMembershipControls(sessionId);
    const localParticipant = state.participants.find(item => item.isLocal);
    if (localParticipant) {
      localParticipant.playerName = currentIdentity.displayName;
      localParticipant.role = profile.role === 'narrator' ? 'Narrador' : 'Jogador';
      localParticipant.detail = profile.role === 'narrator' ? 'Controle da sessão' : 'Você';
    }
    if (statusEl) statusEl.querySelector('strong').textContent = 'Conectando presença';
    const character = state.participants.find(item => item.isLocal)?.characterName || 'Personagem';
    // A stable account key replaces old tab-specific entries on reconnect.
    const key = user.id;
    presenceKey = key;
    const channel = db.channel(`chronus-live:session:${sessionId}`, { config: { private: true, presence: { key } } });
    presenceChannel = channel;
    presenceSessionId = sessionId;
    window.ChronusSharedMusicV141?.attach?.({ db, channel, sessionId, identity: currentIdentity });
    channel.on('presence', { event: 'sync' }, applyPresenceState);
    channel.on('presence', { event: 'join' }, applyPresenceState);
    channel.on('presence', { event: 'leave' }, applyPresenceState);
    channel.subscribe(async status => {
      if (generation !== presenceGeneration || presenceChannel !== channel) return;
      presenceStatus = status;
      updateOperationsPanel();
      if (statusEl?.querySelector('small')) statusEl.querySelector('small').textContent = 'Realtime: ' + status;
      if (status === 'SUBSCRIBED') {
        if (statusEl) statusEl.querySelector('strong').textContent = 'Presença autorizada';
        if (statusEl?.querySelector('small')) statusEl.querySelector('small').textContent = 'Publicando seu participante…';
        try {
          const result = await channel.track({ user_id: user.id, display_name: currentIdentity.displayName, character_name: character });
          if (generation !== presenceGeneration || presenceChannel !== channel) return;
          if (result === 'ok') {
            void window.ChronusSharedMusicV141?.refresh?.();
            clearPresenceRecoveryTimer();
            presenceRecoveryAttempt = 0;
            const recoveredAfterMs = presenceInterruptedAt ? Math.max(0, Date.now() - presenceInterruptedAt) : 0;
            presenceInterruptedAt = 0;
            if (statusEl) statusEl.querySelector('strong').textContent = 'Mesa sincronizada';
            if (statusEl) statusEl.querySelector('small').textContent = recoveredAfterMs
              ? 'Conexão recuperada em ' + Math.max(1, Math.round(recoveredAfterMs / 1000)) + 's · presença ativa'
              : 'Presença ativa · áudio/vídeo indisponíveis';
          } else {
            if (statusEl) statusEl.querySelector('strong').textContent = 'Presença não confirmada';
            if (statusEl?.querySelector('small')) statusEl.querySelector('small').textContent = 'Tentando publicar presença novamente…';
            schedulePresenceRecovery(sessionId, generation, channel);
          }
        } catch (trackError) {
          console.warn('CHRONUS LIVE: não foi possível publicar presença.', trackError);
          if (generation !== presenceGeneration || presenceChannel !== channel) return;
          if (statusEl) statusEl.querySelector('strong').textContent = 'Falha ao publicar presença';
          if (statusEl?.querySelector('small')) statusEl.querySelector('small').textContent = 'Tentando restabelecer a presença automaticamente…';
          schedulePresenceRecovery(sessionId, generation, channel);
        }
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
        if (!presenceInterruptedAt) presenceInterruptedAt = Date.now();
        if (statusEl) statusEl.querySelector('strong').textContent = 'Sem conexão · tentando novamente';
        if (statusEl?.querySelector('small')) statusEl.querySelector('small').textContent = 'Aguardando reconexão automática do Supabase';
      } else if (status === 'CLOSED') {
        if (!presenceInterruptedAt) presenceInterruptedAt = Date.now();
        if (statusEl) statusEl.querySelector('strong').textContent = 'Canal encerrado · tentando restabelecer…';
        if (statusEl?.querySelector('small')) statusEl.querySelector('small').textContent = 'Reconectando presença da sessão automaticamente';
        schedulePresenceRecovery(sessionId, generation, channel);
      }
    });
  }

  async function initializeSessionMembershipControls(sessionId) {
    const panel = document.getElementById('chronus-live-session-admin');
    const select = document.getElementById('chronus-live-member-player');
    const addButton = document.getElementById('chronus-live-member-add');
    const list = document.getElementById('chronus-live-session-members');
    const status = document.getElementById('chronus-live-session-admin-status');
    if (!panel || !select || !addButton || !list || !status) return;
    const requestId = ++membershipGeneration;
    panel.hidden = true;
    panel._chronusLiveMembership = null;
    addButton.disabled = false;
    if (!sessionId) return;
    const db = window.ChronusSupabase?.getClient?.();
    if (!db || typeof db.from !== 'function') return;
    const isCurrent = () => requestId === membershipGeneration &&
      getActiveSessionId() === sessionId && panel.isConnected;

    let authResult;
    try {
      authResult = await db.auth.getSession();
    } catch (error) {
      if (isCurrent()) console.warn('CHRONUS LIVE: falha ao validar autenticação do painel de acesso.', error);
      return;
    }
    if (!isCurrent()) return;
    const { data: authData, error: authError } = authResult || {};
    const user = authData?.session?.user;
    if (authError || !user) return;

    let profileResult;
    try {
      profileResult = await db.from('profiles').select('role').eq('id', user.id).maybeSingle();
    } catch (error) {
      if (isCurrent()) console.warn('CHRONUS LIVE: falha ao consultar o perfil do Narrador.', error);
      return;
    }
    if (!isCurrent()) return;
    const { data: profile, error: profileError } = profileResult || {};
    if (profileError || profile?.role !== 'narrator') return;
    panel.hidden = false;
    updateNarratorConsole();

    const refresh = async () => {
      if (!isCurrent()) return;
      status.textContent = 'Atualizando permissões…';
      let results;
      try {
        results = await Promise.all([
          db.from('profiles').select('id, display_name').eq('role', 'player').order('display_name').limit(200),
          db.from('chronus_live_session_members').select('user_id').eq('session_id', sessionId)
        ]);
      } catch (error) {
        if (!isCurrent()) return;
        status.textContent = 'Não foi possível carregar os acessos desta sessão';
        console.warn('CHRONUS LIVE: falha inesperada ao carregar membros da sessão.', error);
        return;
      }
      if (!isCurrent()) return;
      const [playersResult, membersResult] = results;
      if (playersResult.error || membersResult.error) {
        status.textContent = 'Não foi possível carregar os acessos desta sessão';
        console.warn('CHRONUS LIVE: falha ao carregar membros da sessão.', playersResult.error || membersResult.error);
        return;
      }
      const players = playersResult.data || [];
      const memberIds = new Set((membersResult.data || []).map(member => member.user_id));
      select.replaceChildren(new Option('Selecione um jogador…', ''));
      players.filter(player => !memberIds.has(player.id)).forEach(player => {
        const option = document.createElement('option');
        option.value = player.id;
        option.textContent = String(player.display_name || 'Jogador').slice(0, 80);
        select.appendChild(option);
      });
      if (select.options.length === 1) {
        select.options[0].textContent = players.length ? 'Todos os jogadores já têm acesso' : 'Nenhum jogador cadastrado';
      }
      list.replaceChildren();
      (membersResult.data || []).forEach(member => {
        const player = players.find(item => item.id === member.user_id);
        const item = document.createElement('li');
        const name = document.createElement('span');
        name.textContent = String(player?.display_name || 'Jogador').slice(0, 80);
        const remove = document.createElement('button');
        remove.type = 'button';
        remove.dataset.removeUserId = member.user_id;
        remove.textContent = 'Remover';
        remove.setAttribute('aria-label', 'Remover ' + name.textContent + ' desta sessão');
        item.append(name, remove);
        list.appendChild(item);
      });
      status.textContent = (membersResult.data || []).length + ' jogador(es) autorizado(s)';
    };

    // The delegated handlers read the latest session context instead of
    // retaining the first session captured when the panel was mounted.
    panel._chronusLiveMembership = { sessionId, db, requestId, refresh, select, status };
    if (panel.dataset.bound !== 'true') {
      addButton.addEventListener('click', async () => {
        const context = panel._chronusLiveMembership;
        if (!context || context.requestId !== membershipGeneration ||
            getActiveSessionId() !== context.sessionId) return;
        const targetUserId = context.select.value;
        if (!targetUserId) {
          context.status.textContent = 'Escolha um jogador antes de adicionar';
          return;
        }
        addButton.disabled = true;
        try {
          const { error } = await context.db.from('chronus_live_session_members').insert({
            session_id: context.sessionId,
            user_id: targetUserId
          });
          if (context.requestId !== membershipGeneration ||
              getActiveSessionId() !== context.sessionId) return;
          if (error) {
            context.status.textContent = 'Não foi possível adicionar o jogador';
            console.warn('CHRONUS LIVE: falha ao adicionar membro.', error);
            return;
          }
          await context.refresh();
        } catch (error) {
          if (context.requestId === membershipGeneration &&
              getActiveSessionId() === context.sessionId) {
            context.status.textContent = 'Não foi possível adicionar o jogador';
            console.warn('CHRONUS LIVE: falha inesperada ao adicionar membro.', error);
          }
        } finally {
          if (context.requestId === membershipGeneration &&
              getActiveSessionId() === context.sessionId) addButton.disabled = false;
        }
      });
      list.addEventListener('click', async event => {
        const remove = event.target?.closest?.('button[data-remove-user-id]');
        if (!remove) return;
        const context = panel._chronusLiveMembership;
        if (!context || context.requestId !== membershipGeneration ||
            getActiveSessionId() !== context.sessionId) return;
        const targetUserId = remove.dataset.removeUserId;
        remove.disabled = true;
        try {
          const { error } = await context.db.from('chronus_live_session_members')
            .delete().eq('session_id', context.sessionId).eq('user_id', targetUserId);
          if (context.requestId !== membershipGeneration ||
              getActiveSessionId() !== context.sessionId) return;
          if (error) {
            context.status.textContent = 'Não foi possível remover o jogador';
            console.warn('CHRONUS LIVE: falha ao remover membro.', error);
            return;
          }
          await context.refresh();
        } catch (error) {
          if (context.requestId === membershipGeneration &&
              getActiveSessionId() === context.sessionId) {
            context.status.textContent = 'Não foi possível remover o jogador';
            console.warn('CHRONUS LIVE: falha inesperada ao remover membro.', error);
          }
        } finally {
          if (context.requestId === membershipGeneration &&
              getActiveSessionId() === context.sessionId) remove.disabled = false;
        }
      });
      panel.dataset.bound = 'true';
    }
    await refresh();
  }

  async function initializeSessionSelection() {
    const select = document.getElementById('chronus-live-session-select');
    if (!select) return;
    const requestId = ++sessionSelectionGeneration;
    const db = window.ChronusSupabase?.getClient?.();
    if (!db || typeof db.from !== 'function') {
      if (requestId === sessionSelectionGeneration && select.isConnected) {
        select.replaceChildren(new Option('Entre para ver suas sessões', ''));
      }
      return;
    }

    let result;
    try {
      result = await db
        .from('campaign_sessions')
        .select('id, title, session_number, status')
        .in('status', ['planned', 'in_progress'])
        .order('session_number', { ascending: false })
        .limit(50);
    } catch (error) {
      if (requestId !== sessionSelectionGeneration || !select.isConnected ||
          !window.location.hash.startsWith('#/live')) return;
      select.replaceChildren(new Option('Não foi possível carregar', ''));
      console.warn('CHRONUS LIVE: falha ao listar sessões autorizadas.', error);
      return;
    }

    // A slower response from an earlier auth/route refresh must not overwrite
    // the session list or selection belonging to the latest request.
    if (requestId !== sessionSelectionGeneration || !select.isConnected ||
        !window.location.hash.startsWith('#/live')) return;
    const { data, error } = result || {};
    if (error) {
      select.replaceChildren(new Option('Não foi possível carregar', ''));
      console.warn('CHRONUS LIVE: falha ao listar sessões autorizadas.', error);
      return;
    }
    const sessions = data || [];
    select.replaceChildren(new Option('Escolha uma sessão…', ''));
    sessions.forEach(session => {
      const option = document.createElement('option');
      option.value = session.id;
      option.textContent = [session.session_number, session.title].filter(Boolean).join(' · ').slice(0, 140);
      select.appendChild(option);
    });
    const requestedId = getActiveSessionId();
    const requested = sessions.find(session => session.id === requestedId);
    if (requested) {
      select.value = requested.id;
      const heading = document.getElementById('chronus-live-session-heading');
      if (heading) heading.textContent = requested.title;
    } else if (!requestedId && sessions.length === 1) {
      select.value = sessions[0].id;
      window.location.hash = '#/live?session=' + encodeURIComponent(sessions[0].id);
    } else if (requestedId) {
      select.value = '';
      const status = document.getElementById('chronus-live-connection-status');
      if (status?.querySelector('strong')) status.querySelector('strong').textContent = 'Sem acesso a esta sessão';
    }
    loadScenePrepDraft();
    select.onchange = () => {
      const id = select.value;
      if (!id) {
        // An explicit empty selection is different from returning through #/live.
        activeSessionId = '';
        window.location.hash = '#/live';
        return;
      }
      window.location.hash = '#/live?session=' + encodeURIComponent(id);
    };
  }

  function load() {
    ensureStylesheet();
    restoreCallToRoom();
    const selectedSessionId = getActiveSessionId();
    if (jaasSessionId && jaasSessionId !== selectedSessionId) stopJaasMeeting();
    if (!rendered || !getRoot()?.querySelector('.chronus-live-room')) buildShell();
    if (!presenceChannel || presenceSessionId !== selectedSessionId) void connectPresence();
    hydrateCurrentParticipant();
    void initializeSessionSelection();
    window.ChronusNarrativeLive?.mountSharedRollFeed?.(document.getElementById('chronus-live-feed'), getActiveSessionId());
    document.documentElement.dataset.chronusLive = PREVIEW_MARKER;
    if (isLocalPreview()) document.documentElement.dataset.chronusLiveLocalPreview = 'true';
  }

  function handleAuthSessionChange(user) {
    const localParticipant = state.participants.find(item => item.isLocal);
    const previousUserId = currentIdentity?.userId || localParticipant?.userId || null;
    const nextUserId = user?.id || null;
    if (!previousUserId || previousUserId === nextUserId) return;

    // Revoke the old account's Realtime presence immediately, before its new
    // profile lookup completes. The normal profile notification mounts the
    // feed and presence again for the newly authenticated account.
    void disconnectPresence();
    clearLocalPresenceIdentity();
    void window.ChronusNarrativeLive?.unmountSharedRollFeed?.();
  }

  function init() {
    if (initialized) return true;
    initialized = true;
    ensureStylesheet();
    window.ChronusAuth?.onAuthSessionChange?.(handleAuthSessionChange);
    window.ChronusAuth?.onAuthChange?.(() => {
      if (window.location.hash.startsWith('#/live')) {
        void disconnectPresence();
        hydrateCurrentParticipant();
        void initializeSessionSelection();
        window.ChronusNarrativeLive?.mountSharedRollFeed?.(
          document.getElementById('chronus-live-feed'), getActiveSessionId()
        );
      }
    });
    if (window.location.hash.startsWith('#/live')) load();
    document.documentElement.dataset.chronusLive = PREVIEW_MARKER;
    return true;
  }

  return Object.freeze({
    init,
    load,
    stopJaasMeeting,
    onRouteChange,
    unmount: disconnectPresence,
    mediaStateFor: participant => mediaDescriptor(participant).state,
    getActiveSessionId,
    mode: 'presence-enabled',
    marker: PREVIEW_MARKER
  });
})();
