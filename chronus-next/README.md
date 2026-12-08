# CHRONUS NEXT

Nova geração independente do portal CHRONUS. Esta aplicação vive em `chronus-next/` e não substitui nem modifica a aplicação atual na raiz do repositório.

## Princípios

- Construção paralela e incremental; a aplicação atual permanece intacta.
- React + TypeScript + Vite para uma SPA moderna e modular.
- Identidade visual editorial: Berlim, 1991–1992; arquivo sobrenatural, investigação urbana e dark academic.
- Supabase permanece como backend candidato, mas nenhuma tabela, política RLS, Edge Function ou dado de produção é alterado nesta fase.
- Cada dependência deve justificar sua presença por função, licença, compatibilidade, segurança e impacto no desempenho.
- Nenhuma migração para produção sem testes e aprovação explícita do Narrador.

## Estado atual

Esta primeira etapa documenta a arquitetura, os critérios de adoção tecnológica e os tokens visuais. A aplicação ainda não está conectada ao Supabase nem aos serviços de produção.

## Próximas etapas

1. Fechar inventário do legado e mapa de contratos de integração.
2. Construir o design system e os componentes-base.
3. Implementar a primeira experiência navegável em ambiente isolado.
4. Adicionar Storybook, Playwright e axe-core e criar testes de regressão.
5. Integrar Supabase em ambiente de teste, preservando o backend atual.
6. Validar desktop, tablet, mobile, acessibilidade e desempenho.
7. Só então avaliar uma migração gradual.
