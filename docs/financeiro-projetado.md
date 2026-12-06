# Financeiro projetado — Fase 11 (DRE, fluxo de caixa projetado, cobrança automática)

Nova aba **"Projeção"** na rota `#/financeiro` (mesma rota, sem rota nova),
mais avisos automáticos de cobrança no Painel e no sino. Prioridade 6 da
auditoria de 06/12/2026.

## O que tem na aba Projeção

Tudo é calculado na hora, a partir dos dados que já existem. Sem dado
lançado, o número fica em zero — nada é inventado.

### DRE do mês

Receita bruta por categoria (Receita-Projeto, Receita-Recorrente, Outras
entradas) − custos diretos (Freelancer) = margem bruta − despesas
operacionais (Ferramenta/Assinatura, Marketing, Materiais,
Domínio/Hospedagem, Outras saídas) = lucro operacional − reserva de
impostos (% configurado, só quando há lucro) = lucro líquido.

É a mesma convenção do "Fechamento do mês": retirada dos sócios e reserva
de impostos ficam fora do operacional. Abaixo da DRE aparece a margem
operacional e a comparação com o mês anterior (receita e lucro).

### Fluxo de caixa projetado · próximos 3 meses

A partir do mês selecionado no topo do Financeiro. Para cada mês:

- **Parcelas de projetos** — contas a receber abertas com vencimento no
  mês e ligadas a orçamento/projeto. Ao aprovar um orçamento, as parcelas
  já nascem como contas (ver `App.orcAprovar`), por isso entram aqui.
- **Mensalidades (recorrentes)** — contas de recorrência já geradas para o
  mês + planos ativos que ainda não viraram conta no mês (mesma regra do
  botão "Gerar cobranças do mês": não conta duas vezes o que já foi gerado).
- **Outras contas a receber** — contas avulsas abertas no mês.
- **Contas a pagar** — contas abertas com vencimento no mês.
- **Assinaturas / ferramentas** — assinaturas ativas: mensal entra todo
  mês; anual só no mês do vencimento. Se a conta do mês já foi gerada,
  não entra de novo.
- **Saldo do mês** e **saldo acumulado**, partindo do **caixa lançado até
  hoje** (entradas − saídas de todos os lançamentos).

### Custo por projeto · realizado x orçado

- **Orçado** — horas e custo direto vêm do **catálogo**: cada item do
  orçamento aponta para o serviço (`ref`) e o sistema soma `qtd × horas`
  e `qtd × custo`. Valor orçado = total do orçamento. Item digitado à mão
  (sem `ref`) não entra no orçado de horas/custo.
- **Realizado** — recebido = contas do projeto já baixadas (ver
  `App.pagoProjeto`); custos = saídas lançadas com o projeto (a baixa de
  uma conta do projeto já carimba o `projetoId` no lançamento).
- **Margem orçada** = valor orçado − custo orçado. **Margem realizada** =
  recebido − custos lançados.
- Projeto criado à mão (sem orçamento) mostra valor/recebido/custos e
  deixa o orçado em branco.

### Custo por cliente

A mesma conta agregada por cliente: valor orçado, recebido, a receber,
custos lançados e margem (recebido − custos).

## Cobrança automática — o que é automático e o que não é

**Automático é só o aviso.** Ninguém precisa clicar em "Lembrar" para o
sistema perceber que há algo a cobrar. O aviso nasce quando alguém abre o
sistema (e a cada 30 min com ele aberto) e aparece em três lugares:

1. **Painel** — cartão "Cobranças automáticas" (mesmo padrão do
   "Follow-ups do CRM"), com o botão "Lembrar" por item.
2. **Aba Projeção** — cartão "Cobranças automáticas".
3. **Sino (central de notificações)** — tipo novo `cobranca`, ícone `$`,
   com link para a Projeção. Só depois de rodar o SQL da fase (abaixo).

Regras do aviso:

1. Conta a receber **vencida** (aberta, vencimento passado).
2. Conta a receber **vencendo hoje ou em até 2 dias**.
3. Plano recorrente ativo cuja **mensalidade do mês corrente ainda não
   foi gerada** (falta clicar em "Gerar cobranças do mês").

