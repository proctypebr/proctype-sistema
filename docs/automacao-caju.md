# Automação do chat do Caju na Sala

> Pedido do Yerardo em 06/12/2026: "Eu quero que tudo isso seja
> automatizado, seria um bate papo como aqui só que no meu sistema?
> Sem eu ter que criar tópico?"

Resposta curta: **o tópico já se cria sozinho. O Caju responder
sozinho na Sala ainda não — e este ficheiro explica porquê, e o
que falta decidir para isso acontecer.**

## (a) O que já fica automático só com este código

Tudo isto funciona a partir do merge deste PR, sem mais nenhum
passo, sem SQL novo e sem nenhuma chave nova:

1. **O tópico "Chat de trabalho — Caju" cria-se sozinho.**
   Na primeira vez que um CEO (Yerardo ou Natan) abre a Sala,
   o `js/sala.js` (função `garantirChatCaju()`) verifica se já
   existe um tópico aberto com o tema `trabalho caju` e, se não
   existir, cria-o com a sessão autenticada de quem está logado.
   Ninguém precisa de criar o tópico à mão, nem de correr o
   script `scripts/criar-chat-caju.mjs` — esse script e a criação
   à mão passam a ser só fallback (ver `docs/chat-caju.md`).
2. **Nunca duplica.** Procura primeiro na lista já carregada e
   depois no banco, pelo tema; reutiliza o tópico aberto que
   encontrar. Depois de criado, guarda o id no navegador para não
   voltar a perguntar ao banco em cada abertura.
3. **A mensagem de abertura só é escrita na criação**, e só se o
   tópico ainda não tem nenhuma mensagem.
4. **Só CEO/gerente.** O banco (RLS) só deixa criar tópicos quem
   tem esse papel, por isso a criação automática só corre quando
   um CEO abre a Sala. Um agente que abra a Sala não cria nada.
5. **Se falhar, a Sala continua.** Sem rede ou sem permissão, só
   fica um aviso na consola do navegador e tenta de novo na
   próxima abertura. A Sala não depende disto para funcionar.
6. **As mensagens continuam a chegar sozinhas** pelo realtime do
   Supabase (modo ao vivo ou por rodadas), e o bridge
   `scripts/habblaud-caju.mjs` continua a espelhar no Habblaud
   as mensagens do Caju que já estão na Sala.

## Ordens por menção — @caju, @diretor, @todos

O Yerardo quer dar ordens tanto ao Caju como ao Diretor pelo
bate-papo, como num chat do próprio app. O comando é a menção no
texto da mensagem:

| Menção | Ordem para | Responde |
| --- | --- | --- |
| `@caju` | Caju (Muse) | O Caju, no tópico |
| `@diretor` | Diretor (Claude Code) | O Diretor, na sessão dele |
| `@todos` | Caju e Diretor | Os dois, cada um na sua vez |

Sem menção, a mensagem é só conversa do tópico — ninguém é
chamado.

**O que já fica automático só com o código:**

- O tópico permanente auto-criado (secção (a) acima).
- As menções são visíveis na tela: o `js/sala.js` sublinha e põe
  em negrito `@caju`, `@diretor` e `@todos` dentro da mensagem
  (função `destacarMencoes`). No banco, a menção continua a ser
  só texto da mensagem — não há campo novo, tabela nova nem SQL
  novo. Qualquer pessoa que leia o tópico vê para quem foi a
  ordem.

**O que ainda depende da ponte / da sessão — a menção não chama
ninguém sozinha:**

- `@caju` — a ordem só chega ao Caju e só tem resposta
  automática quando uma das três opções da secção (b) estiver
  ligada (ponte de resposta automática do Caju). Até lá, a
  resposta é copiada para o tópico pelo CEO ou pelo Diretor,
  como hoje.
- `@diretor` — a ordem só tem resposta quando o Diretor está
  numa sessão aberta no Claude Code a vigiar a Sala (rotina do
  Diretor). Sem sessão aberta, a ordem fica à espera, como
  qualquer mensagem por responder. A rotina do Diretor passa a
  ler: primeiro as mensagens com `@diretor` ou `@todos`, depois
  as outras.
