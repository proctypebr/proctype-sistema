# BATE PAPO — Fase 2.3 (antes "Sala de Debate") + Fase 4

Renomeado a pedido do Yerardo em 06/12/2026: "Sala de Debate" virou
**BATE PAPO** em todo lugar visível — menu (`index.html`, 1 linha:
`Sala de debate` → `BATE PAPO`), título da tela (`js/sala.js`,
`A.header('// bate-papo ao vivo — como o WhatsApp', 'BATE PAPO')`)
e estes docs. O nome antigo só aparece em comentários de código
e no histórico do Git, para não perder o fio.

## Como ficou (estilo WhatsApp)

- **Coluna esquerda:** lista de chats. Cada tópico aberto é um chat,
  com título, última mensagem e hora. O "Chat de trabalho — Caju"
  fica fixo no topo. Conversa direta tem 👤, chat do Caju tem 💬,
  chat com agente tem 🤖, grupo tem 👥, fixado tem 📌, silenciado
  tem 🔇.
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

- **"+ Chat com pessoa ou agente":** primeiro pergunta o tipo —
  👤 Pessoa, 🤖 Agente de IA ou 👥 Grupo — e depois com quem.
  Pessoa = membro do time (tema `direto`); agente = Diretor,
  López, Claudio, Geraldo, Bia, Harve, Luci ou Caju (tema
  `agente`); grupo = 2 ou mais pessoas e/ou agentes (tema
  `grupo`), com nome livre e participantes na descrição.
  O título sugere "Chat com \<nome\>" e pode ser editado antes
  de criar. Nunca duplica: se já houver um chat aberto com essa
  pessoa/agente, ele é aberto.
- Conversa direta, com agente e em grupo **não têm botão Decidir**
  (não são decisões), só Arquivar. Chats de decisão continuam com
  Decidir/Arquivar, só para CEO/gerente.
- **Atenção — rode a Fase 4:** o RLS da Fase 3 só deixa CEO/gerente
  criar tópicos e qualquer membro criar conversa direta. Sem rodar
  `supabase/fase4-batepapo.sql` no Supabase, um membro que não seja
  CEO/gerente recebe "sem permissão" ao criar chat com agente ou
  grupo, e apagar/editar/fixar também dão "sem permissão". Com a
  Fase 4, qualquer membro cria direta, agente e grupo; chats de
  decisão continuam só CEO/gerente.
- **Limite honesto — agentes de IA não respondem sozinhos.** O tema
  `agente` só organiza o chat. O agente só responde quando a sessão
  dele no Claude Code estiver vigiando o Bate Papo, ou quando for
  chamado com @menção. Nada aqui liga resposta automática.

## Fase 4 — o que mudou e o que é o quê

| Recurso | Estado | Como funciona / limite |
|---|---|---|
| Apagar chat | Funciona (após Fase 4 SQL) | Quem criou ou CEO/gerente. Botão "🗑️ Apagar chat" com confirmação. Apaga o chat e todas as mensagens (cascade). Não tem volta. |
| Editar título e descrição | Funciona (após Fase 4 SQL) | Quem criou ou CEO/gerente. Botão "✏️ Editar". Título 3–160, descrição opcional até 300. O banco trava status e decisão na edição — editar nunca decide nem arquiva. |
| Fixar chat 📌 | Funciona (após Fase 4 SQL) | Quem criou ou CEO/gerente. Botão "📌 Fixar/Desafixar". Fixado fica no topo da lista **para todo mundo** (coluna `fixado` no banco), antes do chat do Caju. |
| Chat com pessoa / agente / grupo | Funciona (após Fase 4 SQL) | Ver acima. Grupo: tema `grupo`, 2+ participantes. |
| Pesquisar mensagem 🔍 | Funciona (só na tela) | Caixa de pesquisa acima das mensagens; filtra o texto e o autor das últimas 100 mensagens carregadas. Não pesquisa o histórico inteiro no banco. |
| Responder mensagem ↩️ | Funciona (após Fase 4 SQL) | Cita a original acima da nova (coluna `responde_a`). Se a original não estiver nas últimas 100 carregadas, aparece "mensagem original". |
| Reagir com emoji | Funciona (após Fase 4 SQL) | 👍 ❤️ 😂 🎉 👏 😮. Clicar adiciona, clicar de novo tira. Tabela própria (`sala_reacoes`) — as mensagens continuam imutáveis. |
| Foto e arquivo 📎 | Parcial — falta o bucket | O código envia para o bucket `bate-papo` do Supabase Storage e guarda o link em `anexo_url`. **Hoje não existe nenhum bucket no projeto** (verificado em 06/12/2026: lista de buckets vazia). Sem criar o bucket público `bate-papo` no Dashboard > Storage e rodar a seção 9 do `fase4-batepapo.sql`, o envio falha e o Bate Papo avisa "Upload ainda não configurado" — o chat não quebra. |
| Áudio 🎤 | Parcial — falta o bucket | Grava com o microfone (MediaRecorder, precisa permitir o microfone no navegador). Tenta enviar como o arquivo acima. **Sem o bucket**, o áudio não é enviado: toca só na hora, no próprio navegador, e o Bate Papo avisa isso. Ninguém mais ouve. |
| Online e digitando 🟢 | Funciona (aproximado) | Presence do Realtime: mostra quem está com o Bate Papo aberto neste chat e "X digitando…". Só vale enquanto a pessoa está com a página aberta — não é "online" do celular nem do sistema. |
| Lido / visto ✓✓ | Funciona (básico) | ✓ = enviada; ✓✓ = alguém além de mim abriu o chat e leu até essa mensagem (tabela `sala_leituras`). Só conta quem abriu o chat — não é confirmação de leitura no celular. |
| Silenciar 🔇 | Funciona (após Fase 4 SQL) | Só para mim (tabela `sala_silenciados`): o chat aparece com 🔇 na minha lista. Para os outros, nada muda. Não desliga notificação do navegador — o sistema não tem notificação push. |
| Arquivar | Funciona (após Fase 4 SQL) | Quem criou ou CEO/gerente. Arquivado some da lista principal; "Ver arquivados" mostra ele, e "↩️ Reabrir chat" volta. Decidir continua só CEO/gerente. |
| Encaminhar ↪️ | Funciona | Escolhe outro chat aberto e copia o texto com "↪️ Encaminhada de \<autor\>:". Limitado a 400 caracteres (o texto é cortado se passar). O anexo não vai junto — só o texto. |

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
