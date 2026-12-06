# Conteúdo — calendário editorial + métricas do Instagram (Fase 9)

Nova rota `#/conteudo` ("Conteúdo" no menu, grupo // VENDAS). Duas abas:
**Calendário editorial** e **Métricas do Instagram**.

## De onde vêm as peças iniciais

Na primeira abertura da tela (por alguém que pode gravar em `conteudo`:
CEO, gerente ou Caju), o sistema semeia o calendário de 30 dias do cérebro
e marca `config.sementeConteudo = 2026-12-06` para não semear de novo.
Fonte: **"Calendário Editorial 30 dias"** do vault (modificado 01/12/2026) —
ritmo seg/qua/sex no feed (+ sábado opcional) e stories todo dia, 4 semanas
temáticas (1 Apresentação, 2 Educação, 3 Prova e IA, 4 Oferta), janela
**07/12/2026 (seg) a 05/01/2027 (ter)**. O especial de Natal
("Vídeo de Natal 3D da sua loja — R$ 120", válido até 20/12) entra em
14/12; "Comece o ano com site novo" entra em 04/01.

- **18 peças de feed** — títulos e formatos exatamente como no documento
  do cérebro. Hora prevista 19:00 (o documento sugere 12h ou 19h–21h;
  validar com os insights do perfil).
- **30 stories** — um por dia, com o texto do documento.
- **8 artes prontas sem data ("banco de artes")** — os posts P03–P15 da
  pasta Posts que não tinham encaixe no calendário (P03, P04, P05, P06,
  P08, P13, P14, P15), com status **arte pronta**. Para encaixar uma delas,
  edite a peça e ponha uma data.
- **1 leitura de métricas** (baseline): 05/12/2026, 6 seguidores — da
  auditoria do Instagram (05/12/2026: 4 posts e 6 seguidores). Alcance,
  visualizações e interações ficam em branco: não foram medidos, e em
  branco aparece como "—", nunca como zero inventado.

Todas as peças nascem com status **ideia** e sem aprovador.

## De onde sai a arte (P03–P15)

A arte pronta vive na pasta **Posts** do Drive
(https://drive.google.com/drive/folders/1K6infJkTdui3Ipk4WXQ-6y0ZqlueMi7J)
— cada post tem imagem + texto. Títulos conferidos lá em 06/12/2026:

| Post | Título |
|---|---|
| P03 | Venda pelo WhatsApp, sem taxa |
| P04 | Agenda cheia, sem ligação |
| P05 | Sistemas sob medida |
| P06 | Seu site sempre em dia |
| P07 | Vídeos 3D, cena por cena |
| P08 | Simples, do início ao fim |
| P09 | Tudo que a PROCTYPE faz |
| P10 | Nota alta, nenhum site |
| P11 | Escaneou, escolheu |
| P12 | Seu site começa em uma conversa (vale a v3) |
| P13 | Pesquise o nome do seu negócio |
| P14 | O teste do celular em 4 perguntas |
| P15 | O site responde por você |

Quando um post casa com o tema de uma peça do calendário, a peça aponta
para ele no campo **postId** e o link da arte abre o documento no Drive:
P09 → "Prazer, PROCTYPE" (07/12), P07 → "Foto → vídeo 3D" (09/12),
P10 → "5 sinais de que precisa de site" (14/12), P12 → "Do briefing ao ar
em 5 dias" (21/12), P11 → "Pare de mandar cardápio em PDF" (26/12).
Isso é uma **sugestão de arte** — quem confirma é a reunião de criativo.
Peças sem P correspondente mostram "a produzir pelo Lopez".

## O fluxo (quem faz o quê)

- **Lopez** produz a arte e deixa na pasta Posts (responsável das peças).
- **Caju** agenda e publica (e lança as métricas — ver abaixo).
- **Yerardo** decide quais posts vão, na **reunião de criativo, todo dia
  às 9h30 no BATE PAPO**. Nada é publicado sem o "aprovado": peça sem
  aprovador aparece como **Aguardando decisão**; ao registrar quem aprovou
  (Yerardo ou Natan), a peça mostra "Aprovado por …" e a data da aprovação.

Status da peça: `ideia → arte pronta → agendado → publicado`. Muda no
formulário de edição da peça.

## Métricas do Instagram

Aba **Métricas do Instagram**: seguidores, alcance, visualizações e
interações, com a **última atualização** (data + quem lançou) em destaque
e o histórico completo abaixo. Para registrar, preencha data + valores e
salve; uma leitura na mesma data substitui a anterior (não duplica).
Deixe em branco o que não foi medido.

**Limite honesto: o sistema não lê a API do Instagram.** É um site
estático (HTML/JS puro, sem servidor); não há leitura ao vivo de
seguidores, alcance ou posts. Quem atualiza é o Caju (que tem o acesso ao
Instagram) ou quem preencher na tela. A rotina do Lopez é resumir as
métricas toda segunda às 9h — o lançamento aqui é o lugar onde esse
resumo fica guardado.

## Dados (sem duplicar fonte)

- Peças: coleção **`conteudo`** em `registros` — a **mesma** que o Painel
  da equipe já lia para "a peça de amanhã" (`js/painel-equipe.js`).
  A Fase 9 só acrescentou os status `ideia`, `arte pronta` e `publicado`
  ao mapa de status do Painel; a leitura continua sendo da mesma coleção.
- Métricas: coleção nova **`metricas_instagram`** em `registros`.
- Nenhuma tabela nova no Supabase. O `js/sync.js` já sincroniza qualquer
  coleção de `App.db`; o SQL `supabase/fase9-conteudo.sql` só atualiza a
  função `pode()` com as permissões (rode-o depois do merge — ver o
  cabeçalho do arquivo, inclusive o aviso sobre o PR #8).

## Permissões

- CEO/gerente: tudo. Comercial, financeiro e operação: leem peças e
  métricas, não gravam. **Agente (Caju): grava `conteudo` e
  `metricas_instagram`** (agenda os posts e lança as métricas) e lê
  clientes — espelhado em `js/cargos.js` e no SQL.
- O Lopez ainda não tem login próprio no sistema: se ele passar a editar
  peças direto aqui, o papel dele precisa ganhar escrita em `conteudo`
  (em `js/cargos.js` e no `pode()` do banco).

## O que falta (não inventado aqui)

- **Sem leitura ao vivo do Instagram nem do Drive**: métricas são
  manuais; links da pasta Posts abrem o Drive, mas o sistema não sabe se
  uma arte mudou lá — se mudar, o conteúdo novo está no link, não aqui.
- **Sem agendamento automático**: o Caju agenda no Meta Business Suite
  (grátis), como diz o documento do cérebro. O status `agendado` aqui é
  só o registro de que foi agendado lá.
- **Sem publicação automática** nem envio para o Instagram: publicar
  continua sendo ação humana no app/site do Instagram.
- **Sem gráficos de evolução**: o histórico existe (tabela); um gráfico
  de seguidores/alcance por semana é um próximo passo pequeno.
- A semente cobre 07/12/2026 a 05/01/2027. O próximo ciclo (janeiro em
  diante) precisa ser criado — copiar as peças e mudar as datas, ou
  semear um novo ciclo quando o cérebro tiver o próximo calendário.
