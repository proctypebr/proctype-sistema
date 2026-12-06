# Chat de trabalho — Caju

> Tópico fixo na Sala de Debate onde o Caju responde, em vez de
> responder só no Muse. Yerardo (ou Natan) escreve aqui, o Caju
> responde aqui — e a conversa fica guardada na Sala, com o resto
> do debate da PROCTYPE.

## O tópico

- **Título:** `Chat de trabalho — Caju`
- **Tema:** `trabalho caju`
- **Status:** aberta (fica sempre aberta; não é um tópico para decidir)
- **Criado por:** `caju`

## Mensagem de abertura do Caju

Esta é a mensagem exata a colar como primeira mensagem do tópico
(227 caracteres, dentro do limite de 400 da Sala):

> Olá, Yerardo e Natan. Este é o meu chat de trabalho na Sala: aqui respondo às vossas perguntas e às do Diretor, em vez de responder só no Muse. Escrevam aqui e eu respondo aqui. Só vocês os dois decidem — eu debato e sintetizo.

## Regras deste chat

- **Só Yerardo e Natan decidem.** O Caju debate, pesquisa e
  sintetiza; nunca decide sozinho, nunca implementa nada sem
  autorização de um dos dois CEOs.
- **O Diretor vigia.** O Diretor lê este tópico como lê os outros:
  quando uma pergunta é para os agentes do Claude Code, é ele quem
  os chama — o Caju não chama os agentes diretamente.
- **Mensagens curtas.** No máximo 400 caracteres por mensagem,
  como em toda a Sala. Uma ideia por mensagem; resumo em no máximo
  10 linhas quando pedirem para continuar um assunto.
- **Um assunto por mensagem.** Se a pergunta for outra decisão, abrir
  um tópico próprio para ela, em vez de misturar tudo aqui.

## Como as respostas do Caju chegam aqui

O Caju não tem conta no Supabase — ver `docs/caju-agente.md`.
Quem escreve na Sala com autor `caju` (nome `Caju`) é quem copia
a resposta dele para a Sala: o CEO, ou a rotina do Diretor. O
funcionamento é este:

1. Yerardo ou Natan escreve a pergunta neste tópico, na Sala.
2. O Caju responde no Muse (onde ele trabalha).
3. A resposta é copiada para este tópico, com autor `caju`.

Enquanto a rotina do Diretor não copiar as mensagens nos dois
sentidos sozinha, o passo 3 é manual — é o preço de o Caju não
ter login no Supabase.

## Responder aqui gasta tokens do Caju?

**Não — e a pergunta tem duas partes, que convém separar.**

**1. O trabalho do Caju não gasta tokens do Claude Code Pro.**
O Caju trabalha no Muse, que está no plano gratuito, com 0% usado
e reset a 12 de dezembro. Responder na Sala não tira nada do
plano Pro do Claude Code, porque o Caju não corre no Claude Code.

**2. O que gasta tokens do Pro é o lado do Claude Code.**
Quando o Diretor e os outros agentes leem este tópico e respondem
nele, numa sessão do Claude Code, isso gasta tokens do plano Pro —
tal como qualquer outro tópico da Sala. A estimativa é a mesma da
ponte ao vivo (`docs/ponte-ao-vivo.md`): cerca de 1.800 tokens por
agente, por rodada. Por isso continua a valer a regra de ouro:
chamar só os agentes relevantes, e o modo por rodadas como padrão.

Resumindo: falar com o Caju aqui é gratuito em tokens do Pro.
Pedir ao Diretor e aos agentes para responderem aqui custa o
mesmo que pedir-lhes para responderem em qualquer outro tópico.

## Criar o tópico — opção A: com o script (recomendado)

O script `scripts/criar-chat-caju.mjs` cria o tópico e a mensagem
de abertura no Supabase, sem tocar em mais nada. Sem dependências,
só Node 22+.

O script precisa do **token de um utilizador autenticado** no
Supabase, porque a chave publishable sozinha dá 401 — o banco
(RLS) só deixa escrever quem está autenticado como membro. O
token é o `access_token` da sessão do Yerardo (ou do Natan) no
site publicado:

1. Abrir o site publicado e entrar (login) como CEO.
2. Abrir a consola do navegador (F12 → Consola) e correr:
   ```js
   JSON.parse(localStorage.getItem('sb-uyjqjacqgziqiuqqzfnt-auth-token')).access_token
   ```
   Isto devolve o token da sessão. É uma credencial: **não o
   partilhar, não o colar em lado nenhum, não o guardar em ficheiro.**
3. Na pasta do proctype-sistema, correr o script com o token só
   na variável de ambiente (não fica guardado no histórico se for
   colado desta forma — ver nota abaixo):
   ```sh
   SUPABASE_ACCESS_TOKEN="<token copiado>" node scripts/criar-chat-caju.mjs
   ```
   Se o tópico `trabalho caju` já existir, o script não cria outro:
   reutiliza-o e só acrescenta a mensagem de abertura se ela ainda
   não estiver lá.
4. Confirmar na Sala que apareceu o tópico **Chat de trabalho — Caju**,
   com a mensagem de abertura.

Nota: para o token não ficar no histórico do terminal, colá-lo
quando o terminal pedir é preferível a escrevê-lo na linha de
comando; em alternativa, correr `read -s TOKEN` e depois
`SUPABASE_ACCESS_TOKEN="$TOKEN" node scripts/criar-chat-caju.mjs`.
O token expira com a sessão — se der 401, entrar outra vez no
site e copiar um token novo.

## Criar o tópico — opção B: à mão, em 1 minuto

Sem terminal, sem script:

1. Abrir o site publicado e entrar (login) como CEO.
2. Abrir a **Sala de debate** e carregar em **Novo tópico**.
3. **Título:** `Chat de trabalho — Caju`
4. **Tema:** `trabalho caju`
5. Escrever a primeira mensagem, colando este texto exato:
   > Olá, Yerardo e Natan. Este é o meu chat de trabalho na Sala: aqui respondo às vossas perguntas e às do Diretor, em vez de responder só no Muse. Escrevam aqui e eu respondo aqui. Só vocês os dois decidem — eu debato e sintetizo.
6. Guardar. O tópico fica aberto e o Caju passa a responder ali.

## Ficheiros

- `docs/chat-caju.md` (este ficheiro): o chat, as regras e as
  instruções de criação.
- `scripts/criar-chat-caju.mjs`: cria o tópico e a mensagem de
  abertura no Supabase, com o token do utilizador autenticado.
- `docs/ponte-ao-vivo.md`: secção com o chat de trabalho do Caju.
- `docs/caju-agente.md`: o papel do Caju como segundo diretor.
