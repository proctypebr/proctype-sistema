# BATE PAPO — Fase 2.3 (antes "Sala de Debate") + Fase 4 + Fase 5

Renomeado a pedido do Yerardo em 06/12/2026: "Sala de Debate" virou
**BATE PAPO** em todo lugar visível — menu (`index.html`, 1 linha:
`Sala de debate` → `BATE PAPO`), título da tela (`js/sala.js`,
`A.header('// bate-papo ao vivo — como o WhatsApp', 'BATE PAPO')`)
e estes docs. O nome antigo só aparece em comentários de código
e no histórico do Git, para não perder o fio.

## Como ficou (estilo WhatsApp)

- **Coluna esquerda:** lista de chats. Cada tópico aberto é um chat,
  com título, última mensagem e hora. O "Chat de trabalho — Caju"
  fica fixo no topo. Conversa direta tem ☺, chat do Caju tem ◧,
  chat com agente tem ⚙, grupo tem ☷, reunião tem ▦, fixado tem ⚑,
  silenciado tem ⊘. Ícones: só glifos de texto no estilo do menu do
  sistema (◧ ▥ ☺ ∑ ✎ ☰ ✍ ✔ ▤ ⚙ ☐ ▦ $ ☷ ⚑) — nada de emoji como
  ícone. Emoji só aparece no texto que o usuário digita e nas
  reações, que são conteúdo.
- **Coluna direita:** a conversa do chat selecionado. Balões:
  minhas mensagens à direita (roxo), dos outros à esquerda
  (cor escura do sistema, `--ink2`), com autor e hora. Caixa de
  envio embaixo. **Tocar/clicar numa bolha seleciona-a** (borda
  lima) e só aí aparecem Responder, Encaminhar e os emojis de
  reação, com alvo de toque confortável (mín. 36 px). Tocar noutro
  lugar esconde. Os botões do topo do chat usam o mesmo `.btn` do
  sistema, agrupados numa barra só.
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
  ☺ Pessoa, ⚙ Agente de IA, ☷ Grupo ou ▦ Reunião — e depois com
  quem. Pessoa = membro do time (tema `direto`); agente = Diretor,
  López, Claudio, Geraldo, Bia, Harve, Luci ou Caju (tema
  `agente`); grupo = 2 ou mais pessoas e/ou agentes (tema
  `grupo`), com nome livre e participantes na descrição; reunião =
  chat com título, data e pauta (tema `reuniao`), ver Fase 5.
  O título sugere "Chat com \<nome\>" e pode ser editado antes
  de criar. Nunca duplica: se já houver um chat aberto com essa
  pessoa/agente, ele é aberto.
- Conversa direta, com agente e em grupo **não têm botão Decidir**
  (na Fase 5, Decidir só existe em chats de reunião), só Arquivar.
  Chats de decisão antigos (tópicos criados como "Novo chat")
  também não mostram mais o Decidir — para decidir alguma coisa,
  crie um chat de reunião.
- **Atenção — rode a Fase 5:** o RLS da Fase 4 só deixa qualquer
  membro criar direta, agente e grupo. Sem rodar
  `supabase/fase5-batepapo.sql` no Supabase, criar reunião, registar
  decisão e /CLEAR dão "sem permissão". Com a Fase 5, qualquer
  membro cria direta, agente, grupo e reunião; chats de decisão
  continuam só CEO/gerente.
- **Limite honesto — agentes de IA não respondem sozinhos.** O tema
  `agente` só organiza o chat. O agente só responde quando a sessão
  dele no Claude Code estiver vigiando o Bate Papo, ou quando for
  chamado com @menção. Nada aqui liga resposta automática.

## Fase 4 — o que mudou e o que é o quê

