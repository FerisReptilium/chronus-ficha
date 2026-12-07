/**
 * CHRONUS v1.3.2 — reconstrução editorial controlada da Home.
 *
 * Mantém as rotas, autenticação e páginas internas da v1.3.1. Esta camada
 * substitui somente a apresentação da Home. O art-pack v1.3.2 foi criado
 * depois da aprovação do wireframe e não sobrescreve os assets da v1.3.1.
 */
window.ChronusHomeV132 = (function() {
  const STYLE_HREF = 'css/editorial-v132-rebuild.css';
  const SUPERNATURAL_STYLE_HREF = 'css/supernatural-line-cards-v144.css?v=195';
  const LEGACY_SCENES = [
    '.chronicle-scene-v13',
    '.sessions-scene-v13',
    '.npcs-scene-v13',
    '.locations-scene-v13',
    '.files-scene-v13',
    '.library-scene-v13'
  ];

  function ensureStylesheet() {
    if (!document.querySelector('link[data-chronus-v132="editorial-rebuild"]')) {
      const link = document.createElement('link');
      link.rel = 'stylesheet';
      link.href = STYLE_HREF;
      link.dataset.chronusV132 = 'editorial-rebuild';
      document.head.appendChild(link);
    }
    if (!document.querySelector('link[data-chronus-nature-cards="v144"]')) {
      const natureStyles = document.createElement('link');
      natureStyles.rel = 'stylesheet';
      natureStyles.href = SUPERNATURAL_STYLE_HREF;
      natureStyles.dataset.chronusNatureCards = 'v144';
      document.head.appendChild(natureStyles);
    }
  }

  function rebuildHero(home) {
    const hero = home.querySelector('.hero-cinematic');
    const content = hero?.querySelector('.hero-content');
    if (!hero || !content) return false;

    hero.classList.add('hero-v132');
    hero.querySelector('.hero-v13-atmosphere')?.remove();
    hero.querySelector('.hero-v13-scroll')?.remove();
    hero.querySelector('.hero-v13-context')?.remove();

    const badge = content.querySelector('.hero-sigil-badge span');
    const title = content.querySelector('.hero-main-title');
    const subtitle = content.querySelector('.hero-subtitle');
    const quote = content.querySelector('.hero-quote');
    if (badge) badge.textContent = 'Berlim · 1990';
    if (title) title.textContent = 'CHRONUS';
    if (subtitle) subtitle.textContent = 'Ecologia Sobrenatural';
    if (quote) quote.textContent = 'O mundo não mudou. Você apenas começou a enxergá-lo.';

    const chronicleButton = document.getElementById('hero-btn-chronicle');
    const universeButton = document.getElementById('hero-btn-universe');
    const playerButton = document.getElementById('hero-btn-player-area');
    if (chronicleButton) chronicleButton.innerHTML = '<span>Entrar na crônica</span><span aria-hidden="true">→</span>';
    if (universeButton) universeButton.innerHTML = '<span>Conhecer o universo</span><span aria-hidden="true">→</span>';
    if (playerButton) playerButton.hidden = true;

    if (!hero.querySelector('.hero-v132-art')) {
      const art = document.createElement('div');
      art.className = 'hero-v132-art';
      art.setAttribute('role', 'img');
      art.setAttribute('aria-label', 'Berlim noturna após a queda do Muro, cenário da Crônica CHRONUS');
      art.innerHTML = '<span class="hero-v132-art-index">Dossiê 01 / Berlim</span><span class="hero-v132-art-caption">O Véu está cedendo</span>';
      hero.appendChild(art);
    }

    if (!hero.querySelector('.hero-v132-rail')) {
      const rail = document.createElement('div');
      rail.className = 'hero-v132-rail';
      rail.setAttribute('aria-hidden', 'true');
      rail.innerHTML = '<span>Horror oculto</span><i></i><span>Investigação urbana</span>';
      hero.appendChild(rail);
    }

    return true;
  }

  function editorialMarkup() {
    return `
      <div class="home-v132" aria-label="Apresentação editorial do universo CHRONUS">
        <section class="v132-opening" aria-labelledby="v132-opening-title">
          <div class="v132-opening-copy">
            <span class="v132-index">01 / A cidade depois do Muro</span>
            <p class="v132-kicker">Crônica em andamento</p>
            <h2 id="v132-opening-title">Berlim nunca voltou a ser uma cidade inteira.</h2>
            <p class="v132-lead">Em 1990, liberdade e ruína dividem as mesmas ruas. Bunkers esquecidos, arquivos da Stasi e clubes clandestinos escondem sinais de uma ecologia sobrenatural que voltou a respirar.</p>
            <p>CHRONUS acompanha os Despertos que atravessam esse território — reunindo pistas, enfrentando consequências e descobrindo quem se beneficiou quando o Véu começou a ceder.</p>
            <a class="v132-text-link" href="#/chronicle">Ler a crônica <span aria-hidden="true">→</span></a>
          </div>
          <figure class="v132-opening-art">
            <img src="assets/art/v132-atlas.webp" width="1448" height="1086" alt="Mapa urbano de Berlim e materiais de investigação do Atlas CHRONUS">
            <figcaption><span>Atlas 1990</span><strong>Uma cidade dividida por memórias e territórios invisíveis.</strong></figcaption>
          </figure>
        </section>

        <section class="v132-pillars" aria-labelledby="v132-pillars-title">
          <header class="v132-section-head">
            <div><span class="v132-index">02 / Portas de entrada</span><p class="v132-kicker">O universo oculto</p></div>
            <h2 id="v132-pillars-title">Três formas de atravessar o Véu.</h2>
          </header>
          <div class="v132-pillar-grid">
            <a class="v132-pillar" href="#/chronicle">
              <img src="assets/art/v132-hero-berlin.webp" width="1672" height="941" alt="Investigador solitário diante do Muro de Berlim sob chuva">
              <span class="v132-pillar-number">I</span><div><p>História viva</p><h3>A Crônica</h3><span>Capítulos, revelações e consequências da mesa.</span></div>
            </a>
            <a class="v132-pillar" href="#/system">
              <img src="assets/art/v132-documents.webp" width="1586" height="992" alt="Mesa com documentos e equipamentos de investigação do universo CHRONUS">
              <span class="v132-pillar-number">II</span><div><p>Regras da realidade</p><h3>O Sistema</h3><span>Ficção, dados de ação, Mana e Paradoxo.</span></div>
            </a>
            <a class="v132-pillar" href="#/library">
              <img src="assets/art/v132-library.webp" width="1586" height="992" alt="Acervo subterrâneo da Biblioteca CHRONUS">
              <span class="v132-pillar-number">III</span><div><p>Conhecimento preservado</p><h3>A Biblioteca</h3><span>Manuais, guias e documentos para a mesa.</span></div>
            </a>
          </div>
        </section>

                <section class="v144-natures" aria-labelledby="v144-natures-title">
          <header class="v144-natures-head">
            <div><span class="v132-index">03 / Naturezas e existências</span><p class="v132-kicker">Pessoas comuns e o que existe além do Véu</p></div>
            <div><h2 id="v144-natures-title">Nem todos escondem algo sobrenatural.</h2><p>Mortais, Despertos e criaturas de diferentes naturezas convivem na mesma cidade. Cada dossiê revela uma maneira distinta de existir — e de atravessar a realidade.</p></div>
          </header>
          <div class="v144-discovery" data-v144-discovery>
            <div class="v144-discovery-intro">
              <span class="v144-discovery-kicker">Uma pergunta para atravessar o Véu</span>
              <h3>Quem faz parte deste mundo?</h3>
              <p>Escolha uma natureza para conhecer pessoas comuns e existências extraordinárias. É uma descoberta editorial, não um teste de regras ou uma classificação definitiva.</p>
            </div>
            <div class="v144-discovery-options" role="group" aria-label="Escolha uma natureza">
              <button type="button" data-nature-choice="mortal" aria-pressed="false">Vida cotidiana</button>
              <button type="button" data-nature-choice="vampire" aria-pressed="false">Fome e poder</button>
              <button type="button" data-nature-choice="werewolf" aria-pressed="false">Instinto e território</button>
              <button type="button" data-nature-choice="mage" aria-pressed="false">Conhecimento e realidade</button>
              <button type="button" data-nature-choice="changeling" aria-pressed="false">Liberdade e identidade</button>
              <button type="button" data-nature-choice="promethean" aria-pressed="false">Criação e humanidade</button>
              <button type="button" data-nature-choice="geist" aria-pressed="false">Morte e memória</button>
              <button type="button" data-nature-choice="mummy" aria-pressed="false">Legado e eternidade</button>
              <button type="button" data-nature-choice="risen" aria-pressed="false">Retorno e memória</button>
              <button type="button" data-nature-choice="demon" aria-pressed="false">Segredos e pactos</button>
              <button type="button" data-nature-choice="other" aria-pressed="false">O que não tem nome</button>
            </div>
            <div class="v144-discovery-result" aria-live="polite" aria-atomic="true">
              <span class="v144-discovery-result-label">Sua trilha começa aqui</span>
              <p data-discovery-description>Selecione uma afinidade para revelar uma breve apresentação e acessar os dossiês relacionados.</p>
              <a href="#/npcs" data-discovery-link>Explorar dossiês <span aria-hidden="true">→</span></a>
            </div>
          </div>
          <div class="v144-nature-grid">
            <a class="v144-nature-card" data-nature="mortal" href="#/npcs?nature=mortal" aria-label="Abrir dossiês de Mortais">
              <img class="v144-nature-art" src="assets/art/naturezas/naturezas/mortais.jpg" alt="" aria-hidden="true" loading="lazy" decoding="async">
              <span class="v144-nature-glyph" aria-hidden="true">◉</span><span class="v144-nature-index">01 / Vida comum</span><h3>Mortais</h3><p>Pessoas comuns que vivem, investigam, testemunham e enfrentam uma cidade que esconde muito mais do que aparenta.</p><span class="v144-nature-cta">Investigar dossiês <b aria-hidden="true">↗</b></span>
            </a>
            <a class="v144-nature-card" data-nature="vampire" href="#/npcs?nature=vampire" aria-label="Abrir dossiês de Vampiros">
              <img class="v144-nature-art" src="assets/art/naturezas/naturezas/vampiros.jpeg" alt="" aria-hidden="true" loading="lazy" decoding="async">
              <span class="v144-nature-glyph" aria-hidden="true">✦</span><span class="v144-nature-index">02 / Sangue</span><h3>Vampiros</h3><p>Fome, eternidade e poder escondido entre os vivos.</p><span class="v144-nature-cta">Investigar dossiês <b aria-hidden="true">↗</b></span>
            </a>
            <a class="v144-nature-card" data-nature="werewolf" href="#/npcs?nature=werewolf" aria-label="Abrir dossiês de Lobisomens">
              <img class="v144-nature-art" src="assets/art/naturezas/naturezas/lobisomens.jpg" alt="" aria-hidden="true" loading="lazy" decoding="async">
              <span class="v144-nature-glyph" aria-hidden="true">⌁</span><span class="v144-nature-index">03 / Instinto</span><h3>Lobisomens</h3><p>Território, espírito e a violência de dois mundos.</p><span class="v144-nature-cta">Investigar dossiês <b aria-hidden="true">↗</b></span>
            </a>
            <a class="v144-nature-card" data-nature="mage" href="#/npcs?nature=mage" aria-label="Abrir dossiês de Despertos">
              <img class="v144-nature-art" src="assets/art/naturezas/naturezas/despertos.webp" alt="" aria-hidden="true" loading="lazy" decoding="async">
              <span class="v144-nature-glyph" aria-hidden="true">◇</span><span class="v144-nature-index">04 / Despertar</span><h3>Despertos</h3><p>Conhecimento capaz de dobrar as regras do mundo.</p><span class="v144-nature-cta">Investigar dossiês <b aria-hidden="true">↗</b></span>
            </a>
            <a class="v144-nature-card" data-nature="changeling" href="#/npcs?nature=changeling" aria-label="Abrir dossiês de Perdidos">
              <img class="v144-nature-art" src="assets/art/naturezas/naturezas/perdidos.jpeg" alt="" aria-hidden="true" loading="lazy" decoding="async">
              <span class="v144-nature-glyph" aria-hidden="true">❖</span><span class="v144-nature-index">05 / Fuga</span><h3>Perdidos</h3><p>Identidades partidas entre o real e o impossível.</p><span class="v144-nature-cta">Investigar dossiês <b aria-hidden="true">↗</b></span>
            </a>
            <a class="v144-nature-card" data-nature="promethean" href="#/npcs?nature=promethean" aria-label="Abrir dossiês de Prometeanos">
              <img class="v144-nature-art" src="assets/art/naturezas/naturezas/prometeanos.jpeg" alt="" aria-hidden="true" loading="lazy" decoding="async">
              <span class="v144-nature-glyph" aria-hidden="true">⟡</span><span class="v144-nature-index">06 / Criação</span><h3>Prometeanos</h3><p>Vida construída, humanidade buscada e rejeição.</p><span class="v144-nature-cta">Investigar dossiês <b aria-hidden="true">↗</b></span>
            </a>
            <a class="v144-nature-card" data-nature="geist" href="#/npcs?nature=geist" aria-label="Abrir dossiês de Devoradores de Pecados">
              <img class="v144-nature-art" src="assets/art/naturezas/naturezas/devoradores-de-pecados.jpeg" alt="" aria-hidden="true" loading="lazy" decoding="async">
              <span class="v144-nature-glyph" aria-hidden="true">☽</span><span class="v144-nature-index">07 / Travessia</span><h3>Devoradores de Pecados</h3><p>Mortos que retornam acompanhados por um eco.</p><span class="v144-nature-cta">Investigar dossiês <b aria-hidden="true">↗</b></span>
            </a>
            <a class="v144-nature-card" data-nature="mummy" data-scenario-entry="mummy" href="#/scenario?entry=mummy" aria-label="Abrir dossiê de Múmia">
              <img class="v144-nature-art" src="assets/art/naturezas/naturezas/mumias.jpg" alt="" aria-hidden="true" loading="lazy" decoding="async">
              <span class="v144-nature-glyph" aria-hidden="true">𓂀</span><span class="v144-nature-index">08 / Eternidade</span><h3>Múmias</h3><p>Os antigos retornam, presos a juramentos, memória e destinos que atravessam os séculos.</p><span class="v144-nature-cta">Abrir dossiê <b aria-hidden="true">↗</b></span>
            </a>
            <a class="v144-nature-card v144-nature-chronicle" data-nature="risen" data-scenario-entry="risen" href="#/scenario?entry=risen" aria-label="Abrir dossiê de Ressurgidos">
              <img class="v144-nature-art" src="assets/art/naturezas/naturezas/ressurgidos.avif" alt="" aria-hidden="true" loading="lazy" decoding="async">
              <span class="v144-nature-glyph" aria-hidden="true">⟡</span><span class="v144-nature-index">09 / Retorno</span><h3>Ressurgidos</h3><p>Seres que retornam de uma condição impossível, carregando memórias, vínculos e consequências de outra existência.</p><span class="v144-nature-cta">Abrir dossiê <b aria-hidden="true">↗</b></span>
            </a>
            <a class="v144-nature-card" data-nature="demon" href="#/npcs?nature=demon" aria-label="Abrir dossiês de Demônios">
              <img class="v144-nature-art" src="assets/art/naturezas/naturezas/demonios.jpg" alt="" aria-hidden="true" loading="lazy" decoding="async">
              <span class="v144-nature-glyph" aria-hidden="true">⛧</span><span class="v144-nature-index">09 / Ruptura</span><h3>Demônios</h3><p>Segredos, máscaras e pactos contra a ordem imposta.</p><span class="v144-nature-cta">Investigar dossiês <b aria-hidden="true">↗</b></span>
            </a>
            <a class="v144-nature-card v144-nature-other" data-nature="other" href="#/npcs?nature=other" aria-label="Abrir dossiês de outras criaturas sobrenaturais">
              <img class="v144-nature-art" src="assets/art/naturezas/naturezas/outras-naturezas.jpg" alt="" aria-hidden="true" loading="lazy" decoding="async">
              <span class="v144-nature-glyph" aria-hidden="true">∞</span><span class="v144-nature-index">11 / Além do catálogo</span><h3>Outras naturezas</h3><p>Espíritos, anjos, caçadores e seres ainda sem classificação.</p><span class="v144-nature-cta">Explorar o desconhecido <b aria-hidden="true">↗</b></span>
            </a>
            <a class="v144-nature-card v144-nature-chronicle" data-nature="beast" data-scenario-entry="beast" href="#/scenario?entry=beast" aria-label="Abrir dossiê de Beast: The Primordial">
              <img class="v144-nature-art" src="assets/art/naturezas/naturezas/beasts.jpeg" alt="" aria-hidden="true" loading="lazy" decoding="async">
              <span class="v144-nature-glyph" aria-hidden="true">◈</span><span class="v144-nature-index">12 / Medo primordial</span><h3>Beast: The Primordial</h3><p>O horror primordial que se alimenta dos medos mais antigos da humanidade.</p><span class="v144-nature-cta">Abrir dossiê <b aria-hidden="true">↗</b></span>
            </a>
            <a class="v144-nature-card v144-nature-chronicle" data-nature="angel" data-scenario-entry="angels" href="#/scenario?entry=angels" aria-label="Abrir dossiê de Anjos">
              <img class="v144-nature-art" src="assets/art/naturezas/naturezas/anjos.jpg" alt="" aria-hidden="true" loading="lazy" decoding="async">
              <span class="v144-nature-glyph" aria-hidden="true">✧</span><span class="v144-nature-index">13 / Queda</span><h3>Anjos: A Divina Comédia de Trevas</h3><p>Mensageiros, quedas e a fronteira terrível entre o sagrado e o monstruoso.</p><span class="v144-nature-cta">Abrir dossiê <b aria-hidden="true">↗</b></span>
            </a>
            <a class="v144-nature-card v144-nature-chronicle" data-nature="wraith" data-scenario-entry="wraith" href="#/scenario?entry=wraith" aria-label="Abrir dossiê de Aparições">
              <img class="v144-nature-art" src="assets/art/naturezas/naturezas/aparicoes.jpg" alt="" aria-hidden="true" loading="lazy" decoding="async">
              <span class="v144-nature-glyph" aria-hidden="true">◌</span><span class="v144-nature-index">14 / Mundo dos mortos</span><h3>Aparições: O Limbo</h3><p>Consciências presas entre a memória, a perda e aquilo que se recusa a desaparecer.</p><span class="v144-nature-cta">Abrir dossiê <b aria-hidden="true">↗</b></span>
            </a>

          </div>
          <p class="v144-nature-footnote">Classificação editorial para navegação. O catálogo de NPCs continua aberto a novas naturezas e criaturas personalizadas.</p>
        </section>

        <section class="v132-session" aria-labelledby="v132-session-title">
          <div class="v132-session-art">
            <img src="assets/art/v132-sessions.webp" width="1660" height="948" alt="Dois investigadores examinam uma passagem subterrânea em Berlim">
            <span class="v132-session-stamp">Registro de campo</span>
          </div>
          <div class="v132-session-copy">
            <span class="v132-index">03 / Últimos registros</span>
            <p class="v132-kicker">Diário de sessões</p>
            <h2 id="v132-session-title">Cada encontro deixa um vestígio.</h2>
            <p>Datas, pistas, decisões e feridas permanecem organizadas em uma cronologia única. O diário mostra somente o que a mesa testemunhou — sem antecipar os segredos do Narrador.</p>
            <ol class="v132-session-list">
              <li><time datetime="1990-05-07">07 mai 1990</time><span>Marcas na cidade</span></li>
              <li><time datetime="1990-05-09">09 mai 1990</time><span>Arquivos interrompidos</span></li>
              <li><time datetime="1990-05-12">12 mai 1990</time><span>Distorções</span></li>
            </ol>
            <a class="v132-text-link" href="#/sessions">Abrir diário de sessões <span aria-hidden="true">→</span></a>
          </div>
        </section>

        <section class="v132-archive" aria-labelledby="v132-archive-title">
          <header class="v132-section-head v132-section-head-wide">
            <div><span class="v132-index">04 / O que a mesa conhece</span><p class="v132-kicker">Atlas e dossiês</p></div>
            <h2 id="v132-archive-title">Pessoas e lugares formam o mesmo mapa.</h2>
            <p>Contatos, ameaças, testemunhas e zonas de interesse são apresentados como partes de uma única investigação.</p>
          </header>
          <div class="v132-archive-grid">
            <a class="v132-atlas-card" href="#/maps">
              <img src="assets/art/v132-atlas.webp" width="1448" height="1086" alt="Mapa e evidências do Atlas dos locais investigados em Berlim">
              <span class="v132-card-label">Atlas</span><strong>Territórios reconhecidos</strong><small>Explorar locais →</small>
            </a>
            <div class="v132-dossiers" aria-label="Amostra do Dossiê de NPCs">
              <a class="v132-dossier" href="#/npcs"><img src="assets/art/v132-npc-contact.webp" width="1122" height="1402" alt="Arquivista catalogada como contato conhecido no Dossiê"><span>021</span><strong>Contato</strong></a>
              <a class="v132-dossier" href="#/npcs"><img src="assets/art/v132-npc-unknown.webp" width="1122" height="1402" alt="Identidade desconhecida observada em uma plataforma de metrô"><span>???</span><strong>Incógnita</strong></a>
              <a class="v132-dossier" href="#/npcs"><img src="assets/art/v132-npc-threat.webp" width="1122" height="1402" alt="Figura institucional catalogada como ameaça no Dossiê"><span>008</span><strong>Ameaça</strong></a>
            </div>
          </div>
          <div class="v132-archive-links"><a href="#/files">Examinar arquivos <span aria-hidden="true">→</span></a><a href="#/npcs">Abrir dossiê completo <span aria-hidden="true">→</span></a></div>
        </section>

        <section class="v132-library" aria-labelledby="v132-library-title">
          <div class="v132-library-copy"><span class="v132-index">05 / Acervo de referência</span><p class="v132-kicker">Biblioteca CHRONUS</p><h2 id="v132-library-title">Leve o universo para a mesa.</h2><p>Manuais, guias rápidos e documentos de apoio reunidos sem misturar regras, ambientação e informações restritas.</p><a class="v132-text-link" href="#/library">Acessar biblioteca <span aria-hidden="true">→</span></a></div>
          <div class="v132-library-art" role="img" aria-label="Três volumes editoriais do acervo CHRONUS: Manual, Guia e Arquivo">
            <span class="v132-library-volume v132-volume-manual"><i aria-hidden="true">✦</i><strong>Manual</strong><small>Fundamentos · I</small></span>
            <span class="v132-library-volume v132-volume-guide"><i aria-hidden="true">◇</i><strong>Guia</strong><small>Mesa rápida · II</small></span>
            <span class="v132-library-volume v132-volume-archive"><i aria-hidden="true">⌁</i><strong>Arquivo</strong><small>Casos K-17 · III</small></span>
          </div>
        </section>
      </div>`;
  }

  function replaceLegacyHome(home) {
    LEGACY_SCENES.forEach(selector => home.querySelector(selector)?.remove());
    const editorial = home.querySelector('.editorial-section');
    if (editorial) editorial.hidden = true;

    if (!home.querySelector('.home-v132')) {
      const wrapper = document.createElement('div');
      wrapper.innerHTML = editorialMarkup().trim();
      const rebuilt = wrapper.firstElementChild;
      const footer = home.querySelector('.portal-footer');
      if (footer) footer.insertAdjacentElement('beforebegin', rebuilt);
      else home.appendChild(rebuilt);
    }
  }

  const NATURE_DISCOVERY = Object.freeze({
    mortal: { label: 'Mortais', description: 'A maioria das pessoas segue a vida sem conhecer o Véu. Ainda assim, suas escolhas, investigações e testemunhos podem mudar o destino de uma cidade.' },
    vampire: { label: 'Vampiros', description: 'A fome nunca dorme. Entre política, predadores e humanidade em erosão, cada noite cobra um preço.' },
    werewolf: { label: 'Lobisomens', description: 'Território, espírito e fúria se encontram numa guerra que atravessa dois mundos.' },
    mage: { label: 'Despertos', description: 'A realidade é uma linguagem. Conhecimento, vontade e crença podem reescrever seus limites.' },
    changeling: { label: 'Perdidos', description: 'Sobreviver é reconstruir a própria identidade depois de escapar de um lugar impossível.' },
    promethean: { label: 'Prometeanos', description: 'Criados sem humanidade, caminham em busca de pertencimento, transformação e sentido.' },
    geist: { label: 'Devoradores de Pecados', description: 'A fronteira entre vida e morte se abre quando um retorno exige que duas existências convivam.' },
    mummy: { label: 'Múmias', description: 'Os antigos retornam, presos a juramentos, memória e destinos que atravessam os séculos.', href: '#/scenario?entry=mummy' },
    risen: { label: 'Ressurgidos', description: 'Seres que retornam de uma condição impossível, marcados por memórias e consequências de outra existência.', href: '#/scenario?entry=risen' },
    demon: { label: 'Demônios', description: 'Identidades roubadas, conspirações e pactos revelam o custo de desafiar uma ordem oculta.' },
    other: { label: 'Outras naturezas', description: 'Nem toda criatura cabe numa tradição conhecida. O catálogo CHRONUS permanece aberto ao desconhecido.' }
  });


  const NATURE_DOSSIERS = Object.freeze({
    mortal: {
      title: 'Mortais',
      epithet: 'A vida comum diante do impossível',
      what: 'A maior parte da população vive sem conhecer as forças ocultas que atravessam a cidade. Policiais, médicos, jornalistas, estudantes, trabalhadores e famílias seguem suas rotinas; às vezes, uma investigação, uma perda ou um encontro os coloca diante de algo que não conseguem explicar.',
      mage: 'Para um Desperto, os mortais não são figurantes nem peças descartáveis. São pessoas cuja visão de mundo ainda não foi atravessada pelo Despertar, mas cujas escolhas, relações e descobertas podem alterar o curso de uma crônica. O olhar de um mago também é limitado e pode interpretar mal aquilo que observa.',
      caution: 'Não trate desconhecimento como fraqueza, nem transforme todo mortal em testemunha conveniente. Pessoas comuns têm objetivos, limites, coragem, contradições e consequências próprias.'
    },
    vampire: {
      title: 'Vampiros',
      epithet: 'A fome que aprendeu a governar a noite',
      what: 'Os relatos descrevem predadores que já foram humanos e agora persistem por meio de uma fome sobrenatural. O sangue não é apenas alimento: sustenta a condição, alimenta poderes e cria dependências. Muitos preservam hábitos, afetos e ambições da vida mortal; outros os transformam em instrumentos de domínio.',
      mage: 'Um Desperto tende a enxergar o vampiro como uma contradição viva: alguém que venceu a morte biológica, mas permanece preso a uma necessidade que organiza sua existência. Alguns magos estudam a Vitae como uma anomalia persistente; outros veem nas cortes e linhagens vampíricas um sistema político tão perigoso quanto qualquer culto.',
      caution: 'Não confunda elegância com humanidade, nem idade com sabedoria. Investigue território, vínculos de sangue e interesses antes de aceitar qualquer oferta. Um vampiro raramente precisa mostrar as presas para exercer poder.'
    },
    werewolf: {
      title: 'Lobisomens',
      epithet: 'A fronteira entre carne, espírito e território',
      what: 'São metamorfos ligados a uma realidade espiritual que corre paralela à nossa. Sua existência envolve matilhas, territórios e relações com espíritos; a transformação é apenas a face mais visível de uma função muito maior. Para eles, lugares podem ter memória, fome e vontade próprias.',
      mage: 'Os registros de um mago costumam descrevê-los como guardiões — ou carcereiros — de fronteiras que a maioria das pessoas sequer percebe. A relação deles com o mundo espiritual pode parecer familiar, mas não deve ser confundida com a prática mágica dos Despertos: suas obrigações e sua cosmologia seguem outras leis.',
      caution: 'Território não é metáfora para essas criaturas. Uma investigação, ritual ou incursão aparentemente inofensiva pode ser interpretada como invasão. Procure compreender os limites da matilha antes de atravessá-los.'
    },
    mage: {
      title: 'Despertos',
      epithet: 'Aqueles que perceberam que o mundo pode ser questionado',
      what: 'Um Desperto é alguém que atravessou uma mudança profunda de percepção e passou a reconhecer possibilidades ocultas na realidade. Por meio de vontade, conhecimento, símbolos e práticas, pode produzir efeitos que os adormecidos considerariam impossíveis. Isso não significa onipotência: crenças, método, alcance e consequências importam.',
      mage: 'Este é o único dossiê em que o observador escreve sobre a própria condição. Entre os Despertos, não existe consenso simples sobre a natureza última da realidade. Tradições, ordens e paradigmas oferecem mapas diferentes — úteis, poderosos e sempre sujeitos a erro. O maior perigo talvez seja confundir uma explicação eficaz com a verdade inteira.',
      caution: 'Poder não elimina custo, ignorância ou responsabilidade. A arrogância transforma descoberta em desastre; a realidade também responde quando tentamos impor a ela uma certeza absoluta.'
    },
    changeling: {
      title: 'Perdidos',
      epithet: 'Sobreviventes de um lugar onde histórias viram prisão',
      what: 'Os Perdidos são pessoas arrancadas do mundo conhecido e levadas a um domínio feérico, onde foram transformadas, usadas ou remodeladas por poderes que desafiam a compreensão humana. Alguns escaparam e retornaram profundamente alterados. Carregam marcas, contratos, lembranças fragmentadas e uma relação instável com a identidade que tentam reconstruir.',
      mage: 'Para um Desperto, os relatos sobre Arcádia e a Sebe sugerem um território liminar em que símbolos e narrativas exercem força concreta. É tentador tratar tudo como ilusão ou como uma dimensão espiritual conhecida; essa simplificação costuma apagar o trauma e subestimar os perseguidores que ainda podem reivindicar os fugitivos.',
      caution: 'Não trate suas cicatrizes como curiosidade nem suponha que todo Perdido queira falar sobre o que viveu. Promessas, nomes e acordos podem ter peso literal. Ofereça ajuda sem tentar tomar o controle da história de quem sobreviveu.'
    },
    promethean: {
      title: 'Prometeanos',
      epithet: 'A centelha que procura tornar-se humana',
      what: 'São seres artificiais animados por uma força extraordinária, criados a partir de matéria que um dia pertenceu aos mortos. Não nasceram humanos, mas podem desejar a humanidade com uma intensidade que desafia qualquer definição simples de vida. Sua jornada é marcada pela transformação, pela busca de pertencimento e por uma rejeição que muitas vezes não compreendem.',
      mage: 'Um mago pode reconhecer neles ecos de alquimia, animação e criação por meios ocultos — mas nenhuma dessas comparações explica por completo a centelha que os move. O fenômeno conhecido como Disquiet, que provoca desconforto e hostilidade ao redor deles, torna qualquer aproximação uma experiência difícil e frequentemente injusta.',
      caution: 'Não os reduza a experimentos, armas ou provas de conceito. A curiosidade de um pesquisador pode repetir a violência de seus criadores. Observe o efeito de sua presença e respeite a jornada que escolheram seguir.'
    },
    geist: {
      title: 'Devoradores de Pecados',
      epithet: 'Os que voltaram acompanhados pela morte',
      what: 'São pessoas que estiveram mortas — ou muito próximas disso — e retornaram após um pacto com um espírito poderoso chamado Geist. Duas existências passam a compartilhar um corpo e uma trajetória. Essa ligação permite atravessar limiares do mundo dos mortos, manifestar poderes ligados à morte e negociar com ecos que os vivos normalmente não alcançam.',
      mage: 'Os Despertos tendem a interpretar esses indivíduos como testemunhas de uma fronteira que não é tão fechada quanto se imagina. O Geist não deve ser confundido com um fantasma comum: trata-se de uma presença com desejos, memória e poder próprios. O pacto pode ser parceria, dependência ou conflito — às vezes tudo isso ao mesmo tempo.',
      caution: 'Não suponha que o retorno tenha encerrado a história de alguém. Pergunte, escute e evite tratar o Geist como ferramenta. O mundo dos mortos possui regras, habitantes e cobranças que não desaparecem quando a passagem se fecha.'
    },
    risen: {
      title: 'Ressurgidos',
      epithet: 'O que retorna nunca volta igual',
      what: 'Nem todo retorno é uma segunda vida. Alguns seres regressam transformados por uma ausência, por uma força que os trouxe de volta ou por um vínculo que se recusou a terminar. Sua existência pode desafiar as fronteiras entre vida, morte e identidade.',
      mage: 'Para um Desperto, os Ressurgidos são um lembrete de que retorno não significa restauração. A força que os trouxe de volta pode não obedecer às mesmas leis que regem a morte conhecida. É preciso distinguir o que foi preservado, o que mudou e o que passou a existir no intervalo.',
      caution: 'Não os classifique automaticamente como Múmias, fantasmas ou mortos-vivos de uma mesma linhagem. Investigue a origem do retorno, as memórias preservadas e os vínculos que ainda os prendem ao mundo.'
    },
    mummy: {
      title: 'Múmias',
      epithet: 'Memórias antigas convocadas para cumprir um desígnio',
      what: 'As múmias despertam de ciclos de morte e retorno ligados a forças e julgamentos muito mais antigos que as sociedades atuais. Sua identidade pode estar fragmentada entre lembranças, nomes e ordens recebidas. O poder que carregam não é apenas pessoal: está ligado a um legado e a uma tarefa que atravessam épocas.',
      mage: 'Para um Desperto, elas parecem evidências de que a memória pode sobreviver ao corpo de maneiras extraordinárias. A energia que as anima e os decretos que orientam sua existência não se deixam explicar apenas como necromancia. Uma múmia pode desconhecer partes da própria história e, ainda assim, obedecer a um propósito que a precede.',
      caution: 'Não confunda silêncio com ausência de vontade. Descubra quem ou o que determinou sua missão, quais lembranças foram preservadas e o que acontece quando um decreto é questionado. O passado, nesse caso, não está morto: está em atividade.'
    },
    beast: {
      title: 'Beast: The Primordial',
      epithet: 'O medo que veio antes das palavras',
      what: 'Há horrores que não nasceram de uma maldição ou de um acidente. Eles parecem pertencer à própria estrutura do medo humano: antigos, recorrentes e difíceis de nomear. Os Primordiais carregam ecos de terrores ancestrais que encontram espaço no mundo contemporâneo.',
      mage: 'Um Desperto pode tentar interpretar essas criaturas como manifestações simbólicas, predadores sobrenaturais ou expressões de uma realidade mais profunda. Cada leitura oferece pistas, mas nenhuma deve ser confundida com uma explicação completa sobre a origem do medo ou sobre aquilo que o alimenta.',
      caution: 'Instinto, fome, identidade e legado podem se misturar de formas perigosas. Não suponha que compreender o medo de uma criatura seja o mesmo que controlá-la — nem que todo monstro reconheça a si próprio como monstruoso.'
    },
    angel: {
      title: 'Anjos: A Divina Comédia de Trevas',
      epithet: 'A luz também projeta sombras',
      what: 'O imaginário angelical é tratado aqui pelo prisma do horror: presenças transcendentes, ordens incompreensíveis e o peso de uma missão que pode ultrapassar qualquer ideia humana de salvação. Nem toda entidade que se apresenta como mensageira deve ser tomada como benevolente.',
      mage: 'Para um Desperto, essas presenças levantam perguntas sobre autoridade, criação, fé e a origem das ordens que afirmam cumprir. Paradigmas diferentes podem descrevê-las como mensageiros, agentes de uma vontade superior ou forças que reivindicam legitimidade. Nenhuma dessas categorias dispensa investigação.',
      caution: 'Não confunda aparência sagrada com virtude, nem obediência com justiça. Observe os efeitos de sua missão, o preço exigido dos outros e a possibilidade de que a própria entidade desconheça a extensão daquilo que serve.'
    },
    wraith: {
      title: 'Aparição: O Limbo',
      epithet: 'Nem toda morte encerra uma história',
      what: 'Entre a vida que terminou e o destino que não se cumpriu, existem consciências presas a lembranças, vínculos e assuntos inacabados. O Limbo é um território de memória, perda e permanência, onde a morte não encerra necessariamente a relação com o mundo dos vivos.',
      mage: 'Um Desperto pode reconhecer nas aparições sinais de que identidade e memória persistem além do corpo, mas isso não torna cada espírito uma simples sobra psíquica. Desejos, vínculos e conflitos podem dar forma a uma existência própria, com regras que o observador ainda não compreende.',
      caution: 'Não trate uma aparição como gravação inofensiva do passado. Escute o que a mantém ali, respeite seus vínculos e não presuma que resolver um assunto inacabado seja simples ou desejado. A curiosidade também pode perturbar os mortos.'
    },
    demon: {
      title: 'Demônios',
      epithet: 'Anjos caídos que ainda carregam a memória da Criação',
      what: 'São os anjos caídos de Demon: The Fallen: antigos Elohim, seres que participaram da criação e da manutenção do mundo antes da humanidade conhecer sua história. Durante a rebelião contra a ordem estabelecida por Deus, foram derrotados e lançados ao Abismo. Após eras de tormento, alguns conseguiram escapar e retornaram a um mundo que já não reconhecem. Enfraquecidos e sem seus antigos corpos celestes, precisam habitar corpos humanos, negociar com mortais e recuperar a Fé — a força que lhes permite sustentar seus poderes e recordar quem foram.',
      mage: 'Para um Desperto, esses seres são vestígios de uma guerra primordial e de uma cosmologia anterior às religiões humanas. Suas lembranças não são necessariamente confiáveis: cada Caído interpreta a rebelião, a ausência de Deus e o destino da humanidade a partir de sua própria culpa, orgulho ou esperança. Alguns ainda se veem como libertadores; outros, como vítimas; há também os que aceitaram a própria monstruosidade. O Tormento que os acompanha revela como séculos de sofrimento podem deformar até uma vontade que um dia ajudou a moldar o mundo.',
      caution: 'Não confunda um Caído com um espírito maligno ou com uma entidade tecnológica. Sua aparência humana pode esconder uma natureza antiga, e sua história pode ser tão convincente quanto contraditória. Observe como lida com a Fé, com o hospedeiro e com o próprio Tormento. Uma promessa feita por um anjo caído pode carregar sinceridade, manipulação e desespero ao mesmo tempo.'
    },
    other: {
      title: 'Outras naturezas',
      epithet: 'O que ainda não encontrou lugar nos nossos arquivos',
      what: 'Nem toda presença sobrenatural pertence a uma das oito tradições catalogadas. Espíritos, aparições, entidades celestes, criaturas de lendas locais, construções ocultas e fenômenos ainda sem classificação podem surgir na investigação. Alguns são indivíduos; outros, espécies, forças ou acontecimentos que aprenderam a responder.',
      mage: 'Um Desperto prudente sabe que o mapa não é o território. As classificações ajudam a organizar relatos, mas também podem cegar o observador para aquilo que não se encaixa. O primeiro dever do pesquisador é descrever o que encontrou sem forçar uma explicação conhecida sobre o fenômeno.',
      caution: 'Registre comportamento, contexto, limites e efeitos observáveis. Não presuma que duas entidades semelhantes tenham a mesma origem ou intenção. Quando não houver resposta, preserve a pergunta — e mantenha uma rota de saída.'
    }
  });

  function bindNatureDiscovery(home) {
    const root = home.querySelector('[data-v144-discovery]');
    if (!root || root.dataset.bound === 'true') return;
    root.dataset.bound = 'true';
    root.addEventListener('click', event => {
      const choice = event.target.closest('[data-nature-choice]');
      if (!choice || !root.contains(choice)) return;
      const nature = NATURE_DISCOVERY[choice.dataset.natureChoice];
      if (!nature) return;
      root.querySelectorAll('[data-nature-choice]').forEach(button => {
        button.setAttribute('aria-pressed', String(button === choice));
      });
      const description = root.querySelector('[data-discovery-description]');
      const link = root.querySelector('[data-discovery-link]');
      const label = root.querySelector('.v144-discovery-result-label');
      if (description) description.textContent = nature.description;
      if (label) label.textContent = 'Afinidade selecionada · ' + nature.label;
      if (link) { link.textContent = nature.href ? 'Abrir dossiê de ' + nature.label + ' →' : 'Explorar dossiês de ' + nature.label + ' →'; link.href = nature.href || ('#/npcs?nature=' + encodeURIComponent(choice.dataset.natureChoice)); }
      const card = home.querySelector('.v144-nature-card[data-nature="' + choice.dataset.natureChoice + '"]');
      if (card) {
        home.querySelectorAll('.v144-nature-card.is-discovery-highlight').forEach(item => item.classList.remove('is-discovery-highlight'));
        card.classList.add('is-discovery-highlight');
      }
    });
  }


  function bindNatureDossiers(home) {
    const grid = home.querySelector('.v144-nature-grid');
    if (!grid || grid.dataset.dossiersBound === 'true') return;
    grid.dataset.dossiersBound = 'true';

    const dialog = document.createElement('dialog');
    dialog.className = 'v144-dossier-dialog';
    dialog.setAttribute('aria-labelledby', 'v144-dossier-title');
    dialog.innerHTML = `
      <article class="v144-dossier-panel">
        <button class="v144-dossier-close" type="button" aria-label="Fechar dossiê">×</button>
        <div class="v144-dossier-visual"><img class="v144-dossier-image" alt=""><span class="v144-dossier-stamp">Arquivo de campo · CHRONUS</span></div>
        <div class="v144-dossier-copy">
          <p class="v144-dossier-kicker">Observações de um Desperto</p>
          <h2 id="v144-dossier-title"></h2>
          <p class="v144-dossier-epithet"></p>
          <section><h3>O que são</h3><p data-dossier-what></p></section>
          <section><h3>O olhar de um Desperto</h3><p data-dossier-mage></p></section>
          <section><h3>Notas de cautela</h3><p data-dossier-caution></p></section>
          <p class="v144-dossier-disclaimer">Registro interpretativo. As observações refletem o conhecimento e os possíveis equívocos de quem escreveu este dossiê.</p>
          <div class="v144-dossier-actions">
            <a class="v144-dossier-npcs" href="#/npcs">Consultar NPCs desta natureza <span aria-hidden="true">→</span></a>
            <a class="v144-dossier-full" href="#/scenario" hidden>Abrir dossiê completo <span aria-hidden="true">↗</span></a>
          </div>
        </div>
      </article>`;
    home.appendChild(dialog);

    const closeButton = dialog.querySelector('.v144-dossier-close');
    const closeDialog = () => { if (dialog.open) dialog.close(); };
    closeButton.addEventListener('click', closeDialog);
    dialog.addEventListener('click', event => {
      if (event.target === dialog) closeDialog();
    });
    dialog.addEventListener('close', () => {
      // Não tente devolver o foco a um card que ficou numa página escondida.
      if (!home.classList.contains('is-active')) return;
      const lastCard = grid.querySelector('.v144-nature-card[data-nature="' + dialog.dataset.nature + '"]');
      lastCard?.focus();
    });

    // Um <dialog> nativo permanece na camada superior mesmo quando o roteador
    // oculta a Home. Feche-o em toda troca de rota para não bloquear a página
    // de destino (por exemplo, ao abrir os NPCs desta natureza).
    window.addEventListener('hashchange', closeDialog);

    grid.addEventListener('click', event => {
      const card = event.target.closest('.v144-nature-card[data-nature]');
      if (!card || !grid.contains(card)) return;
      const natureId = card.dataset.nature;
      const dossier = NATURE_DOSSIERS[natureId];
      if (!dossier) return;
      event.preventDefault();

      const image = card.querySelector('.v144-nature-art');
      const dialogImage = dialog.querySelector('.v144-dossier-image');
      dialogImage.src = image?.currentSrc || image?.src || '';
      dialogImage.alt = image?.alt || '';
      dialog.querySelector('#v144-dossier-title').textContent = dossier.title;
      dialog.querySelector('.v144-dossier-epithet').textContent = dossier.epithet;
      dialog.querySelector('[data-dossier-what]').textContent = dossier.what;
      dialog.querySelector('[data-dossier-mage]').textContent = dossier.mage;
      dialog.querySelector('[data-dossier-caution]').textContent = dossier.caution;
      dialog.querySelector('.v144-dossier-npcs').href = '#/npcs?nature=' + encodeURIComponent(natureId);
      const fullDossierLink = dialog.querySelector('.v144-dossier-full');
      if (card.dataset.scenarioEntry) {
        fullDossierLink.href = '#/scenario?entry=' + encodeURIComponent(card.dataset.scenarioEntry);
        fullDossierLink.hidden = false;
      } else {
        fullDossierLink.hidden = true;
      }
      dialog.dataset.nature = natureId;

      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
      closeButton.focus();
    });
  }

  function init() {
    const home = document.getElementById('view-home');
    if (!home) return false;
    ensureStylesheet();
    if (!rebuildHero(home)) return false;
    replaceLegacyHome(home);
    bindNatureDiscovery(home);
    bindNatureDossiers(home);
    home.classList.add('is-v132-editorial');
    document.documentElement.dataset.chronusHome = 'v1.3.2-art-preview';
    return true;
  }

  return { init };
})();
