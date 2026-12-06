# Base de conhecimento — Fase 8

Nova rota `#/conhecimento` ("Conhecimento" no menu, em // OPERAÇÃO):
notas/páginas tipo Notion dentro do sistema, com busca, pastas, tags,
ligação com cliente/projeto, templates e um índice do cérebro.

## Decisão dos sócios (a mais importante desta fase)

**O vault (Obsidian/Drive) continua sendo a fonte da verdade.**
Recomendação da auditoria de 06/12/2026 (seção 5, item 6) e decisão
registrada aqui: o cérebro já existe e funciona — migrar tudo criaria
duas fontes para manter (foi o que aconteceu com os preços, que
divergiram entre sistema e cérebro).

- **Vault:** onde o conhecimento nasce e é editado (Obsidian/Drive).
- **Sistema:** espelho/consulta do dia a dia — notas rápidas, briefings,
  atas de reunião e o índice do cérebro, sem sair do sistema.
- **Não migre o vault.** Se uma nota do vault precisar viver no sistema,
  copie o conteúdo para uma nota nova (e anote na nota de onde ela veio).

## O que tem

- **Notas:** título, conteúdo, pasta (Geral, Briefings, Reuniões,
  Clientes, Projetos, Vendas, Marketing, Financeiro, Operação), tags,
  cliente e projeto ligados (opcional), arquivar/desarquivar, excluir.
- **Busca:** por título, conteúdo ou tag, com filtro por pasta e opção
  de mostrar arquivadas.
- **Markdown simples no conteúdo:** `#` título, `##` seção, `###`
  subseção, `-` lista, `1.` lista numerada, `**negrito**`, `*itálico*`,
  `` `código` `` e `[texto](https://link)`. O resto é texto comum.
  Não há blocos, tabelas nem anexos — é um bloco de notas, não um
  editor Notion completo.
- **Templates** (botões no topo do editor, com os campos do cérebro):
  - **Briefing:** cliente, serviço, objetivo, público-alvo,
    referências, conteúdo/materiais do cliente, prazo.
  - **Reunião:** data, participantes, pauta, o que foi discutido,
    decisões, próximos passos (quem + até quando).
  - **Cliente:** empresa, contato, segmento, origem, serviços de
    interesse, o que já foi conversado, próximo passo.
  - **Projeto:** cliente, serviço, escopo (o que entra e o que não
    entra), prazo, valor e condição, checklist, links.
- **Cérebro (Obsidian/Drive):** índice das notas principais do vault
  (HOME, Mapa do Cérebro, Roadmap 90 dias, Decisões Pendentes, Tabela
  de Preços, Catálogo de Serviços) com link para abrir cada uma no
  Drive, mais o link da pasta do vault.

## Limites honestos (leia antes de reclamar que "não sincronizou")

- **O sistema NÃO lê o Drive ao vivo.** É um site estático: não há
  servidor para vigiar o vault e puxar as notas. A aba "Cérebro" é um
  índice com links — o conteúdo atualizado está no Drive, aberto pelo
  link. Se uma nota nova importante surgir no vault, alguém precisa
  acrescentar a linha no índice (`js/conhecimento.js`, lista `CEREBRO`).
- **Notas do sistema não vão para o vault sozinhas.** O que é criado
  em "Notas" vive no sistema (navegador + Supabase). Para virar
  conhecimento oficial, copie para o vault à mão.
- **Sem edição simultânea com aviso:** como o resto do sistema, duas
  pessoas editando a mesma nota ao mesmo tempo podem sobrescrever uma
  à outra (o tempo real atualiza a lista, não o editor aberto).
- **Sem anexos nem imagens nas notas.** Foto/arquivo continua no
  BATE PAPO (bucket `bate-papo`) ou no Drive, com o link colado na nota.

## Onde ficam os dados

Coleção `docs` da tabela genérica `registros` (uma linha por nota:
`colecao`, `chave`, `dados` JSONB) — o mesmo padrão das outras
coleções. O `js/sync.js` já sincroniza qualquer coleção de `App.db`,
então não foi criada tabela nova nem alterado o sync. Tempo real e
backup `.json` (Configurações) já cobrem a coleção automaticamente.

## Permissões

- CEO e gerente: tudo. Comercial, financeiro e operação: criam e
  editam notas. Agente (IA): só lê notas.
- A mesma tabela está em `js/cargos.js` e no banco
  (`supabase/fase8-conhecimento.sql`, função `public.pode()`).

## O que falta (depois do merge)

1. **Rodar `supabase/fase8-conhecimento.sql` no SQL Editor do
   Supabase** (pode rodar de novo, não apaga dados). Antes dele, só
   CEO e gerente sincronizam notas — os outros cargos veem erro de
   permissão ao salvar, porque o `pode()` antigo não conhece a
   coleção `docs`. Sem o banco on-line (só neste navegador), tudo
   funciona sem rodar nada.
2. Testar ao vivo: criar uma nota de cada template, buscar por tag,
   arquivar, abrir cada link do Cérebro no Drive e confirmar que a
   nota certa abre.

## Arquivos desta fase

- `js/conhecimento.js` (novo): rota, editor, markdown simples,
  templates e índice do cérebro.
- `js/core.js` (1 linha): coleção `docs: []` no estado inicial.
- `js/cargos.js`: `docs` nas permissões e `conhecimento: 'docs'` no menu.
- `index.html` (2 linhas): entrada "Conhecimento" no menu e o script.
- `styles.css`: estilos do corpo da nota (`.doc-corpo`) e da lista.
- `supabase/fase8-conhecimento.sql` (novo): só o `pode()` atualizado.
- `docs/conhecimento.md` (este arquivo).
