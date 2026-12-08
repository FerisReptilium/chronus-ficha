import { Archive, ArrowRight, BookOpen, Compass, Fingerprint, Shield } from "lucide-react";

const pillars = [
  {
    icon: Archive,
    index: "01",
    title: "Arquivo vivo",
    text: "Dossiês, evidências e registros de uma realidade que insiste em permanecer oculta.",
  },
  {
    icon: Compass,
    index: "02",
    title: "Territórios do Véu",
    text: "Mapas, ecologias sobrenaturais e lugares onde as regras do mundo se desfazem.",
  },
  {
    icon: BookOpen,
    index: "03",
    title: "Crônica investigativa",
    text: "Uma narrativa compartilhada, construída por pistas, decisões e consequências.",
  },
];

export default function App() {
  return (
    <main className="chronus-shell">
      <header className="topbar">
        <a className="wordmark" href="#top" aria-label="Chronus Next início">
          <span className="wordmark-mark">✳</span>
          <span><strong>CHRONUS</strong><small>ARQUIVO SOBRENATURAL · NEXT</small></span>
        </a>
        <div className="topbar-meta"><span>BERLIM</span><span>52°31′N 13°24′E</span><span>1991—1992</span></div>
        <span className="status"><i /> SISTEMA EM CONSTRUÇÃO</span>
      </header>

      <section className="hero" id="top">
        <div className="hero-image" aria-hidden="true" />
        <div className="hero-content">
          <p className="eyebrow"><span>SONDERAKTE</span> / REGISTRO 001 / CLASSIFICAÇÃO RESTRITA</p>
          <h1>O mundo não mudou.<br /><em>Você começou a enxergá-lo.</em></h1>
          <p className="hero-copy">Um arquivo para aquilo que não deveria existir. Uma crônica sobre os sinais deixados por trás da realidade cotidiana.</p>
          <a className="hero-link" href="#manifesto">EXAMINAR O ARQUIVO <ArrowRight size={16} /></a>
        </div>
        <div className="hero-stamp">GEHEIM<br />CHRONUS<br />1992</div>
        <div className="hero-index">FIG. 01 — BERLIN / MITTE / WINTER</div>
      </section>

      <section className="manifesto" id="manifesto">
        <div className="section-label"><span>NOTA EDITORIAL</span><span>01 — 03</span></div>
        <div className="manifesto-grid">
          <div><p className="eyebrow">A REALIDADE É UM DOCUMENTO INCOMPLETO</p><h2>Há mais de uma<br /><em>versão dos fatos.</em></h2></div>
          <div className="manifesto-text"><p>Relatórios desaparecem. Testemunhas mudam suas versões. Lugares surgem em mapas antigos e somem dos atuais. O CHRONUS reúne fragmentos de uma ecologia sobrenatural que atravessa a cidade, a memória e a própria matéria.</p><p>Esta é a fundação de uma nova geração do portal: construída para crescer sem perder o que já mantém a crônica viva.</p></div>
        </div>
      </section>

      <section className="pillars">
        <div className="section-label"><span>ÍNDICE DO ARQUIVO</span><span>03 REGISTROS</span></div>
        <div className="pillar-grid">
          {pillars.map(({ icon: Icon, index, title, text }) => (
            <article className="pillar" key={index}>
              <div className="pillar-top"><Icon size={21} strokeWidth={1.4} /><span>{index}</span></div>
              <h3>{title}</h3><p>{text}</p>
              <span className="pillar-rule" />
            </article>
          ))}
        </div>
      </section>

      <footer className="footer">
        <div className="footer-mark"><Fingerprint size={18} /> CHRONUS / NEXT</div>
        <p>UMA NOVA ESTRUTURA. A MESMA CRÔNICA.</p>
        <span><Shield size={14} /> AMBIENTE ISOLADO · NÃO CONECTADO À PRODUÇÃO</span>
      </footer>
    </main>
  );
}
