# BATE PAPO — Fase 2.3 (antes "Sala de Debate")

Renomeado a pedido do Yerardo em 06/12/2026: "Sala de Debate" virou
**BATE PAPO** em todo lugar visível — menu (`index.html`, 1 linha:
`Sala de debate` → `BATE PAPO`), título da tela (`js/sala.js`,
`A.header('// bate-papo ao vivo — como o WhatsApp', 'BATE PAPO')`)
e estes docs. O nome antigo só aparece em comentários de código
e no histórico do Git, para não perder o fio.

## Como ficou (estilo WhatsApp)

- **Coluna esquerda:** lista de chats. Cada tópico aberto é um chat,
  com título, última mensagem e hora. O "Chat de trabalho — Caju"
  fica fixo no topo. Conversa direta tem 👤, chat do Caju tem 💬.
- **Coluna direita:** a conversa do chat selecionado. Balões:
  minhas mensagens à direita (roxo), dos outros à esquerda
  (cinzento), com autor e hora. Caixa de envio embaixo.
- **Enter envia**, Shift+Enter quebra a linha.
- **Trocar de chat não recarrega a página:** só troca a conversa.
- **Ao vivo sempre ligado:** sem botão "Atualizar" e sem interruptor
  "Ao vivo". O Realtime do Supabase (`postgres_changes` em
  `sala_mensagens`) desenha a mensagem nova no lugar e rola para
  baixo sozinho. O código nunca chama `A.refresh()` ao receber
  mensagem — era isso que fazia a tela "reiniciar".
- No celular, as colunas empilham (lista em cima, conversa embaixo).

## Chats entre pessoas (não só decisão)

- **"+ Chat com pessoa":** abre uma conversa direta (tema `direto`)
  com um membro do time — Yerardo, Natan, equipa — ou com um agente
  (Lopez, Geraldo, Claudio, Bia, Harve, Luci). Nunca duplica: se já
  houver uma conversa aberta com essa pessoa, ela é aberta.
- Conversa direta **não tem botão Decidir** (não é uma decisão),
  só Arquivar. Chats de decisão continuam com Decidir/Arquivar,
  só para CEO/gerente.
- **Atenção — rode a Fase 3:** o RLS da Fase 2 só deixa CEO/gerente
  criar tópicos. Sem rodar `supabase/fase3-batepapo.sql` no Supabase,
  um membro que não seja CEO/gerente recebe "sem permissão" ao criar
  uma conversa direta. Com a Fase 3, qualquer membro cria conversa
  direta; chats de decisão continuam só CEO/gerente.

## Marcar reunião (em cada chat)

- Botão **"📅 Marcar reunião"** no topo de cada chat aberto.
- Abre o modal de compromisso que já existe (`App.eventoModal`,
  `js/agenda.js`), já com título `Reunião — <chat>` e, nas
  observações, os participantes do chat (quem já escreveu + quem
  criou o chat) e o assunto = título do chat. Você completa
  data/hora e salva.
- Ao salvar, o compromisso entra em `db.eventos` (Agenda do sistema,
  local no navegador) e aparece no calendário e em "Próximos 7 dias".
  **Sem tabela nova, sem tocar na Agenda.**
- A reunião **não** vira mensagem no chat sozinha. Se quiser avisar
  no chat, escreva uma mensagem depois de salvar.

## Regras que não mudam

- Mensagem ≤400 caracteres, 1 ideia por mensagem, últimas 100.
- Mensagens imutáveis; só Yerardo/Natan decidem (botão Decidir, CEO).
- Menções `@caju` / `@diretor` / `@todos` com destaque visual.
- Agente local (`@terminal`) continua funcionando em qualquer chat,
  porque ele lê `sala_mensagens`.

## Sincronização com o Google Calendar

Ver `docs/google-agenda-sync.md`. Resumo honesto: **ainda não ligada**.
O Google Calendar não está conectado neste Muse (verificado em
06/12/2026: `not_connected`), e a Agenda do sistema é local
(navegador), por isso a sincronização nos dois sentidos precisa da
ponte documentada lá — fora do repo, com a conexão do Yerardo.
