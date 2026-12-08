# Inventário inicial do legado

Base consultada: branch `main` do repositório `FerisReptilium/chronus-ficha`, arquivos `index.html` e `js/app.js`.

## Observações confirmadas

- A aplicação atual é uma SPA HTML com rotas hash e várias views no mesmo documento.
- CSS é carregado por folhas independentes e incrementais em `index.html`.
- Supabase JS v2 é carregado via CDN.
- PostHog é inicializado no HTML.
- `js/app.js` inicializa Supabase/Auth, roteador, módulos de conteúdo, ficha, rolagens e LIVE.
- Há carregamento dinâmico de extensões por versões e fallback progressivo.
- LIVE/Jitsi, motor de ficha, sincronização narrativa, áudio e dados são áreas de alto risco para qualquer migração.

## Riscos arquiteturais a mapear

- Múltiplas gerações de módulos e estilos coexistem.
- Há inicializadores globais e dependências de ordem de carregamento.
- Algumas funcionalidades são carregadas dinamicamente e possuem fallback.
- O HTML concentra estrutura de várias telas e modais.
- Os contratos reais de Supabase/RLS ainda precisam de inventário por fluxo antes de qualquer integração.

## Limites

Este documento é um inventário parcial, não uma auditoria completa. Ainda é necessário mapear todos os módulos, tabelas, políticas, funções, assets, rotas e fluxos de autenticação. Nenhum comportamento legado será removido com base apenas neste resumo.
