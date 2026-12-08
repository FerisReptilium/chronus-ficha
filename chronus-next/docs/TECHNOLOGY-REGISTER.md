# Registro de tecnologias — CHRONUS NEXT

Status: proposta controlada. Nenhuma biblioteca abaixo deve ser considerada integrada até existir dependência, uso no código e validação registrada.

| Tecnologia | Decisão | Responsabilidade | Critério antes de adotar |
|---|---|---|---|
| Vite | Adotar | Dev server e build | Build reproduzível e preview isolado |
| React | Adotar | UI por componentes | Testes de navegação e renderização |
| TypeScript | Adotar | Contratos e segurança de tipos | Typecheck sem erros |
| Lucide | Adotar | Ícones funcionais | Ícones consistentes e bundle controlado |
| shadcn/ui | Avaliar por componente | Base customizável de UI | Licença, acessibilidade e identidade visual |
| Radix UI | Avaliar por componente | Primitivos acessíveis | Usar apenas onde resolver interação complexa |
| Motion | Preferencial para microinterações | Transições de UI | Respeitar prefers-reduced-motion e medir bundle |
| GSAP | Opcional | Timelines cinematográficas | Somente quando CSS/Motion não forem suficientes; revisar licença e plugins |
| Magic UI | Avaliar seletivamente | Efeitos e padrões visuais | Auditoria de licença, código e dependências por componente |
| Astro | Futuro opcional | Conteúdo editorial estático | Introduzir apenas se houver necessidade clara de separar conteúdo |
| Storybook | Planejado | Catálogo de componentes | Configurar após primeiros componentes |
| Playwright | Planejado | E2E, screenshots e regressão | Cobrir fluxos críticos antes de integrar backend |
| axe-core | Planejado | Auditoria automatizada de acessibilidade | Executar em páginas e componentes principais |
| TanStack Query | Condicional | Cache e sincronização remota | Adotar após mapear chamadas, invalidação e realtime |
| Lenis | Adiado | Scroll suave | Só com ganho perceptível e sem prejudicar acessibilidade |
| React Three Fiber | Adiado | Cenas 3D | Só com caso de uso e fallback 2D/SVG |
| Supabase JS | Planejado | Auth, dados e realtime | Adaptadores tipados e ambiente de teste |
| PostHog | Planejado | Métricas de produto | Revisar privacidade, consentimento e configuração por ambiente |
| Figma | Ferramenta de design | Design system e protótipos | Fonte de tokens e componentes documentados |
| GitHub | Infraestrutura | Branches, PRs e histórico | Revisão por PR; sem commits na branch principal |
| Vercel | Infraestrutura | Preview e deploy | Projeto/Root Directory isolado; produção intocada |
| Notion | Opcional | Base de conhecimento | Usar se reduzir duplicação documental |
| RunComfy / HeyGen | Opcional | Produção de mídia | Somente sob demanda; não são dependências do frontend |

## Regras para cada dependência real

Registrar:
- pacote e versão exata;
- licença e URL oficial;
- motivo de adoção e componente que utiliza;
- dependências transitivas relevantes;
- impacto estimado no bundle;
- riscos de segurança e manutenção;
- alternativa e procedimento de remoção.

## Fontes oficiais iniciais

- Vite: https://vite.dev/guide/
- Astro: https://docs.astro.build/
- shadcn/ui: https://ui.shadcn.com/docs
- Radix: https://www.radix-ui.com/primitives
- Storybook: https://storybook.js.org/docs/
- Playwright: https://playwright.dev/docs/intro
- axe-core: https://github.com/dequelabs/axe-core
- TanStack Query: https://tanstack.com/query/latest
- Supabase: https://supabase.com/docs
- Vercel: https://vercel.com/docs
- PostHog: https://posthog.com/docs