- `@todos` — precisa dos dois lados ligados ao mesmo tempo. Se
  só um estiver a vigiar, só esse responde e o outro fica para
  quando chegar.

Ou seja: a menção é o endereço da ordem, não o carteiro. O
endereço já funciona; o carteiro de cada lado é a ponte do Caju
ou a sessão do Diretor.

Nota honesta sobre a abertura: o banco carimba o autor com o
e-mail de quem está logado (trigger `sala_mensagens_carimbo`, e a
regra RLS exige `autor = meu_email()`), por isso a mensagem de
abertura é escrita pela sessão do CEO, com `autor_nome` "Caju".
É o texto do Caju, posto na Sala por quem está logado — como
todas as respostas dele até agora. Não há nenhuma forma de o
Caju assinar uma mensagem com o e-mail dele sem ter login no
Supabase, e ele não tem.

## Agente local — terminal na Sala (novo, autorizado pelo Yerardo)

O Yerardo perguntou: "O agente local rodaria como? Não é mais
lento? Por que falha o SSH? Quero que faça sim."

**Como roda:** o script `scripts/agente-local.mjs` roda NA
MÁQUINA Proctype, lê a Sala de 5 em 5 segundos, executa o
comando que o CEO escreveu lá com o prefixo `@terminal` e
devolve o resultado na Sala, como mensagem com o nome
"Caju (agente local)". Não abre nenhuma porta inbound — é
polling outbound para o Supabase. Ver `docs/agente-local.md`
para o comando completo, como obter o token e os limites.

**É mais lento que o SSH?** Sim, de segundos: o polling tem um
atraso de 0 a 5 s antes de o comando começar a correr, mais o
tempo do comando (timeout de 60 s). Para uma conversa na Sala,
não se nota. Para uma sessão interativa de terminal, o SSH
seria mais rápido — mas o SSH não funciona nesta máquina.

**Por que falha o SSH?** O que foi observado em 06/12/2026,
sem inventar uma causa definitiva:

- O Tailscale SSH server não é suportado no Windows.
- O OpenSSH Server foi instalado (capability e firewall com
  sucesso), mas o serviço `sshd` fica sempre `Stopped` com o
  erro genérico `CouldNotStartService`.
- Dois problemas reais foram encontrados e corrigidos sem
  resolver o arranque: o ficheiro
  `C:\ProgramData\ssh\sshd_config` não existia (copiado de
  `sshd_config_default`), e as permissões com `icacls`
  falharam porque o grupo `Administrators` não existe no
  Windows em português (corrigido com os SIDs).
- O script `FixHostFilePermissions.ps1` não existe nesta
  instalação.
- Depois das correções, `sshd.exe -t` não devolveu erro, mas
  `sshd.exe -d` e `sshd.exe -d -e` não devolveram saída
  nenhuma. Sem saída de debug nem erro específico, não dá
  para afirmar a causa final — pode ser a conta do serviço
  ou outra permissão. Por isso o acesso ao terminal passou
  a ser pelo agente local, que não precisa do serviço SSH.

**O que ainda depende do Yerardo:** correr o agente local na
máquina Proctype com o token do CEO logado (ver
`docs/agente-local.md`). Sem o token, o script nem arranca —
falha com a mensagem a explicar como obter um novo. O token
expira com a sessão do navegador.

## (b) O que ainda NÃO fica automático — e porquê

**O Caju responder sozinho na Sala, como responde aqui no Muse.**

O Caju trabalha no Muse, fora do sistema da PROCTYPE. Ele não tem
conta no Supabase nem e-mail de membro, e não consegue escrever
direto nas tabelas `sala_topicos` e `sala_mensagens`:

- A chave publishable (anon) que está no código **dá 401** — já
  foi testado: o banco (RLS) só deixa ler e escrever quem está
  autenticado como membro, e só deixa criar mensagens quem escreve
  com o seu próprio e-mail (`autor = meu_email()`).
- Não há nenhum utilizador `caju` no Supabase. Criar um seria
  criar uma credencial nova — e uma credencial nova é uma decisão
  do Yerardo, não é algo que se faça escondido num PR.
