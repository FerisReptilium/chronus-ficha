/**
 * CHRONUS — Chronicle Module (Crônica dos Despertos)
 * Renderização cinematográfica da rota #/chronicle com suporte a capas assinadas.
 *
 * DIRETRIZES DE SEGURANÇA:
 * 1. Consome exclusivamente window.ChronusContent.getChapters().
 * 2. Resolve assets privados exclusivamente via window.ChronusAssets.getSignedUrl().
 * 3. Conteúdo textual real é inserido com textContent, nunca como HTML do Supabase.
 * 4. Protegido contra race conditions via requestId e validação da rota ativa.
 */
window.ChronusChronicle = (function() {
  'use strict';

  const STYLESHEET = 'css/cinematic-chronicle-page-v13.css';
  let currentRequestId = 0;

  function isRequestCurrent(requestId) {
    return (
      requestId === currentRequestId &&
      window.ChronusRouter?.getCurrentRoute?.() === '#/chronicle'
    );
  }

  function init() {
    setupStyles();
    setupPageChrome();

    window.ChronusAuth?.onAuthChange(() => {
      if (window.ChronusRouter?.getCurrentRoute() === '#/chronicle') load();
    });
  }

  function setupStyles() {
    if (document.querySelector('link[data-chronus-v13-chronicle-page="true"]')) return;
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = STYLESHEET;
    link.dataset.chronusV13ChroniclePage = 'true';
    document.head.appendChild(link);
  }

  function setupPageChrome() {
    const view = document.getElementById('view-chronicle');
    const head = view?.querySelector('.section-head-editorial');
    if (!view || !head) return;

    view.classList.add('chronicle-internal-v13');

    if (!head.querySelector('.chronicle-page-context-v13')) {
      const context = document.createElement('div');
      context.className = 'chronicle-page-context-v13';
      context.textContent = 'Berlim · Arquivo narrativo · registros da mesa';
      head.prepend(context);
    }

    ensureInvestigationBoard(view, head);
  }

  async function load() {
    const container = document.getElementById('chronicle-list-container');
    if (!container) return;

    setupPageChrome();
    const requestId = ++currentRequestId;
    renderLoading(container);

    try {
      const chapters = await window.ChronusContent.getChapters();
      if (!isRequestCurrent(requestId)) return;

      if (!chapters || chapters.length === 0) {
        renderEmpty(container);
      } else {
        await renderChapters(container, chapters, requestId);
      }
    } catch (err) {
      if (!isRequestCurrent(requestId)) return;
      console.error('CHRONUS [ChronicleModule]: Falha ao carregar capítulos:', err);
      renderError(container);
    }
  }

  function createStateShell(mark, titleText, descText) {
    const box = document.createElement('div');
    box.className = 'chronicle-page-state-v13';

    const inner = document.createElement('div');
    inner.className = 'chronicle-page-state-inner-v13';

    const sigil = document.createElement('div');
    sigil.className = 'chronicle-page-state-mark-v13';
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
    const { box, inner } = createStateShell('✦', 'Abrindo o arquivo da Crônica', 'Recuperando capítulos e capas permitidos para o seu perfil...');
    const spinner = document.createElement('div');
    spinner.className = 'spinner-occult';
    inner.prepend(spinner);
    container.appendChild(box);
  }

  function renderEmpty(container) {
    container.innerHTML = '';
    const { box } = createStateShell('◇', 'Nenhum capítulo publicado', 'Os registros da Crônica aparecerão aqui quando estiverem disponíveis para o seu perfil.');
    container.appendChild(box);
  }

  function renderError(container) {
    container.innerHTML = '';
    const { box, inner } = createStateShell('×', 'Não foi possível abrir a Crônica', 'Ocorreu uma instabilidade na conexão. Tente novamente em instantes.');

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'portal-btn portal-btn-secondary';
    btn.textContent = 'Tentar novamente';
    btn.addEventListener('click', () => load());
    inner.appendChild(btn);
    container.appendChild(box);
  }

  async function resolveChapterAssets(chapters, requestId) {
    return Promise.all(chapters.map(async (chapter) => {
      let signedUrl = null;
      if (chapter.cover_image_path && typeof chapter.cover_image_path === 'string' && chapter.cover_image_path.trim()) {
        try {
          signedUrl = await window.ChronusAssets?.getSignedUrl?.('campaign-images', chapter.cover_image_path, { expiresIn: 3600 });
        } catch (err) {
          console.error('CHRONUS [ChronicleModule]: Falha ao resolver asset de capa do capítulo');
        }
      }

      return {
        chapter,
        signedUrl,
        stale: !isRequestCurrent(requestId)
      };
    }));
  }

  async function renderChapters(container, chapters, requestId) {
    const chaptersWithAssets = await resolveChapterAssets(chapters, requestId);
    if (!isRequestCurrent(requestId)) return;

    container.innerHTML = '';

    const validEntries = chaptersWithAssets.filter(entry => !entry.stale);
    const summary = buildSummary(validEntries.map(entry => entry.chapter));
    container.appendChild(summary);

    const timeline = document.createElement('div');
    timeline.className = 'chronicle-page-timeline-v13';

    validEntries.forEach(({ chapter, signedUrl }, index) => {
      timeline.appendChild(buildChapterEntry(chapter, signedUrl, index));
    });

    container.appendChild(timeline);
  }

  function buildSummary(chapters) {
    const summary = document.createElement('section');
    summary.className = 'chronicle-page-summary-v13';
    summary.setAttribute('aria-label', 'Resumo da Crônica disponível');

    const numbered = chapters.filter(chapter => chapter.chapter_number != null).map(chapter => Number(chapter.chapter_number)).filter(Number.isFinite);
    const highest = numbered.length ? Math.max(...numbered) : null;
    const withCovers = chapters.filter(chapter => chapter.cover_image_path).length;

    const items = [
      ['Registros disponíveis', String(chapters.length)],
      ['Capítulo mais recente', highest == null ? 'Prólogo / Especial' : `Capítulo ${highest}`],
      ['Capas catalogadas', `${withCovers} de ${chapters.length}`]
    ];

    items.forEach(([label, value]) => {
      const item = document.createElement('div');
      item.className = 'chronicle-page-summary-item-v13';
      const span = document.createElement('span');
      span.textContent = label;
      const strong = document.createElement('strong');
      strong.textContent = value;
      item.append(span, strong);
      summary.appendChild(item);
    });

    return summary;
  }

  function buildChapterEntry(chapter, signedUrl, index) {
    const article = document.createElement('article');
    article.className = 'chronicle-page-entry-v13';
    if (index === 0) article.classList.add('is-featured');

    const cover = document.createElement('div');
    cover.className = 'chronicle-page-cover-v13';

    if (signedUrl && typeof signedUrl === 'string') {
      const img = document.createElement('img');
      img.loading = 'lazy';
      img.decoding = 'async';
      img.alt = chapter.title ? `Capa de ${chapter.title}` : 'Capa do capítulo';
      img.src = signedUrl;
      cover.appendChild(img);
    } else {
      const fallback = document.createElement('div');
      fallback.className = 'chronicle-page-cover-fallback-v13';
      fallback.setAttribute('aria-hidden', 'true');
      fallback.textContent = '✦';
      cover.appendChild(fallback);
    }

    const code = document.createElement('span');
    code.className = 'chronicle-page-cover-code-v13';
    code.textContent = chapter.slug ? `ARQ · ${chapter.slug}` : `ARQ · ${String(index + 1).padStart(3, '0')}`;
    cover.appendChild(code);

    const body = document.createElement('div');
    body.className = 'chronicle-page-entry-body-v13';

    const kicker = document.createElement('div');
    kicker.className = 'chronicle-page-entry-kicker-v13';
    kicker.textContent = chapter.chapter_number == null ? 'Prólogo / Especial' : `Capítulo ${chapter.chapter_number}`;

    const title = document.createElement('h3');
    title.className = 'chronicle-page-entry-title-v13';
    title.textContent = chapter.title || 'Capítulo sem título';

    body.append(kicker, title);

    if (chapter.subtitle) {
      const subtitle = document.createElement('p');
      subtitle.className = 'chronicle-page-entry-subtitle-v13';
      subtitle.textContent = chapter.subtitle;
      body.appendChild(subtitle);
    }

    if (chapter.summary) {
      const summary = document.createElement('p');
      summary.className = 'chronicle-page-entry-summary-v13';
      summary.textContent = chapter.summary;
      body.appendChild(summary);
    }

    const meta = document.createElement('div');
    meta.className = 'chronicle-page-entry-meta-v13';
    meta.appendChild(buildMetaChip(chapter.visibility ? `Visibilidade · ${chapter.visibility}` : 'Visibilidade · padrão'));
    meta.appendChild(buildMetaChip(chapter.published === false ? 'Não publicado' : 'Publicado', chapter.published === false));

    if (chapter.published_at) {
      const date = new Date(chapter.published_at);
      if (!Number.isNaN(date.getTime())) {
        meta.appendChild(buildMetaChip(`Data · ${date.toLocaleDateString('pt-BR')}`));
      }
    }

    body.appendChild(meta);

    if (chapter.content && typeof chapter.content === 'string' && chapter.content.trim()) {
      const details = document.createElement('details');
      details.className = 'chronicle-page-details-v13';
      const summaryControl = document.createElement('summary');
      summaryControl.textContent = 'Ler registro completo';
      const content = document.createElement('div');
      content.className = 'chronicle-page-content-v13';
      content.textContent = chapter.content;
      details.append(summaryControl, content);
      body.appendChild(details);
    }

    article.append(cover, body);
    return article;
  }

  function buildMetaChip(text, isDraft = false) {
    const chip = document.createElement('span');
    chip.className = 'chronicle-page-meta-chip-v13';
    if (isDraft) chip.classList.add('is-draft');
    chip.textContent = text;
    return chip;
  }


  function ensureInvestigationBoard(view, head) {
    if (view.querySelector('.chronicle-investigation-board-v1')) return;

    const board = document.createElement('section');
    board.className = 'chronicle-investigation-board-v1';
    board.setAttribute('aria-label', 'Apresentação da crônica e mural investigativo');
    board.innerHTML = `
      <div class="chronicle-case-intro-v1">
        <div class="chronicle-case-copy-v1">
          <span class="chronicle-board-eyebrow-v1">Dossiê de campanha · Berlim, 1992</span>
          <h2>A cidade tem uma segunda face.</h2>
          <p class="chronicle-case-lead-v1">O mundo não mudou. Você apenas começou a enxergá-lo.</p>
          <p>Berlim tenta encontrar um novo rosto depois de décadas de divisão. Muros caíram, fronteiras foram redesenhadas e uma cidade inteira aprendeu a conviver com cicatrizes que não aparecem nos mapas.</p>
          <p>Mas existe uma realidade por trás da realidade — antiga, inquieta e invisível à maioria. Seus sinais atravessam lugares, histórias e pessoas comuns. Para quem despertou, o impossível não é mais uma lenda: é uma pergunta que exige investigação.</p>
          <p>Vocês são Despertos. Reunidos em uma cabala, terão de observar o que os outros ignoram, conectar acontecimentos aparentemente desconexos e decidir até onde estão dispostos a ir para compreender aquilo que se esconde sob a superfície da cidade.</p>
          <p class="chronicle-case-last-v1">Toda pista abre uma porta. Nem toda porta deveria ser atravessada.</p>
        </div>
        <aside class="chronicle-case-note-v1">
          <span class="chronicle-stamp-v1">Arquivo aberto</span>
          <span class="chronicle-note-code-v1">CH / BER-92 / 001</span>
          <h3>Nota aos investigadores</h3>
          <p>Este é o ponto de partida. O mural reúne referências, registros e elementos do universo que podem ajudar a compreender a investigação.</p>
          <p>Nem tudo está conectado. Nem tudo o que parece evidente é verdade. As conclusões pertencem à mesa.</p>
          <div class="chronicle-note-signature-v1">— Arquivo da Crônica</div>
        </aside>
      </div>

      <div class="chronicle-board-heading-v1">
        <div>
          <span class="chronicle-board-eyebrow-v1">Quadro de investigação · acesso dos jogadores</span>
          <h3>Conexões em aberto</h3>
        </div>
        <span class="chronicle-board-status-v1"><i></i> INVESTIGAÇÃO EM CURSO</span>
      </div>

      <div class="chronicle-evidence-wall-v1">
        <svg class="chronicle-evidence-threads-v1" viewBox="0 0 1000 520" preserveAspectRatio="none" aria-hidden="true">
          <path d="M165 118 C270 32 365 48 500 145 S735 220 835 115" />
          <path d="M165 118 C245 245 360 265 500 390 S720 420 835 360" />
          <path d="M500 145 C485 235 500 300 500 390" />
          <path d="M835 115 C760 230 760 300 835 360" />
          <circle cx="500" cy="145" r="5"/><circle cx="500" cy="390" r="5"/>
        </svg>
        <article class="chronicle-evidence-card-v1 evidence-city-v1">
          <div class="chronicle-evidence-photo-v1"><img src="assets/art/v132-hero-berlin.webp" alt="Vista cinematográfica de Berlim no início dos anos 1990" loading="lazy"></div>
          <div class="chronicle-evidence-caption-v1"><span>REF. 01 · CENÁRIO</span><strong>Berlim, 1992</strong><small>Uma cidade entre ruínas, mudanças e recomeços.</small></div>
        </article>
        <article class="chronicle-evidence-card-v1 evidence-records-v1">
          <div class="chronicle-evidence-photo-v1"><img src="assets/art/v132-documents.webp" alt="Documentos e registros de arquivo" loading="lazy"></div>
          <div class="chronicle-evidence-caption-v1"><span>REF. 02 · REGISTROS</span><strong>O que foi documentado</strong><small>Relatórios, fragmentos e versões dos acontecimentos.</small></div>
        </article>
        <article class="chronicle-evidence-card-v1 evidence-people-v1">
          <div class="chronicle-evidence-photo-v1"><img src="assets/art/v132-npc-contact.webp" alt="Retrato de uma pessoa ligada à investigação" loading="lazy"></div>
          <div class="chronicle-evidence-caption-v1"><span>REF. 03 · PESSOAS</span><strong>Rostos e testemunhos</strong><small>Conhecidos, desconhecidos e histórias que se cruzam.</small></div>
        </article>
        <article class="chronicle-evidence-card-v1 evidence-unknown-v1">
          <div class="chronicle-evidence-photo-v1"><img src="assets/art/v132-npc-unknown.webp" alt="Figura não identificada em fotografia de arquivo" loading="lazy"></div>
          <div class="chronicle-evidence-caption-v1"><span>REF. 04 · IDENTIDADE</span><strong>O que permanece oculto</strong><small>Há informações que ainda não podem ser confirmadas.</small></div>
        </article>
        <article class="chronicle-evidence-card-v1 evidence-map-v1">
          <div class="chronicle-evidence-photo-v1"><img src="assets/art/v132-atlas.webp" alt="Atlas e cartografia do universo CHRONUS" loading="lazy"></div>
          <div class="chronicle-evidence-caption-v1"><span>REF. 05 · TERRITÓRIO</span><strong>Lugares e fronteiras</strong><small>O espaço também guarda memória — e segredos.</small></div>
        </article>
        <div class="chronicle-evidence-center-v1"><span>✦</span><strong>A VERDADE</strong><small>AINDA INCOMPLETA</small></div>
      </div>
      <div class="chronicle-board-legend-v1">
        <span><i class="legend-photo-v1"></i> Registro visual</span>
        <span><i class="legend-thread-v1"></i> Relação em investigação</span>
        <span><i class="legend-pin-v1"></i> Informação em aberto</span>
      </div>
      <p class="chronicle-board-disclaimer-v1">As conexões deste quadro são referências visuais e temas de investigação — não confirmam relações ou culpabilidades dentro da história.</p>
    `;

    ensureEvidenceViewer(board);

    const chapterContainer = view.querySelector('#chronicle-list-container');
    if (chapterContainer) {
      chapterContainer.before(board);
    } else {
      head.after(board);
    }
  }



  function ensureEvidenceViewer(board) {
    if (board.querySelector('.chronicle-evidence-dialog-v2')) return;

    const evidence = [
      { detail: 'Berlim tenta reconstruir sua identidade depois da reunificação. A cidade é o cenário conhecido; aquilo que se move por baixo de sua superfície ainda não foi compreendido.', status: 'Contexto de campanha' },
      { detail: 'Relatórios, anotações e fragmentos ajudam a comparar versões. Um registro é uma fonte — não uma garantia de verdade.', status: 'Material documental' },
      { detail: 'Pessoas ligadas à investigação podem oferecer testemunhos, omissões ou versões incompatíveis. A fotografia não confirma participação ou culpa.', status: 'Referência de personagens' },
      { detail: 'Uma identidade ainda não esclarecida. A imagem funciona como referência visual e não antecipa a resposta do mistério.', status: 'Identidade em aberto' },
      { detail: 'Mapas e fronteiras ajudam a localizar acontecimentos e perceber distâncias. A cartografia não representa, por si só, toda a realidade oculta.', status: 'Referência territorial' }
    ];
    const cards = Array.from(board.querySelectorAll('.chronicle-evidence-card-v1'));
    cards.forEach((card, index) => {
      const item = evidence[index];
      const image = card.querySelector('img');
      const title = card.querySelector('.chronicle-evidence-caption-v1 strong');
      if (!item || !image || !title) return;
      card.classList.add('is-zoomable-v2');
      card.tabIndex = 0;
      card.setAttribute('role', 'button');
      card.setAttribute('aria-haspopup', 'dialog');
      card.setAttribute('aria-label', 'Ampliar evidência: ' + title.textContent);
      card.dataset.evidenceIndex = String(index);
      const hint = document.createElement('span');
      hint.className = 'chronicle-evidence-open-hint-v2';
      hint.textContent = 'AMPLIAR ↗';
      card.querySelector('.chronicle-evidence-caption-v1')?.appendChild(hint);
      card.addEventListener('click', (event) => {
        if (event.target.closest('a')) return;
        openEvidence(index, card);
      });
      card.addEventListener('keydown', (event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          openEvidence(index, card);
        }
      });
    });

    const dialog = document.createElement('dialog');
    dialog.className = 'chronicle-evidence-dialog-v2';
    dialog.setAttribute('aria-labelledby', 'chronicle-evidence-dialog-title-v2');
    const shell = document.createElement('div');
    shell.className = 'chronicle-evidence-dialog-shell-v2';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'chronicle-evidence-dialog-close-v2';
    close.setAttribute('aria-label', 'Fechar evidência');
    close.textContent = '×';
    close.addEventListener('click', () => dialog.close());
    const largeImage = document.createElement('img');
    largeImage.className = 'chronicle-evidence-dialog-image-v2';
    largeImage.alt = '';
    const copy = document.createElement('div');
    copy.className = 'chronicle-evidence-dialog-copy-v2';
    const ref = document.createElement('span');
    ref.className = 'chronicle-evidence-dialog-ref-v2';
    const heading = document.createElement('h3');
    heading.id = 'chronicle-evidence-dialog-title-v2';
    const status = document.createElement('span');
    status.className = 'chronicle-evidence-dialog-status-v2';
    const description = document.createElement('p');
    description.className = 'chronicle-evidence-dialog-description-v2';
    const note = document.createElement('p');
    note.className = 'chronicle-evidence-dialog-note-v2';
    note.textContent = 'Referência para os investigadores. Examine, compare e formule suas próprias conclusões.';
    copy.append(ref, heading, status, description, note);
    shell.append(close, largeImage, copy);
    dialog.appendChild(shell);
    dialog.addEventListener('click', (event) => { if (event.target === dialog) dialog.close(); });
    dialog.addEventListener('close', () => { if (lastTrigger?.isConnected) lastTrigger.focus(); });
    board.appendChild(dialog);

    let lastTrigger = null;
    function openEvidence(index, trigger) {
      const card = cards[index];
      const item = evidence[index];
      const image = card?.querySelector('img');
      const title = card?.querySelector('.chronicle-evidence-caption-v1 strong');
      const code = card?.querySelector('.chronicle-evidence-caption-v1 span');
      if (!image || !title || !item) return;
      lastTrigger = trigger;
      largeImage.src = image.currentSrc || image.src;
      largeImage.alt = image.alt || title.textContent;
      ref.textContent = code?.textContent || 'REGISTRO';
      heading.textContent = title.textContent;
      status.textContent = item.status;
      description.textContent = item.detail;
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
    }
  }

  return { init, load };
})();
