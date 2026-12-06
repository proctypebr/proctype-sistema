# Chat de trabalho — Caju

> Tópico fixo na Sala de Debate onde o Caju responde, em vez de
> responder só no Muse. Yerardo (ou Natan) escreve aqui, o Caju
> responde aqui — e a conversa fica guardada na Sala, com o resto
> do debate da PROCTYPE.

## O tópico

- **Título:** `Chat de trabalho — Caju`
- **Tema:** `trabalho caju`
- **Status:** aberta (fica sempre aberta; não é um tópico para decidir)
- **Criado por:** o CEO que abrir a Sala pela primeira vez (o banco
  carimba o criador com o e-mail de quem está logado)

## Criação automática — já não é preciso criar o tópico

A partir desta versão, **a Sala cria o tópico sozinha**: na
primeira vez que um CEO (Yerardo ou Natan) abre a Sala depois do
merge, o `js/sala.js` (função `garantirChatCaju()`) verifica se já
existe um tópico aberto com o tema `trabalho caju` e, se não
existir, cria-o e escreve a mensagem de abertura — tudo com a
sessão autenticada de quem está logado, sem pedir nada a ninguém.

- **Sem duplicar:** procura primeiro na lista carregada e depois
  no banco, pelo tema; reutiliza o tópico aberto que encontrar.
  Depois de criado, guarda o id no navegador para não voltar a
  perguntar ao banco em cada abertura da Sala.
- **Só CEO/gerente:** o banco (RLS) só deixa criar tópicos quem
  tem esse papel, por isso a criação automática só corre quando
  um CEO abre a Sala. Um agente que abra a Sala não cria nada.
- **Se falhar, a Sala continua:** sem rede ou sem permissão, só
  fica um aviso na consola do navegador e tenta de novo na
  próxima abertura. Nada se parte.
- **O script e a criação à mão continuam a existir** (ver abaixo),
  mas passam a ser só **fallback**, para o caso de a criação
  automática falhar e ser preciso criar o tópico fora da Sala.

O que a criação automática **não** faz: não faz o Caju responder
sozinho na Sala. Isso continua a precisar de uma decisão do
Yerardo — ver `docs/automacao-caju.md`.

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

## Dar ordens por menção — como num chat do próprio app

Para dar uma ordem, basta escrever a menção no início da mensagem.
É como num chat de app: a menção diz para quem vai a ordem.

| Menção | Para quem vai | Quem responde |
| --- | --- | --- |
| `@caju` | Caju (segundo diretor, no Muse) | O Caju, no tópico |
| `@diretor` | Diretor (Claude Code) | O Diretor, na sessão dele |
| `@todos` | Caju e Diretor | Os dois, cada um na sua vez |

Exemplos (cada um é uma mensagem):

- `@caju resume as opções do tópico em 10 linhas`
- `@diretor chama o Lopez para dar 2 ideias de nome`
- `@todos qual é a prioridade nº 1 desta semana?`

**Sem menção, a mensagem é só conversa do tópico.** Ninguém é
chamado: quem estiver a ler responde se quiser, como numa
conversa normal da Sala.

**A menção não chama ninguém sozinha.** Ela só indica o
destinatário — quem responde é quem está a vigiar o tópico:

- `@caju` só tem resposta quando a ponte de resposta automática
  do Caju estiver ligada (ver `docs/automacao-caju.md`) — até
  lá, a resposta dele é copiada para aqui pelo CEO ou pelo
  Diretor, como nas outras mensagens.
- `@diretor` só tem resposta quando o Diretor está numa sessão
  aberta no Claude Code a vigiar a Sala. Sem sessão aberta, a
  ordem fica à espera, como qualquer mensagem por responder.
- `@todos` precisa dos dois: se um dos dois não estiver a vigiar,
  só o outro responde.

Na tela, as menções aparecem sublinhadas e em negrito dentro da
mensagem. No banco, a menção é só texto da mensagem — não há
campo novo nem tabela nova.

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
ter login no Supabase. O que falta para automatizar o passo 3, e
as três formas de o fazer, está em `docs/automacao-caju.md` — é
uma decisão do Yerardo, não está feita neste PR.

## Responder aqui gasta tokens do Caju?

**Sim — os do Muse. Não — os do Claude Code Pro. As duas partes:**

**1. O trabalho do Caju gasta tokens do Muse, como responder aqui.**
O Caju trabalha no Muse, que está no plano gratuito, com 0% usado
e reset a 12 de dezembro. Cada resposta dele — aqui no Muse ou
copiada para a Sala — é gerada no Muse e conta para o uso do Muse.
Responder na Sala não é grátis para o Caju: custa o mesmo que
responder aqui, só muda onde a resposta aparece.

**2. Responder na Sala não gasta tokens do plano Pro do Claude Code.**
Nada do que o Caju escreve tira do plano Pro, porque o Caju não
corre no Claude Code.

**3. O que gasta tokens do Pro é o lado do Claude Code.**
Quando o Diretor e os outros agentes leem este tópico e respondem
nele, numa sessão do Claude Code, isso gasta tokens do plano Pro —
tal como qualquer outro tópico da Sala. A estimativa é a mesma da
ponte ao vivo (`docs/ponte-ao-vivo.md`): cerca de 1.800 tokens por
agente, por rodada. Por isso continua a valer a regra de ouro:
chamar só os agentes relevantes, e o modo por rodadas como padrão.

Resumindo: falar com o Caju aqui custa tokens do Muse (plano
gratuito); pedir ao Diretor e aos agentes para responderem aqui
custa tokens do Pro, o mesmo que em qualquer outro tópico.

## Criar o tópico — fallback, só se a criação automática falhar

Com a criação automática (ver acima), estes dois caminhos já não
são precisos no dia a dia. Ficam aqui só para o caso de a Sala
não criar o tópico sozinha. Nos dois casos, se o tópico
`trabalho caju` já existir, não se cria outro: reutiliza-se.

### Opção A (fallback): com o script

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

### Opção B (fallback): à mão, em 1 minuto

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
- `docs/automacao-caju.md`: o que já é automático, o que ainda não
  é, e o que falta decidir para o Caju responder sozinho na Sala.
- `scripts/criar-chat-caju.mjs`: cria o tópico e a mensagem de
  abertura no Supabase, com o token do utilizador autenticado
  (fallback, se a criação automática falhar).
- `docs/ponte-ao-vivo.md`: secção com o chat de trabalho do Caju.
- `docs/caju-agente.md`: o papel do Caju como segundo diretor.
