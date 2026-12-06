# Agenda do sistema ↔ Google Calendar — sincronização nos dois sentidos (Fase 6)

> Substitui o "Bloqueio honesto" de `docs/google-agenda-sync.md` (o desenho
> de lá continua válido; o que faltava era a implementação, que é esta
> Fase 6). Google Calendar já conectado: conta **proctypebr@gmail.com**,
> calendário **primary**.

## O problema que isto resolve

A Agenda do sistema era local: cada navegador tinha os seus
compromissos (`db.eventos`) e ninguém via os dos outros. Um evento
criado no Google Calendar não aparecia no sistema, e uma reunião
marcada no Bate Papo não aparecia no Google.

Depois desta fase, os compromissos vivem também no banco
(`agenda_eventos`, no Supabase), e a ponte leva-os para o Google
Calendar e traz os de lá. Todo mundo vê o mesmo.

## Como funciona

```
Bate Papo "Marcar reunião" / Agenda do sistema
        │  js/sync.js (Sync.agenda) — grava e lê agenda_eventos
        ▼
Supabase · tabela agenda_eventos  ◄──►  ponte (scripts/ponte-agenda-google.mjs)
                                          │  compara e aplica dos dois lados
                                          ▼
                                   Google Calendar (primary)
```

1. **Sistema → banco:** ao salvar um compromisso na Agenda (ou ao
   marcar reunião no Bate Papo), o `Sync.agenda.salvar()` grava a
   linha em `agenda_eventos`. Ao apagar, marca `cancelado = true`
   quando o evento já está no Google (é o cancelado que diz à ponte
   para cancelar lá), ou apaga a linha quando só existe no sistema.
2. **Banco → sistema:** ao abrir o sistema, o `Sync.agenda.carregar()`
   junta os eventos da tabela com os locais (sem duplicar) e o tempo
   real atualiza a tela quando outro sócio muda um evento. O botão
   **↻ Sincronizar** na Agenda puxa na hora. Evento que já está no
   Google aparece com **◍** no calendário e "· Google" na lista.
3. **Banco ↔ Google (a ponte):** `scripts/ponte-agenda-google.mjs`
   compara as linhas com os eventos do Google e cria / altera /
   cancela dos dois lados. A chave é o `google_event_id`: é por ele
   que a ponte sabe que a linha e o evento são o mesmo compromisso.
   Sem ele, compara título + início. Conflito (mudou dos dois lados):
   vence o lado alterado por último.

## O que muda nesta fase

- **Novo:** `supabase/fase6-agenda-sync.sql` — tabela `agenda_eventos`
  (ver o cabeçalho do SQL para as colunas e as regras de acesso).
- **Novo:** `scripts/ponte-agenda-google.mjs` — a ponte (ver abaixo).
- **Alterado:** `js/sync.js` — `Sync.agenda` (carregar/salvar/excluir,
  tempo real da tabela). `js/agenda.js` — salva/apaga também no
  banco, botão ↻ Sincronizar, marca ◍ nos eventos do Google.
  `js/sala.js` — só o comentário do "Marcar reunião" (o botão já
  criava o compromisso; agora ele vai também para o banco).
- **Não muda:** o resto do sistema (clientes, orçamentos, projetos,
  financeiro, Sala), o `registros` do `sync.js` nem o funcionamento
  local da Agenda.

## O que NÃO é automático (limites honestos)

- **A ponte não roda sozinha.** Ela é um script que o Muse corre;
  ainda não há nenhum cron ou hook ativado para a chamar. Sem ela
  correr, o sistema e o banco ficam sincronizados, mas o Google
  Calendar não. Ativar a verificação agendada é o próximo passo
  (decisão do Yerardo — ver "Falta fazer").
- **Sem a Fase 6 rodada no Supabase, nada disto acontece** — e o
  sistema continua exatamente como antes (só neste navegador). Os
  erros da Agenda no banco só vão para o console, nunca travam a tela.
- **Só eventos com hora sincronizam.** Eventos de dia inteiro no
  Google são ignorados (a Agenda do sistema sempre tem hora).
- **A janela da ponte é de 90 dias para a frente** (`JANELA_DIAS`):
  evento do Google fora da janela não é visto.
- **Apagar a linha direto no banco NÃO cancela no Google.** O
  cancelamento tem de passar pelo `cancelado = true` (botão Excluir
  na Agenda) ou pelo cancelamento no Google.
- **A Agenda do sistema não apaga eventos do Google sozinha** — só
  através da ponte, e só os eventos que ela própria criou ou ligou.

## Passo a passo — rodar o SQL no Supabase (só o Yerardo)

1. Abrir o Supabase (projeto da PROCTYPE) → **SQL Editor** → **New query**.
2. Colar o conteúdo de `supabase/fase6-agenda-sync.sql` e correr.
   Esperado: `Success. No rows returned` (o arquivo pode rodar de
   novo sem apagar dados).
3. Confirmar em **Table Editor** que a tabela `agenda_eventos`
   existe (vazia, 0 linhas) e que o RLS está habilitado.
4. Abrir o sistema, ir à **Agenda** e tocar em **↻ Sincronizar**.
   Os compromissos já marcados continuam lá; os próximos já vão
   para o banco.

## A ponte — como rodar (na VM do Muse)

```sh
# Só o plano, sem mudar nada em nenhum dos lados:
SUPABASE_SERVICE_ROLE_KEY="<service_role>" node scripts/ponte-agenda-google.mjs --dry-run

# Uma passagem a sério (cria/altera/cancela dos dois lados):
SUPABASE_SERVICE_ROLE_KEY="<service_role>" node scripts/ponte-agenda-google.mjs

# Repetir de 5 em 5 minutos (para testar; não é o modo final):
SUPABASE_SERVICE_ROLE_KEY="<service_role>" node scripts/ponte-agenda-google.mjs --intervalo-ms 300000
```

- `SUPABASE_SERVICE_ROLE_KEY` é a chave **service_role** do Supabase.
  Só por variável de ambiente, nunca no arquivo, no chat ou no repo
  (igual ao `agente-local.mjs`). Sem ela, o script recusa-se a
  correr: a chave publishable sozinha não grava (o RLS exige usuário
  logado).
- O Google é acessado pelo `hatch_gws_cli` (o mesmo comando que o
  Muse usa). `GWS_CLI`, `GOOGLE_CALENDAR_ID` e `JANELA_DIAS` podem
  mudar por variável de ambiente.
- Cada passagem imprime um resumo (`banco`, `google`, `acoes`,
  `por_acao`) e uma linha por ação.

## Falta fazer (não está neste PR)

1. **Rodar o SQL** no Supabase (passo a passo acima, só o Yerardo).
2. **Ativar a ponte sozinha:** um cron ou hook do Muse que corra a
   ponte de tempos em tempos (ex.: de 5 em 5 minutos) e só acorde o
   Caju quando houver algo para decidir. Sem isto, o Google só
   sincroniza quando alguém corre a ponte à mão.
3. **Primeira sincronização:** depois do SQL rodado, correr a ponte
   uma vez com `--dry-run`, conferir o plano, e só depois sem ele —
   para os eventos que já estão no Google (reuniões de terça às 19h
   e Planejamento 2027 em 29/12) aparecerem no sistema sem duplicar.
