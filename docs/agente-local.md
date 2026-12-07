# Agente local — terminal do Caju na Sala

> Pedido do Yerardo em 06/12/2026: "O agente local rodaria como?
> Não é mais lento? Por que falha o SSH? Quero que faça sim."

Resposta curta: **o agente local é um programa pequeno que roda
na máquina Proctype, lê a Sala de 5 em 5 segundos, executa o
comando que o CEO escreveu lá e devolve o resultado na Sala.**
Não abre nenhuma porta, não precisa de SSH e não é o Caju a
entrar no PC de fora — é o PC a sair para o Supabase e a voltar
com o resultado.

## Como roda

O agente local é o script `scripts/agente-local.mjs` (Node 22+,
sem dependências). Roda **NA MÁQUINA Proctype**, na pasta do
proctype-sistema, com uma credencial do Supabase por variável
de ambiente — de preferência a `service_role`, que não expira:

```powershell
$env:SUPABASE_SERVICE_ROLE_KEY="<service_role>"
node scripts/agente-local.mjs
```

Para parar: `Ctrl+C` na janela onde está a correr (envia `end`
ao Habblaud e sai).

### Via preferida: chave service_role (não expira)

1. Abrir o **Supabase Dashboard** e escolher o projeto
   `uyjqjacqgziqiuqqzfnt`.
2. Ir a **Settings > API**.
3. Em **Project API keys**, clicar em **Reveal** junto à chave
   `service_role` (a chave `secret`) e copiá-la por inteiro.
4. Colá-la como `SUPABASE_SERVICE_ROLE_KEY` no comando acima.

**Aviso: a `service_role` é secreta e poderosa** — quem a tem
passa por cima do RLS e lê/escreve em todas as tabelas do
projeto. Só no PC do CEO, só por variável de ambiente, **nunca
no chat, nunca em foto, nunca guardada em ficheiro e nunca no
repositório**. Se ela vazar (foto, chat, ficheiro partilhado),
gerar uma nova no mesmo ecrã do dashboard (Rotate / gerar de
novo) e trocar a variável.

### Via alternativa: token do CEO (expira)

Se não quiser usar a `service_role`, o agente continua a
aceitar o token JWT do CEO logado:

```powershell
$env:SUPABASE_ACCESS_TOKEN="<token do CEO logado>"
node scripts/agente-local.mjs
```

#### Como obter o token

O token é o JWT da sessão do CEO no site publicado:

1. Entrar no site publicado como CEO (Yerardo ou Natan).
2. Abrir a consola do navegador (F12 → Consola).
3. Correr:
   ```js
   JSON.parse(localStorage.getItem('sb-uyjqjacqgziqiuqqzfnt-auth-token')).access_token
   ```
4. Copiar o valor devolvido e usá-lo como
   `SUPABASE_ACCESS_TOKEN` no comando acima.

O token é uma credencial: **não o partilhar, não o guardar em
ficheiro, não o colar no chat.** Expira com a sessão — se o
agente começar a avisar `401`, entrar outra vez no site e copiar
um token novo. Em 06/12/2026 o Yerardo pegou um token novo e
mesmo assim recebeu `401` — por isso a via `service_role` acima
passou a ser a preferida. As causas possíveis do `401` com token
são: expiração rápida, token truncado na colagem no PowerShell
(o token é muito comprido e corta-se com facilidade), ou chave
publishable errada.

**Diagnóstico de 401 sem vazar o token:** quando dá `401`, o
agente mostra só metadados no terminal — a expiração (`exp`)
do JWT, se já expirou e há quantos minutos, o tamanho do token
e se a chave publishable começa por `sb_publishable_` ou `eyJ`.
Nunca mostra o token nem a chave. Se disser que o token tem
menos de 3 partes, foi truncado na colagem: copiar outra vez
por inteiro. Se disser que expirou, trocar para a via
`service_role`.

`SUPABASE_URL` e `SUPABASE_ANON_KEY` já têm os valores do
projeto dentro do script (a chave publishable é pública, já está
em `js/supabase-config.js`). Só a credencial — `service_role`
ou token — é que tem de ser passada por variável de ambiente.
Sem nenhuma das duas, o script nem arranca: falha logo com a
mensagem a explicar as duas vias.

## Como se usa na Sala

Escreve-se a ordem como uma mensagem, com o prefixo
`@terminal`, no tópico "Chat de trabalho — Caju" ou em qualquer
tópico aberto:

```
@terminal git status
@terminal dir
@terminal npm run build
```

O agente executa o comando no PowerShell da máquina Proctype e
devolve a saída como mensagem nova na Sala, com o nome
"Caju (agente local)". A saída é limitada a 4000 caracteres e
dividida em mensagens de no máximo 400 caracteres (o limite da
Sala), por isso uma saída longa chega em várias mensagens
curtas, seguidas.

