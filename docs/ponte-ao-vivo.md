# Ponte ao vivo — Sala de Debate (Fase 2.1)

> A Sala já era assíncrona, por rodadas, para economizar tokens do
> plano Pro do Claude Code. Esta fase acrescenta um modo ao vivo,
> rápido e prático, sem tirar o modo por rodadas. O padrão continua a
> ser por rodadas; o ao vivo é uma sessão curta, com hora para acabar.

## Como funciona ao vivo, em poucas linhas

1. Um CEO abre um tópico na Sala (ou usa um tópico já aberto) e diz
   que a sessão é ao vivo, com a pergunta e o prazo da sessão.
2. Na Sala, liga-se o botão **"● Ao vivo"**. Aí não há botão
   "Atualizar": as mensagens chegam sozinhas pelo realtime do
   Supabase, a tela rola sozinha e aparece o indicador
   "● AO VIVO — atividade agora mesmo" quando alguém escreveu há
   menos de 1 minuto.
3. **O Diretor tem de estar numa sessão aberta no Claude Code a
   vigiar a Sala.** Sem isso, não há ao vivo: os agentes não vigiam
   a Sala sozinhos e não respondem sozinhos. Ver
   `docs/bit-agente.md` e a rotina do Diretor.
4. O Diretor responde na hora, chama só os agentes relevantes, e o
   Bit responde aqui no Muse — as mensagens dos dois lados vão
   para a mesma Sala, em mensagens de no máximo 400 caracteres.
5. Quando a decisão estiver madura, um CEO carrega em "Decidir" e
   regista a decisão. Tópico decidido não aceita novas mensagens.
   Depois, desliga-se o "Ao vivo" e volta-se ao modo por rodadas.

## O que mudou no código

- `js/sala.js` (só este ficheiro): botão "○ Ao vivo / ● Ao vivo",
  guardado por navegador (localStorage, não no banco); sem botão
  "Atualizar" no modo ao vivo; indicador de atividade no tópico
  (última mensagem há X min). O tópico continua com os status do
  banco — aberta / decidida / arquivada — e nenhuma tabela mudou.
  Não foi preciso SQL novo: as tabelas `sala_topicos` e
  `sala_mensagens` e o realtime já existiam (Fase 2).
- `docs/bit-agente.md`: o Bit como segundo diretor, agente do time.
- `scripts/habblaud-bit.mjs`: bridge local para o Bit aparecer no
  Habblaud (ver secção "Bit no Habblaud" abaixo). Roda na máquina
  Proctype, não toca no Habblaud.
- `docs/chat-bit.md`: o chat de trabalho do Bit na Sala — tópico
  fixo "Chat de trabalho — Bit" (tema `trabalho caju`), regras e a
  resposta à pergunta se responder lá gasta tokens do Bit.
  **A criação do tópico é agora automática** (ver abaixo e
  `docs/automacao-bit.md`); o script e a criação à mão são só
  fallback.
- `docs/automacao-bit.md`: o que já é automático, o que ainda não
  é (o Bit responder sozinho na Sala) e as três formas de o
  automatizar, cada uma a precisar de uma autorização do Yerardo.
- `scripts/criar-chat-bit.mjs`: cria esse tópico e a mensagem de
  abertura no Supabase, com o token de um utilizador autenticado
  (ver secção "Chat de trabalho do Bit" abaixo).
- Nada mais foi tocado: nem `core.js`, `sync.js`, `styles.css`,
  nem outro módulo, dado, preço ou regra.

## Bit no Habblaud — bridge local (não é fork)

O Habblaud já tem um caminho oficial para agentes externos, no README
dele: `POST /api/external/events`, com o script
`scripts/agent-event.mjs`. Cada tool vira uma conta e cada sessão um
personagem na sala do projeto, com a badge do tool. Eventos:
`start`, `prompt`, `activity`, `waiting`, `idle`, `end`. O primeiro
evento precisa de `cwd` (a pasta do projeto, que define a sala).