| Recurso | Estado | Como funciona / limite |
|---|---|---|
| Apagar chat | Funciona (após Fase 4 SQL) | Quem criou ou CEO/gerente. Botão "🗑️ Apagar chat" com confirmação. Apaga o chat e todas as mensagens (cascade). Não tem volta. |
| Editar título e descrição | Funciona (após Fase 4 SQL) | Quem criou ou CEO/gerente. Botão "✏️ Editar". Título 3–160, descrição opcional até 300. O banco trava status e decisão na edição — editar nunca decide nem arquiva. |
| Fixar chat ⚑ | Funciona (após Fase 4 SQL) | Quem criou ou CEO/gerente. Botão "⚑ Fixar/Desafixar". Fixado fica no topo da lista **para todo mundo** (coluna `fixado` no banco), antes do chat do Caju. |
| Chat com pessoa / agente / grupo | Funciona (após Fase 4 SQL) | Ver acima. Grupo: tema `grupo`, 2+ participantes. |
| Pesquisar mensagem 🔍 | Funciona (só na tela) | Caixa de pesquisa acima das mensagens; filtra o texto e o autor das últimas 100 mensagens carregadas. Não pesquisa o histórico inteiro no banco. |
| Responder mensagem ↩️ | Funciona (após Fase 4 SQL) | Cita a original acima da nova (coluna `responde_a`). Se a original não estiver nas últimas 100 carregadas, aparece "mensagem original". |
| Reagir com emoji | Funciona (após Fase 4 SQL) | 👍 ❤️ 😂 🎉 👏 😮. Clicar adiciona, clicar de novo tira. Tabela própria (`sala_reacoes`) — as mensagens continuam imutáveis. |
| Foto e arquivo 📎 | Parcial — falta o bucket | O código envia para o bucket `bate-papo` do Supabase Storage e guarda o link em `anexo_url`. **Hoje não existe nenhum bucket no projeto** (verificado em 06/12/2026: lista de buckets vazia). Sem criar o bucket público `bate-papo` no Dashboard > Storage e rodar a seção 9 do `fase4-batepapo.sql`, o envio falha e o Bate Papo avisa "Upload ainda não configurado" — o chat não quebra. |
| Áudio 🎤 | Parcial — falta o bucket | Grava com o microfone (MediaRecorder, precisa permitir o microfone no navegador). Tenta enviar como o arquivo acima. **Sem o bucket**, o áudio não é enviado: toca só na hora, no próprio navegador, e o Bate Papo avisa isso. Ninguém mais ouve. |
| Online e digitando 🟢 | Funciona (aproximado) | Presence do Realtime: mostra quem está com o Bate Papo aberto neste chat e "X digitando…". Só vale enquanto a pessoa está com a página aberta — não é "online" do celular nem do sistema. |
| Lido / visto ✓✓ | Funciona (básico) | ✓ = enviada; ✓✓ = alguém além de mim abriu o chat e leu até essa mensagem (tabela `sala_leituras`). Só conta quem abriu o chat — não é confirmação de leitura no celular. |
| Silenciar ⊘ | Funciona (após Fase 4 SQL) | Só para mim (tabela `sala_silenciados`): o chat aparece com ⊘ na minha lista. Para os outros, nada muda. Não desliga notificação do navegador — o sistema não tem notificação push. |
| Arquivar | Funciona (após Fase 4 SQL) | Quem criou ou CEO/gerente. Arquivado some da lista principal; "Ver arquivados" mostra ele, e "↩️ Reabrir chat" volta. Decidir continua só CEO/gerente. |
| Encaminhar ↪️ | Funciona | Escolhe outro chat aberto e copia o texto com "↪️ Encaminhada de \<autor\>:". Limitado a 400 caracteres (o texto é cortado se passar). O anexo não vai junto — só o texto. |

## Marcar reunião (em cada chat)

- Botão **"▦ Marcar reunião"** no topo de cada chat aberto.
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
- Mensagens imutáveis; só Yerardo/Natan decidem, e só em chats de
  reunião (botão Decidir, CEO — ver Fase 5).
- Menções `@caju` / `@diretor` / `@todos` com destaque visual.
- Agente local (`@terminal`) continua funcionando em qualquer chat,
  porque ele lê `sala_mensagens`.

## Fase 5 — estética, REUNIÃO, comandos e voz automática

### Estética e ícones (sem emoji)

- Os botões e as bolhas usam as cores e os componentes do sistema
  (`--purple`, `--ink2`, `--graphite`, `--lime`, `.btn`, `.btn.sm`,
  `.btn.danger`, `--r`). Nada de paleta nova.
- **Ícones: só glifos de texto no estilo do menu** (`index.html`,
  `<span class="ic">`): ◧ ▥ ☺ ∑ ✎ ☰ ✍ ✔ ▤ ⚙ ☐ ▦ $ ☷ ⚑.
  O menu do BATE PAPO também mudou: era 💬 "Sala de debate", agora
  é ◫ "BATE PAPO" (esta mudança torna o PR #3 desnecessário — ele
  só mudava o texto do menu). O ícone de Contratos (✍) já era um
  glifo de texto do sistema e não mudou. Emoji só aparece no texto
  que o usuário digita e nas reações (👍❤️😂🎉👏😮), que são
  conteúdo, não ícone.