Sem mensagem com `@terminal` na Sala, o agente não faz nada —
fica só a vigiar.

## Vigia do BATE PAPO (sem gastar tokens)

Desde 06/12/2026 o agente também faz de **vigia do BATE PAPO**:
avisa o Bit no Muse quando alguém escreve na Sala, sem gastar
tokens parado.

- O agente já lê TODAS as mensagens novas de 5 em 5 s (polling
  gratuito, sem IA). Cada mensagem nova que **não é do Bit** e
  **não é comando `@terminal`** vai para uma fila local no PC:
  `C:\Users\caju\.proctype\vigia-fila.json` (id, chat, autor,
  texto, criado_em; no máximo 100 entradas).
- `C:\Users\caju\.proctype\vigia-estado.json` guarda o
  `ultimo_visto` — um reinício retoma daí, sem perder nem
  repetir mensagens.
- Um hook no Muse (`vigia-bate-papo`, bash puro, sem agente)
  lê essa fila de minuto a minuto por SSH e só acorda o Bit
  quando a fila tem algo novo. Sem mensagem nova, o Muse não
  gasta nada. A fila é consumida (apagada) pelo Muse depois
  de entregar as mensagens.
- Se o PC estiver desligado, a fila não anda e o hook fica
  calado — não há aviso nesse caso.

A fila e o estado ficam em `C:\Users\caju\.proctype` (variável
`VIGIA_DIR`; também aceita `VIGIA_FILA` e `VIGIA_ESTADO`).
Logs do vigia: o próprio log do agente
(`C:\Users\caju\.proctype\agente-local.log`, linhas `[vigia]`).

## É mais lento que o SSH?

Sim, um pouco — de segundos, não de minutos.

- **SSH:** o comando chega instantaneamente e o resultado
  volta logo a seguir. É o ideal para uma sessão interativa.
- **Agente local (polling de 5 s):** o comando só é visto na
  próxima volta do polling, por isso há um atraso de **0 a 5
  segundos** antes de começar a correr, mais o tempo do próprio
  comando (até 60 s de timeout). Para uma conversa na Sala, em
  que cada mensagem já leva segundos a escrever e a ler, essa
  diferença não se nota. Para uma sessão interativa de terminal,
  com dezenas de comandos seguidos, o SSH seria mais rápido —
  mas o SSH não está a funcionar nesta máquina (ver abaixo).

O polling não gasta tokens do Claude Code Pro: o agente local
não é uma sessão do Claude Code, é um programa que lê e escreve
na Sala. O que gasta tokens do Muse é a resposta do Caju que
manda o comando; o que gasta Pro é o Diretor, quando responde.

## Por que falha o SSH?

Isto é o que foi **observado** na máquina Proctype, em
06/12/2026, sem inventar uma causa definitiva:

1. O Tailscale SSH server **não é suportado no Windows** —
   o próprio Tailscale diz que o servidor SSH não funciona
   nesta plataforma. Por isso essa via foi abandonada.
2. O OpenSSH Server do Windows foi instalado
   (`Add-WindowsCapability` com sucesso, regra de firewall
   criada), mas o serviço `sshd` **fica sempre `Stopped`**
   com o erro genérico `CouldNotStartService` — o Windows
   não diz porquê.
3. Na investigação, apareceram dois problemas reais, que
   foram corrigidos sem resolver o arranque:
   - O ficheiro `C:\ProgramData\ssh\sshd_config` **não
     existia** — foi copiado de `sshd_config_default`.
   - As permissões com `icacls` falharam porque o nome do
     grupo em inglês (`Administrators`) não existe no
     Windows em português; com os SIDs
     (`*S-1-5-32-544` / `*S-1-5-18`) as permissões
     foram aplicadas às chaves e ao ficheiro de
     configuração.
   - O script `FixHostFilePermissions.ps1` **não existe**
     nesta instalação, por isso não pôde ser usado.
4. Depois das correções, `sshd.exe -t` não devolveu erro
   (configuração válida), mas `sshd.exe -d` e
   `sshd.exe -d -e` **não devolveram saída nenhuma** e o
   serviço continuou `Stopped`. Sem saída de debug nem
   erro específico, não dá para afirmar qual é a causa
   final — pode ser a conta do serviço, outra permissão
   na pasta `C:\ProgramData\ssh`, ou outra coisa no
   Windows. Ficar a adivinhar comandos às 4h30 não vale
   a pena: o agente local resolve o mesmo problema sem
   precisar do serviço SSH.

Ou seja: o SSH não foi abandonado por ser inseguro — foi
abandonado porque **não arranca nesta máquina e não diz
porquê**, e há uma via mais simples que não precisa dele.

## Segurança e limites

