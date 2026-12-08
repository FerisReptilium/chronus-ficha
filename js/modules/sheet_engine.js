/**
 * CHRONUS — Character Sheet Legacy Engine (v0.6.1)
 * Encapsulamento de alta fidelidade da Ficha Digital Oficial.
 * ARQUITETURA CONSOLIDADA: Consome ChronusAuth como única autoridade de autenticação.
 * ISOLAMENTO DE STORAGE: Chaves de cache e dirty separadas por user_id.
 * PRESERVAÇÃO TOTAL: Coordenadas (1449x2048), bindings, marcadores, IndexedDB e renderização.
 */
window.ChronusSheetEngine = (function() {
  'use strict';



  const W = 1449;
  const H = 2048;
  const STORAGE_KEY = 'chronus.sheet.v4';
  const LEGACY_KEYS = ['chronus.sheet.v3', 'chronus.sheet.v2', 'chronus.sheet.v1'];

  const CLOUD_USER_KEY = 'chronus.cloud.user.v1';
  const ACTIVE_USER_SESSION_KEY = 'chronus.cloud.active-user.session.v1';
  const CLOUD_CHARACTER_KEY = 'chronus.cloud.character.v1';
  const CLOUD_DIRTY_KEY = 'chronus.cloud.dirty.v1';
  const CLOUD_SYNCED_KEY = 'chronus.cloud.synced.v1';
  const CLOUD_CONFLICT_KEY = 'chronus.cloud.conflict.v1';
  const PORTRAIT_DIRTY_KEY = 'chronus.cloud.portrait.dirty.v1';
  const NARRATOR_VIEW_DATA_KEY = 'chronus.narrator.view.data.v1';
  const NARRATOR_VIEW_META_KEY = 'chronus.narrator.view.meta.v1';
  const WOUND_STATES = ['empty', 'slash', 'x', 'star'];
  const ARCANA = ['Morte', 'Destino', 'Forças', 'Vida', 'Matéria', 'Mente', 'Primórdio', 'Espaço', 'Espírito', 'Tempo'];
  const POLARITIES = {
    Vida: 'Morte', Morte: 'Vida', Mente: 'Matéria', Matéria: 'Mente',
    Tempo: 'Espaço', Espaço: 'Tempo', Destino: 'Forças', Forças: 'Destino',
    Espírito: 'Primórdio', Primórdio: 'Espírito'
  };

  const ATTRIBUTE_POINTS = {
    'Força': [[83.5,623.5],[91.5,595.5],[183.5,589.5],[197.5,614.5],[197.5,644.5],[182.5,670.5],[100.5,673.5],[85.5,649.5]],
    'Vigor': [[275.5,623.5],[283.5,595.5],[373.5,589.5],[387.5,614.5],[385.5,644.5],[372.5,670.5],[291.5,672.5],[276.5,649.5]],
    'Destreza': [[460.5,624.5],[467.5,596.5],[556.5,590.5],[570.5,615.5],[569.5,644.5],[556.5,670.5],[478.5,673.5],[463.5,651.5]],
    'Razão': [[81.5,797.5],[87.5,770.5],[180.5,764.5],[193.5,789.5],[193.5,819.5],[179.5,846.5],[97.5,848.5],[83.5,824.5]],
    'Astúcia': [[271.5,798.5],[279.5,771.5],[372.5,764.5],[384.5,790.5],[382.5,819.5],[369.5,846.5],[287.5,848.5],[273.5,825.5]],
    'Perseverança': [[457.5,799.5],[465.5,771.5],[556.5,765.5],[568.5,790.5],[567.5,819.5],[554.5,846.5],[474.5,848.5],[459.5,825.5]],
    'Manipulação': [[81.5,972.5],[88.5,946.5],[179.5,939.5],[192.5,964.5],[191.5,994.5],[177.5,1020.5],[97.5,1022.5],[83.5,998.5]],
    'Presença': [[270.5,973.5],[278.5,946.5],[368.5,941.5],[381.5,966.5],[380.5,995.5],[367.5,1021.5],[286.5,1023.5],[271.5,999.5]],
    'Vontade': [[458.5,975.5],[466.5,947.5],[554.5,941.5],[566.5,967.5],[565.5,996.5],[552.5,1022.5],[473.5,1023.5],[459.5,1000.5]]
  };

  const MANA_POINTS = [
    [1022.5,950.5],[1059.5,950.5],[1098.5,950.5],[1136.5,950.5],[1173.5,948.5],[1210.5,950.5],[1247.5,950.5],[1285.5,947.5],[1323.5,950.5],[1360.5,950.5],
    [1022.5,1005.5],[1060.5,1007.5],[1098.5,1007.5],[1136.5,1005.5],[1173.5,1007.5],[1210.5,1007.5],[1247.5,1007.5],[1285.5,1007.5],[1323.5,1004.5],[1360.5,1007.5]
  ];

  const SKILL_Y = [1125.5,1154.5,1184.5,1213.5,1242.5,1271.5,1301.5,1330.5,1359.5,1388.5,1417.5,1446.5,1475.5,1504.5,1533.5,1562.5];
  const ADV_Y = [1651.5,1679.5,1707.5,1735.5,1764.5,1792.5,1821.5];
  const ARCANA_ROW_Y = [1239,1269,1299,1329,1359,1389,1419,1448,1478,1508];
  const ARCANA_DEG_X = [1220,1256.5,1292.5,1329,1364];

  const defaultState = {
    identity: { name:'', profession:'', player:'', tradition:'', concept:'', chronicle:'' },
    personalities: ['', ''],
    magic: { paradigm:'', practice:'', instruments:'' },
    attributes: Object.fromEntries(Object.keys(ATTRIBUTE_POINTS).map(name => [name, ''])),
    illumination: 'd4',
    protection: '',
    pain: false,
    conditions: '',
    equipmentImportant: '',
    xp: { current:'', spent:'' },
    markers: {},
    paradox: 0,
    arcanaMajor: '',
    arcanaInferior: '',
    lists: {
      skills: Array.from({length:16}, () => ({ marker:'empty', text:'' })),
      advantages: Array.from({length:7}, () => ({ marker:'empty', text:'' })),
      equipment: Array.from({length:4}, () => ({ name:'', damage:'', type:'', properties:'' })),
      formulas: Array.from({length:3}, () => ({ name:'', notes:'' })),
      arcana: Object.fromEntries(ARCANA.map(a => [a, Array(5).fill('empty')]))
    },
    page2: { formulas:Array(12).fill(''), inventory:Array(16).fill(''), history:'' },
    page3: {
      advantages:Array(8).fill(''), disadvantages:Array(8).fill(''),
      artifacts:Array(8).fill(''), imbuedItems:Array(8).fill(''), enhancedItems:Array(8).fill(''),
      familiar:{
        name:'', type:'', description:'',
        attributes:{power:'',finesse:'',resistance:''},
        corpusCurrent:'', corpusMax:'', determinationCurrent:'', determinationMax:'',
        influences:Array(18).fill(''), manifestations:Array(10).fill(''),
        conditions:{size:'',speed:'',defense:'',initiative:'',notes:Array(6).fill('')},
        otherInfo:Array(12).fill(''), numina:Array(10).fill(''), anchors:Array(9).fill('')
      }
    },
    activePage: 'page-1'
  };

  function clone(v) { return JSON.parse(JSON.stringify(v)); }
  function mergeDeep(target, source) {
    if (!source || typeof source !== 'object') return target;
    Object.entries(source).forEach(([k,v]) => {
      // Dados da ficha vêm do cliente e da nuvem; rejeite chaves capazes de
      // alterar o protótipo durante a normalização de objetos JSON.
      if (k === '__proto__' || k === 'prototype' || k === 'constructor') return;
      if (Array.isArray(v)) target[k] = v;
      else if (v && typeof v === 'object') {
        if (!target[k] || typeof target[k] !== 'object') target[k] = {};
        mergeDeep(target[k], v);
      } else target[k] = v;
    });
    return target;
  }
  function normalizeState(s) {
    if (!s || typeof s !== 'object' || Array.isArray(s)) s = clone(defaultState);
    if (!s.identity || typeof s.identity !== 'object' || Array.isArray(s.identity)) s.identity = clone(defaultState.identity);
    if (!Array.isArray(s.personalities)) s.personalities = clone(defaultState.personalities);
    if (!s.xp || typeof s.xp !== 'object' || Array.isArray(s.xp)) s.xp = clone(defaultState.xp);
    if (!s.lists || typeof s.lists !== 'object' || Array.isArray(s.lists)) s.lists = clone(defaultState.lists);
    ['skills','advantages','equipment','formulas'].forEach(key => {
      if (!Array.isArray(s.lists[key])) s.lists[key] = [];
    });
    if (!s.lists.arcana || typeof s.lists.arcana !== 'object' || Array.isArray(s.lists.arcana)) s.lists.arcana = {};
    if (!s.page2 || typeof s.page2 !== 'object' || Array.isArray(s.page2)) s.page2 = clone(defaultState.page2);
    if (!Array.isArray(s.page2.formulas)) s.page2.formulas = [];
    if (!Array.isArray(s.page2.inventory)) s.page2.inventory = [];
    if (!s.page3 || typeof s.page3 !== 'object' || Array.isArray(s.page3)) s.page3 = clone(defaultState.page3);
    ['advantages','disadvantages','artifacts','imbuedItems','enhancedItems'].forEach(key => {
      if (!Array.isArray(s.page3[key])) s.page3[key] = [];
      while (s.page3[key].length < 8) s.page3[key].push('');
      s.page3[key] = s.page3[key].slice(0,8).map(value => String(value ?? ''));
    });
    if (!s.page3.familiar || typeof s.page3.familiar !== 'object' || Array.isArray(s.page3.familiar)) s.page3.familiar = clone(defaultState.page3.familiar);
    const familiarDefaults = defaultState.page3.familiar;
    ['name','type','description','corpusCurrent','corpusMax','determinationCurrent','determinationMax'].forEach(key => {
      s.page3.familiar[key] = String(s.page3.familiar[key] ?? familiarDefaults[key] ?? '');
    });
    if (!s.page3.familiar.attributes || typeof s.page3.familiar.attributes !== 'object' || Array.isArray(s.page3.familiar.attributes)) s.page3.familiar.attributes = {};
    ['power','finesse','resistance'].forEach(key => {
      const die = String(s.page3.familiar.attributes[key] || '').toLowerCase();
      s.page3.familiar.attributes[key] = ['d4','d6','d8','d10','d12'].includes(die) ? die : '';
    });
    if (!s.page3.familiar.conditions || typeof s.page3.familiar.conditions !== 'object' || Array.isArray(s.page3.familiar.conditions)) s.page3.familiar.conditions = {};
    ['size','speed','defense','initiative'].forEach(key => {
      s.page3.familiar.conditions[key] = String(s.page3.familiar.conditions[key] ?? '');
    });
    ['influences','manifestations','otherInfo','numina','anchors'].forEach(key => {
      if (!Array.isArray(s.page3.familiar[key])) s.page3.familiar[key] = [];
      const count = {influences:18,manifestations:10,otherInfo:12,numina:10,anchors:9}[key];
      while (s.page3.familiar[key].length < count) s.page3.familiar[key].push('');
      s.page3.familiar[key] = s.page3.familiar[key].slice(0,count).map(value => String(value ?? ''));
    });
    if (!Array.isArray(s.page3.familiar.conditions.notes)) s.page3.familiar.conditions.notes = [];
    while (s.page3.familiar.conditions.notes.length < 6) s.page3.familiar.conditions.notes.push('');
    s.page3.familiar.conditions.notes = s.page3.familiar.conditions.notes.slice(0,6).map(value => String(value ?? ''));
    if (!s.attributes || typeof s.attributes !== 'object' || Array.isArray(s.attributes)) s.attributes = {};

    Object.keys(ATTRIBUTE_POINTS).forEach(name => {
      const value = String(s.attributes[name] || '').toLowerCase();
      s.attributes[name] = ['d4','d6','d8','d10','d12'].includes(value) ? value : '';
    });

    if (!s.markers || typeof s.markers !== 'object' || Array.isArray(s.markers)) s.markers = {};
    const dieValue = value => Number(String(value || '').replace('d', '')) || 0;
    const illumination = String(s.illumination || 'd4').toLowerCase();
    s.illumination = ['d4','d6','d8','d10','d12'].includes(illumination) ? illumination : 'd4';
    const initialDetermination = Math.min(dieValue(s.attributes.Perseverança), dieValue(s.attributes.Vontade));
    const initialMana = ({d4:10,d6:15,d8:25,d10:40,d12:60})[s.illumination];
    const initialWounds = 5 + dieValue(s.attributes.Vigor);
    if (!s.resources || typeof s.resources !== 'object' || Array.isArray(s.resources)) s.resources = {};
    const hasValidResourceValue = value => (
      (typeof value === 'number' && Number.isFinite(value)) ||
      (typeof value === 'string' && value.trim() !== '' && Number.isFinite(Number(value)))
    );
    if (!hasValidResourceValue(s.resources.determination)) {
      const hasLegacy = [0,1,2].some(i => Object.prototype.hasOwnProperty.call(s.markers, `determination.${i}`));
      const legacy = [0,1,2].filter(i => s.markers[`determination.${i}`] === 'filled').length;
      s.resources.determination = hasLegacy ? (legacy === 3 ? initialDetermination : legacy) : initialDetermination;
    }
    if (!hasValidResourceValue(s.resources.mana)) {
      const manaKeys = Object.keys(s.markers).filter(key => /^mana\.\d+$/.test(key));
      const legacy = manaKeys.filter(key => s.markers[key] === 'filled').length;
      s.resources.mana = manaKeys.length ? (legacy === manaKeys.length ? initialMana : legacy) : initialMana;
    }
    if (!hasValidResourceValue(s.resources.wounds)) {
      s.resources.wounds = Object.keys(s.markers).filter(key => key.startsWith('wounds.') && s.markers[key] !== 'empty').length;
    }
    // Preserve a resource that was full when its previous maximum was saved.
    // This keeps attribute/Illumination increases consistent after reload or
    // account hydration, while spent resources remain spent.
    const previousMaxima = s.resources.max && typeof s.resources.max === 'object'
      && !Array.isArray(s.resources.max) ? s.resources.max : null;
    const reconcileLoadedResource = (key, nextMax) => {
      const rawCurrent = Number(s.resources[key]);
      const current = Math.max(0, Math.floor(Number.isFinite(rawCurrent) ? rawCurrent : 0));
      const rawPreviousMax = previousMaxima?.[key];
      const hasPreviousMax = (
        (typeof rawPreviousMax === 'number' && Number.isFinite(rawPreviousMax)) ||
        (typeof rawPreviousMax === 'string' && rawPreviousMax.trim() !== '' && Number.isFinite(Number(rawPreviousMax)))
      );
      const previousMax = hasPreviousMax ? Math.max(0, Number(rawPreviousMax)) : nextMax;
      return current >= previousMax ? nextMax : Math.min(current, nextMax);
    };
    s.resources.determination = reconcileLoadedResource('determination', initialDetermination);
    s.resources.mana = reconcileLoadedResource('mana', initialMana);
    s.resources.wounds = reconcileLoadedResource('wounds', initialWounds);
    s.resources.max = { determination: initialDetermination, mana: initialMana, wounds: initialWounds };
    Object.entries(s.markers).forEach(([key,value]) => {
      if (key.startsWith('wounds.')) {
        s.markers[key] = WOUND_STATES.includes(value) ? value : 'empty';
      } else if (key.startsWith('attribute.')) {
        delete s.markers[key];
      } else {
        s.markers[key] = value && value !== 'empty' ? 'filled' : 'empty';
      }
    });

    while (s.lists.skills.length < 16) s.lists.skills.push({marker:'empty',text:''});
    s.lists.skills = s.lists.skills.slice(0,16).map(item => ({
      marker: item?.marker && item.marker !== 'empty' ? 'filled' : 'empty',
      text: item?.text || ''
    }));
    while (s.lists.advantages.length < 7) s.lists.advantages.push({marker:'empty',text:''});
    s.lists.advantages = s.lists.advantages.slice(0,7).map(item => ({
      marker: item?.marker && item.marker !== 'empty' ? 'filled' : 'empty',
      text: item?.text || ''
    }));
    while (s.lists.equipment.length < 4) s.lists.equipment.push({name:'',damage:'',type:'',properties:''});
    s.lists.equipment = s.lists.equipment.slice(0,4).map(item => ({
      name: String(item?.name || ''), damage: String(item?.damage || ''),
      type: String(item?.type || ''), properties: String(item?.properties || '')
    }));
    while (s.lists.formulas.length < 3) s.lists.formulas.push({name:'',notes:''});
    s.lists.formulas = s.lists.formulas.slice(0,3).map(item => ({
      name: String(item?.name || ''), notes: String(item?.notes || '')
    }));
    if (!s.lists.arcana) s.lists.arcana = {};
    ARCANA.forEach(a => {
      if (!Array.isArray(s.lists.arcana[a])) s.lists.arcana[a] = Array(5).fill('empty');
      while (s.lists.arcana[a].length < 5) s.lists.arcana[a].push('empty');
      s.lists.arcana[a] = s.lists.arcana[a].slice(0,5).map(v => v && v !== 'empty' ? 'filled' : 'empty');
    });
    while (s.page2.formulas.length < 12) s.page2.formulas.push('');
    while (s.page2.inventory.length < 16) s.page2.inventory.push('');
    s.page2.formulas = s.page2.formulas.slice(0,12).map(value => String(value ?? ''));
    s.page2.inventory = s.page2.inventory.slice(0,16).map(value => String(value ?? ''));
    const paradox = Number(s.paradox);
    s.paradox = Number.isFinite(paradox) ? Math.max(0, Math.min(21, Math.floor(paradox))) : 0;
    s.pain = Boolean(s.pain);
    if (!['page-1','page-2','page-3'].includes(s.activePage)) s.activePage = 'page-1';
    return s;
  }
  function loadState() {
    const base = clone(defaultState);
    try {
      const params = new URLSearchParams(location.search);
      if (params.get('narratorView') === '1' && sessionStorage.getItem(ACTIVE_USER_SESSION_KEY)) {
        const snapshot = sessionStorage.getItem(NARRATOR_VIEW_DATA_KEY);
        if (snapshot) return normalizeState(mergeDeep(base, JSON.parse(snapshot)));
      }
      const ownerId = sessionStorage.getItem(ACTIVE_USER_SESSION_KEY);
      const knownOwner = localStorage.getItem(CLOUD_USER_KEY);
      const scopedKey = ownerId && window.CHRONUS_CONFIG?.getStorageKey(ownerId);
      const scopedRaw = scopedKey ? localStorage.getItem(scopedKey) : null;
      // Cache de conta só é carregado após a sessão autenticada ser confirmada.
      // O marcador persistente identifica o dono do legado, não prova login ativo.
      const legacyRaw = (!knownOwner && !ownerId)
        ? (localStorage.getItem(STORAGE_KEY) || LEGACY_KEYS.map(k => localStorage.getItem(k)).find(Boolean))
        : null;
      const raw = scopedRaw || legacyRaw;
      return normalizeState(raw ? mergeDeep(base, JSON.parse(raw)) : base);
    } catch { return base; }
  }
  const state = loadState();
  let saveTimer = 0;
  let cloudSaveTimer = 0;
  let supabaseClient = null;
  let cloudUser = null;
  let cloudCharacterId = null;
  let cloudReady = false;
  let cloudSaving = false;
  let cloudSaveAgain = false;
  // Per-tab optimistic concurrency token. Never read this from shared localStorage
  // when saving: another tab may have advanced it while this tab remains stale.
  let cloudVersion = null;
  let cloudConflict = false;
  let bootstrapInProgress = false;
  let accountHydrationPromise = null;
  let accountHydrationUserId = '';
  let accountHydrationSequence = 0;
  let currentProfile = null;
  let narratorReadOnly = false;
  let narratorViewMeta = null;
  let passwordRecoveryMode = false;
  let passwordRecoveryAuthorized = false;
  const indicator = document.getElementById('saveIndicator');

  window.addEventListener('storage', event => {
    if (event.key && event.key.startsWith(CLOUD_CONFLICT_KEY + '.') && event.newValue === '1') {
      cloudConflict = true;
      setSaveStatus('Conflito de sincronização em outra aba • sincronização automática pausada', 'offline');
    }
  });

  // Retoma gravações locais pendentes quando a conexão retorna. A revisão CAS
  // continua sendo a autoridade: conflitos nunca são reenviados automaticamente.
  window.addEventListener('offline', () => {
    if (cloudUser) setSaveStatus('Offline • alterações salvas neste dispositivo', 'offline');
  });

  window.addEventListener('online', () => {
    if (!cloudUser) return;

    // Se a última tentativa de hidratação falhou durante uma queda de rede,
    // reconstrói a sessão antes de tentar qualquer gravação pendente.
    if (!cloudReady) {
      if (!bootstrapInProgress) void bootstrapCloudForUser(cloudUser);
      return;
    }

    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = 0;
      persistLocalState(true);
    }

    // Conflitos CAS pausam somente a ficha. Retratos são um recurso separado
    // e podem ser sincronizados sem sobrescrever a revisão do personagem.
    if (cloudCharacterId && !cloudConflict && isSheetDirty(cloudUser.id)) {
      setSaveStatus('Conexão restabelecida • retomando sincronização…', 'saving');
      scheduleCloudSave(500);
    }

    const portraitDirty = localStorage.getItem(getScopedKey('portraitDirty')) === '1'
      || localStorage.getItem(portraitTombstoneKey(cloudUser.id)) === '1';
    if (portraitDirty) void syncPendingPortrait();
  });

  function setSaveStatus(text, mode='') {
    if (!indicator) return;
    let clean=String(text||'').replace(/^Offline\s*[•·-]\s*/i,'').replace(/^Online\s*[•·-]\s*/i,'');
    let prefix='';
    if(mode==='cloud') prefix='● Online · ';
    else if(mode==='offline') prefix='● Offline · ';
    else if(mode==='saving') prefix=(navigator.onLine ? '● Online · ' : '● Offline · ');
    indicator.textContent = prefix + clean;
    indicator.title = mode==='offline' ? 'Sem conexão com a nuvem. As alterações ficam protegidas neste dispositivo até a internet voltar.' : 'Conexão com a nuvem CHRONUS';
    indicator.classList.toggle('is-saving', mode === 'saving');
    indicator.classList.toggle('is-cloud', mode === 'cloud');
    indicator.classList.toggle('is-offline', mode === 'offline');
  }

  function persistLocalState(markDirty=true) {
    const userId = currentStorageOwner();
    const cfg = window.CHRONUS_CONFIG;
    const storageKey = userId && cfg ? cfg.getStorageKey(userId) : STORAGE_KEY;
    const snapshot = JSON.stringify(state);
    const savedAt = Date.now();
    let localSaved = false;
    try {
      localStorage.setItem(storageKey, snapshot);
      localStorage.setItem(sheetBackupTimestampKey(userId), String(savedAt));
      if (markDirty) markSheetDirty(userId, true);
      localSaved = true;
    } catch (error) {
      console.warn('CHRONUS: localStorage indisponível; tentando cópia IndexedDB', error);
      if (markDirty) sheetBackupDirtyUsers.add(userId || 'anonymous');
    }
    const backup = saveSheetBackup(userId, snapshot, markDirty);
    window.__chronusSheetBackupWrite = backup;
    backup.then(() => {
      if (!localSaved) setSaveStatus('Ficha protegida no armazenamento local alternativo', 'offline');
    }).catch(error => {
      console.error('CHRONUS: falha na cópia de segurança local', error);
      if (!localSaved) setSaveStatus('Falha ao proteger a ficha • não feche esta página e exporte seus dados', 'offline');
    });
    if (localSaved) return true;
    return false;
  }

  function scheduleCloudSave(delay=1200) {
    clearTimeout(cloudSaveTimer);
    if (!cloudReady || !cloudUser || !cloudCharacterId) return;
    if (!navigator.onLine) {
      setSaveStatus('Offline • salvo local', 'offline');
      return;
    }
    cloudSaveTimer = setTimeout(() => { cloudSaveTimer = 0; pushStateToCloud(); }, delay);
  }

  function scheduleSave() {
    if (narratorReadOnly) return;
    window.dispatchEvent(new CustomEvent('chronus:sheet-updated'));
    setSaveStatus('Salvando…', 'saving');
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveTimer = 0;
      persistLocalState(true);
      if (cloudUser) {
        setSaveStatus(navigator.onLine ? 'Salvo local • sincronizando…' : 'Offline • salvo local', navigator.onLine ? 'saving' : 'offline');
        scheduleCloudSave();
      } else {
        setSaveStatus('Salvo neste dispositivo');
      }
    }, 180);
  }

  function getResourceMaxima() {
    const sides = name => Number(String(state.attributes?.[name] || '').replace('d', '')) || 0;
    return {
      determination: Math.min(sides('Perseverança'), sides('Vontade')),
      wounds: 5 + sides('Vigor'),
      mana: ({d4:10,d6:15,d8:25,d10:40,d12:60})[state.illumination] || 10
    };
  }

  function reconcileResourceMaxima(previous) {
    const next = getResourceMaxima();
    ['determination','mana','wounds'].forEach(key => {
      const current = Math.max(0, Number(state.resources?.[key]) || 0);
      const oldMax = Number(previous?.[key]) || 0;
      state.resources[key] = current >= oldMax ? next[key] : Math.min(current, next[key]);
    });
    state.resources.max = next;
  }

  function updateResourceCounters() {
    const maxima = getResourceMaxima();
    document.querySelectorAll('[data-resource-counter]').forEach(host => {
      const key = host.dataset.resourceCounter;
      const input = host.querySelector('input');
      const maxLabel = host.querySelector('[data-resource-max]');
      if (!input || !maxLabel) return;
      const max = maxima[key] || 0;
      const current = Math.max(0, Math.min(max, Number(state.resources?.[key]) || 0));
      state.resources[key] = current;
      input.max = String(max);
      input.value = String(current);
      maxLabel.textContent = `/ ${max}`;
      input.disabled = narratorReadOnly;
      host.querySelectorAll('.resource-counter-step').forEach(button => { button.disabled = narratorReadOnly; });
    });
    state.resources.max = maxima;
  }

  function renderResourceCounter(host, key, label, x, y, width, height) {
    const wrap = document.createElement('div');
    wrap.className = 'resource-counter';
    wrap.dataset.resourceCounter = key;
    placeBox(wrap, x, y, width, height);
    const caption = document.createElement('span');
    caption.className = 'resource-counter-label';
    caption.textContent = label;
    const controls = document.createElement('div');
    controls.className = 'resource-counter-controls';
    const decrease = document.createElement('button');
    decrease.type = 'button';
    decrease.className = 'resource-counter-step';
    decrease.textContent = '−';
    decrease.setAttribute('aria-label', 'Diminuir ' + label);
    const input = document.createElement('input');
    input.type = 'number';
    input.min = '0';
    input.step = '1';
    input.inputMode = 'numeric';
    input.setAttribute('aria-label', label + ' atual');
    const increase = document.createElement('button');
    increase.type = 'button';
    increase.className = 'resource-counter-step';
    increase.textContent = '+';
    increase.setAttribute('aria-label', 'Aumentar ' + label);
    const commit = value => {
      const max = getResourceMaxima()[key];
      state.resources[key] = Math.max(0, Math.min(max, Math.floor(Number(value) || 0)));
      updateResourceCounters();
      scheduleSave();
    };
    input.addEventListener('change', () => commit(input.value));
    decrease.addEventListener('click', () => commit((Number(state.resources?.[key]) || 0) - 1));
    increase.addEventListener('click', () => commit((Number(state.resources?.[key]) || 0) + 1));
    const maxLabel = document.createElement('span');
    maxLabel.className = 'resource-counter-max';
    maxLabel.dataset.resourceMax = '';
    controls.append(decrease, input, increase);
    wrap.append(caption, controls, maxLabel);
    host.append(wrap);
  }

  function getRollProfile() {
    const attributes = Object.entries(state.attributes || {})
      .map(([name, die]) => ({ name, die: String(die || '').toLowerCase(), sides: Number(String(die || '').replace('d', '')) }))
      .filter(attribute => [4, 6, 8, 10, 12].includes(attribute.sides));
    const personalities = (state.personalities || [])
      .map(value => String(value || '').trim())
      .filter(Boolean);
    const skills = (state.lists?.skills || [])
      .map(item => String(item?.text || '').trim())
      .filter(Boolean);
    const determination = Number(state.resources?.determination) || 0;
    const maxima = getResourceMaxima();

    return clone({
      characterName: String(state.identity?.name || '').trim(),
      attributes,
      personalities,
      skills,
      determination,
      determinationMax: maxima.determination,
      mana: Number(state.resources?.mana) || 0,
      manaMax: maxima.mana,
      wounds: Number(state.resources?.wounds) || 0,
      woundsMax: maxima.wounds,
      paradox: Math.max(0, Number(state.paradox) || 0),
      readOnly: narratorReadOnly
    });
  }

  function spendDetermination() {
    if (narratorReadOnly) return { ok: false, error: 'Ficha em modo somente leitura.' };
    if ((Number(state.resources?.determination) || 0) <= 0) return { ok: false, error: 'Sem Determinação disponível.' };
    state.resources.determination -= 1;
    updateResourceCounters();
    scheduleSave();
    return { ok: true, remaining: getRollProfile().determination };
  }

  function dischargeParadox(expectedValue, nextValue) {
    if (narratorReadOnly) return { ok: false, error: 'Ficha em modo somente leitura.' };
    const expected = Math.max(0, Number(expectedValue) || 0);
    const next = Math.max(0, Number(nextValue) || 0);
    if ((Number(state.paradox) || 0) !== expected) return { ok: false, error: 'O Paradoxo da ficha mudou. Atualize o rolador.' };
    state.paradox = next;
    document.querySelectorAll('#paradoxLayer .paradox-hit').forEach(marker => {
      const label = marker.getAttribute('aria-label')?.replace('Paradoxo ', '');
      const value = label === '21+' ? 21 : Number(label);
      marker.classList.toggle('is-active', value === next);
    });
    scheduleSave();
    return { ok: true, paradox: next };
  }

  function getByPath(obj, path) { return path.split('.').reduce((a,k) => a?.[k], obj); }
  function setByPath(obj, path, value) {
    const keys = path.split('.');
    const last = keys.pop();
    let ref = obj;
    keys.forEach(k => { if (!(k in ref)) ref[k] = /^\d+$/.test(k) ? [] : {}; ref = ref[k]; });
    ref[last] = value;
  }
  function pctX(x) { return `${(x/W)*100}%`; }
  function pctY(y) { return `${(y/H)*100}%`; }
  function placeBox(el, x,y,w,h) {
    el.style.left = pctX(x); el.style.top = pctY(y); el.style.width = pctX(w); el.style.height = pctY(h);
  }
  function applyDataBoxes() {
    document.querySelectorAll('[data-box]').forEach(el => {
      const [x,y,w,h] = el.dataset.box.split(',').map(Number);
      placeBox(el,x,y,w,h);
    });
  }

  function binaryMarker({x,y,size=30,key,shape='',onChange}) {
    const b = document.createElement('button');
    b.type='button'; b.className=`marker binary-marker ${shape}`.trim();
    b.dataset.state = state.markers[key] === 'filled' ? 'filled' : 'empty';
    b.style.left=pctX(x); b.style.top=pctY(y); b.style.width=pctX(size); b.style.height=pctY(size);
    b.style.transform='translate(-50%,-50%)';
    b.setAttribute('aria-label', key);
    b.setAttribute('aria-pressed', String(b.dataset.state === 'filled'));
    b.addEventListener('click', () => {
      const n = b.dataset.state === 'filled' ? 'empty' : 'filled';
      b.dataset.state=n;
      b.setAttribute('aria-pressed', String(n === 'filled'));
      state.markers[key]=n; onChange?.(n); scheduleSave();
    });
    return b;
  }

  function nextWoundState(current) {
    const i = WOUND_STATES.indexOf(current);
    return WOUND_STATES[(i + 1) % WOUND_STATES.length];
  }

  function woundMarker({x,y,size=30,key}) {
    const b = document.createElement('button');
    b.type='button'; b.className='marker wound-marker square';
    b.dataset.state = WOUND_STATES.includes(state.markers[key]) ? state.markers[key] : 'empty';
    b.style.left=pctX(x); b.style.top=pctY(y); b.style.width=pctX(size); b.style.height=pctY(size);
    b.style.transform='translate(-50%,-50%)';
    const woundLabels = { empty: 'vazia', slash: 'corte', x: 'ferida', star: 'ferida crítica' };
    const syncWoundAccessibility = () => {
      const label = woundLabels[b.dataset.state] || woundLabels.empty;
      b.setAttribute('aria-label', `${key}: ${label}`);
      b.setAttribute('aria-description', 'Ative para avançar o estado da ferida');
      b.setAttribute('aria-pressed', String(b.dataset.state !== 'empty'));
    };
    syncWoundAccessibility();
    b.addEventListener('click', () => {
      const n = nextWoundState(b.dataset.state);
      b.dataset.state=n;
      syncWoundAccessibility();
      state.markers[key]=n; scheduleSave();
    });
    return b;
  }

  function bindInputs() {
    document.querySelectorAll('[data-bind]').forEach(el => {
      const path = el.dataset.bind;
      const value = getByPath(state,path);
      el.value = value ?? '';
      el.addEventListener(el.tagName === 'SELECT' ? 'change' : 'input', () => { setByPath(state,path,el.value); scheduleSave(); });
    });
  }

  // Rastreadores circulares do Familiar/Ser Efêmero: 10 pontos de Corpus e 15 de Determinação.
  function renderFamiliarResourceTrackers() {
    const familiar = state.page3?.familiar;
    if (!familiar) return;
    const resources = [
      { key:'corpus', currentKey:'corpusCurrent', maxKey:'corpusMax', max:10, label:'Corpus' },
      { key:'determination', currentKey:'determinationCurrent', maxKey:'determinationMax', max:15, label:'Determinação' }
    ];

    resources.forEach(resource => {
      const host = document.querySelector(`[data-familiar-resource-dots="${resource.key}"]`);
      const output = document.querySelector(`[data-familiar-resource-value="${resource.key}"]`);
      if (!host || !output) return;

      const parsed = Number.parseInt(familiar[resource.currentKey], 10);
      let current = Number.isFinite(parsed) ? Math.max(0, Math.min(resource.max, parsed)) : 0;
      familiar[resource.currentKey] = String(current);
      familiar[resource.maxKey] = String(resource.max);
      host.replaceChildren();

      for (let index = 0; index < resource.max; index += 1) {
        const value = index + 1;
        const dot = document.createElement('button');
        dot.type = 'button';
        dot.className = 'ephemeral-resource-dot';
        dot.dataset.value = String(value);
        dot.classList.toggle('is-filled', value <= current);
        dot.disabled = narratorReadOnly;
        dot.setAttribute('aria-pressed', String(value <= current));
        dot.setAttribute('aria-label', `${resource.label}: ${value} de ${resource.max}`);
        dot.title = `${value} / ${resource.max}`;
        dot.addEventListener('click', () => {
          const next = value === current ? value - 1 : value;
          current = next;
          familiar[resource.currentKey] = String(next);
          output.textContent = `${next} / ${resource.max}`;
          host.querySelectorAll('.ephemeral-resource-dot').forEach((item, itemIndex) => {
            const filled = itemIndex < next;
            item.classList.toggle('is-filled', filled);
            item.setAttribute('aria-pressed', String(filled));
          });
          scheduleSave();
        });
        host.append(dot);
      }
      output.textContent = `${current} / ${resource.max}`;
    });
  }

  function renderAttributes() {
    const host=document.getElementById('attributeLayer');
    Object.entries(ATTRIBUTE_POINTS).forEach(([name,pts]) => {
      const centerX = pts.reduce((sum,p)=>sum+p[0],0) / pts.length;
      const centerY = pts.reduce((sum,p)=>sum+p[1],0) / pts.length;
      const select=document.createElement('select');
      select.className='attribute-die-select';
      select.setAttribute('aria-label',`${name}: dado do atributo`);
      placeBox(select,centerX-35,centerY-22,70,44);
      select.innerHTML='<option value="">—</option><option value="d4">d4</option><option value="d6">d6</option><option value="d8">d8</option><option value="d10">d10</option><option value="d12">d12</option>';
      select.value=state.attributes[name] || '';
      select.addEventListener('change',()=>{
        const previous = getResourceMaxima();
        state.attributes[name]=select.value;
        reconcileResourceMaxima(previous);
        updateResourceCounters();
        scheduleSave();
      });
      host.append(select);
    });
  }

  function renderResources() {
    const host=document.getElementById('resourceLayer');
    renderResourceCounter(host, 'determination', 'Determinação', 55, 1118, 205, 58);

    const illum = [['d4',291.5],['d6',341.5],['d8',388.5],['d10',431.5],['d12',480]];
    illum.forEach(([value,x]) => {
      const b=document.createElement('button'); b.type='button'; b.className='illumination-hit';
      placeBox(b,x-18,1138,36,36); b.classList.toggle('is-active',state.illumination===value);
      b.textContent=value.toUpperCase(); b.title=`Selecionar Iluminação ${value}`;
      b.setAttribute('aria-label',`Iluminação ${value}`); b.setAttribute('aria-pressed',String(state.illumination===value));
      b.addEventListener('click',()=>{
        const previous = getResourceMaxima();
        state.illumination=value;
        reconcileResourceMaxima(previous);
        host.querySelectorAll('.illumination-hit').forEach(n=>{
          const active=n.getAttribute('aria-label')===`Iluminação ${value}`;
          n.classList.toggle('is-active',active); n.setAttribute('aria-pressed',String(active));
        });
        updateResourceCounters();
        scheduleSave();
      }); host.append(b);
    });
  }

  function renderMana() {
    const host=document.getElementById('manaLayer');
    renderResourceCounter(host, 'mana', 'Mana', 1000, 925, 375, 70);
    updateResourceCounters();
  }

  function renderWounds() {
    const host=document.getElementById('woundsLayer');
    renderResourceCounter(host, 'wounds', 'Feridas', 65, 1290, 250, 58);
    const pain=document.createElement('button'); pain.type='button'; pain.className='pain-hit'; placeBox(pain,167,1368,34,38);
    pain.classList.toggle('is-active',!!state.pain); pain.setAttribute('aria-label','Dor');
    pain.addEventListener('click',()=>{state.pain=!state.pain; pain.classList.toggle('is-active',state.pain); scheduleSave();}); host.append(pain);
  }

  function renderList(hostId, rows, type) {
    const host=document.getElementById(hostId); const items=state.lists[type];
    rows.forEach((y,i)=>{
      const m = binaryMarker({x:679.5,y,size:29,key:`${type}.${i}`,onChange:n=>{items[i].marker=n;}});
      m.dataset.state=items[i].marker==='filled'?'filled':'empty';
      m.setAttribute('aria-pressed', String(m.dataset.state === 'filled'));
      host.append(m);
      const input=document.createElement('input'); input.className='list-marker-input'; input.value=items[i].text||''; placeBox(input,704,y-12,223,24);
      input.setAttribute('aria-label',`${type} ${i+1}`); input.addEventListener('input',()=>{items[i].text=input.value;scheduleSave();}); host.append(input);
    });
  }

  function renderParadox() {
    const host=document.getElementById('paradoxLayer');
    const xBounds1=[1005,1039,1072,1106,1139,1173,1206,1239,1273,1307,1340,1380];
    const xBounds2=[1005,1039,1072,1106,1139,1173,1206,1239,1273,1307,1380];
    const make=(label,value,x1,x2,y1,y2)=>{
      const b=document.createElement('button'); b.type='button'; b.className='paradox-hit'; placeBox(b,x1,y1,x2-x1,y2-y1);
      b.classList.toggle('is-active',state.paradox===value); b.setAttribute('aria-label',`Paradoxo ${label}`);
      b.addEventListener('click',()=>{state.paradox=state.paradox===value?0:value; host.querySelectorAll('.paradox-hit').forEach(n=>n.classList.remove('is-active')); if(state.paradox)b.classList.add('is-active'); scheduleSave();}); host.append(b);
    };
    for(let i=0;i<11;i++) make(String(i+1),i+1,xBounds1[i],xBounds1[i+1],1084,1117);
    for(let i=0;i<10;i++) make(i===9?'21+':String(i+12),i+12,xBounds2[i],xBounds2[i+1],1117,1150);
  }

  function syncArcanaAffinity(host) {
    state.arcanaInferior = state.arcanaMajor ? POLARITIES[state.arcanaMajor] : '';
    host.querySelectorAll('.arcana-affinity').forEach(b=>{
      const arc=b.dataset.arcana, kind=b.dataset.kind;
      b.classList.toggle('is-major',kind==='major' && arc===state.arcanaMajor);
      b.classList.toggle('is-inferior',kind==='inferior' && arc===state.arcanaInferior);
    });
  }
  function renderArcana() {
    const host=document.getElementById('arcanaLayer');
    ARCANA.forEach((arc,row)=>{
      const y=ARCANA_ROW_Y[row];
      ['major','inferior'].forEach((kind,idx)=>{
        const b=document.createElement('button'); b.type='button'; b.className='arcana-affinity'; b.dataset.arcana=arc; b.dataset.kind=kind;
        placeBox(b,idx===0?1082:1140,y-15,idx===0?58:61,30); b.setAttribute('aria-label',`${arc} ${kind}`);
        if(kind==='major') b.addEventListener('click',()=>{state.arcanaMajor=state.arcanaMajor===arc?'':arc; syncArcanaAffinity(host); scheduleSave();});
        host.append(b);
      });
      ARCANA_DEG_X.forEach((x,i)=>{
        const key=`arcana.${arc}.${i}`;
        const m=binaryMarker({x,y,size:25,key,onChange:n=>{state.lists.arcana[arc][i]=n;}}); m.dataset.state=state.lists.arcana[arc][i]==='filled'?'filled':'empty'; host.append(m);
      });
    });
    syncArcanaAffinity(host);
  }

  function renderEquipment() {
    const host=document.getElementById('equipmentLayer');
    const cols=[
      ['name',50,208],['damage',212,309],['type',314,405],['properties',410,615]
    ];
    const ys=[[1494,1525],[1526,1558],[1559,1591],[1592,1624]];
    state.lists.equipment.forEach((item,r)=>cols.forEach(([key,x1,x2])=>{
      const input=document.createElement('input'); input.className='table-input'; input.value=item[key]||''; placeBox(input,x1,ys[r][0],x2-x1,ys[r][1]-ys[r][0]);
      input.setAttribute('aria-label',`${key} equipamento ${r+1}`); input.addEventListener('input',()=>{item[key]=input.value;scheduleSave();}); host.append(input);
    }));
  }

  function renderFormulas() {
    const host=document.getElementById('formulasLayer');
    const rows=[
      {name:[1164,1614,200,27],notes:[1042,1642,322,47]},
      {name:[1164,1700,200,27],notes:[1042,1728,322,47]},
      {name:[1164,1788,200,27],notes:[1042,1816,322,47]}
    ];
    state.lists.formulas.forEach((item,i)=>{
      const n=document.createElement('input'); n.className='table-input formula-name'; n.value=item.name||''; placeBox(n,...rows[i].name); n.setAttribute('aria-label',`Fórmula ${i+1} nome`); n.addEventListener('input',()=>{item.name=n.value;scheduleSave();}); host.append(n);
      const t=document.createElement('textarea'); t.className='table-input formula-notes'; t.value=item.notes||''; placeBox(t,...rows[i].notes); t.setAttribute('aria-label',`Fórmula ${i+1} notas`); t.addEventListener('input',()=>{item.notes=t.value;scheduleSave();}); host.append(t);
    });
  }

  function renderPage2() {
    const makeLines=(hostId,arr,count)=>{
      const host=document.getElementById(hostId); while(arr.length<count)arr.push('');
      for(let i=0;i<count;i++){
        const input=document.createElement('input'); input.value=arr[i]||''; input.setAttribute('aria-label',`${hostId} ${i+1}`);
        input.addEventListener('input',()=>{arr[i]=input.value;scheduleSave();}); host.append(input);
      }
    };
    makeLines('page2Formulas',state.page2.formulas,12); makeLines('page2Inventory',state.page2.inventory,16);
  }

  function refreshAccountStateFromMemory() {
    [
      'attributeLayer','resourceLayer','manaLayer','woundsLayer','skillsLayer',
      'advantagesLayer','paradoxLayer','arcanaLayer','equipmentLayer','formulasLayer',
      'page2Formulas','page2Inventory'
    ].forEach(id => document.getElementById(id)?.replaceChildren());

    document.querySelectorAll('[data-bind]').forEach(el => {
      el.value = getByPath(state, el.dataset.bind) ?? '';
    });
    renderAttributes();
    renderResources();
    renderMana();
    renderWounds();
    renderList('skillsLayer', SKILL_Y, 'skills');
    renderList('advantagesLayer', ADV_Y, 'advantages');
    renderParadox();
    renderArcana();
    renderEquipment();
    renderFormulas();
    renderPage2();
    syncPageAccessibility(state.activePage || 'page-1');

    updateResourceCounters();
  }

  // Retratos isolados por conta: IndexedDB é compartilhado entre usuários no mesmo navegador.
  const DB_NAME='chronus-sheet-db-v3', STORE='assets';
  function openDb(){return new Promise((res,rej)=>{const r=indexedDB.open(DB_NAME,1);r.onupgradeneeded=()=>{if(!r.result.objectStoreNames.contains(STORE))r.result.createObjectStore(STORE)};r.onsuccess=()=>res(r.result);r.onerror=()=>rej(r.error);});}
  function portraitOwnerId(){return cloudUser?.id || sessionStorage.getItem(ACTIVE_USER_SESSION_KEY) || null;}
  function portraitStorageKey(userId=portraitOwnerId()){return userId ? `portrait.${userId}` : 'portrait.anonymous';}
  function portraitFallbackKey(userId=portraitOwnerId()){return userId ? `chronus.portrait.fallback.${userId}` : 'chronus.portrait.fallback.anonymous';}
  function portraitTombstoneKey(userId=portraitOwnerId()){return `chronus.portrait.deleted.${userId || 'anonymous'}`;}
  async function dbPut(blob,key=portraitStorageKey()){const db=await openDb();return new Promise((res,rej)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).put(blob,key);tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error);});}
  async function dbGet(key=portraitStorageKey()){const db=await openDb();return new Promise((res,rej)=>{const tx=db.transaction(STORE,'readonly');const r=tx.objectStore(STORE).get(key);r.onsuccess=()=>res(r.result||null);r.onerror=()=>rej(r.error);});}
  async function dbDelete(key=portraitStorageKey()){const db=await openDb();return new Promise((res,rej)=>{const tx=db.transaction(STORE,'readwrite');tx.objectStore(STORE).delete(key);tx.oncomplete=()=>res();tx.onerror=()=>rej(tx.error);});}

  // Ficha: cópia de segurança por identidade no mesmo IndexedDB dos retratos.
  // A fila serializa gravações para que uma operação antiga nunca sobrescreva
  // uma cópia mais recente quando o navegador conclui transações fora de ordem.
  let sheetBackupWriteChain = Promise.resolve();
  const sheetBackupDirtyUsers = new Set();
  const sheetBackupCleanUsers = new Set();
  window.addEventListener('storage', event => {
    if (event?.newValue !== '1' || !event.key) return;
    const prefix = 'chronus.cloud.dirty.';
    if (!event.key.startsWith(prefix)) return;
    const owner = event.key.slice(prefix.length) || 'anonymous';
    sheetBackupCleanUsers.delete(owner);
    sheetBackupDirtyUsers.add(owner);
  });
  function safeLocalStorageGet(key) { try { return localStorage.getItem(key); } catch { return null; } }
  function safeLocalStorageSet(key, value) { try { localStorage.setItem(key, value); return true; } catch (error) { console.warn('CHRONUS: metadado local indisponível', error); return false; } }
  function safeLocalStorageRemove(key) { try { localStorage.removeItem(key); return true; } catch { return false; } }
  function sheetBackupKey(userId) { return `sheet.state.${userId || 'anonymous'}`; }
  function sheetBackupTimestampKey(userId) { return `chronus.sheet.backup.timestamp.${userId || 'anonymous'}`; }
  function currentStorageOwner() {
    try { return cloudUser?.id || sessionStorage.getItem(ACTIVE_USER_SESSION_KEY) || null; }
    catch { return cloudUser?.id || null; }
  }
  function markSheetDirty(userId=currentStorageOwner(), dirty=true) {
    const owner = userId || 'anonymous';
    if (dirty) {
      sheetBackupDirtyUsers.add(owner);
      sheetBackupCleanUsers.delete(owner);
    } else {
      sheetBackupDirtyUsers.delete(owner);
      sheetBackupCleanUsers.add(owner);
    }
    try {
      const cfg = window.CHRONUS_CONFIG;
      const key = userId && cfg ? cfg.getDirtyKey(userId) : CLOUD_DIRTY_KEY;
      localStorage.setItem(key, dirty ? '1' : '0');
    } catch (error) {
      console.warn('CHRONUS: marcador de sincronização indisponível', error);
    }
  }
  function isSheetDirty(userId=currentStorageOwner()) {
    const owner = userId || 'anonymous';
    if (sheetBackupDirtyUsers.has(owner)) return true;
    if (sheetBackupCleanUsers.has(owner)) return false;
    try {
      const cfg = window.CHRONUS_CONFIG;
      const key = userId && cfg ? cfg.getDirtyKey(userId) : CLOUD_DIRTY_KEY;
      return localStorage.getItem(key) === '1';
    } catch { return false; }
  }
  function saveSheetBackup(userId, snapshot, dirty=true) {
    const record = { version: 1, owner: userId || 'anonymous', savedAt: Date.now(), dirty: Boolean(dirty), state: JSON.parse(snapshot) };
    const task = sheetBackupWriteChain.catch(() => {}).then(() => dbPut(record, sheetBackupKey(userId)));
    sheetBackupWriteChain = task;
    return task.then(() => {
      // Keep the local cache timestamp aligned with the backup snapshot. Without
      // this, the backup appears newer on every reload and can restart hydration.
      const cfg = window.CHRONUS_CONFIG;
      const storageKey = userId && cfg ? cfg.getStorageKey(userId) : STORAGE_KEY;
      const localSnapshot = safeLocalStorageGet(storageKey);
      if (JSON.stringify(state) === snapshot && localSnapshot === snapshot) {
        const timestampKey = sheetBackupTimestampKey(userId);
        const currentTimestamp = Number(safeLocalStorageGet(timestampKey)) || 0;
        if (record.savedAt >= currentTimestamp) {
          safeLocalStorageSet(timestampKey, String(record.savedAt));
        }
      }
      if (record.dirty) {
        sheetBackupDirtyUsers.add(record.owner);
        sheetBackupCleanUsers.delete(record.owner);
      } else {
        sheetBackupDirtyUsers.delete(record.owner);
        sheetBackupCleanUsers.add(record.owner);
      }
      return record;
    });
  }
  async function readSheetBackup(userId) {
    const record = await dbGet(sheetBackupKey(userId));
    if (!record || record.version !== 1 || record.owner !== (userId || 'anonymous') || !record.state || typeof record.state !== 'object') return null;
    return record;
  }
  async function markSheetBackupSynced(userId, snapshot) {
    await sheetBackupWriteChain.catch(() => {});
    if (JSON.stringify(state) !== snapshot) return false;
    const record = await readSheetBackup(userId).catch(() => null);
    if (!record || JSON.stringify(record.state) !== snapshot) return false;
    record.dirty = false;
    await dbPut(record, sheetBackupKey(userId));
    sheetBackupDirtyUsers.delete(userId || 'anonymous');
    sheetBackupCleanUsers.add(userId || 'anonymous');
    return true;
  }
  async function restoreInitialSheetBackup() {
    // No modo Narrador, ACTIVE_USER_SESSION_KEY identifica a conta do Narrador,
    // mas o estado em memória pertence à ficha do jogador carregada em
    // NARRATOR_VIEW_DATA_KEY. Restaurar o backup da conta do Narrador aqui
    // substitui silenciosamente a ficha selecionada por uma ficha vazia e
    // permite que o autosave grave esses dados sobre o personagem do jogador.
    // A hidratação da ficha do jogador é feita exclusivamente por
    // bootstrapNarratorCharacter/applyRemoteAndReload.
    const isNarratorView = new URLSearchParams(location.search).get('narratorView') === '1';
    if (isNarratorView) return false;

    let userId = null;
    try { userId = sessionStorage.getItem(ACTIVE_USER_SESSION_KEY) || null; }
    catch { userId = null; }
    if (!userId && safeLocalStorageGet(CLOUD_USER_KEY)) return false;
    const record = await readSheetBackup(userId).catch(() => null);
    if (!record) return false;
    let localSavedAt = 0;
    try { localSavedAt = Number(localStorage.getItem(sheetBackupTimestampKey(userId))) || 0; } catch {}
    if (record.savedAt < localSavedAt) return false;
    Object.keys(state).forEach(key => delete state[key]);
    Object.assign(state, normalizeState(mergeDeep(clone(defaultState), record.state)));
    markSheetDirty(userId, Boolean(record.dirty));
    return true;
  }
  function blobToDataUrl(blob){return new Promise((res,rej)=>{const fr=new FileReader();fr.onload=()=>res(fr.result);fr.onerror=rej;fr.readAsDataURL(blob);});}
  async function dataUrlToBlob(dataUrl){const response=await fetch(dataUrl);if(!response.ok)throw new Error('Falha ao converter retrato local');return response.blob();}
  async function savePortrait(blob,userId=portraitOwnerId()){
    const fallbackKey=portraitFallbackKey(userId);
    try {
      await dbPut(blob,portraitStorageKey(userId));
      try { localStorage.removeItem(fallbackKey); }
      catch { localStorage.setItem(fallbackKey,await blobToDataUrl(blob)); }
      localStorage.removeItem(portraitTombstoneKey(userId));
      return true;
    } catch {
      try {
        localStorage.setItem(fallbackKey,await blobToDataUrl(blob));
        localStorage.removeItem(portraitTombstoneKey(userId));
        return true;
      } catch { return false; }
    }
  }
  async function loadPortrait(userId=portraitOwnerId()){
    if(localStorage.getItem(portraitTombstoneKey(userId))==='1'){
      try {
        await dbDelete(portraitStorageKey(userId));
        localStorage.removeItem(portraitTombstoneKey(userId));
      } catch {}
      localStorage.removeItem(portraitFallbackKey(userId));
      return null;
    }
    const fallback=localStorage.getItem(portraitFallbackKey(userId));
    if(fallback){
      try{return await dataUrlToBlob(fallback);}catch{return fallback;}
    }
    const scoped=await dbGet(portraitStorageKey(userId)).catch(()=>null);
    if(scoped)return scoped;
    if(!userId && !localStorage.getItem(CLOUD_USER_KEY)){
      if(localStorage.getItem(portraitTombstoneKey('legacy'))==='1'){
        try { await dbDelete('portrait'); localStorage.removeItem(portraitTombstoneKey('legacy')); } catch {}
        return null;
      }
      const legacyFallback=localStorage.getItem('chronus.portrait.fallback');
      if(legacyFallback){try{return await dataUrlToBlob(legacyFallback);}catch{return legacyFallback;}}
      return await dbGet('portrait').catch(()=>null);
    }
    return null;
  }
  async function clearPortrait(userId=portraitOwnerId()){
    let tombstoneSaved = false;
    try {
      localStorage.removeItem(portraitFallbackKey(userId));
      localStorage.setItem(portraitTombstoneKey(userId),'1');
      tombstoneSaved = true;
    } catch {}
    if(!userId && !localStorage.getItem(CLOUD_USER_KEY)){
      try { localStorage.removeItem('chronus.portrait.fallback'); } catch {}
      try { localStorage.setItem(portraitTombstoneKey('legacy'),'1'); } catch {}
    }
    try {
      await dbDelete(portraitStorageKey(userId));
      if(!userId && !localStorage.getItem(CLOUD_USER_KEY)) await dbDelete('portrait');
      localStorage.removeItem(portraitTombstoneKey(userId));
      if(!userId && !localStorage.getItem(CLOUD_USER_KEY)) localStorage.removeItem(portraitTombstoneKey('legacy'));
      return true;
    } catch { return false; }
  }
  async function setupPortrait(){
    const button=document.getElementById('portraitButton'), input=document.getElementById('portraitInput'), preview=document.getElementById('portraitPreview'), action=document.getElementById('portraitAction');
    let objectUrl='';
    const show=(data)=>{if(objectUrl)URL.revokeObjectURL(objectUrl); objectUrl=''; if(typeof data==='string')preview.src=data; else {objectUrl=URL.createObjectURL(data);preview.src=objectUrl;} preview.hidden=false;button.classList.add('has-portrait');};
    const clear=()=>{if(objectUrl)URL.revokeObjectURL(objectUrl);objectUrl='';preview.src='';preview.hidden=true;input.value='';button.classList.remove('has-portrait');};
    window.__chronusShowPortrait = show;
    window.__chronusClearPortrait = clear;
    const saved=await loadPortrait().catch(()=>null); if(saved)show(saved);
    const choose=()=>input.click(); button.addEventListener('click',choose); action.addEventListener('click',choose);
    input.addEventListener('change',async()=>{
      const file=input.files?.[0]; if(!file)return;
      if(file.size>12*1024*1024){alert('Use uma imagem de até 12 MB.');return;}
      await savePortrait(file); show(file); localStorage.setItem(getScopedKey('portraitDirty'),'1');
      if(cloudUser && cloudReady && navigator.onLine) await pushPortraitToCloud(file);
    });
    button.addEventListener('contextmenu',async(e)=>{
      e.preventDefault();
      if(!preview.hidden&&confirm('Remover o retrato?')){
        const localRemoved = await clearPortrait();
        clear();
        localStorage.setItem(getScopedKey('portraitDirty'),'1');
        if(cloudUser && cloudReady && navigator.onLine) await deletePortraitFromCloud();
        if(!localRemoved) setSaveStatus('Retrato ocultado; limpeza local pendente','offline');
      }
    });
  }


  function cloudSessionBaseKey(userId=cloudUser?.id, characterId=cloudCharacterId) {
    return userId && characterId ? `chronus.cloud.base.${userId}.${characterId}` : '';
  }

  function cloudConflictStorageKey(userId=cloudUser?.id, characterId=cloudCharacterId) {
    return userId && characterId ? `${CLOUD_CONFLICT_KEY}.${userId}.${characterId}` : '';
  }

  function cloudCharacterName() {
    return String(state?.identity?.name || '').trim() || 'Novo personagem';
  }

  // A tela do Narrador edita a ficha de um jogador, nunca a ficha da própria
  // conta. Valide o par usuário/personagem antes de qualquer gravação remota.
  function narratorWriteGuardError() {
    let narratorView = false;
    try { narratorView = new URLSearchParams(location.search).get('narratorView') === '1'; }
    catch {}
    if (!narratorView) return '';
    let meta = narratorViewMeta;
    if (!meta?.user_id || !meta?.character_id) {
      try { meta = JSON.parse(sessionStorage.getItem(NARRATOR_VIEW_META_KEY) || 'null'); } catch {}
    }
    if (!meta?.user_id || !meta?.character_id) {
      return 'Edição do Narrador bloqueada: ficha de destino não identificada.';
    }
    if (cloudUser?.id !== meta.user_id || cloudCharacterId !== meta.character_id) {
      return 'Edição do Narrador bloqueada: a sessão não corresponde ao jogador selecionado.';
    }
    if (!hasMeaningfulSheetData(state)) {
      return 'Edição do Narrador bloqueada: a cópia carregada está vazia; nenhuma alteração foi enviada.';
    }
    return '';
  }

  async function pushStateToCloud() {
    const narratorGuardError = narratorWriteGuardError();
    if (narratorGuardError) {
      setSaveStatus(narratorGuardError, 'offline');
      console.error('CHRONUS: gravação remota bloqueada pelo controle de destino do Narrador.', narratorGuardError);
      return;
    }
    if (!supabaseClient || !cloudUser || !cloudCharacterId || !cloudReady) return;
    if (!navigator.onLine) { setSaveStatus('Offline • salvo local', 'offline'); return; }
    if (cloudSaving) { cloudSaveAgain = true; return; }
    if (cloudConflict) { setSaveStatus('Conflito de sincronização • alterações preservadas neste dispositivo', 'offline'); return; }
    if (!cloudVersion) {
      markSheetDirty(cloudUser.id, true);
      setSaveStatus('Sincronização pausada • versão remota não confirmada', 'offline');
      return;
    }

    const snapshot = JSON.stringify(state);
    cloudSaving = true;
    setSaveStatus('Sincronizando…', 'saving');
    try {
      // Compare-and-swap: a write succeeds only if the row is still the exact
      // version this tab loaded. A stale tab must never overwrite newer data.
      const { data, error } = await supabaseClient
        .from('characters')
        .update({ name: cloudCharacterName(), data: JSON.parse(snapshot) })
        .eq('id', cloudCharacterId)
        .eq('user_id', cloudUser.id)
        .eq('revision', cloudVersion)
        .select('revision')
        .maybeSingle();
      if (error) throw error;
      if (data?.revision == null) {
        cloudConflict = true;
        const conflictKey = cloudConflictStorageKey();
        if (conflictKey) localStorage.setItem(conflictKey, '1');
        markSheetDirty(cloudUser.id, true);
        setSaveStatus('Conflito de sincronização • alterações locais preservadas; recarregue a ficha para comparar', 'offline');
        return;
      }
      cloudVersion = String(data.revision);
      const baseKey = cloudSessionBaseKey();
      if (baseKey) sessionStorage.setItem(baseKey, cloudVersion);
      cloudConflict = false;
      const conflictKey = cloudConflictStorageKey();
      if (conflictKey) localStorage.removeItem(conflictKey);
      markSheetDirty(cloudUser.id, JSON.stringify(state) !== snapshot);
      try { localStorage.setItem(getScopedKey('synced'), cloudVersion); } catch {}
      void markSheetBackupSynced(cloudUser.id, snapshot).catch(error => console.warn('CHRONUS: backup local ainda pendente de confirmação', error));
      setSaveStatus('Salvo na nuvem ✓', 'cloud');
    } catch (e) {
      console.error('CHRONUS: erro de sincronização', e);
      markSheetDirty(cloudUser.id, true);
      setSaveStatus('Nuvem indisponível • salvo local', 'offline');
    } finally {
      cloudSaving = false;
      if (cloudSaveAgain && !cloudConflict) { cloudSaveAgain = false; scheduleCloudSave(250); }
      else cloudSaveAgain = false;
      if (cloudRefreshPending) {
        cloudRefreshPending = false;
        void refreshCharacterFromCloud(true);
      }
    }
  }

  async function pushPortraitToCloud(fileOrBlob) {
    if (!supabaseClient || !cloudUser) return false;
    if (!navigator.onLine) {
      localStorage.setItem(getScopedKey('portraitDirty'),'1');
      setSaveStatus('Retrato aguardando conexão para envio', 'offline');
      return false;
    }
    try {
      const { error } = await supabaseClient.storage
        .from('portraits')
        .upload(`${cloudUser.id}/portrait`, fileOrBlob, {
          upsert: true,
          contentType: fileOrBlob.type || 'image/jpeg',
          cacheControl: '3600'
        });
      if (error) throw error;
      localStorage.setItem(getScopedKey('portraitDirty'),'0');
      setSaveStatus('Retrato salvo na nuvem ✓', 'cloud');
      return true;
    } catch (e) {
      console.warn('CHRONUS: retrato salvo apenas localmente (bucket portraits pode ainda não estar configurado)', e);
      localStorage.setItem(getScopedKey('portraitDirty'),'1');
      setSaveStatus('Retrato salvo localmente', 'offline');
      return false;
    }
  }

  async function pullPortraitFromCloud() {
    if (!supabaseClient || !cloudUser || !navigator.onLine) return;
    try {
      const { data, error } = await supabaseClient.storage.from('portraits').download(`${cloudUser.id}/portrait`);
      if (error) return; // bucket/arquivo ainda pode não existir
      if (data) {
        await savePortrait(data);
        window.__chronusShowPortrait?.(data);
        localStorage.setItem(getScopedKey('portraitDirty'),'0');
      }
    } catch (e) { console.warn('CHRONUS: não foi possível baixar o retrato', e); }
  }

  async function deletePortraitFromCloud() {
    if (!supabaseClient || !cloudUser) return false;
    if (!navigator.onLine) {
      localStorage.setItem(getScopedKey('portraitDirty'),'1');
      setSaveStatus('Retrato aguardando conexão para remoção', 'offline');
      return false;
    }
    try {
      const { error } = await supabaseClient.storage.from('portraits').remove([`${cloudUser.id}/portrait`]);
      if (error) throw error;
      localStorage.setItem(getScopedKey('portraitDirty'),'0');
      return true;
    } catch (e) {
      console.warn('CHRONUS: não foi possível remover o retrato na nuvem', e);
      localStorage.setItem(getScopedKey('portraitDirty'),'1');
      setSaveStatus('Remoção do retrato pendente • salvo neste dispositivo', 'offline');
      return false;
    }
  }

  let portraitSyncInProgress = false;
  async function syncPendingPortrait() {
    if (!supabaseClient || !cloudUser || !cloudReady || !navigator.onLine || portraitSyncInProgress) return false;
    const dirtyKey = getScopedKey('portraitDirty');
    const hasPendingPortrait = localStorage.getItem(dirtyKey) === '1'
      || localStorage.getItem(portraitTombstoneKey(cloudUser.id)) === '1';
    if (!hasPendingPortrait) return true;

    portraitSyncInProgress = true;
    try {
      const localPortrait = await loadPortrait().catch(() => null);
      if (localPortrait) return await pushPortraitToCloud(localPortrait);
      return await deletePortraitFromCloud();
    } finally {
      portraitSyncInProgress = false;
    }
  }

  function showAuthGate(message='', isError=false) {
    const gate=document.getElementById('authGate'), msg=document.getElementById('authMessage');
    if (msg) { msg.textContent=message; msg.classList.toggle('is-error',isError); }
    if (gate) gate.hidden=false;
    setTimeout(()=>document.getElementById('authEmail')?.focus(),50);
  }

  function hideAuthGate() {
    const gate=document.getElementById('authGate'); if(gate) gate.hidden=true;
    const msg=document.getElementById('authMessage'); if(msg){msg.textContent='';msg.classList.remove('is-error');}
  }

  function passwordRedirectUrl() {
    const url=new URL(location.href);
    url.hash=''; url.search=''; url.searchParams.set('passwordReset','1');
    return url.toString();
  }

  function getPasswordRecoveryCallback() {
    const url=new URL(location.href);
    const hashParams=new URLSearchParams((url.hash||'').replace(/^#/,''));
    const pick=(key)=>hashParams.get(key) || url.searchParams.get(key) || '';
    return {
      requested: url.searchParams.get('passwordReset')==='1',
      error: pick('error'),
      errorCode: pick('error_code'),
      errorDescription: pick('error_description')
    };
  }

  function clearPasswordRecoveryUrl() {
    const url=new URL(location.href);
    url.searchParams.delete('passwordReset');
    url.searchParams.delete('error');
    url.searchParams.delete('error_code');
    url.searchParams.delete('error_description');
    url.hash='';
    history.replaceState({},'',url.pathname + (url.searchParams.toString()?('?'+url.searchParams.toString()):''));
  }

  function showPasswordGate(mode='change', message='') {
    passwordRecoveryMode = mode==='recovery';
    const gate=document.getElementById('passwordGate');
    const title=document.getElementById('passwordTitle');
    const subtitle=document.getElementById('passwordSubtitle');
    const msg=document.getElementById('passwordMessage');
    if(title) title.textContent=passwordRecoveryMode ? 'Criar nova senha' : 'Alterar senha';
    if(subtitle) subtitle.textContent=passwordRecoveryMode ? 'Link de recuperação validado. Escolha sua nova senha.' : 'Atualize a senha da sua conta CHRONUS.';
    if(msg){msg.textContent=message;msg.classList.remove('is-error');}
    if(gate) gate.hidden=false;
    setTimeout(()=>document.getElementById('newPassword')?.focus(),50);
  }

  function hidePasswordGate() {
    const gate=document.getElementById('passwordGate'); if(gate) gate.hidden=true;
    const form=document.getElementById('passwordForm'); form?.reset();
    const msg=document.getElementById('passwordMessage'); if(msg){msg.textContent='';msg.classList.remove('is-error');}
    if(passwordRecoveryMode) clearPasswordRecoveryUrl();
    passwordRecoveryMode=false;
    passwordRecoveryAuthorized=false;
  }

  function relativeSyncLabel(value) {
    if(!value) return {text:'Sem sincronização', stale:true};
    const t=new Date(value).getTime();
    if(!Number.isFinite(t)) return {text:'Sincronizada', stale:false};
    const mins=Math.max(0,Math.floor((Date.now()-t)/60000));
    if(mins<2) return {text:'Atualizada há pouco', stale:false};
    if(mins<60) return {text:`Atualizada há ${mins} min`, stale:mins>15};
    const hrs=Math.floor(mins/60);
    if(hrs<24) return {text:`Atualizada há ${hrs} h`, stale:true};
    const days=Math.floor(hrs/24);
    return {text:`Atualizada há ${days} dia${days===1?'':'s'}`, stale:true};
  }

  function updateAccountUi(user) {
    const label=document.getElementById('cloudUserLabel');
    const account=document.getElementById('accountButton');
    const logout=document.getElementById('logoutButton');
    const passwordButton=document.getElementById('passwordButton');
    if(user){
      const display=currentProfile?.display_name || (user.email ? user.email.split('@')[0] : 'Conta CHRONUS');
      const suffix=currentProfile?.role==='narrator' ? ' · Narrador' : '';
      if(label){label.textContent=display+suffix;label.title=user.email||display;label.hidden=false;}
      if(account) account.hidden=true;
      if(logout) logout.hidden=false;
      if(passwordButton) passwordButton.hidden=false;
    } else {
      if(label){label.textContent='';label.title='';label.hidden=true;}
      if(account) account.hidden=false;
      if(logout) logout.hidden=true;
      if(passwordButton) passwordButton.hidden=true;
    }
  }

  function stableSerialize(value) {
    if (Array.isArray(value)) return '[' + value.map(stableSerialize).join(',') + ']';
    if (value && typeof value === 'object') {
      return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + stableSerialize(value[key])).join(',') + '}';
    }
    return JSON.stringify(value);
  }

  function statesEqual(a,b) {
    try { return stableSerialize(a) === stableSerialize(b); } catch { return false; }
  }

  function hasMeaningfulSheetData(value, key='') {
    if (['activePage','max','player'].includes(key)) return false;
    if (value == null) return false;
    if (key === 'illumination') return ['d6','d8','d10','d12'].includes(String(value).toLowerCase());
    if (key === 'resources' && typeof value === 'object') {
      const defaults = { mana: 10, wounds: 0, determination: 0 };
      return Object.entries(defaults).some(([field, baseline]) =>
        value[field] != null && Number(value[field]) !== baseline
      );
    }
    if (typeof value === 'string') {
      const text = value.trim();
      return Boolean(text) && text !== 'empty';
    }
    if (typeof value === 'number') return Number.isFinite(value) && value !== 0;
    if (typeof value === 'boolean') return value;
    if (Array.isArray(value)) return value.some(item => hasMeaningfulSheetData(item));
    if (typeof value === 'object') {
      return Object.entries(value).some(([childKey, child]) => hasMeaningfulSheetData(child, childKey));
    }
    return false;
  }

  async function applyRemoteAndReload(remoteData, userId, characterId, revision) {
    const merged = normalizeState(mergeDeep(clone(defaultState), remoteData || {}));
    const snapshot = revision != null ? String(revision) : stableSerialize(merged);
    const appliedKey = `chronus.cloud.applied.${userId}.${characterId}`;
    const cfg = window.CHRONUS_CONFIG;
    const narratorView = new URLSearchParams(location.search).get('narratorView') === '1';

    // Proteção contra regressão: uma resposta remota vazia nunca substitui uma
    // cópia local preenchida sem intervenção explícita do usuário.
    if (narratorView && hasMeaningfulSheetData(state) && !hasMeaningfulSheetData(merged)) {
      cloudVersion = revision != null ? String(revision) : null;
      cloudUser = { id: userId };
      cloudCharacterId = characterId;
      cloudReady = true;
      cloudConflict = true;
      localStorage.setItem(cloudConflictStorageKey(userId, characterId), '1');
      localStorage.setItem(cfg.getDirtyKey(userId), '1');
      setSaveStatus('A nuvem está vazia • cópia local preservada; confirme antes de recuperar', 'offline');
      return false;
    }

    localStorage.setItem(cfg.getStorageKey(userId), JSON.stringify(merged));
    localStorage.setItem(CLOUD_USER_KEY, userId);
    localStorage.setItem(cfg.getCharacterIdKey(userId), characterId);
    localStorage.setItem(CLOUD_CHARACTER_KEY, characterId);
    localStorage.setItem(cfg.getDirtyKey(userId), '0');
    localStorage.setItem(cfg.getSyncedKey(userId), revision != null ? String(revision) : '');
    cloudVersion = revision != null ? String(revision) : null;
    const baseKey = cloudSessionBaseKey(userId, characterId);
    if (baseKey && cloudVersion) sessionStorage.setItem(baseKey, cloudVersion);
    cloudConflict = false;
    localStorage.removeItem(cloudConflictStorageKey(userId, characterId));

    // O snapshot do Narrador é a fonte usada por loadState() após o reload.
    // Compare o próprio snapshot de sessão (não o estado em memória, que pode
    // conter campos derivados) e reidrate somente quando a sessão estiver obsoleta.
    if (narratorView) {
      let narratorSnapshotMatches = false;
      try {
        narratorSnapshotMatches = statesEqual(
          JSON.parse(sessionStorage.getItem(NARRATOR_VIEW_DATA_KEY) || 'null'),
          merged
        );
      } catch {}
      if (!narratorSnapshotMatches) {
        sessionStorage.setItem(NARRATOR_VIEW_DATA_KEY, JSON.stringify(merged));
        sessionStorage.setItem(appliedKey, snapshot);
        location.reload();
        return true;
      }
    }

    if (sessionStorage.getItem(appliedKey) === snapshot) {
      cloudUser = { id: userId };
      cloudCharacterId = characterId;
      cloudReady = true;
      setSaveStatus('Salvo na nuvem ✓', 'cloud');
      return false;
    }

    sessionStorage.setItem(appliedKey, snapshot);
    if (narratorView) sessionStorage.setItem(NARRATOR_VIEW_DATA_KEY, JSON.stringify(merged));
    location.reload();
    return true;
  }

  function setAccountHydrationPending(pending) {
    window.__CHRONUS_ACCOUNT_REHYDRATION_PENDING = Boolean(pending);
    const sheet = document.getElementById('view-sheet');
    if (sheet) {
      sheet.style.visibility = pending ? 'hidden' : '';
      sheet.style.pointerEvents = pending ? 'none' : '';
    }
  }

  // Realtime avisa sobre novas revisões; a leitura final sempre passa pelo RLS
  // do jogador e pelo controle de revisão já existente.
  let characterRealtimeChannel = null;
  let characterRealtimeIdentity = '';
  let cloudRefreshListenersInstalled = false;
  let cloudRefreshInProgress = false;
  let cloudRefreshPending = false;
  let lastCloudRefreshAt = 0;

  function markIncomingCharacterConflict(remoteRevision) {
    cloudConflict = true;
    const conflictKey = cloudConflictStorageKey(cloudUser?.id, cloudCharacterId);
    if (conflictKey) localStorage.setItem(conflictKey, '1');
    markSheetDirty(cloudUser?.id, true);
    setSaveStatus(
      'A ficha recebeu uma atualização em outro dispositivo. A cópia local foi preservada; resolva o conflito antes de salvar.',
      'offline'
    );
    console.warn('CHRONUS: revisão remota aguardando resolução segura', {
      localRevision: cloudVersion,
      remoteRevision
    });
  }

  async function refreshCharacterFromCloud(force = false) {
    if (!supabaseClient || !cloudUser?.id || !cloudCharacterId || !cloudReady
      || narratorReadOnly || currentProfile?.role !== 'player'
      || !navigator.onLine || cloudRefreshInProgress || cloudConflict) return;
    if (cloudSaving) {
      cloudRefreshPending = true;
      return;
    }
    const now = Date.now();
    if (!force && now - lastCloudRefreshAt < 2500) return;
    lastCloudRefreshAt = now;
    cloudRefreshInProgress = true;
    try {
      const { data: remote, error } = await supabaseClient
        .from('characters')
        .select('id,user_id,name,data,revision,updated_at')
        .eq('id', cloudCharacterId)
        .eq('user_id', cloudUser.id)
        .maybeSingle();
      if (error) throw error;
      if (!remote || remote.user_id !== cloudUser.id || remote.id !== cloudCharacterId) return;
      const remoteRevision = remote.revision == null ? null : String(remote.revision);
      if (!remoteRevision || Number(remoteRevision) <= Number(cloudVersion || 0)) return;

      const localHasContent = hasMeaningfulSheetData(state);
      const remoteHasContent = hasMeaningfulSheetData(remote.data || {});
      if (!remoteHasContent && localHasContent) {
        markIncomingCharacterConflict(remoteRevision);
        return;
      }
      if (saveTimer || cloudSaveTimer || cloudSaving || isSheetDirty(cloudUser.id)) {
        markIncomingCharacterConflict(remoteRevision);
        return;
      }
      applyRemoteAndReload(remote.data, cloudUser.id, remote.id, remote.revision);
    } catch (error) {
      console.warn('CHRONUS: não foi possível verificar a revisão remota da ficha', error);
    } finally {
      cloudRefreshInProgress = false;
    }
  }

  function installCloudRefreshListeners() {
    if (cloudRefreshListenersInstalled) return;
    cloudRefreshListenersInstalled = true;
    window.addEventListener('focus', () => { void refreshCharacterFromCloud(true); });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') void refreshCharacterFromCloud(true);
    });
  }

  function subscribeToCharacterUpdates() {
    if (!supabaseClient || typeof supabaseClient.channel !== 'function'
      || !cloudUser?.id || !cloudCharacterId
      || currentProfile?.role !== 'player' || narratorReadOnly) return;
    installCloudRefreshListeners();
    const identity = cloudUser.id + ':' + cloudCharacterId;
    if (characterRealtimeIdentity === identity && characterRealtimeChannel) return;
    if (characterRealtimeChannel) {
      try { void supabaseClient.removeChannel(characterRealtimeChannel); } catch {}
      characterRealtimeChannel = null;
    }
    characterRealtimeIdentity = identity;
    characterRealtimeChannel = supabaseClient
      .channel('chronus-character-sync:' + identity)
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'characters',
        filter: 'id=eq.' + cloudCharacterId
      }, payload => {
        const changed = payload?.new;
        if (!changed || changed.user_id !== cloudUser?.id || changed.id !== cloudCharacterId) return;
        void refreshCharacterFromCloud(true);
      })
      .subscribe(status => {
        if (status === 'SUBSCRIBED') {
          if (!cloudConflict) {
            setSaveStatus('Ficha conectada • atualizações automáticas ativas', 'cloud');
            void refreshCharacterFromCloud(true);
          }
        } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.warn('CHRONUS: canal de atualização indisponível; a verificação ao retornar à aba continua ativa.', status);
        }
      });
  }

  async function bootstrapCloudForUser(user) {
    if (!supabaseClient || !user || bootstrapInProgress) return;
    bootstrapInProgress = true;
    cloudReady = false;
    cloudUser = user;
    updateAccountUi(user);
    hideAuthGate();
    setSaveStatus('Conectando à nuvem…', 'saving');

    try {
      // A conta tem exatamente uma ficha. O índice UNIQUE no banco garante
      // isso; sem ORDER/LIMIT não escolhemos silenciosamente uma ficha duplicada.
      let { data: row, error } = await supabaseClient
        .from('characters')
        .select('id,name,data,revision')
        .eq('user_id', user.id)
        .maybeSingle();
      if (error) throw error;

      const localOwner = localStorage.getItem(CLOUD_USER_KEY);
      const cfg = window.CHRONUS_CONFIG;
      const hasScopedCache = Boolean(localStorage.getItem(cfg.getStorageKey(user.id)));
      const dirty = isSheetDirty(user.id);

      if (!row) {
        // Só reutiliza o estado em memória quando ele já pertence a esta conta
        // ou foi reidratado do cache/backup com chave desta conta.
        const initialState = (localOwner === user.id || hasScopedCache) ? clone(state) : clone(defaultState);
        if (!String(initialState?.identity?.player || '').trim() && currentProfile?.display_name) initialState.identity.player = currentProfile.display_name;
        const { data: created, error: insertError } = await supabaseClient
          .from('characters')
          .insert({ user_id:user.id, name:String(initialState?.identity?.name||'').trim()||'Novo personagem', data:initialState })
          .select('id,revision')
          .single();

        if (insertError?.code === '23505') {
          // Duas abas podem autenticar a mesma conta ao mesmo tempo. A restrição
          // UNIQUE deixa apenas uma criar; a outra passa a carregar a ficha criada.
          const { data: existing, error: lookupError } = await supabaseClient
            .from('characters')
            .select('id,name,data,revision')
            .eq('user_id', user.id)
            .maybeSingle();
          if (lookupError) throw lookupError;
          if (!existing) throw insertError;
          row = existing;
        } else if (insertError) {
          throw insertError;
        } else {
          cloudCharacterId = created.id;
          cloudVersion = created.revision != null ? String(created.revision) : null;
          const baseKey = cloudSessionBaseKey(user.id, created.id);
          if (baseKey && cloudVersion) sessionStorage.setItem(baseKey, cloudVersion);
          cloudConflict = false;
          localStorage.removeItem(cloudConflictStorageKey(user.id, created.id));
          localStorage.setItem(CLOUD_USER_KEY, user.id);
          localStorage.setItem(getScopedKey('characterId'), created.id);
          localStorage.setItem(CLOUD_CHARACTER_KEY, created.id);
          localStorage.setItem(getScopedKey('dirty'), '0');
          localStorage.setItem(getScopedKey('synced'), cloudVersion || '');
          cloudReady = true;
          setSaveStatus('Salvo na nuvem ✓', 'cloud');
        }
      }

      if (row) {
        cloudCharacterId = row.id;
        cloudVersion = row.revision != null ? String(row.revision) : null;
        const baseKey = cloudSessionBaseKey(user.id, row.id);
        const localBaseVersion = baseKey ? sessionStorage.getItem(baseKey) : null;
        cloudConflict = localStorage.getItem(cloudConflictStorageKey(user.id, row.id)) === '1'
          || (localStorage.getItem(getScopedKey('dirty')) === '1' && localBaseVersion !== cloudVersion);
        localStorage.setItem(getScopedKey('characterId'), row.id);
        localStorage.setItem(CLOUD_CHARACTER_KEY, row.id);

        const localHasContent = hasMeaningfulSheetData(state);
        const remoteHasContent = hasMeaningfulSheetData(row.data || {});
        if (remoteHasContent && !localHasContent) {
          // Uma cache local vazia não pode sobrescrever uma ficha remota preenchida,
          // mesmo que um marcador dirty antigo tenha sobrevivido a outra sessão.
          await applyRemoteAndReload(row.data,user.id,row.id,row.revision);
          return;
        }
        if (!remoteHasContent && localHasContent && (!localOwner || localOwner === user.id)) {
          // A nuvem vazia é tratada como conflito de recuperação, nunca como
          // autorização para descartar o rascunho preenchido deste dispositivo.
          cloudReady = true;
          cloudConflict = true;
          markSheetDirty(user.id, true);
          const conflictKey = cloudConflictStorageKey(user.id, row.id);
          if (conflictKey) localStorage.setItem(conflictKey, '1');
          setSaveStatus('A nuvem está vazia • cópia local preservada; confirme a recuperação', 'offline');
        } else if (localOwner && localOwner !== user.id && !dirty) {
          await applyRemoteAndReload(row.data,user.id,row.id,row.revision);
          return;
        }
        if (!localOwner && !dirty) {
          // Dispositivo novo sem rascunho pendente: a nuvem é a fonte principal.
          await applyRemoteAndReload(row.data,user.id,row.id,row.revision);
          return;
        }

        cloudReady = true;
        localStorage.setItem(CLOUD_USER_KEY, user.id);
        if (cloudConflict) {
          const conflictKey = cloudConflictStorageKey(user.id, row.id);
          if (conflictKey) localStorage.setItem(conflictKey, '1');
          localStorage.setItem(getScopedKey('dirty'), '1');
          setSaveStatus('Conflito pendente • alterações locais preservadas; sincronização automática pausada', 'offline');
        } else if (dirty) {
          await pushStateToCloud();
        } else {
          if (baseKey && cloudVersion) sessionStorage.setItem(baseKey, cloudVersion);
          const remoteNormalized = normalizeState(mergeDeep(clone(defaultState), row.data || {}));
          if (!statesEqual(remoteNormalized, state)) {
            await applyRemoteAndReload(row.data,user.id,row.id,row.revision);
            return;
          }
          localStorage.setItem(getScopedKey('synced'),cloudVersion || '');
          setSaveStatus('Salvo na nuvem ✓', 'cloud');
        }
      }

      // Retrato: se existe alteração local pendente, envia; caso contrário tenta recuperar da nuvem.
      const portraitDirty = localStorage.getItem(getScopedKey('portraitDirty')) === '1' || localStorage.getItem(portraitTombstoneKey(user.id)) === '1';
      if (portraitDirty) {
        await syncPendingPortrait();
      } else {
        await pullPortraitFromCloud();
      }

      // Inscrever apenas o jogador, depois de vincular e hidratar a ficha correta.
      subscribeToCharacterUpdates();
    } catch (e) {
      console.error('CHRONUS: falha ao iniciar a nuvem', e);
      cloudReady = false;
      setSaveStatus('Nuvem indisponível • salvo local', 'offline');
    } finally {
      bootstrapInProgress = false;
      setAccountHydrationPending(false);
    }
  }


  async function getCurrentProfile(user) {
    const { data, error } = await supabaseClient
      .from('profiles')
      .select('id,display_name,email,role')
      .eq('id', user.id)
      .single();
    if (error) throw error;
    return data;
  }

  function clearNarratorModes() {
    narratorReadOnly = false;
    document.querySelectorAll('.workspace input,.workspace textarea,.workspace select,.workspace button').forEach(el => {
      el.disabled = false;
      el.removeAttribute('aria-readonly');
    });
    document.body.classList.remove('narrator-dashboard','narrator-readonly');
    const panel=document.getElementById('narratorPanel'); if(panel) panel.hidden=true;
  }

  function formatUpdatedAt(value) {
    if(!value) return 'Ainda não sincronizada';
    try { return new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short'}).format(new Date(value)); }
    catch { return value; }
  }

  async function loadNarratorDashboard() {
    const panel=document.getElementById('narratorPanel');
    const grid=document.getElementById('narratorGrid');
    const loading=document.getElementById('narratorLoading');
    const errorBox=document.getElementById('narratorError');
    if(!panel || !grid) return;

    document.body.classList.add('narrator-dashboard');
    document.body.classList.remove('narrator-readonly');
    panel.hidden=false; grid.hidden=true; loading.hidden=false; errorBox.hidden=true;
    setSaveStatus('Painel do Narrador','cloud');

    try {
      const { data: players, error: playersError } = await supabaseClient
        .from('profiles')
        .select('id,display_name,email,role')
        .eq('role','player')
        .order('display_name',{ascending:true});
      if(playersError) throw playersError;

      const ids=(players||[]).map(p=>p.id);
      let characters=[];
      if(ids.length){
        const { data, error } = await supabaseClient
          .from('characters')
          .select('id,user_id,name,data,updated_at')
          .in('user_id',ids)
          .order('updated_at',{ascending:false});
        if(error) throw error;
        characters=data||[];
      }
      const newestByUser=new Map();
      for(const c of characters){ if(!newestByUser.has(c.user_id)) newestByUser.set(c.user_id,c); }

      grid.innerHTML='';
      for(const player of players||[]){
        const character=newestByUser.get(player.id)||null;
        const card=document.createElement('article'); card.className='narrator-card';
        const safeName=player.display_name||player.email||'Jogador';
        const charName=character?.name || 'Ficha ainda não iniciada';
        card.innerHTML=`<h3></h3><div class="player-email"></div>${character
          ? '<div class="character-name"></div><div class="sync-badge"></div><div class="character-meta"></div><button type="button">Abrir ficha</button>'
          : '<div class="empty-character">Este jogador ainda não entrou na ficha online. A ficha será criada automaticamente no primeiro login.</div><button type="button" disabled>Aguardando primeiro login</button>'}`;
        card.querySelector('h3').textContent=safeName;
        card.querySelector('.player-email').textContent=player.email||'';
        if(character){
          card.querySelector('.character-name').textContent=charName;
          const sync=relativeSyncLabel(character.updated_at);
          const badge=card.querySelector('.sync-badge'); if(badge){badge.textContent=sync.text;badge.classList.toggle('stale',sync.stale);}
          card.querySelector('.character-meta').textContent='Última sincronização: '+formatUpdatedAt(character.updated_at);
          card.querySelector('button').addEventListener('click',()=>openNarratorCharacter(player,character));
        }
        grid.append(card);
      }
      if(!(players||[]).length){
        const empty=document.createElement('div'); empty.className='narrator-loading'; empty.textContent='Nenhum jogador cadastrado.'; grid.append(empty);
      }
      loading.hidden=true; grid.hidden=false;
    } catch(e) {
      console.error('CHRONUS: erro no painel do narrador',e);
      loading.hidden=true; errorBox.hidden=false; errorBox.textContent='Não foi possível carregar as fichas: '+(e?.message||e);
    }
  }

  function openNarratorCharacter(player, character) {
    sessionStorage.setItem(NARRATOR_VIEW_DATA_KEY, JSON.stringify(character?.data || {}));
    sessionStorage.setItem(NARRATOR_VIEW_META_KEY, JSON.stringify({
      user_id: player.id,
      player_name: player.display_name || player.email || 'Jogador',
      email: player.email || '',
      character_id: character.id,
      character_name: character.name || 'Novo personagem',
      updated_at: character.updated_at || ''
    }));
    const url=new URL(location.href);
    url.search=''; url.searchParams.set('narratorView','1');
    // Força uma nova hidratação mesmo quando a navegação anterior manteve
    // narratorView=1 na URL ao sair da ficha pela navegação do portal.
    url.searchParams.set('sheetOpen', String(Date.now()));
    location.href=url.toString();
  }

  async function pullPortraitFromCloudForUser(userId) {
    if(!supabaseClient || !userId || !navigator.onLine) return;
    const preview=document.getElementById('portraitPreview');
    const button=document.getElementById('portraitButton');
    if(preview){ preview.hidden=true; preview.src=''; }
    button?.classList.remove('has-portrait');
    try {
      const { data, error } = await supabaseClient.storage.from('portraits').download(`${userId}/portrait`);
      if(error) return;
      if(data) window.__chronusShowPortrait?.(data);
    } catch(e) { console.warn('CHRONUS: retrato do jogador indisponível',e); }
  }

  function applyNarratorEditMode(meta) {
    narratorReadOnly=false;
    narratorViewMeta=meta;
    document.body.classList.remove('narrator-dashboard','narrator-readonly');
    document.body.classList.add('narrator-admin-editing');
    const panel=document.getElementById('narratorPanel'); if(panel) panel.hidden=true;
    const panelButton=document.getElementById('narratorPanelButton'); if(panelButton) panelButton.hidden=false;
    document.querySelectorAll('.workspace input,.workspace textarea,.workspace select,.workspace button').forEach(el=>{
      el.disabled=false;
      el.removeAttribute('aria-readonly');
    });
    const banner=document.getElementById('narratorViewBanner');
    if(banner){
      const back=document.createElement('button');
      back.type='button';
      back.className='narrator-admin-back';
      back.textContent='Voltar ao Painel do Narrador';
      back.addEventListener('click',async()=>{
        if(back.disabled) return;
        back.disabled=true;
        back.textContent='Confirmando salvamento…';
        const result=await pushStateToCloudConfirmed();
        if(!result?.ok){
          back.disabled=false;
          back.textContent='Tentar salvar e voltar ao Painel';
          const detail=result?.error ? String(result.error) : 'A nuvem não confirmou a gravação.';
          alert('Não saí da ficha para proteger suas alterações. '+detail+'\n\nConfira a conexão e tente novamente.');
          return;
        }
        setSaveStatus('Alterações confirmadas na nuvem ✓','cloud');
        const url=new URL(location.href);
        url.search='';
        url.hash='#/narrator';
        location.assign(url.toString());
      });
      banner.replaceChildren(
        document.createTextNode(`ADMINISTRADOR DA CAMPANHA · Editando ficha de ${meta?.player_name||'Jogador'} · Alterações são salvas na ficha original. `),
        back
      );
      banner.setAttribute('role','status');
      banner.setAttribute('aria-live','polite');
    }
    setSaveStatus('Administrador da campanha · ficha editável','cloud');
  }

  async function bootstrapNarratorCharacter(meta) {
    if(!meta?.user_id || !meta?.character_id) throw new Error('Ficha do jogador não identificada. Volte ao Painel do Narrador e abra a ficha novamente.');
    const { data: character, error } = await supabaseClient
      .from('characters')
      .select('id,user_id,name,data,revision,updated_at')
      .eq('id',meta.character_id)
      .eq('user_id',meta.user_id)
      .maybeSingle();
    if(error) throw error;
    if(!character) throw new Error('A ficha não está disponível para edição ou foi removida.');
    const reloaded=await applyRemoteAndReload(character.data,meta.user_id,character.id,character.revision);
    if(reloaded) return;
    cloudUser={id:meta.user_id};
    cloudCharacterId=character.id;
    cloudVersion=character.revision!=null?String(character.revision):null;
    cloudReady=true;
    const narratorConflictKey = cloudConflictStorageKey(meta.user_id, character.id);
    cloudConflict = narratorConflictKey ? localStorage.getItem(narratorConflictKey) === '1' : false;
    localStorage.setItem(CLOUD_USER_KEY,meta.user_id);
    localStorage.setItem(getScopedKey('characterId'),character.id);
    localStorage.setItem(CLOUD_CHARACTER_KEY,character.id);
    applyNarratorEditMode(meta);
    await pullPortraitFromCloudForUser(meta.user_id);
  }

  async function bootstrapNarrator(user, profile) {
    try {
      cloudUser=user; cloudCharacterId=null; cloudReady=false;
      updateAccountUi(user);
      hideAuthGate();
      const panelButton=document.getElementById('narratorPanelButton'); if(panelButton) panelButton.hidden=false;
      const params=new URLSearchParams(location.search);
      if(params.get('narratorView')==='1'){
        try { narratorViewMeta=JSON.parse(sessionStorage.getItem(NARRATOR_VIEW_META_KEY)||'null'); } catch { narratorViewMeta=null; }
        if(!narratorViewMeta?.user_id || !narratorViewMeta?.character_id){
          const url=new URL(location.href);
          url.search='';
          url.hash='#/narrator';
          location.replace(url.toString());
          return;
        }
        await bootstrapNarratorCharacter(narratorViewMeta);
        return;
      }
      await loadNarratorDashboard();
    } finally {
      setAccountHydrationPending(false);
    }
  }

  async function bootstrapRoleForUser(user) {
    if(!supabaseClient || !user) return;
    try {
      setSaveStatus('Verificando acesso…','saving');
      currentProfile=await getCurrentProfile(user);
      updateAccountUi(user);
      if(currentProfile?.role==='narrator') await bootstrapNarrator(user,currentProfile);
      else {
        clearNarratorModes();
        const panelButton=document.getElementById('narratorPanelButton'); if(panelButton) panelButton.hidden=true;
        await bootstrapCloudForUser(user);
      }
    } catch(e) {
      console.error('CHRONUS: não foi possível verificar o perfil',e);
      showAuthGate('Não foi possível verificar as permissões desta conta. '+(e?.message||''),true);
      setSaveStatus('Acesso indisponível','offline');
    }
  }

  function syncPageAccessibility(activeId) {
    document.querySelectorAll('.sheet-page').forEach(page => {
      const active = page.id === activeId;
      page.classList.toggle('is-active', active);
      page.setAttribute('aria-hidden', String(!active));
      page.inert = !active;
    });
    document.querySelectorAll('[data-page-target]').forEach(tab => {
      const active = tab.dataset.pageTarget === activeId;
      tab.classList.toggle('is-active', active);
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
    });
  }

  function setupTabs() {
    const tabs = Array.from(document.querySelectorAll('[data-page-target]'));
    const activate = (id, save=true) => {
      if (!['page-1','page-2','page-3'].includes(id)) return;
      syncPageAccessibility(id);
      state.activePage = id;
      if (save) scheduleSave();
      window.scrollTo({top:0,behavior:'smooth'});
    };
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => activate(tab.dataset.pageTarget, true));
      tab.addEventListener('keydown', event => {
        let nextIndex = null;
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') nextIndex = (index + 1) % tabs.length;
        else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') nextIndex = (index - 1 + tabs.length) % tabs.length;
        else if (event.key === 'Home') nextIndex = 0;
        else if (event.key === 'End') nextIndex = tabs.length - 1;
        if (nextIndex === null) return;
        event.preventDefault();
        tabs[nextIndex].focus();
        activate(tabs[nextIndex].dataset.pageTarget, true);
      });
    });
    activate(state.activePage || 'page-1', false);
  }

  function setupActions() {
    document.getElementById('printButton').addEventListener('click',()=>{
      // A impressão inclui as três páginas, mesmo que apenas uma esteja ativa na tela.
      // Guardamos o estado de navegação e o restauramos após fechar a pré-visualização.
      const pages = Array.from(document.querySelectorAll('#view-sheet .sheet-page'));
      const previous = pages.map(page => ({
        page,
        active: page.classList.contains('is-active'),
        ariaHidden: page.getAttribute('aria-hidden'),
        inert: page.inert
      }));

      pages.forEach(page => {
        page.classList.add('is-active');
        page.setAttribute('aria-hidden', 'false');
        page.inert = false;
      });

      try {
        window.print();
      } finally {
        previous.forEach(({page, active, ariaHidden, inert}) => {
          page.classList.toggle('is-active', active);
          if (ariaHidden === null) page.removeAttribute('aria-hidden');
          else page.setAttribute('aria-hidden', ariaHidden);
          page.inert = inert;
        });
      }
    });
    document.getElementById('resetButton').addEventListener('click',async()=>{
      if(narratorReadOnly) return;
      if(cloudUser && !navigator.onLine){
        alert('Para limpar a ficha definitivamente da nuvem, conecte este dispositivo à internet e tente novamente.');
        return;
      }
      if(cloudUser && !cloudReady){
        alert('A conexão com a nuvem ainda não foi confirmada. Aguarde a sincronização da ficha antes de solicitar a limpeza definitiva.');
        return;
      }
      const who=currentProfile?.display_name ? ` de ${currentProfile.display_name}` : '';
      const typed=prompt(`ATENÇÃO: isto apagará todos os campos e o retrato da ficha${who}, inclusive a cópia na nuvem.\n\nDigite LIMPAR para confirmar:`);
      if(typed!=='LIMPAR') return;
      const fresh=normalizeState(clone(defaultState));
      if(currentProfile?.display_name) fresh.identity.player=currentProfile.display_name;
      Object.keys(state).forEach(k=>delete state[k]); Object.assign(state,fresh);
      persistLocalState(true);
      const localPortraitClearOk = await clearPortrait();
      localStorage.setItem(getScopedKey('portraitDirty'),'1');
      let cloudSyncOk = !cloudUser;
      let portraitSyncOk = !cloudUser;
      if(cloudUser && cloudReady){
        portraitSyncOk = await deletePortraitFromCloud();
        const syncResult = await pushStateToCloudConfirmed();
        cloudSyncOk = Boolean(syncResult?.ok);
      }
      if(!localPortraitClearOk || !cloudSyncOk || !portraitSyncOk){
        alert('A ficha foi limpa neste dispositivo, mas a nuvem não confirmou a remoção completa. Os dados locais e o marcador de sincronização pendente foram preservados. Tente sincronizar novamente antes de considerar a limpeza concluída.');
        location.reload();
        return;
      }
      alert(cloudUser ? 'Ficha e retrato removidos da nuvem com confirmação.' : 'Ficha limpa neste dispositivo.');
      location.reload();
    });
  }
  function registerSW(){}

  
  async function initSheet() {
    await restoreInitialSheetBackup();
    applyDataBoxes();
    bindInputs();
    renderFamiliarResourceTrackers();
    renderAttributes();
    renderResources();
    renderMana();
    renderWounds();
    updateResourceCounters();
    renderList('skillsLayer', SKILL_Y, 'skills');
    renderList('advantagesLayer', ADV_Y, 'advantages');
    renderParadox();
    renderArcana();
    renderEquipment();
    renderFormulas();
    renderPage2();
    await setupPortrait();
    setupTabs();
    setupActions();
    registerSW();
  }



  // =========================================================================
  // INTEGRAÇÃO COM A ARQUITETURA DO PORTAL & STORAGE ESCOPADO
  // =========================================================================
  
  function getActiveUserId() {
    return cloudUser?.id || null;
  }

  function getScopedKey(keyType) {
    const uid = getActiveUserId();
    const cfg = window.CHRONUS_CONFIG;
    if (keyType === 'storage') return cfg.getStorageKey(uid);
    if (keyType === 'characterId') return cfg.getCharacterIdKey(uid);
    if (keyType === 'dirty') return cfg.getDirtyKey(uid);
    if (keyType === 'synced') return cfg.getSyncedKey(uid);
    if (keyType === 'portraitDirty') return cfg.getPortraitDirtyKey(uid);
    return cfg.LEGACY_STORAGE_KEY;
  }

  // Migração transparente de chaves legadas (chronus.sheet.v4) para escopo de usuário
  async function migrateLegacyStorageForUser(userId) {
    if (!userId) return false;
    const cfg = window.CHRONUS_CONFIG;
    const isNarratorView = new URLSearchParams(location.search).get('narratorView') === '1';
    const scopedKey = cfg.getStorageKey(userId);
    const legacyKey = (cfg.LEGACY_KEYS || [cfg.LEGACY_STORAGE_KEY])
      .find(key => Boolean(safeLocalStorageGet(key)));
    const legacyData = legacyKey ? safeLocalStorageGet(legacyKey) : null;
    let scopedData = safeLocalStorageGet(scopedKey);
    const localOwner = safeLocalStorageGet(CLOUD_USER_KEY);
    const backupRecord = await readSheetBackup(userId).catch(() => null);
    if (typeof window.ChronusAuth?.getUser === 'function'
      && window.ChronusAuth.getUser()?.id !== userId) return false;
    let localSavedAt = 0;
    try { localSavedAt = Number(safeLocalStorageGet(sheetBackupTimestampKey(userId))) || 0; } catch {}
    const restoredFromBackup = Boolean(backupRecord && (!scopedData || backupRecord.savedAt > localSavedAt));
    if (restoredFromBackup) scopedData = JSON.stringify(backupRecord.state);
    if (restoredFromBackup) markSheetDirty(userId, Boolean(backupRecord.dirty));

    // Dados legados sem dono verificável nunca são atribuídos a quem entrar
    // primeiro. Preservamos a cópia em quarentena para recuperação manual.
    const legacyQuarantineKey = 'chronus.quarantine.legacy.' + userId;
    const legacyAlreadyQuarantined = Boolean(safeLocalStorageGet(legacyQuarantineKey));
    // A chave legada global pode ter sido atribuída por versões antigas ao
    // primeiro usuário do navegador. Mesmo com CLOUD_USER_KEY igual, sua origem
    // não é verificável: nunca a adotamos como ficha de uma conta autenticada.
    const legacyDataRejected = Boolean(!isNarratorView && legacyData);
    if (legacyDataRejected && !legacyAlreadyQuarantined) {
      const quarantineSaved = safeLocalStorageSet(legacyQuarantineKey, legacyData);
      if (quarantineSaved && legacyKey) safeLocalStorageRemove(legacyKey);
    }

    // Retratos globais/anônimos não possuem owner verificável e nunca migram.
    const activeSessionUser = sessionStorage.getItem(ACTIVE_USER_SESSION_KEY);
    if (isNarratorView && !activeSessionUser) {
      safeLocalStorageSet(CLOUD_USER_KEY, userId);
      sessionStorage.setItem(ACTIVE_USER_SESSION_KEY, userId);
      setAccountHydrationPending(true);
      return true;
    }

    const accountChanged = Boolean(
      (localOwner && localOwner !== userId) ||
      (activeSessionUser && activeSessionUser !== userId) ||
      (!activeSessionUser && !isNarratorView) ||
      restoredFromBackup ||
      legacyDataRejected
    );

    if (accountChanged && !isNarratorView) {
      let scopedState = null;
      try { scopedState = scopedData ? JSON.parse(scopedData) : null; }
      catch (error) { console.warn('CHRONUS: cache da conta inválido; usando estado limpo.', error); }
      const accountState = normalizeState(mergeDeep(clone(defaultState), scopedState || {}));
      Object.keys(state).forEach(key => delete state[key]);
      Object.assign(state, accountState);
      refreshAccountStateFromMemory();
    }

    safeLocalStorageSet(CLOUD_USER_KEY, userId);
    sessionStorage.setItem(ACTIVE_USER_SESSION_KEY, userId);

    if (!isNarratorView) {
      window.__chronusClearPortrait?.();
      const accountPortrait = await loadPortrait(userId).catch(() => null);
      if (accountPortrait) window.__chronusShowPortrait?.(accountPortrait);
    }

    setAccountHydrationPending(true);
    return false;
  }

  // pushStateToCloud com retorno explícito de resultado { ok: true/false }
  async function pushStateToCloudConfirmed() {
    const narratorGuardError = narratorWriteGuardError();
    if (narratorGuardError) {
      setSaveStatus(narratorGuardError, 'offline');
      return { ok: false, error: narratorGuardError };
    }
    if (!supabaseClient || !cloudUser || !cloudCharacterId || !cloudReady) {
      return { ok: false, error: 'Engine da nuvem não inicializada ou usuário não logado' };
    }
    if (!navigator.onLine) {
      setSaveStatus('Offline • salvo local', 'offline');
      return { ok: false, error: 'Dispositivo offline' };
    }
    if (cloudSaving) {
      return { ok: false, error: 'Já existe uma sincronização em andamento. Tente novamente.' };
    }

    // O logout pode acontecer antes do debounce local/cloud. Persiste e envia
    // imediatamente o estado atual, sem deixar timers gravarem após o signOut.
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = 0;
      persistLocalState(true);
    }
    if (cloudSaveTimer) {
      clearTimeout(cloudSaveTimer);
      cloudSaveTimer = 0;
    }
    cloudSaving = true;
    setSaveStatus('Sincronizando…', 'saving');
    try {
      const dirtyKey = getScopedKey('dirty');
      const syncedKey = getScopedKey('synced');
      const snapshot = JSON.stringify(state);

      if (cloudConflict && !window.confirm('Existe uma versão mais recente na nuvem. Deseja substituir essa versão pelas alterações locais deste dispositivo? Esta ação não pode ser desfeita.')) {
        return { ok: false, conflict: true, error: 'Conflito mantido; alterações locais preservadas' };
      }
      let expectedVersion = cloudVersion;
      if (cloudConflict) {
        const latest = await supabaseClient.from('characters').select('revision').eq('id', cloudCharacterId).eq('user_id', cloudUser.id).maybeSingle();
        if (latest.error) throw latest.error;
        expectedVersion = latest.data?.revision != null ? String(latest.data.revision) : null;
      }
      if (!expectedVersion) return { ok: false, conflict: true, error: 'Versão remota não confirmada' };
      const { data, error } = await supabaseClient
        .from('characters')
        .update({ name: cloudCharacterName(), data: JSON.parse(snapshot) })
        .eq('id', cloudCharacterId)
        .eq('user_id', cloudUser.id)
        .eq('revision', expectedVersion)
        .select('revision')
        .maybeSingle();

      if (error) throw error;
      if (data?.revision == null) {
        cloudConflict = true;
        const conflictKey = cloudConflictStorageKey();
        if (conflictKey) localStorage.setItem(conflictKey, '1');
        markSheetDirty(cloudUser.id, true);
        setSaveStatus('Conflito de sincronização • alterações locais preservadas', 'offline');
        return { ok: false, conflict: true, error: 'A versão remota mudou durante a confirmação' };
      }
      cloudVersion = String(data.revision);
      const baseKey = cloudSessionBaseKey();
      if (baseKey) sessionStorage.setItem(baseKey, cloudVersion);
      cloudConflict = false;
      const conflictKey = cloudConflictStorageKey();
      if (conflictKey) localStorage.removeItem(conflictKey);
      markSheetDirty(cloudUser.id, JSON.stringify(state) !== snapshot);
      try { localStorage.setItem(syncedKey, cloudVersion); } catch {}
      void markSheetBackupSynced(cloudUser.id, snapshot).catch(error => console.warn('CHRONUS: backup local ainda pendente de confirmação', error));
      setSaveStatus('Salvo na nuvem ✓', 'cloud');
      return { ok: true, revision: cloudVersion };
    } catch (e) {
      console.error('CHRONUS: Erro ao sincronizar ficha na nuvem:', e);
      const dirtyKey = getScopedKey('dirty');
      markSheetDirty(cloudUser.id, true);
      setSaveStatus('Nuvem indisponível • salvo local', 'offline');
      return { ok: false, error: e.message || e };
    } finally {
      cloudSaving = false;
      cloudSaveAgain = false;
      if (cloudSaveTimer) {
        clearTimeout(cloudSaveTimer);
        cloudSaveTimer = 0;
      }
    }
  }

  // Inicializar o DOM da ficha assim que carregado
  initSheet();

  // Conectar listener ao ChronusAuth (ÚNICA AUTORIDADE)
  if (window.ChronusAuth) {
    window.ChronusAuth.onAuthChange(async (user, profile) => {
      if (!supabaseClient && window.ChronusSupabase) {
        supabaseClient = window.ChronusSupabase.getClient();
      }
      if (user) {
        // Auth pode notificar a mesma sessão mais de uma vez (INITIAL_SESSION,
        // SIGNED_IN, TOKEN_REFRESHED). Não reinicie a hidratação enquanto ela
        // já está em andamento nem volte a ocultar uma ficha já carregada.
        if (cloudReady && cloudUser?.id === user.id) return;
        if (accountHydrationPromise && accountHydrationUserId === user.id) {
          await accountHydrationPromise;
          return;
        }

        const sequence = ++accountHydrationSequence;
        accountHydrationUserId = user.id;
        const task = (async () => {
          currentProfile = profile || await getCurrentProfile(user);
          if (sequence !== accountHydrationSequence
            || window.ChronusAuth?.getUser()?.id !== user.id) return;

          setAccountHydrationPending(true);
          if (await migrateLegacyStorageForUser(user.id)) {
            if (sequence === accountHydrationSequence
              && window.ChronusAuth?.getUser()?.id === user.id) location.reload();
            return;
          }
          if (sequence !== accountHydrationSequence
            || window.ChronusAuth?.getUser()?.id !== user.id) return;

          if (currentProfile?.role === 'narrator') {
            await bootstrapNarrator(user, currentProfile);
          } else {
            clearNarratorModes();
            await bootstrapCloudForUser(user);
          }
        })();
        accountHydrationPromise = task;
        try {
          await task;
        } finally {
          if (sequence === accountHydrationSequence && accountHydrationUserId === user.id) {
            accountHydrationPromise = null;
            accountHydrationUserId = '';
          }
        }
      } else {
        accountHydrationSequence += 1;
        accountHydrationPromise = null;
        accountHydrationUserId = '';
        const authResolved = window.ChronusAuth?.isInitialized?.() === true;
        const hadAuthenticatedCache = authResolved && Boolean(sessionStorage.getItem(ACTIVE_USER_SESSION_KEY));
        if (authResolved) {
          sessionStorage.removeItem(ACTIVE_USER_SESSION_KEY);
          sessionStorage.removeItem(NARRATOR_VIEW_DATA_KEY);
          sessionStorage.removeItem(NARRATOR_VIEW_META_KEY);
          setAccountHydrationPending(hadAuthenticatedCache);
        }
        cloudUser = null;
        cloudCharacterId = null;
        cloudVersion = null;
        cloudReady = false;
        cloudConflict = false;
        currentProfile = null;
        narratorReadOnly = false;
        clearNarratorModes();
        updateAccountUi(null);
        if (hadAuthenticatedCache) {
          setAccountHydrationPending(true);
          location.reload();
          return;
        }
      }
    });
  }

  return {
    init: initSheet,
    applyNarratorViewMode: () => {
      try {
        const cfg = window.CHRONUS_CONFIG;
        const meta = JSON.parse(sessionStorage.getItem(cfg.NARRATOR_VIEW_META_KEY) || 'null');
        if (typeof applyNarratorReadOnly === 'function' && meta) {
          applyNarratorReadOnly(meta);
        }
      } catch (e) { console.error('Erro ao aplicar modo narrador na ficha:', e); }
    },
    applyPlayerViewMode: () => {
      try {
        if (typeof clearNarratorModes === 'function') clearNarratorModes();
      } catch (e) { console.error('Erro ao restaurar modo jogador na ficha:', e); }
    },
    pushStateToCloud: pushStateToCloudConfirmed,
    isCloudReady: () => cloudReady,
    isDirty: () => {
      const dirtyKey = getScopedKey('dirty');
      return Boolean(saveTimer || cloudSaveTimer || cloudSaving || isSheetDirty());
    },
    getRollProfile,
    spendDetermination,
    dischargeParadox,
    getState: () => clone(state),
    loadState
  };
})();