O bridge está em `scripts/habblaud-bit.mjs`. **Roda NA MÁQUINA
Proctype, em localhost — nunca de fora, via Tailscale.** O endpoint
só aceita este computador, por isso postar de fora não funciona (e
foi o que aconteceu quando se tentou: o túnel chegava à máquina,
mas a porta 4747 não respondia por fora). Não se mexe no código do
Habblaud, não se cria fork.

O que o script faz: de 10 em 10 s lê as mensagens novas do Bit em
`sala_mensagens` (Supabase, só leitura) e envia um evento `prompt`
por mensagem ao Habblaud, com tool `bit`, sessão `bit-sala` e o
`cwd` do proctype-sistema. Depois do lote, envia `idle`. Ao sair
(Ctrl+C), envia `end`.

Limites oficiais: sem terminal, histórico, tokens, resposta ou
mensagem de volta — o Habblaud não fala com a ferramenta; agentes
externos nunca vão para o Habblaud World; uma sessão sem eventos
por `HABBLAUD_EXTERNAL_TTL` minutos (padrão 30) sai sozinha.

Como correr, na máquina Proctype, na pasta do proctype-sistema:

```sh
SUPABASE_URL="https://<projeto>.supabase.co" \
SUPABASE_ANON_KEY="<chave publishable do js/supabase-config.js>" \
node scripts/habblaud-bit.mjs
```

Sem dependências (só Node 22+). A leitura da Sala precisa da
service_role: a chave publishable (anon) **não** tem GRANT nas
tabelas da Sala (o SQL da Fase 2 só deu GRANT a `authenticated`),
por isso com a anon a ponte falha com 401 e só o sinal de atividade
funciona. A service_role vive só no PC (o launcher lê-a do histórico
do PowerShell do yerar só em memória, como o agente-local) e nunca
vai para o repo nem para o chat; a ponte só faz SELECTs (leitura).
Sem ela, a ponte continua no ar, mas não espelha as mensagens da
Sala. O script só espelha mensagens do Bit que já estão na Sala —
quem as escreve lá é quem copia a resposta do Bit (o CEO, ou a
rotina do Diretor).

### Sinal de trabalho do Bit no Habblaud (activity) — AUTOMÁTICO

O Bit não tem de mandar nada na mão: o sinal atualiza-se sozinho,
de minuto a minuto, sem gastar tokens. Quem deteta é o hook do vigia
(`vigia-bate-papo`, aqui no Muse, bash puro, de 60 em 60 s), que
escreve o ficheiro de atividade no PC,
`C:\Users\caju\.proctype\bit-atividade.json`, com
`{"estado", "titulo", "texto", "atualizado_em"}`. A ponte lê-o no
polling de 10 s e envia `activity` com o texto do trabalho atual
quando o texto muda, repetindo de 20 em 20 min enquanto estiver
fresco. Sem ficheiro, com o texto vazio ou com `atualizado_em` há
mais de 10 min, a ponte volta a `idle` — o Bit aparece parado poucos
minutos depois de parar de trabalhar. Todos os eventos levam
`toolLabel: "BIT"`, para o painel mostrar sempre BIT.

Estados, por precedência (reunião > trabalhar > parado):

- **Em reunião** — quando há um evento a decorrer no Google Calendar
  (conta proctypebr@gmail.com), com o título do evento; ou quando há
  mensagens recentes (últimos 10 min) num chat de REUNIÃO do BATE
  PAPO (a ponte deteta-o sozinha na Sala, mesmo sem evento no
  calendário).