- **Só executa o que está na Sala.** O agente só corre
  comandos que aparecem como mensagens `@terminal` em
  tópicos abertos, escritos por quem tem acesso à Sala.
  Não corre nada sozinho, não lê ficheiros por conta
  própria, não envia nada para fora a não ser a saída do
  comando, de volta para a Sala, e os eventos do Habblaud.
- **Comandos destrutivos são recusados** sem confirmação
  explícita: `del`, `format`, `shutdown`,
  `Remove-Item -Recurse`, `rmdir /s`, `mkfs`, `dd`,
  `reg delete`, `diskpart`, `bcdedit`, `Stop-Computer`,
  `Restart-Computer`, `rm -rf` e semelhantes. Para correr
  um deles, a mensagem tem de conter `!confirmo` — e mesmo
  assim só corre se foi o CEO a escrevê-la na Sala. A
  lista está no script (`BLOCKED`) e é deliberadamente
  curta e legível: **não é uma sandbox**. Quem escreve na
  Sala é o CEO, e o agente executa o que lá está — por
  isso o token e o acesso à Sala são o verdadeiro controlo.
- **Timeout de 60 s** por comando (`CMD_TIMEOUT_MS`) e
  saída limitada a 4000 caracteres. Comandos que ficam
  pendurados (servidores, editores) são cortados ao fim
  do timeout.
- **A credencial é o verdadeiro controlo.** Com `service_role`,
  quem a tem passa por cima do RLS: guardar só no PC do CEO,
  só por variável de ambiente, nunca no chat, em foto, em
  ficheiro ou no repo. Se vazar, gerar uma nova no dashboard
  e trocar a variável. Com token, a exposição é menor (só
  vale para a sessão do CEO) mas ele expira.
- **O token expira com a sessão (via alternativa).** Quando
  expirar, o agente avisa `401` no terminal, mostra o
  diagnóstico (exp, tamanho, formato da chave — sem vazar
  o token) e continua a tentar de 5 em 5 s até receber uma
  credencial nova (parar com `Ctrl+C`, copiar um token novo
  ou trocar para `service_role` e voltar a correr). Com
  `service_role` não há expiração: um `401` aí significa
  chave copiada a meio ou do projeto errado.
- **O agente aparece no Habblaud** enquanto corre: envia
  eventos `start` / `prompt` / `activity` / `idle` /
  `end` para `http://localhost:4747/api/external/events`
  (o caminho oficial de agentes externos), com tool
  `caju` e sessão `caju-sala`. Se o Habblaud estiver
  desligado, o agente continua a trabalhar na Sala — o
  Habblaud é só um espelho, e a falha dele não para o
  agente.
- **Nenhum segredo no repositório.** O script não contém
  token, senha nem `service_role`. A única chave no
  código é a publishable, que já era pública. A `service_role`
  e o token entram só por variável de ambiente, na máquina
  do CEO.

## Rodar sempre ligado depois

O agente arranca sozinho quando o PC liga, pela **Tarefa
Agendada** do Windows (criada em 07/12/2026, decisão do
Yerardo):

- **Nome:** `PROCTYPE Agente Local (Bit)`
- **Disparo:** ao iniciar o PC (`AtStartup`), com
  `StartWhenAvailable` — se o PC estiver desligado à hora,
  corre assim que ligar.
- **Corre como:** utilizador `caju` (S4U, sem senha guardada),
  com privilégios máximos.
- **Comando:** o mesmo launcher que já arrancava o agente à
  mão — `powershell -NoProfile -ExecutionPolicy Bypass -File
  "C:\Users\yerar\AppData\Local\Temp\iniciar-agente.ps1"`
  (o launcher está também no repo, em
  `scripts/iniciar-agente.ps1`). O launcher lê a
  `service_role` do histórico do PowerShell do yerar só em
  memória e lança o `node` destacado, com logs em
  `C:\Users\caju\.proctype\agente-local.log`.
- **Se falhar:** tenta outra vez até 3 vezes, com 1 minuto
  de intervalo.
- **O vigia sobrevive ao reinício:** o `ultimo_visto` fica
  guardado em `C:\Users\caju\.proctype\vigia-estado.json` e
  o agente retoma daí — não perde nem repete mensagens.

**Teste em 07/12/2026:** disparo manual da tarefa com o
agente parado arrancou um agente novo (PID 13288) e o vigia
retomou do `ultimo_visto` sem perder mensagens; a tarefa
ficou `Ready` com último resultado `0`. O arranque real após
reiniciar o PC ainda não foi testado (requer reiniciar o PC)
— a primeira vez que o PC reiniciar, confirmar no log que o
agente voltou a correr.

Ver a tarefa: `schtasks /query /tn "PROCTYPE Agente Local (Bit)" /v`.
Disparar à mão (para testar): `Start-ScheduledTask -TaskName
"PROCTYPE Agente Local (Bit)"` — parar primeiro o agente que
está a correr, para não haver dois agentes a vigiar ao mesmo
tempo.
