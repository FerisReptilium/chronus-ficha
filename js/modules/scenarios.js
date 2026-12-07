/**
 * CHRONUS — Dossiês de cenários
 * Conteúdo editorial local; NPCs permanecem no cadastro central e são
 * consultados pelo filtro de natureza já existente.
 */
window.ChronusScenarios = (function() {
  'use strict';

  const ENTRIES = Object.freeze({
    beast: {
      title: 'Beast: The Primordial',
      subtitle: 'Crônicas das Trevas · Horror primordial',
      nature: 'beast',
      eyebrow: 'O medo que veio antes das palavras',
      lead: 'Há horrores que não nasceram de uma maldição ou de um acidente. Eles parecem pertencer à própria estrutura do medo humano: antigos, recorrentes e difíceis de nomear.',
      sections: [
        ['O conceito', 'Este arquivo apresenta um cenário de horror sobre criaturas ligadas a medos ancestrais e à presença do monstruoso no cotidiano.'],
        ['Temas', 'Instinto, fome, identidade, legado e a relação entre o medo que perseguimos e aquele que carregamos.'],
        ['Arquivo de campo', 'Use o cadastro de natureza Primordial para reunir NPCs, criaturas e figuras associadas a esta crônica.']
      ],
      npcLabel: 'Consultar seres Primordiais'
    },
    angels: {
      title: 'Anjos: A Divina Comédia de Trevas',
      subtitle: 'Daemon · Arquivo dos Anjos',
      nature: 'angel',
      eyebrow: 'A luz também projeta sombras',
      lead: 'O imaginário angelical é tratado aqui pelo prisma do horror: presenças transcendentes, ordens incompreensíveis e o peso de uma missão que pode ultrapassar qualquer ideia humana de salvação.',
      sections: [
        ['O conceito', 'Um arquivo de referência para anjos, mensageiros e entidades associadas à dimensão divina e ao seu lado terrível.'],
        ['Temas', 'Fé, queda, obediência, livre-arbítrio, revelação e o custo de encarar aquilo que se apresenta como sagrado.'],
        ['Arquivo de campo', 'Os registros de natureza Anjo ficam vinculados ao dossiê por meio do cadastro central de NPCs.']
      ],
      npcLabel: 'Consultar Anjos'
    },
    wraith: {
      title: 'Aparição: O Limbo',
      subtitle: 'Mundo dos mortos · Dossiê das Aparições',
      nature: 'wraith',
      eyebrow: 'Nem toda morte encerra uma história',
      lead: 'Entre a vida que terminou e o destino que não se cumpriu, existem consciências presas a lembranças, vínculos e assuntos inacabados.',
      sections: [
        ['O conceito', 'Este dossiê organiza o imaginário das aparições e do limbo como território de memória, perda e permanência.'],
        ['Temas', 'Luto, identidade, obsessão, lembranças, relações interrompidas e a dificuldade de abandonar o mundo dos vivos.'],
        ['Arquivo de campo', 'Aparições cadastradas no CHRONUS podem ser consultadas diretamente pela natureza correspondente.']
      ],
      npcLabel: 'Consultar Aparições'
    },
    risen: {
      title: 'Ressurgidos',
      subtitle: 'Crônicas das Trevas · Retorno e memória',
      nature: 'risen',
      eyebrow: 'O que retorna nunca volta igual',
      lead: 'Nem todo retorno é uma segunda vida. Alguns seres regressam transformados por uma ausência, por uma força que os trouxe de volta ou por um vínculo que se recusou a terminar.',
      sections: [
        ['O conceito', 'Este arquivo reúne existências que retornaram após uma ruptura com a vida, a morte ou a própria realidade, sem pressupor que pertençam à mesma linhagem das múmias.'],
        ['Temas', 'Retorno, memória, identidade, transformação, vínculos e o preço de continuar existindo.'],
        ['Arquivo de campo', 'Os Ressurgidos têm um dossiê próprio e não são classificados automaticamente como Múmias.']
      ],
      npcLabel: 'Consultar Ressurgidos'
    },
    mummy: {
      title: 'Múmia: RPG de Crônicas das Trevas',
      subtitle: 'Crônicas das Trevas · Os que retornam',
      nature: 'mummy',
      eyebrow: 'A eternidade cobra seu preço',
      lead: 'O retorno não é o mesmo que recomeçar. A memória, os juramentos e os propósitos antigos atravessam o tempo junto daqueles que voltam.',
      sections: [
        ['O conceito', 'Um arquivo para os retornados, suas origens, obrigações e a relação entre uma existência extraordinária e o mundo que continuou sem eles.'],
        ['Temas', 'Memória, identidade, destino, servidão, poder e o conflito entre passado e presente.'],
        ['Arquivo de campo', 'Os NPCs de natureza Múmia permanecem reunidos no cadastro central e podem ser acessados por este dossiê.']
      ],
      npcLabel: 'Consultar Múmias'
    }
  });

  function currentEntry() {
    const query = window.location.hash.includes('?') ? window.location.hash.split('?')[1] : '';
    const key = new URLSearchParams(query).get('entry');
    return Object.prototype.hasOwnProperty.call(ENTRIES, key) ? ENTRIES[key] : ENTRIES.beast;
  }

  function node(tag, className, text) {
    const element = document.createElement(tag);
    if (className) element.className = className;
    if (text) element.textContent = text;
    return element;
  }

  function load() {
    const container = document.getElementById('scenario-dossier-container');
    const title = document.getElementById('scenario-title');
    const subtitle = document.getElementById('scenario-subtitle');
    if (!container || !title || !subtitle) return;

    const entry = currentEntry();
    title.textContent = entry.title;
    subtitle.textContent = entry.subtitle;
    container.replaceChildren();

    const dossier = node('article', 'scenario-dossier-v1');
    const masthead = node('header', 'scenario-dossier-masthead');
    masthead.append(node('span', 'scenario-dossier-eyebrow', entry.eyebrow));
    masthead.append(node('h3', '', entry.title));
    masthead.append(node('p', '', entry.lead));
    dossier.append(masthead);

    const grid = node('div', 'scenario-dossier-sections');
    entry.sections.forEach(([heading, body]) => {
      const section = node('section', 'scenario-dossier-section');
      section.append(node('h4', '', heading), node('p', '', body));
      grid.append(section);
    });
    dossier.append(grid);

    const npcPanel = node('section', 'scenario-npc-panel');
    npcPanel.append(node('span', 'scenario-dossier-eyebrow', 'Personagens associados'));
    npcPanel.append(node('h3', '', 'Arquivo de NPCs'));
    npcPanel.append(node('p', '', 'Os NPCs são cadastrados uma única vez no dossiê geral. Este acesso aplica o filtro da natureza correspondente, sem duplicar nem misturar fichas.'));
    const npcLink = node('a', 'scenario-npc-link', entry.npcLabel + ' →');
    npcLink.href = '#/npcs?nature=' + encodeURIComponent(entry.nature);
    npcPanel.append(npcLink);
    dossier.append(npcPanel);

    const back = node('a', 'scenario-back-link', '← Voltar ao Início');
    back.href = '#/home';
    container.append(dossier, back);
  }

  return { load };
})();
