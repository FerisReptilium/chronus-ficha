# Arquitetura-alvo — CHRONUS NEXT

## Decisão inicial

Adotar **Vite + React + TypeScript** como núcleo da nova aplicação. O legado atual é uma SPA HTML/CSS/JavaScript com inicialização global e módulos incrementais; a nova aplicação será construída em pasta isolada, sem tentar converter o legado em bloco.

Astro fica reservado para uma eventual camada editorial pública ou documentação com conteúdo majoritariamente estático. Não será introduzido junto com React na primeira entrega para evitar dois runtimes e complexidade desnecessária.

## Camadas

- **Apresentação:** React, componentes acessíveis e CSS design tokens.
- **Sistema visual:** componentes próprios; shadcn/ui e Radix UI serão avaliados para acelerar componentes sem abrir mão da identidade.
- **Navegação:** rotas tipadas e carregamento por página, a definir antes de implementar as áreas autenticadas.
- **Estado remoto:** TanStack Query somente quando os fluxos reais de cache, invalidação e sincronização estiverem mapeados.
- **Backend:** Supabase existente, acessado por adaptadores tipados. Nenhum segredo privilegiado no cliente.
- **Observabilidade:** PostHog com consentimento e configuração própria de ambiente; sem copiar chaves de produção para previews.
- **Qualidade:** Playwright para E2E e screenshots; axe-core para acessibilidade; Storybook para documentação e validação isolada de componentes.
- **Deploy:** preview separado. A configuração atual da Vercel não será alterada nesta etapa.

## Política de integração

1. Não compartilhar estado global ou módulos JS do legado.
2. Reutilizar contratos de dados apenas depois de documentar tabelas, permissões e fluxos.
3. Criar ambiente Supabase de teste ou fixtures; não executar migrações destrutivas no projeto existente.
4. Isolar variáveis por ambiente e nunca versionar credenciais.
5. Toda mudança de integração precisa de teste de regressão e plano de rollback.

## Estratégia de adoção visual

- **Lucide:** ícones funcionais consistentes.
- **Motion:** microinterações e transições comuns.
- **GSAP:** apenas sequências narrativas complexas que justifiquem timelines.
- **Lenis:** adiado até medir necessidade; rolagem nativa é o padrão.
- **React Three Fiber:** adiado para uma experiência 3D específica, com fallback e orçamento de desempenho.
- **Magic UI:** inspiração e componentes pontuais após auditoria de licença, dependências e acessibilidade.
- **shadcn/ui + Radix:** selecionar componentes individualmente, não importar um tema genérico.

## Não objetivos desta fase

- Não migrar fichas, autenticação, LIVE/Jitsi, música, rolagens ou painel do Narrador.
- Não alterar Supabase, RLS, Edge Functions ou dados.
- Não trocar domínio nem produção.
- Não importar assets ou gerar imagens automaticamente.