- **Ações da bolha:** Responder, Encaminhar e reagir NÃO ficam
  sempre visíveis nem minúsculas. Tocar/clicar numa bolha
  seleciona-a (borda lima) e mostra as ações, com botões de mín.
  36 px. Tocar de novo ou tocar fora esconde.
- **Botões do topo do chat:** agrupados numa barra só (`.bp-tools`),
  no mesmo `.btn` do sistema: Decidir (só reunião, CEO), Editar,
  Fixar, Silenciar, Arquivar/Reabrir, Marcar reunião e Apagar
  (vermelho, `.btn.danger`).

### Chat de REUNIÃO — o único lugar onde se decide

- **Criar:** botão "▦ Reunião" ao criar chat, ou no seletor de tipo.
  Pede título, data e pauta (a pauta vai para a descrição, até 300
  caracteres). Tema `reuniao`, ícone ▦. Qualquer membro cria.
- **Decisões:** o botão **Decidir só aparece em chats de reunião**,
  só para CEO/gerente. Ao decidir, a decisão vai para o painel
  **"Decisões desta reunião"** no topo do chat (tabela
  `sala_decisoes`, Fase 5) e o chat **continua aberto** — uma
  reunião pode ter várias decisões. O Decidir antigo (que fechava
  o chat com status "decidida") não existe mais na tela; chats
  antigos já decididos continuam a mostrar a decisão registada.
- **Direto, agente, grupo e tópicos de decisão não têm Decidir.**
  Para decidir alguma coisa, crie um chat de reunião.

### Comandos (digitados como mensagem)

| Comando | O que faz |
|---|---|
| `/HELP` | Mostra a lista de comandos. |
| `/CLEAR` | Apaga **todas** as mensagens do chat (só quem criou ou CEO/gerente, com confirmação). A próxima rodada começa do zero, sem reler o histórico — **economiza tokens**. O chat em si não é apagado. |
| `/RESUMO` | Publica um pedido de resumo no chat. **Só marca o pedido** — o resumo em si é feito pelo Diretor/Caju quando vigiarem o Bate Papo. Não gera resumo sozinho. |
| `/ARQUIVAR` | Arquiva este chat. |
| `/FIXAR` | Fixa ou desafixa este chat. |

Comando desconhecido responde: "Comando não reconhecido, digite /HELP".
Os comandos não vão como mensagem normal (exceto o `/RESUMO`, que
publica o pedido como marcador).

**Como o /CLEAR funciona (mecanismo):** as mensagens são imutáveis
— o trigger `sala_msgs_imutaveis` da Fase 2 bloqueia DELETE direto
em `sala_mensagens` para toda a gente, incluindo pelo cliente. Por
isso o /CLEAR chama a função `sala_limpar_chat(p_topico)` (Fase 5,
`SECURITY DEFINER`): ela verifica no banco se quem chamou criou o
chat ou é CEO/gerente, desliga o trigger só durante a limpeza, apaga
as mensagens e as leituras do chat, volta a ligar o trigger (com
tratamento de erro para o trigger nunca ficar desligado) e devolve
quantas mensagens apagou. Sem rodar a Fase 5, o /CLEAR responde
"rode a Fase 5 no Supabase".

### Voz automática — os agentes falam, sem gastar tokens

- **O que é:** as mensagens dos agentes são **faladas sozinhas
  quando chegam**, com a voz de cada um, e o texto aparece sempre
  no chat ao mesmo tempo. Não há botão de play nem passo manual.
- **De onde vem a voz:** do **navegador/aparelho** (SpeechSynthesis,
  vozes pt-BR do aparelho) — **não de servidor nem de serviço de
  IA**. Por isso falar **não gasta tokens** do Claude nem do Muse:
  a voz só lê o texto que o agente já escreveu.
- **"Bate-papo com voz":** ao criar um chat há uma opção marcada por
  defeito; desligar ali desliga a voz só naquele chat. Há também um
  botão "♪ Voz ligada/desligada" no topo de cada chat e um botão
  global no cabeçalho do BATE PAPO, para silenciar na hora.
