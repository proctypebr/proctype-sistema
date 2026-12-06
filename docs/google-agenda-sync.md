# Agenda do sistema ↔ Google Calendar (Google Agenda) — sincronização nos dois sentidos

**Correção do Yerardo (06/12/2026): não é a agenda do Gmail, é a
mesma agenda do Google — Google Calendar / Google Agenda.** O Gmail
é só e-mail; a sincronização é com o Google Calendar. Os convites
de reunião chegam aos participantes pelo próprio Google Calendar
(`sendUpdates`), não por um e-mail enviado à mão.

## Estado verificado em 06/12/2026 — NÃO conectado, nada inventado

- `hatch_gws_cli calendar status` → `{"status":"not_connected",
  "reason":"google_calendar is not connected"}`
- `hatch_gws_cli gmail status` → `{"status":"not_connected",
  "reason":"gmail is not connected"}`
- **Conta Google da PROCTYPE: ainda não conhecida.** Não há nenhuma
  conta Google ligada a este Muse, por isso não se sabe qual é o
  e-mail da conta nem qual é o calendário ("primary" ou outro).
  Não inventei nenhuma conta nem calendário aqui. A conta é a que
  o Yerardo ligar no passo 1 abaixo — confirmar na tela de
  consentimento do Google qual conta é (espera-se a conta da
  PROCTYPE, a mesma do `contato@proctype.com.br`, mas isso é para
  confirmar, não um fato).
- **Calendário de destino: a definir depois da conexão.** Depois de
  ligar, listar com `calendarList list` e escolher o calendário da
  PROCTYPE (o `primary` da conta ligada, salvo decisão diferente
  do Yerardo). Nada neste PR aponta para um calendário específico.

## Passo 1 — ligar o Google Calendar (só o Yerardo, fora do repo)

1. Abrir: [Connect Google Calendar](https://agent.meta.ai/connectors/connect/google_calendar)
2. Escolher a conta Google da PROCTYPE na tela do Google e aceitar.
3. Depois, no Muse, rodar `calendar status` de novo para confirmar
   `connected`, e `calendarList list` para ver os calendários.
4. Dizer ao Caju qual calendário é o da PROCTYPE.

Sem este passo, **nenhuma sincronização acontece** — nem para um
lado nem para o outro. Nenhuma credencial foi pedida, recebida ou
guardada neste trabalho.

## O que é sincronizado nos dois sentidos (desenho, quando ligado)

| Campo | Agenda do sistema (`db.eventos`) | Google Calendar |
|---|---|---|
| Título | `titulo` ("Reunião — <chat>") | `summary` |
| Data/hora | `data` (AAAA-MM-DD) + `hora` (HH:MM) | `start.dateTime` / `end.dateTime` (fuso America/Sao_Paulo) |
| Participantes | `obs` (nomes + e-mails do chat) | `attendees[].email` |
| Assunto/link | `obs` | `description` |
| Tipo | `tipo: 'reuniao'` | evento comum, `transparency: opaque` |
| Ligação entre os dois | `google_event_id` (campo novo no objeto local, sem tabela nova) | `id` do evento no Google |

- **Sistema → Google:** reunião marcada no Bate Papo (botão
  "📅 Marcar reunião") aparece no Google Calendar, com os
  participantes como convidados.
- **Google → Sistema:** reunião criada/alterada/cancelada no
  Google Calendar aparece na Agenda do sistema, com o mesmo
  título, data/hora e participantes.
- **Sem duplicar:** a ligação é o `google_event_id`. Sem ele,
  compara-se título + data + hora. Alteração move o evento dos
  dois lados; cancelamento num lado cancela no outro (com
  `sendUpdates: all`, os convidados são avisados).

## Bloqueio honesto — por que a sincronização total NÃO está neste PR

A Agenda do sistema **é local**: `db.eventos` vive no navegador
onde o sistema foi aberto (`A.save()`, `js/data.js`, `js/agenda.js`)
e **não** vai para o Supabase — o `js/sync.js` só liga o Supabase
para autenticação, membros e Sala. O Muse, do lado de fora, não
consegue ler nem escrever no navegador do Yerardo.

Por isso, mesmo com o Google Calendar ligado, a sincronização
total nos dois sentidos **precisa de uma decisão do Yerardo**
antes de ser construída:

- **Opção A (só saída, já possível depois do passo 1):** o Muse
  cria o evento no Google Calendar quando o Yerardo pede no chat
  ("cria no Google essa reunião de amanhã às 14h com o Natan"),
  com `events insert` (`calendarId`, `summary`, `start`, `end`,
  `attendees`, `sendUpdates: all`). A reunião continua a existir
  na Agenda do sistema e no Google, mas nada as mantém ligadas
  sozinhas — se mudar num lado, o outro não muda.
- **Opção B (dois sentidos de verdade, recomendada):** mover os
  eventos da Agenda para uma tabela no Supabase (tabela nova +
  SQL novo + `sync.js` a ler/escrever lá), e uma ponte do Muse
  (verificação agendada) que compara Supabase ↔ Google Calendar
  e cria/altera/cancela dos dois lados. É um trabalho maior, com
  tabela nova, e precisa da aprovação do Yerardo — **não está
  neste PR**.

Até lá, o que este PR entrega é: o botão "Marcar reunião" no
Bate Papo cria o compromisso na Agenda do sistema, com os
participantes do chat, e a Opção A fica disponível assim que o
Google Calendar for ligado.