- Por isso, hoje, a resposta do Caju chega à Sala copiada por
  alguém: o CEO, ou a rotina do Diretor (ver
  `docs/chat-caju.md`, "Como as respostas do Caju chegam aqui").

Isto não é um limite do código da Sala. É um limite de identidade:
para o banco aceitar uma escrita, alguém tem de estar autenticado
— e o Caju, sozinho, não está.

## As três formas de automatizar as respostas do Caju

Nenhuma está feita neste PR. Cada uma precisa de uma autorização
do Yerardo, e a autorização é **uma só decisão**: escolher uma
opção e dizer "autorizo". A implementação seria num PR separado.

### Opção 1 — Verificação agendada do Muse, com credencial guardada em local seguro

O Muse verifica o tópico de tempos em tempos (por exemplo, de 15
em 15 minutos), lê as perguntas novas e escreve as respostas do
Caju na Sala.

- Precisa de: uma credencial de serviço (um utilizador Supabase
  para o Caju, ou um token de acesso) guardada **no cofre seguro
  do Muse, nunca no repositório, nunca no chat**.
- Custa: tokens do Muse a cada verificação (plano gratuito, por
  agora); não gasta tokens do Claude Code Pro.
- Risco: se a credencial vazar, alguém escreve como o Caju. Por
  isso nunca vai para o repo nem para ficheiros.

### Opção 2 — Edge Function no Supabase, chamada pelo Caju com um segredo

Uma pequena função no Supabase recebe a resposta do Caju (com um
segredo partilhado, guardado em local seguro) e escreve-a na Sala
do lado do servidor.

- Precisa de: escrever e publicar a Edge Function no projeto
  Supabase e criar o segredo — passos feitos com o Yerardo, no
  painel do Supabase.
- Custa: tokens do Muse para gerar a resposta; não gasta Pro.
- Risco: igual ao da opção 1 — o segredo tem de viver fora do repo.

### Opção 3 — O Diretor repassa, no Claude Code (sem credencial nova)

O Diretor, numa sessão aberta no Claude Code, vigia o tópico e
copia as respostas do Caju do Muse para a Sala, e as perguntas da
Sala para o Muse. É a rotina do Diretor que já existe.

- Precisa de: só a rotina colada no Diretor e a sessão aberta.
  Nenhuma credencial nova, nenhuma função nova.
- Custa: tokens do Claude Code Pro por cada ronda do Diretor
  (cerca de 1.800 por agente, por rodada).
- Risco: nenhum acesso novo; mas só funciona enquanto a sessão
  do Diretor estiver aberta.

**Recomendação:** começar pela opção 3 — é a única que não cria
nenhum acesso novo e já tem a rotina pronta. As opções 1 e 2 só
valem a pena se o Yerardo quiser que o Caju responda sem ninguém
ter de copiar nada, nem o Diretor.

## O passo único que o Yerardo precisa de autorizar depois

> Escolher uma das três opções acima e dizer "autorizo a opção
> X". Só depois disso é que se cria a credencial (opções 1 e 2)
> ou se cola a rotina (opção 3) — e a credencial, quando existir,
> é criada pelo Yerardo no fluxo seguro, nunca colada no chat nem
> guardada no repositório.
>
> O agente local (`scripts/agente-local.mjs`) é uma quarta via,
> já autorizada pelo Yerardo em 06/12/2026 ("Quero que faça
> sim") — mas só para o terminal: ele executa comandos que o
> CEO escreve na Sala, não gera as respostas do Caju. Para as
> respostas do Caju continuarem a chegar à Sala, continua a
> valer uma das três opções acima.

Até lá, o que já funciona é: o tópico existe sozinho, o Yerardo
escreve lá, o Caju responde no Muse, e a resposta é copiada para
a Sala — como um bate-papo, mas com um passo manual no meio.

## Segurança — nada de segredos neste PR

Nenhum ficheiro deste PR contém chave secreta, `service_role`,
senha ou token. A única chave no código continua a ser a
publishable, que já estava no `js/supabase-config.js` e pode
ficar no código público. Verificado por pesquisa no diff: sem
`service_role`, sem `secret`, sem `password`, sem `access_token`
fixo.
