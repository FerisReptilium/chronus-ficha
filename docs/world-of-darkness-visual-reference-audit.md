# Referência de engenharia reversa visual — World of Darkness About

Fonte pública analisada: https://www.paradoxinteractive.com/games/world-of-darkness/about

## Padrões observados
- Navegação global curta e persistente, com categorias editoriais claras.
- Hero editorial com mídia de destaque e chamada principal.
- Blocos de linhas/séries sobrenaturais apresentados em sequência, cada um com título, frase de posicionamento, descrição e CTA.
- Seção de descoberta interativa ("What are you?") que transforma taxonomia em entrada de navegação.
- Blocos de ferramenta de personagem e comunidade próximos ao final da página.
- Rodapé com canais e newsletter, reforçando continuidade fora do produto.

## Tradução para o CHRONUS
- Manter o hero e as cenas editoriais existentes; não substituir navegação, rotas ou identidade CHRONUS.
- Adicionar "Naturezas do Véu" como seção editorial própria na Home, com oito linhas reconhecidas e uma nona categoria aberta.
- Cada cartão recebe acento cromático, glifo vetorial tipográfico, índice, resumo curto e CTA para os dossiês de NPCs.
- Um painel interativo de afinidade permite escolher entre nove motivações; a seleção revela uma apresentação editorial acessível, destaca o cartão correspondente e oferece acesso aos dossiês.
- A descoberta não atribui regras, classe ou natureza definitiva ao usuário; é uma camada de navegação narrativa.
- Os cartões são navegação editorial, não filtros de dados; todos levam à rota já existente #/npcs.
- "Outras naturezas" permanece visível e extensível, sem limitar o catálogo aos oito arquétipos.
- Não utilizar logotipos, fotografias, textos, código ou elementos de marca da Paradox/World of Darkness. A composição, nomenclatura de interface, glifos e CSS são originais.

## Acessibilidade e desempenho
- CSS isolado em #view-home; a ficha digital não recebe estilos.
- Grid responsivo de 3 colunas, 2 colunas e 1 coluna.
- Foco visível herdado do foundation global.
- Hover discreto apenas como reforço visual; sem animação contínua.
- Respeito a prefers-reduced-motion.
- Sem dependências externas, novas chamadas de rede ou alterações no Supabase.

## Limites da análise
A análise foi feita sobre a estrutura pública e o conteúdo textual acessível da página. Não representa cópia de implementação interna nem acesso ao código-fonte privado da Paradox.
