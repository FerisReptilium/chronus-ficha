/**
 * CHRONUS — NPCs Module (Dossiê de NPCs)
 * Renderização cinematográfica da rota #/npcs com retratos assinados.
 *
 * DIRETRIZES DE SEGURANÇA:
 * 1. Consome exclusivamente window.ChronusContent.getNpcs().
 * 2. Resolve assets privados exclusivamente via window.ChronusAssets.getSignedUrl().
 * 3. Conteúdo textual real é inserido com textContent, nunca como HTML do Supabase.
 * 4. Protegido contra race conditions via requestId e validação da rota ativa.
 */
window.ChronusNpcs = (function() {
  'use strict';

  const STYLESHEET = 'css/cinematic-npcs-page-v13.css?v=21';
  let currentRequestId = 0;

  const STATUS_MAP = {
    alive: { label: 'Vivo', class: 'status-alive' },
    dead: { label: 'Morto', class: 'status-dead' },
    missing: { label: 'Desaparecido', class: 'status-missing' },
    unknown: { label: 'Desconhecido', class: 'status-unknown', motif: 'M50 5 L58 17 L50 29 L42 17 Z' },
    transformed: { label: 'Transformado', class: 'status-transformed' }
  };

  const NPC_NATURES = Object.freeze({
    unknown: { label: 'Não classificado', className: 'nature-unknown', sigil: '◈', motif: 'M50 5 L58 17 L50 29 L42 17 Z' },
    mortal: { label: 'Humano / Mortal', className: 'nature-mortal', sigil: '◉', motif: 'M50 7 V27 M40 17 H60' },
    vampire: { label: 'Vampiro', className: 'nature-vampire', sigil: '✦', motif: 'M37 10 L43 28 L50 18 L57 28 L63 10' },
    werewolf: { label: 'Lobisomem', className: 'nature-werewolf', sigil: '☾', motif: 'M31 27 L38 8 L44 24 M69 27 L62 8 L56 24' },
    mage: { label: 'Desperto', className: 'nature-mage', sigil: '✧', motif: 'M50 4 L54 16 L67 16 L57 24 L61 37 L50 29 L39 37 L43 24 L33 16 L46 16 Z' },
    beast: { label: 'Primordial', className: 'nature-beast', sigil: '◈', motif: 'M50 4 L62 15 L68 31 L50 42 L32 31 L38 15 Z' },
    changeling: { label: 'Changeling', className: 'nature-changeling', sigil: '❖', motif: 'M50 5 C40 14 40 22 50 30 C60 22 60 14 50 5 M35 14 Q50 3 65 14' },
    geist: { label: 'Geist / Devorador de Pecados', className: 'nature-geist', sigil: '☼', motif: 'M50 4 C37 16 38 26 50 34 C62 26 63 16 50 4 M50 16 V43 M38 29 L50 39 L62 29' },
    wraith: { label: 'Aparição', className: 'nature-wraith', sigil: '◌', motif: 'M50 4 C42 15 42 22 50 29 C58 22 58 15 50 4 M50 30 V39' },
    spirit: { label: 'Espírito', className: 'nature-spirit', sigil: '〰', motif: 'M30 18 Q40 6 50 18 T70 18 M30 27 Q40 15 50 27 T70 27' },
    angel: { label: 'Anjo', className: 'nature-angel', sigil: '✧', motif: 'M50 5 L50 29 M50 12 Q37 3 30 12 Q41 12 50 22 Q59 12 70 12 Q63 3 50 12' },
    demon: { label: 'Demônio', className: 'nature-demon', sigil: '⛧', motif: 'M36 26 L43 8 L50 19 L57 8 L64 26 M43 8 L36 4 M57 8 L64 4' },
    fae: { label: 'Fada / Feérico', className: 'nature-fae', sigil: '❀', motif: 'M50 4 Q39 15 50 28 Q61 15 50 4 M34 10 L41 20 M66 10 L59 20' },
    hunter: { label: 'Caçador', className: 'nature-hunter', sigil: '⌖', motif: 'M50 5 V29 M36 17 H64 M40 7 L60 27 M60 7 L40 27' },
    promethean: { label: 'Promethean', className: 'nature-promethean', sigil: '⚗', motif: 'M38 7 L49 18 L42 29 L58 29 L51 18 L62 7' },
    mummy: { label: 'Múmia', className: 'nature-mummy', sigil: '◇', motif: 'M35 12 H65 M39 19 H61 M43 26 H57' },
    risen: { label: 'Ressurgido', className: 'nature-risen', sigil: '⟡', motif: 'M50 4 L58 17 L50 30 L42 17 Z M50 10 V24 M43 17 H57' },
    other: { label: 'Outros seres sobrenaturais', className: 'nature-other', sigil: '◇', motif: 'M35 8 L65 26 M65 8 L35 26' }
  });


  function isRequestCurrent(requestId) {
    return requestId === currentRequestId && window.ChronusRouter?.getCurrentRoute?.() === '#/npcs';
  }

  function init() {
    setupStyles();
    setupPageChrome();
    window.ChronusAuth?.onAuthChange(() => {
      if (window.ChronusRouter?.getCurrentRoute() === '#/npcs') load();
    });
  }

  function setupStyles() {
    if (document.querySelector('link[data-chronus-v13-npcs-page="true"]')) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = STYLESHEET;
    link.dataset.chronusV13NpcsPage = 'true';
    document.head.appendChild(link);
  }

  function setupPageChrome() {
    const view = document.getElementById('view-npcs');
    const head = view?.querySelector('.section-head-editorial');
    if (!view || !head) return;

    view.classList.add('npcs-internal-v13');
    if (!head.querySelector('.npcs-page-context-v13')) {
      const context = document.createElement('div');
      context.className = 'npcs-page-context-v13';
      context.textContent = 'Berlim · Arquivo de campo · identidades catalogadas';
      head.prepend(context);
    }
  }

  async function load() {
    const container = document.getElementById('npcs-list-container');
    if (!container) return;

    setupPageChrome();
    const requestId = ++currentRequestId;
    renderLoading(container);

    try {
      const npcs = await window.ChronusContent.getNpcs();
      if (!isRequestCurrent(requestId)) return;

      if (!npcs || npcs.length === 0) renderEmpty(container);
      else await renderNpcs(container, npcs, requestId);
    } catch (err) {
      if (!isRequestCurrent(requestId)) return;
      console.error('CHRONUS [NpcsModule]: Falha ao carregar NPCs:', err);
      renderError(container);
    }
  }

  function createStateShell(mark, titleText, descText) {
    const box = document.createElement('div');
    box.className = 'npcs-page-state-v13';
    const inner = document.createElement('div');
    inner.className = 'npcs-page-state-inner-v13';
    const sigil = document.createElement('div');
    sigil.className = 'npcs-page-state-mark-v13';
    sigil.textContent = mark;
    const title = document.createElement('h3');
    title.textContent = titleText;
    const desc = document.createElement('p');
    desc.textContent = descText;
    inner.append(sigil, title, desc);
    box.appendChild(inner);
    return { box, inner };
  }

  function renderLoading(container) {
    container.innerHTML = '';
    const { box, inner } = createStateShell('◉', 'Abrindo o dossiê de campo', 'Recuperando somente os registros e retratos permitidos para o seu perfil...');
    const spinner = document.createElement('div');
    spinner.className = 'spinner-occult';
    inner.prepend(spinner);
    container.appendChild(box);
  }

  function renderEmpty(container) {
    container.innerHTML = '';
    const { box } = createStateShell('◇', 'Nenhum NPC disponível', 'Os contatos, aliados, suspeitos e entidades aparecerão aqui quando estiverem disponíveis para o seu perfil.');
    container.appendChild(box);
  }

  function renderError(container) {
    container.innerHTML = '';
    const { box, inner } = createStateShell('×', 'Não foi possível abrir o dossiê', 'Ocorreu uma instabilidade na conexão. Tente novamente em instantes.');
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'portal-btn portal-btn-secondary';
    btn.textContent = 'Tentar novamente';
    btn.addEventListener('click', () => load());
    inner.appendChild(btn);
    container.appendChild(box);
  }

  async function resolveNpcAssets(npcs, requestId) {
    return Promise.all(npcs.map(async (npc) => {
      let signedUrl = null;
      if (npc.portrait_path && typeof npc.portrait_path === 'string' && npc.portrait_path.trim()) {
        try {
          signedUrl = await window.ChronusAssets?.getSignedUrl?.('campaign-images', npc.portrait_path, { expiresIn: 3600 });
        } catch (err) {
          console.error('CHRONUS [NpcsModule]: Falha ao resolver retrato do NPC');
        }
      }
      return { npc, signedUrl, stale: !isRequestCurrent(requestId) };
    }));
  }

  async function renderNpcs(container, npcs, requestId) {
    const npcsWithAssets = await resolveNpcAssets(npcs, requestId);
    if (!isRequestCurrent(requestId)) return;

    container.innerHTML = '';
    const validEntries = npcsWithAssets.filter(entry => !entry.stale);
    const allNpcs = validEntries.map(entry => entry.npc);
    const selectedNature = requestedNatureFilter();
    const summaryNpcs = selectedNature === 'all'
      ? allNpcs
      : allNpcs.filter(npc => (Object.prototype.hasOwnProperty.call(NPC_NATURES, npc.nature_type) ? npc.nature_type : 'unknown') === selectedNature);
    container.appendChild(buildSummary(summaryNpcs));

    const grid = document.createElement('div');
    grid.className = 'npcs-page-grid-v13';
    validEntries.forEach(({ npc, signedUrl }, index) => {
      grid.appendChild(buildNpcCard(npc, signedUrl, index));
    });
    container.appendChild(buildNatureFilters(validEntries.map(entry => entry.npc), grid));
    container.appendChild(grid);
  }

  function requestedNatureFilter() {
    const hash = window.location.hash || '';
    const query = hash.includes('?') ? hash.slice(hash.indexOf('?') + 1) : '';
    const requested = new URLSearchParams(query).get('nature');
    return requested && Object.prototype.hasOwnProperty.call(NPC_NATURES, requested)
      ? requested
      : 'all';
  }

  function buildNatureFilters(npcs, grid) {
    const counts = new Map();
    npcs.forEach(npc => {
      const type = Object.prototype.hasOwnProperty.call(NPC_NATURES, npc.nature_type)
        ? npc.nature_type
        : 'unknown';
      counts.set(type, (counts.get(type) || 0) + 1);
    });

    const filters = document.createElement('nav');
    filters.className = 'npcs-page-filters-v17';
    filters.setAttribute('aria-label', 'Filtrar NPCs por natureza');

    const buttons = [];
    const selectedNature = requestedNatureFilter();
    const emptyState = document.createElement('p');
    emptyState.className = 'npcs-page-filter-empty-v18';
    emptyState.hidden = true;
    emptyState.setAttribute('role', 'status');
    grid.appendChild(emptyState);

    const filterLabels = {
      all: 'Todos',
      unknown: 'Não classificados',
      mortal: 'Mortais',
      vampire: 'Vampiros',
      werewolf: 'Lobisomens',
      mage: 'Despertos',
      beast: 'Primordiais',
      changeling: 'Changelings',
      geist: 'Geists',
      wraith: 'Aparições',
      spirit: 'Espíritos',
      angel: 'Anjos',
      demon: 'Demônios',
      fae: 'Feéricos',
      hunter: 'Caçadores',
      promethean: 'Prometeanos',
      mummy: 'Múmias',
      risen: 'Ressurgidos',
      other: 'Outras naturezas'
    };

    function applyFilter(value) {
      buttons.forEach(item => item.setAttribute('aria-pressed', item.dataset.natureFilter === value ? 'true' : 'false'));
      let visibleCount = 0;
      grid.querySelectorAll('.npcs-page-card-v13').forEach(card => {
        const visible = value === 'all' || card.dataset.npcType === value;
        card.hidden = !visible;
        if (visible) visibleCount += 1;
      });
      emptyState.hidden = visibleCount > 0;
      if (visibleCount === 0) {
        emptyState.textContent = 'Nenhum NPC classificado como ' + (filterLabels[value] || 'esta natureza') + ' foi cadastrado ainda.';
      }
    }

    function addFilter(value, count) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'npcs-page-filter-v17';
      button.dataset.natureFilter = value;
      button.setAttribute('aria-pressed', 'false');
      button.textContent = filterLabels[value] + ' · ' + count;
      button.addEventListener('click', () => applyFilter(value));
      buttons.push(button);
      filters.appendChild(button);
    }

    addFilter('all', npcs.length);
    Object.keys(NPC_NATURES).forEach(type => addFilter(type, counts.get(type) || 0));
    applyFilter(selectedNature);
    return filters;
  }

  function buildSummary(npcs) {
    const summary = document.createElement('section');
    summary.className = 'npcs-page-summary-v13';
    summary.setAttribute('aria-label', 'Resumo do dossiê disponível');

    const knownFactions = new Set(npcs.map(npc => npc.faction).filter(Boolean));
    const missing = npcs.filter(npc => npc.status === 'missing' || npc.status === 'unknown').length;
    const withPortrait = npcs.filter(npc => npc.portrait_path).length;

    const items = [
      ['Registros disponíveis', String(npcs.length)],
      ['Facções catalogadas', String(knownFactions.size)],
      ['Status incerto', String(missing)],
      ['Retratos disponíveis', `${withPortrait} de ${npcs.length}`]
    ];

    items.forEach(([label, value]) => {
      const item = document.createElement('div');
      item.className = 'npcs-page-summary-item-v13';
      const span = document.createElement('span');
      span.textContent = label;
      const strong = document.createElement('strong');
      strong.textContent = value;
      item.append(span, strong);
      summary.appendChild(item);
    });
    return summary;
  }


  // Emblemas autorais compactos: anatomia de caveira refinada + assinatura visual por natureza.
  // A referência é a linguagem de ícones de Chronicles of Darkness; os vetores são originais.
  const NATURE_SIGNS = Object.freeze({
    unknown: ['M32 3 L35 11 L43 11 L37 17 L39 25 L32 20 L25 25 L27 17 L21 11 L29 11 Z', 'M10 48 L18 41 M54 48 L46 41'],
    mortal: ['M32 4 L32 12 M24 8 L32 16 L40 8', 'M10 35 L17 35 M47 35 L54 35'],
    vampire: ['M18 20 L8 7 L22 14 M46 14 L56 7 L46 20', 'M21 43 L25 54 L29 43 M43 43 L39 54 L35 43'],
    werewolf: ['M18 21 L5 4 L8 27 M46 21 L59 4 L56 27', 'M12 33 L5 29 M52 33 L59 29 M18 48 L12 53 M46 48 L52 53'],
    mage: ['M32 2 L35 10 L44 10 L37 16 L40 25 L32 20 L24 25 L27 16 L20 10 L29 10 Z', 'M8 34 Q0 22 9 14 M56 34 Q64 22 55 14'],
    changeling: ['M18 21 Q8 11 12 2 Q19 8 22 17 M46 21 Q56 11 52 2 Q45 8 42 17', 'M13 12 L5 10 M51 12 L59 10'],
    geist: ['M12 20 Q1 29 10 39 M52 20 Q63 29 54 39', 'M32 3 L32 11 M27 7 L32 12 L37 7 M7 48 Q17 43 20 50 M57 48 Q47 43 44 50'],
    promethean: ['M7 25 L14 25 L14 32 M57 25 L50 25 L50 32', 'M13 44 L18 49 M51 44 L46 49 M32 4 L32 11'],
    mummy: ['M13 25 L51 25 M10 33 L54 33 M12 41 L52 41 M17 49 L47 49', 'M18 18 L46 18'],
    risen: ['M32 3 L39 17 L32 31 L25 17 Z', 'M32 12 V25 M25 18 H39 M12 48 L20 41 M52 41 L60 48'],
    demon: ['M18 21 Q5 16 8 2 Q16 7 23 17 M46 21 Q59 16 56 2 Q48 7 41 17', 'M13 12 L6 9 M51 12 L58 9'],
    angel: ['M10 19 Q0 8 4 3 Q17 8 22 20 M54 20 Q59 8 60 3 Q64 8 54 19', 'M32 2 L32 11'],
    fae: ['M18 20 Q5 14 9 3 Q19 8 23 19 M46 19 Q50 8 55 3 Q59 14 46 20', 'M9 39 Q1 34 5 26 M55 39 Q63 34 59 26'],
    hunter: ['M32 2 L32 11 M25 7 L32 14 L39 7', 'M5 34 L13 34 M51 34 L59 34'],
    spirit: ['M8 18 Q17 8 25 18 T42 18 T58 18', 'M8 49 Q17 39 25 49 T42 49 T58 49'],
    wraith: ['M32 2 Q22 12 32 20 Q42 12 32 2', 'M7 22 Q0 34 10 43 M57 22 Q64 34 54 43'],
    other: ['M32 2 L35 10 L44 10 L37 16 L40 25 L32 20 L24 25 L27 16 L20 10 L29 10 Z', 'M8 48 L15 41 M56 48 L49 41']
  });

  function buildNatureSeal(type, label) {
    const ns = 'http://www.w3.org/2000/svg';
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', '0 0 64 68');
    svg.setAttribute('class', 'npcs-page-nature-seal-v19');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'Emblema de ' + label);
    svg.setAttribute('focusable', 'false');

    function path(d, className) {
      const node = document.createElementNS(ns, 'path');
      node.setAttribute('d', d);
      node.setAttribute('class', className);
      svg.appendChild(node);
    }

    // Silhueta craniana única, com cavidades e mandíbula em traço editorial.
    path('M32 14 C19 14 11 23 12 35 C12 42 16 47 21 50 L22 59 L27 56 L32 60 L37 56 L42 59 L43 50 C48 47 52 42 52 35 C53 23 45 14 32 14 Z', 'seal-skull');
    path('M19 34 C20 28 25 26 29 31 L28 39 L20 40 Z M45 34 C44 28 39 26 35 31 L36 39 L44 40 Z', 'seal-eye');
    path('M32 39 L28 46 L32 48 L36 46 Z', 'seal-nose');
    path('M24 51 L24 56 M29 51 L29 57 M35 51 L35 57 M40 51 L40 56', 'seal-teeth');
    const signs = NATURE_SIGNS[type] || NATURE_SIGNS.other;
    signs.forEach((d, index) => path(d, index === 0 ? 'seal-crown' : 'seal-detail'));
    return svg;
  }

  function openNpcDossier(npc, signedUrl, nature, natureType, facts) {
    const dialog = document.createElement('dialog');
    dialog.className = 'npcs-page-dossier-modal-v20';
    dialog.setAttribute('aria-label', 'Dossiê completo de ' + (npc.name || 'NPC'));

    const shell = document.createElement('div');
    shell.className = 'npcs-page-dossier-shell-v20';

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'npcs-page-dossier-close-v20';
    close.textContent = 'Fechar ×';
    close.setAttribute('aria-label', 'Fechar dossiê');
    close.addEventListener('click', () => dialog.close());

    const header = document.createElement('header');
    header.className = 'npcs-page-dossier-header-v20';
    const eyebrow = document.createElement('span');
    eyebrow.textContent = 'CHRONUS · ARQUIVO DE CAMPO';
    const title = document.createElement('h2');
    title.textContent = npc.name || 'NPC sem nome';
    const subtitle = document.createElement('p');
    subtitle.textContent = [nature.sigil + ' ' + (npc.nature_detail || nature.label), npc.role_occupation, npc.apparent_age ? 'Idade: ' + npc.apparent_age : ''].filter(Boolean).join(' · ');
    header.append(eyebrow, title, subtitle);

    const portraitFrame = document.createElement('div');
    portraitFrame.className = 'npcs-page-dossier-portrait-v20';
    if (signedUrl) {
      const image = document.createElement('img');
      image.src = signedUrl;
      image.alt = 'Retrato de ' + (npc.name || 'NPC');
      image.decoding = 'async';
      portraitFrame.appendChild(image);
    } else {
      const fallback = document.createElement('span');
      fallback.textContent = '◉';
      fallback.setAttribute('aria-hidden', 'true');
      portraitFrame.appendChild(fallback);
    }

    const content = document.createElement('div');
    content.className = 'npcs-page-dossier-content-v20';
    if (npc.public_description) {
      const description = document.createElement('p');
      description.className = 'npcs-page-dossier-description-v20';
      description.textContent = npc.public_description;
      content.appendChild(description);
    }
    if (facts.length) {
      const factsWrap = document.createElement('div');
      factsWrap.className = 'npcs-page-facts-v13';
      facts.forEach(([label, value]) => {
        const fact = document.createElement('div');
        fact.className = 'npcs-page-fact-v13';
        const labelNode = document.createElement('span');
        labelNode.textContent = label;
        const valueNode = document.createElement('strong');
        valueNode.textContent = value;
        fact.append(labelNode, valueNode);
        factsWrap.appendChild(fact);
      });
      content.appendChild(factsWrap);
    }
    if (npc.known_personality) content.appendChild(buildNote('Personalidade conhecida', npc.known_personality));
    if (npc.relationship_to_group) content.appendChild(buildNote('Relação com o grupo', npc.relationship_to_group));

    const footer = document.createElement('footer');
    footer.className = 'npcs-page-dossier-footer-v20';
    footer.textContent = 'DOS · ' + (npc.slug || String(npc.id || natureType));

    shell.append(close, header, portraitFrame, content, footer);
    dialog.appendChild(shell);
    document.body.appendChild(dialog);

    const closeOnNavigation = () => {
      if (window.ChronusRouter?.getCurrentRoute?.() !== '#/npcs' && dialog.open) dialog.close();
    };
    const cleanup = () => {
      window.removeEventListener('hashchange', closeOnNavigation);
      dialog.remove();
    };
    dialog.addEventListener('close', cleanup, { once: true });
    dialog.addEventListener('click', event => {
      if (event.target === dialog) dialog.close();
    });
    window.addEventListener('hashchange', closeOnNavigation);
    dialog.showModal();
  }

  function buildNpcCard(npc, signedUrl, index) {
    const card = document.createElement('article');
    const natureType = Object.prototype.hasOwnProperty.call(NPC_NATURES, npc.nature_type)
      ? npc.nature_type
      : 'unknown';
    const nature = NPC_NATURES[natureType];
    card.className = 'npcs-page-card-v13 ' + nature.className;
    card.dataset.npcType = natureType;
    if (index === 0) card.classList.add('is-featured');

    const portrait = document.createElement('div');
    portrait.className = 'npcs-page-portrait-v13';
    if (signedUrl && typeof signedUrl === 'string') {
      const img = document.createElement('img');
      img.loading = 'lazy';
      img.decoding = 'async';
      img.alt = npc.name ? `Retrato de ${npc.name}` : 'Retrato do NPC';
      img.src = signedUrl;
      portrait.appendChild(img);
    } else {
      const fallback = document.createElement('div');
      fallback.className = 'npcs-page-portrait-fallback-v13';
      fallback.setAttribute('aria-hidden', 'true');
      fallback.textContent = '◉';
      portrait.appendChild(fallback);
    }

    const code = document.createElement('span');
    code.className = 'npcs-page-file-code-v13';
    code.textContent = npc.slug ? `DOS · ${npc.slug}` : `DOS · ${String(index + 1).padStart(3, '0')}`;
    portrait.appendChild(code);

    const body = document.createElement('div');
    body.className = 'npcs-page-body-v13';

    const top = document.createElement('div');
    top.className = 'npcs-page-topline-v13';
    const role = document.createElement('span');
    role.className = 'npcs-page-role-v13';
    role.textContent = npc.role_occupation || 'Figura da Crônica';
    top.appendChild(role);

    const natureBadge = document.createElement('span');
    natureBadge.className = 'npcs-page-nature-v17';
    natureBadge.textContent = nature.sigil + ' ' + (npc.nature_detail || nature.label);
    top.appendChild(natureBadge);

    const statusInfo = STATUS_MAP[npc.status] || { label: npc.status || 'Desconhecido', class: 'status-unknown' };
    const status = document.createElement('span');
    status.className = `npcs-page-status-v13 ${statusInfo.class}`;
    status.textContent = statusInfo.label;
    top.appendChild(status);

    const name = document.createElement('h3');
    name.className = 'npcs-page-name-v13';
    name.textContent = npc.name || 'NPC sem nome';
    const nameRow = document.createElement('div');
    nameRow.className = 'npcs-page-name-row-v19';
    nameRow.append(name, buildNatureSeal(natureType, nature.label));
    body.append(top, nameRow);

    const facts = [];
    if (npc.faction) facts.push(['Facção', npc.faction]);
    if (npc.apparent_age) facts.push(['Idade aparente', npc.apparent_age]);

    const hasExtendedProfile = Boolean(
      npc.public_description || facts.length || npc.known_personality || npc.relationship_to_group
    );
    if (npc.public_description) {
      const desc = document.createElement('p');
      desc.className = 'npcs-page-description-v13';
      const fullDescription = String(npc.public_description);
      desc.textContent = fullDescription.length > 260
        ? fullDescription.slice(0, 257).trimEnd() + '…'
        : fullDescription;
      body.appendChild(desc);
    }

    if (hasExtendedProfile) {
      const dossierButton = document.createElement('button');
      dossierButton.type = 'button';
      dossierButton.className = 'npcs-page-dossier-open-v20';
      dossierButton.textContent = 'Ler dossiê completo';
      dossierButton.setAttribute('aria-label', 'Ler dossiê completo de ' + (npc.name || 'NPC'));
      dossierButton.addEventListener('click', () => openNpcDossier(npc, signedUrl, nature, natureType, facts));
      body.appendChild(dossierButton);
    }

    const meta = document.createElement('div');
    meta.className = 'npcs-page-meta-v13';
    meta.appendChild(buildMetaChip(npc.visibility ? `Visibilidade · ${npc.visibility}` : 'Visibilidade · padrão'));
    meta.appendChild(buildMetaChip(npc.published === false ? 'Não publicado' : 'Publicado', npc.published === false));
    body.appendChild(meta);

    card.append(portrait, body);
    return card;
  }

  function buildNote(labelText, valueText) {
    const note = document.createElement('div');
    note.className = 'npcs-page-note-v13';
    const label = document.createElement('strong');
    label.textContent = `${labelText}: `;
    note.append(label, document.createTextNode(valueText));
    return note;
  }

  function buildMetaChip(text, isDraft = false) {
    const chip = document.createElement('span');
    chip.className = 'npcs-page-meta-chip-v13';
    if (isDraft) chip.classList.add('is-draft');
    chip.textContent = text;
    return chip;
  }

  return { init, load };
})();