**O envio continua manual.** Não há envio automático de WhatsApp: não há
API oficial e o chatbot não é serviço ativo. Cada aviso tem o botão
"Lembrar", que abre o WhatsApp com a mensagem pronta (mesmo texto do
botão "Lembrar" da aba "A receber"). Nada é disparado sozinho, nenhuma
conta é baixada sozinha.

## Rodar o SQL (passo do Yerardo)

1. Abrir o SQL Editor do Supabase.
2. Colar o conteúdo de `supabase/fase11-financeiro.sql` e rodar.
   Pode rodar de novo: não apaga dados.
3. Sem rodar, o sistema continua a funcionar: o sino não recebe os
   avisos de cobrança (a função `notificar_cobrancas` não existe e o
   navegador só regista isso no console), mas os avisos continuam
   visíveis no Painel e na aba Projeção.

O SQL cria só a função `public.notificar_cobrancas()` — **nenhuma tabela
nova**, nenhuma mudança em `pode()` (não há coleção nova; o cargo
financeiro já lê e grava contas, lançamentos, recorrentes e assinaturas).
A função é `security definer` e só pode ser chamada por quem fez login.

**Atenção — quem rodar os SQLs por último:** as Fases 8, 9 e 10 recriam
a função `pode()` cada uma com as suas coleções (`docs`;
`metricas_instagram`; `tickets`/`posvenda`/`depoimentos`/`indicacoes`).
Esta fase não toca no `pode()`. A versão final do `pode()` no banco
precisa conter as coleções de **todas** as fases juntas — rodar só o
arquivo de uma fase por cima apaga as coleções das outras.

## De onde vem cada número (resumo)

| Número | Origem |
|---|---|
| Receita / custos / despesas (DRE) | `lancamentos` do mês, por `categoria` |
| Parcelas de projetos (fluxo) | `contas` a receber abertas, com `orcamentoId`/`projetoId` |
| Mensalidades (fluxo) | `contas` com `recId` + `recorrentes` ativos sem conta no mês |
| Contas a pagar (fluxo) | `contas` a pagar abertas + `assinaturas` ativas |
| Caixa lançado | `lancamentos` (entradas − saídas, todos os meses) |
| Horas / custo orçados | `orcamentos` + `catalogo` (horas e custo por item) |
| Recebido / custos realizados | `contas` baixadas + `lancamentos` de saída com `projetoId` |
| Avisos de cobrança | `contas` a receber + `recorrentes` ativos |

## Limites honestos

- **Projeção é estimativa.** Se uma parcela, mensalidade ou despesa não
  foi lançada, ela não existe na projeção. O fluxo não adivinha vendas
  futuras: só projeta o que já está contratado (parcelas e recorrentes).
- **"Caixa lançado" não é saldo do banco.** É a soma dos lançamentos no
  sistema. Se um pagamento não foi lançado, o caixa está errado.
- **Horas realizadas não existem.** O sistema não tem apontamento de
  horas, então o "realizado x orçado" é em R$ (recebido e custos), não
  em horas. Para comparar horas seria preciso registar horas por
  projeto — fica para uma próxima fase.
- **O aviso do sino depende de alguém abrir o sistema.** Não há rotina
  agendada no banco (o plano gratuito não tem pg_cron): se ninguém abrir
  o sistema, nenhum aviso novo nasce no sino. Os avisos do Painel e da
  Projeção são calculados na hora, sempre que a tela abre.
- **Sem o SQL rodado, não há aviso no sino.** Os avisos do Painel e da
  Projeção funcionam sem ele.
- **A dedução do sino é por aviso não lido.** Se um aviso de cobrança
  ficar sem ler, não nasce outro igual para a mesma conta — mas o valor
  no Painel/Projeção está sempre atualizado.
- **Conciliação com Pix/Stripe continua manual.** O pagamento é lançado
  à mão; nada aqui lê extrato nem confirma pagamento sozinho.

## O que falta (não entrou nesta fase)

- Apontamento de horas por projeto (para o realizado x orçado em horas).
- Conciliação bancária / Pix / Stripe (depende de decisão dos CEOs).
- Rotina agendada no banco para os avisos (precisa de pg_cron ou de um
  plano pago — ou de o agente local no PC chamar a função todo dia).
- Projeção de vendas (funil) no fluxo — hoje só entra o contratado.
- DRE com comparação de vários meses e exportação em PDF.
