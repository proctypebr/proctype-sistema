# Fase 12 — Automações e avisos, metas por pessoa, busca global e backup

Última fase da construção do sistema. Prioridades 7 e 8 da auditoria de
06/12/2026. Base: main `1596474` (Fases 6 e 7 mergeadas).

## Regras de automação (sem IA, sem custo, sem envio automático)

Só regras sobre dados que já existem. O aviso é o sistema a mostrar o que
precisa de atenção; o envio (WhatsApp, e-mail) continua manual, pelo link
`wa.me`, porque não há API oficial de WhatsApp.

| Regra | Dispara quando | Quem recebe (sino) |
|---|---|---|
| Lead parado há 7 dias | Cliente em etapa ativa sem contacto registado há 7+ dias (usa `ultimo_contato_em` da Fase 7 ou a data de criação) | CEO, gerente, comercial |
| Proposta sem resposta há 3 dias | Orçamento `enviado` há 3+ dias | CEO, gerente, comercial |
| Projeto parado na mesma etapa há 7 dias | Serviço fora de `concluído` sem mudar de etapa há 7+ dias | CEO, gerente, operação |
| Retorno de cliente vencido | Data de retorno na ficha do cliente já passou | CEO, gerente, comercial |
| Mensalidade vencida → cobrança | Conta a receber vencida / mensalidade sem cobrança gerada | CEO e financeiro — **é a Fase 11, não duplicada aqui** |

Onde ver os avisos:

- **Painel**: cartão "Automações" com os projetos parados e o lembrete de
  backup. Os avisos de CRM (lead parado, proposta, retorno) continuam na
  caixa de follow-up da Fase 7 — não se duplicam.
- **`#/automacoes`** (só CEO/gerente): lista das regras com ligar/desligar,
  os avisos ativos agora, as metas e o backup.
- **Sino**: com o SQL desta fase rodado, os mesmos avisos chegam como
  notificações do tipo `automacao` (um por item, sem repetir enquanto o
  anterior estiver sem ler). Sem o SQL, os avisos só aparecem no Painel e
  em `#/automacoes`, calculados na hora — nada quebra.

Desligar uma regra só esconde os avisos dela; nada é apagado e a regra pode
ser ligada de novo. A função do banco (`varrer_automacoes`) não conhece o
interruptor do navegador: se uma regra estiver desligada cá, o aviso local
some, mas o sino pode trazer um aviso criado antes de desligar — basta
marcá-lo como lido.

### Projeto parado: como se conta o tempo

Não havia data de mudança de etapa nos projetos. A fase carimba dois campos
novos no projeto (`etapa_desde` e `_etapa_vista`) sempre que a etapa muda:
ao arrastar no quadro, ao guardar no formulário e ao aprovar um orçamento
(que cria o serviço). Projetos antigos, sem o carimbo, começam a contar na
primeira varredura desta fase — ou seja, um projeto parado há meses só
avisa 7 dias depois de esta fase entrar no ar. É o comportamento honesto
possível sem inventar datas; no banco, a função usa `etapa_desde` e, sem
ela, a data de início do projeto.

## Metas por pessoa e KPIs

- **Meta mensal por membro** (além da meta geral da empresa, que continua
  em Configurações): edita-se em `#/automacoes`, guarda-se em
  `db.config.metas` (e-mail → R$/mês) e sincroniza como o resto da
  configuração. Em branco = sem meta.
- **KPIs do mês por pessoa** (secção no Painel e em `#/automacoes`):
  leads, propostas enviadas, fechamentos, faturamento no mês e % da meta,
  projetos concluídos.

Regra de atribuição — ler com atenção, porque o sistema não guarda "dono"
do lead:

- **Leads, propostas, fechamentos e faturamento**: o cliente pertence a
  quem registou a **última atividade dele no CRM** (Fase 7). Sem atividade
  registada, o cliente não é atribuído a ninguém e os valores ficam a zero
  para toda a gente. Propostas e fechamentos contam os orçamentos do mês
  (enviados e aprovados) dos clientes da carteira da pessoa; o faturamento
  é a soma dos aprovados.
- **Projetos concluídos**: contam pelo **nome do responsável** do projeto
  (total acumulado, não só do mês) — o sistema não guarda a data em que o
  projeto foi concluído. Se o nome do responsável não for igual ao nome do
  membro, o projeto não conta para ninguém.