- **A trabalhar** — quando há mensagens novas no BATE PAPO para o
  Bit responder, ou quando o Bit está ativo num turno no Muse. O
  texto mostra o que o Bit está a FAZER (a última ferramenta usada
  na sessão ativa — ex.: "A trabalhar no GitHub", "A escrever
  ficheiros"), nunca o pedido do utilizador. "A pensar" não existe no Habblaud:
  pensar e trabalhar aparecem ambos como trabalhando, porque o Muse
  não transmite o estado interno de pensamento para o PC — é o mais
  perto que dá para chegar.
- **Parado/ocioso** — quando não há atividade há alguns minutos
  (ficheiro caducado). Não é preciso avisar que o trabalho acabou.

Limites honestos: uma reunião improvisada, sem evento no calendário
e sem mensagens no chat de REUNIÃO, não é detetada — aí vale o
fallback manual `scripts/bit-atividade.sh "Título" "Texto"` (ou
`--limpar` para voltar a ocioso). E o limite oficial que não muda:
agentes externos nunca vão para o Habblaud World / mapa — o Bit
aparece no painel de sessões, com o texto da atividade atual, e não
como boneco a andar na sala.

## Chat de trabalho do Bit

O Bit ganhou um tópico fixo na Sala, o **"Chat de trabalho —
Bit"** (tema `trabalho caju`), onde responde em vez de responder
só no Muse. Ver `docs/chat-bit.md` com as regras e a mensagem de
abertura exata, e `docs/automacao-bit.md` com o que já é
automático e o que ainda não é.

- **Regras:** só Yerardo e Natan decidem; o Diretor vigia o tópico
  como os outros; mensagens de no máximo 400 caracteres.
- **Criar o tópico: automático.** Na primeira vez que um CEO abre
  a Sala, o `js/sala.js` cria o tópico sozinho, se ainda não
  existir — sem ninguém ter de o criar. O script
  `scripts/criar-chat-bit.mjs` e a criação à mão passam a ser só
  fallback, para o caso de a criação automática falhar.
- **Custo:** responder ali gasta tokens do Bit no Muse (plano
  gratuito, 0% usado, reset a 12 de dezembro) — o mesmo que
  responder aqui no Muse. Não gasta tokens do Claude Code Pro. O
  que gasta tokens do Pro é quando o Diretor e os outros agentes
  leem e respondem ali, no Claude Code, como em qualquer outro
  tópico.
- O bridge `scripts/habblaud-bit.mjs` já espelha as mensagens do
  Bit deste tópico no Habblaud, como faz com as dos outros tópicos.

## Custo: ao vivo gasta mais — teto por sessão

Estimativa aproximada, já dada aos CEOs (não medida): cerca de
1.800 tokens por agente, por rodada. Ao vivo, as "rodadas" acontecem
em minutos, não em horas, por isso o gasto sobe depressa.

**Teto sugerido por sessão ao vivo:**

- No máximo **30 minutos** por sessão ao vivo.
- No máximo **3 agentes por vez** (Diretor + 2 relevantes).
- Custo estimado por sessão: cerca de **5.500 tokens por ronda
  de 3 agentes**; com os 6 agentes, cerca de **11.000 tokens
  por ronda**. Uma sessão ao vivo de 30 min com várias trocas
  pode custar tanto como um debate inteiro por rodadas.
- Se passar dos 30 minutos, desligar o ao vivo e continuar por
  rodadas. Se a decisão não sair na sessão, não estender: marcar
  a decisão para a próxima rodada, por escrito.

## Como testar ao vivo

1. Fazer merge deste PR só depois da aprovação de Yerardo ou Natan.
2. O SQL da Fase 2 já foi corrido no Supabase (tabelas existem).
   Não é preciso SQL novo.
3. Abrir o site publicado, entrar como CEO, abrir um tópico e
   ligar o "● Ao vivo".
4. No Claude Code, abrir uma sessão do Diretor com a rotina da
   Sala e pedir-lhe para vigiar o tópico e responder.
5. Escrever mensagens, confirmar que chegam sem carregar em
   "Atualizar", que o indicador de atividade muda, e que o botão
   "Decidir" continua só para CEO.
6. Desligar o ao vivo no fim da sessão.

## O que ainda falta do lado do Claude Code

- A rotina do Diretor colada no Claude Code, a vigiar a Sala
  (ler tópicos abertos, responder, chamar os agentes relevantes).
  Sem ela, o ao vivo é só a tela do Bit e dos CEOs: o Diretor
  não responde sozinho.
- O Habblaud (Docker, localhost:4747) é só a tela ao vivo para o
  Yerardo ver os agentes; não é a ponte de conversa. A conversa
  é na Sala, pelo Supabase. O Bit aparece nessa tela pelo bridge
  local `scripts/habblaud-bit.mjs` (ver secção acima) — sem fork.
