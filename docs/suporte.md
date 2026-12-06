# Suporte e pós-venda (Fase 10)

Nova rota **#/suporte** ("Suporte" no menu, em // OPERAÇÃO). Prioridade 4 da
auditoria de 06/12/2026. Quatro abas: **Tickets**, **Pós-venda**,
**Depoimentos** e **Indicações**.

## Tickets

Central de tickets por cliente — a visão geral que faltava: antes, os pedidos
de alteração viviam soltos dentro de cada projeto e não havia como ver tudo o
que estava aberto.

- **Abrir ticket**: cliente (obrigatório), projeto/serviço ligado (opcional),
  tipo (dúvida / erro / pedido de alteração / outro), título, descrição,
  prioridade e responsável. A prioridade define o SLA: alta 8 h, média 24 h,
  baixa 72 h — **horas corridas**, não dias úteis (ver limites).
- **Status**: aberto → em atendimento → aguardando cliente → resolvido →
  fechado. O status muda no próprio ticket.
- **Histórico de respostas**: cada resposta registra autor, data/hora e texto,
  com opção "nota interna" (só para a equipe — não é para encaminhar ao
  cliente). O contato com o cliente continua por WhatsApp, com 1 clique a
  partir do ticket (o botão abre o `wa.me` com o resumo).
- **SLA**: ticket aberto fora do prazo ganha o selo **SLA vencido** na lista e
  no contador do topo. Ticket resolvido/fechado não conta como vencido.
- **Pedido de alteração vira ticket**: de dois jeitos, sem duplicar o texto —
  no modal do serviço, botão **→ ticket** ao lado de cada pedido; ou no ticket
  novo, escolhendo o projeto e o pedido (o título e a descrição são
  preenchidos sozinhos). O pedido ganha o selo "ticket" no serviço e o ticket
  aponta para o projeto. Um pedido só vira ticket uma vez.

## Pós-venda / upsell

Princípio 5 do cérebro: todo projeto entregue vira oferta de plano mensal.

- Ao arrastar o projeto para **Concluído** em Serviços, a tela abre a
  sugestão de oferta na hora: plano mensal (do catálogo), valor e resultado
  (em análise / aceito / recusado / não ofertado). Fechar com "Agora não" não
  registra nada — o projeto continua pendente na aba.
- A aba **Pós-venda** lista os projetos concluídos sem oferta ("A ofertar") e
  o histórico de ofertas registradas. Registrar a oferta marca o item 12 do
  checklist do projeto ("Oferta de plano mensal").
- **Nada é enviado sozinho**: não há mensagem automática ao cliente. A oferta
  é feita por WhatsApp/ligação e só o resultado é registrado aqui.

## Depoimentos

- Por cliente: texto (com as palavras do cliente), data, onde pode usar (site
  / Instagram / ambos) e **autorização de uso**. Sem a autorização marcada, o
  depoimento aparece como "sem autorização" e **não pode ir para site nem
  Instagram**.
- Peça o depoimento depois da entrega — ele alimenta o site e o Instagram.

## Indicações

- Quem indicou (cliente), quem chegou (nome, e o cliente se já estiver
  cadastrado), data, status (chegou / fechou / perdido) e observações.
- Política (Tabela de Preços): **10% off para quem indica e para quem
  chega**. Registrar aqui **não aplica o desconto** — ele é aplicado à mão no
  orçamento. Confira antes de fechar.

## Permissões por cargo

| Cargo | Tickets | Pós-venda | Depoimentos | Indicações |
|---|---|---|---|---|
| CEO / gerente | tudo | tudo | tudo | tudo |
| Comercial | grava | grava | grava | grava |
| Financeiro | só lê | só lê | só lê | só lê |
| Operação | grava | só lê | só lê | só lê |
| Agente (IA) | só lê | — | — | — |

A mesma tabela está em `js/cargos.js` e no banco
(`supabase/fase10-suporte.sql`, função `pode()`).

## Dados

Tudo nas coleções `tickets`, `posvenda`, `depoimentos` e `indicacoes` da tabela
genérica `registros` — nenhuma tabela nova. Sincronização, tempo real e backup
`.json` já cobrem as coleções novas sozinhos.

## Limites honestos (o que esta fase NÃO faz)

- **SLA em horas corridas**: 8/24/72 h contam fim de semana e feriado. Não há
  cálculo de dias úteis (o banco tem `sla_prazo` com feriados nas aprovações,
  mas os tickets não usam — ficaria para uma próxima fase).
- **Sem portal do cliente**: o cliente não vê nem responde o ticket no
  sistema. As respostas são registro interno; a conversa continua no WhatsApp.
- **Plano aceito não vira cobrança sozinho**: quando o cliente aceita o plano
  mensal, lance a recorrente/assinatura no Financeiro à mão. O sistema só
  registra a oferta e o resultado.
- **Desconto de indicação não é aplicado sozinho**: o registro serve para
  lembrar; o desconto entra no orçamento manualmente.
- **Sem notificações**: ticket com SLA vencido aparece no contador da tela,
  mas não gera notificação nem aviso no Painel (as regras de aviso são a
  Prioridade 7 da auditoria).
- **Sem anexo no ticket**: foto/arquivo continua no BATE PAPO ou no Drive, com
  o link colado na descrição.

## O que falta (depois do merge)

1. **Rodar `supabase/fase10-suporte.sql` no SQL Editor do Supabase**
   (reexecutável, não apaga dados). Antes dele, só CEO e gerente sincronizam
   tickets, ofertas, depoimentos e indicações. Sem o banco on-line (só neste
   navegador), tudo funciona sem rodar nada.
2. **Juntar o `pode()` com os PRs #8 e #10**: quem mergear por último precisa
   somar as coleções `docs` (Fase 8) e `metricas_instagram` + escrita do
   agente em `conteudo` (Fase 9) a este SQL antes de rodar — o aviso está no
   cabeçalho do arquivo.
3. Testar ao vivo: abrir um ticket, virar um pedido de alteração em ticket,
   concluir um projeto e registrar a oferta, registrar um depoimento e uma
   indicação — como CEO e como comercial/operação.