- **Sem banco on-line** (ou sem atividades registadas), a tabela mostra a
  nota e os valores por pessoa ficam a zero. Nada é inventado para
  preencher.

## Busca global

Campo na barra lateral, por cima do menu — sempre visível, em qualquer
tela. Escreva 2 ou mais letras: procura em **clientes** (nome, empresa,
WhatsApp, nicho, observações), **projetos** (título, cliente, serviço,
notas), **orçamentos** (número, título, cliente), **tarefas** (título, no
banco) e abre o item ao clicar (cliente, orçamento, serviço e tarefa abrem
o detalhe; `?id=` foi acrescentado a Orçamentos e Serviços para isso).

- **Tickets** (Fase 10, PR #11) e **notas do conhecimento** (Fase 8,
  PR #8): a busca procura nessas coleções quando elas existirem — acende
  sozinha depois de mergear esses PRs, sem mudar código. Até lá, não
  aparece nada desses grupos.
- **Tarefas** vivem na tabela do banco, não no `db` local: sem banco
  on-line, a busca de tarefas não devolve nada (o resto continua).
- A busca de cada tela não foi mexida.
- Teclado: ↓/↑ para navegar, Enter abre o primeiro (ou o selecionado),
  Esc fecha.

## Backup automático

Honesto: **não há backup automático para o Drive**. O sistema é estático
(HTML/JS puro, sem servidor próprio) e não tem credencial do Google Drive;
não dá para enviar o ficheiro sozinho a partir do navegador sem expor
segredos ou depender de uma ponte externa. O que existe:

- **Botão "Baixar backup (.json)"** em Configurações e em
  `#/automacoes` — o mesmo formato de sempre — que regista a data do
  último backup.
- **Lembrete semanal**: com o lembrete ligado (é o padrão), o Painel
  avisa quando o último backup tem mais de 7 dias, e a barra lateral
  continua a avisar como antes. O lembrete desliga-se em `#/automacoes`.
- A rotina continua a ser: baixar toda sexta e guardar o ficheiro no
  Drive, à mão.

Para automatizar de verdade seria preciso uma ponte fora do sistema (por
exemplo, um script no PC da PROCTYPE que descarrega o `.json` e o envia
para o Drive com credencial própria) — isso não faz parte desta fase e
não foi inventado aqui.

## O que muda / o que NÃO muda

Muda: `js/automacoes.js` (novo), `supabase/fase12-automacoes.sql` (novo),
`docs/automacoes.md` (este ficheiro); `index.html` (entrada de menu,
campo de busca, 1 script); `js/cargos.js` (1 linha: `#/automacoes` só
CEO/gerente); `js/painel.js` (2 hooks); `js/config.js` (botão de backup
passa a usar `App.baixarBackup` + interruptor do lembrete);
`js/orcamentos.js` (abrir por `?id=` + carimbo `etapa_desde` no serviço
criado ao aprovar); `js/servicos.js` (abrir por `?id=` + carimbo
`etapa_desde` ao mudar de etapa).

NÃO muda: nenhuma rota nova além de `#/automacoes`; nenhuma tabela nova;
a função `pode()` não muda (não há coleção nova); nenhum preço; nenhuma
coleção nova em `core.js` (regras e metas vivem em `db.config`, cujos
valores por omissão ficam em `js/automacoes.js`); nada é enviado nem
baixado sozinho; a busca de cada tela fica como está.

## O que falta (depois do merge)

1. **Rodar `supabase/fase12-automacoes.sql`** no Supabase (quem mergear;
   a Caju não tem acesso ao Dashboard). Sem ele, o sino não recebe os
   avisos desta fase.
2. **Ícone do tipo `automacao` no sino**: acrescentar `automacao: '⚙'`
   ao mapa `ICONE` em `js/notificacoes.js` (1 linha) — só depois de
   mergear o PR #12, que também mexe nesse ficheiro.
3. **Juntar os `pode()`**: quem rodar os SQLs por último tem de garantir
   que a versão final do `pode()` contenha as coleções de TODAS as fases
   (8, 9, 10 e 11). Esta fase não toca no `pode()`.
4. **Data de conclusão do projeto**: guardar `concluido_em` ao concluir
   permitiria o KPI "projetos concluídos no mês" em vez do total.
5. **Dono do lead**: guardar um responsável no cliente tornaria a
   carteira explícita em vez de derivada da última atividade.
6. **Backup automático para o Drive**: precisa de uma ponte externa com
   credencial própria (fora do sistema estático).