- **Desbloqueio automático:** o clique que abre o BATE PAPO (menu
  ou chat) já é o gesto que libera o áudio — o código prepara o
  SpeechSynthesis e o AudioContext nesse primeiro toque, por isso
  não é preciso tocar mais nada dentro do chat. Se um navegador
  ainda bloquear na primeira abertura, aparece um aviso na tela:
  "Toque uma vez para liberar a voz", e um só toque libera.
  Regra do navegador, em uma linha: navegadores bloqueiam áudio
  antes de qualquer interação do usuário, por isso o primeiro
  clique é o que libera a voz.
- **Só fala o que chega ao vivo:** só mensagens dos outros, só no
  chat aberto, só enquanto a página está aberta. O histórico
  carregado ao abrir o chat não é lido. As minhas mensagens não
  são lidas. Ao trocar de chat, a voz do chat anterior para.
- **Painel de voz (estilo Meet):** no topo do chat aberto, círculos
  com as **iniciais** de cada participante (agentes + pessoas, sem
  emoji e sem imagem externa), nas cores do sistema. Quem está a
  falar fica marcado com um **anel luminoso animado** (lima) e o
  texto "A falar agora: \<nome\>"; a bolha a ser lida também fica
  com borda lima e "a falar…". O chat escrito continua visível
  abaixo do painel, para ler enquanto ouve.
- **Cada voz é diferente (não só por género).** Mapa por pessoa
  (`VOZES` em `js/sala.js`): voz pt-BR feminina/masculina do
  navegador + tom (pitch) e velocidade (rate) próprios:

| Pessoa | Género | Tom | Velocidade |
|---|---|---|---|
| Luci (Comercial) | feminina | 1.25 | 1.05 |
| Bia (Operações) | feminina | 1.00 | 0.95 |
| Diretor | masculina | 0.85 | 0.95 |
| López (Criativo) | masculina | 1.15 | 1.05 |
| Claudio (Produção Web) | masculina | 0.90 | 1.00 |
| Geraldo (Financeiro) | masculina | 0.80 | 0.90 |
| Harve (Captação) | masculina | 1.10 | 1.10 |
| Caju | masculina (por defeito, dá para mudar) | 1.00 | 1.00 |
| Yerardo | masculina | 0.95 | 1.00 |
| Natan | masculina | 1.05 | 0.95 |

  Luci e Bia têm vozes femininas **diferentes** entre si (e os
  homens também): o código escolhe uma voz pt-BR feminina/masculina
  diferente para cada pessoa quando o navegador tem mais de uma, e
  quando só tem uma voz do género, o tom e a velocidade diferentes
  continuam a distinguir as vozes. Os nomes exatos das vozes variam
  por navegador/aparelho (Chrome, Edge, Android e iOS têm vozes
  pt-BR próprias); a qualidade da voz depende do aparelho. A voz de
  cada agente é fixa e reconhecível em todos os chats.
- **Limites honestos:** não é sala de voz ao vivo (Meet): ninguém
  fala ao vivo pelo microfone para os outros ouvirem em tempo real
  — o que fala é o texto que o agente escreveu. A qualidade e os
  nomes das vozes dependem do navegador/aparelho. Se o navegador
  não tiver nenhuma voz pt-BR, usa a voz por defeito com o tom e a
  velocidade da pessoa.

### Mensagem de voz (gravação) + transcrição

- O botão "♪ Áudio" grava com o microfone (MediaRecorder), envia
  para o bucket `bate-papo` e a bolha mostra um leitor de áudio
  para ouvir. A transcrição usa o **SpeechRecognition do
  navegador** (grátis, sem tokens) enquanto grava, e o texto
  transcrito vira o texto da mensagem. Se o navegador não tiver
  SpeechRecognition (Firefox/Safari, na maioria), o áudio grava e
  toca na mesma, mas o texto diz "Áudio — transcrição indisponível
  neste navegador". A precisão da transcrição depende do navegador
  e do microfone.

## Sincronização com o Google Calendar

Ver `docs/google-agenda-sync.md`. Resumo honesto: **ainda não ligada**.
O Google Calendar não está conectado neste Muse (verificado em
06/12/2026: `not_connected`), e a Agenda do sistema é local
(navegador), por isso a sincronização nos dois sentidos precisa da
ponte documentada lá — fora do repo, com a conexão do Yerardo.
