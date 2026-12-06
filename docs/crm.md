# CRM — Fase 7 (preços + CRM completo)

## Preços corrigidos (06/12/2026)

Os preços do sistema estavam desatualizados em relação ao cérebro e
qualquer orçamento gerado saía com o preço antigo. Corrigido:

| Serviço | Antes | Agora |
|---|---|---|
| Site institucional (até 5 págs.) | R$ 990 | **R$ 1.490** |
| Loja completa em plataforma | R$ 1.190 | **R$ 1.990** |
| Manutenção Básico / Pro / Premium | R$ 59 / 99 / 179 | **R$ 99 / 149 / 249** |

Também corrigidos: dados de exemplo, mensagem de entrega
("a partir de R$ 99/mês") e mensagem de WhatsApp do orçamento.
O texto de Configurações que dizia que os dados "não vão para
nenhum servidor" foi corrigido — os dados sincronizam com o
Supabase quando há login.

**Atenção — catálogo já salvo:** o catálogo no banco é uma cópia
do padrão. Quem já usa o sistema recebe a correção sozinho na
primeira abertura depois desta fase: o sistema atualiza os 5
preços, mas só nos itens que ainda têm o preço antigo (ou seja,
que ninguém editou à mão). Quem editou o preço à mão não é
tocado. Para forçar o padrão, use "Restaurar o catálogo padrão"
na Calculadora ou no Catálogo.

**Pendente (decisão dos CEOs):** os packs e planos de vídeo
ainda divergem do cérebro (ex.: Pack 4 vídeos R$ 400 no sistema
vs. packs por quantidade no cérebro). Não foram alterados nesta
fase de propósito — mudar o catálogo de vídeos é uma decisão de
produto, não uma correção.

## O funil (Clientes)

- **Quadro (kanban):** em Clientes, mude para "Quadro" e arraste
  o cartão de etapa. A soma do valor estimado aparece no topo de
  cada coluna. Arrastar para **Perdido** pede o motivo da perda.
- **Lista:** continua como antes, agora com a coluna
  "Valor est.".
- **Campos novos na ficha do cliente:** valor estimado (R$),
  quem decide, tags, detalhe da origem e motivo da perda.
  A busca já encontra as tags (ela procura no cadastro inteiro).

## Linha do tempo de atividades

Na ficha do cliente, "Linha do tempo" substitui o histórico de
texto. Cada atividade tem **tipo** (ligação, WhatsApp, reunião,
e-mail, visita, formulário, outro), **resultado** (sem resposta,
conversamos, avançou, perdido), **próxima ação** e **data**.
A próxima ação vira o "Próximo passo" e a data vira o "Retorno"
do cliente.

O histórico antigo migra sozinho para a linha do tempo na
primeira abertura da ficha, uma só vez — nada é apagado.

## Follow-ups (sem IA, sem custo)

A caixa **"Follow-ups do CRM"** no Painel mostra, sempre que
abrir o sistema:

1. **Retorno vencido** — cliente com data de retorno passada.
2. **Proposta sem resposta há 3+ dias** — orçamento enviado
   sem resposta (5+ dias conta como urgente).
3. **Lead parado há 7+ dias** — sem contato há uma semana.

O número de urgentes aparece como selo no menu Clientes.
De cada item dá para abrir a ficha do cliente.

**Follow-up vira tarefa:** na ficha do cliente, "+ Follow-up
(tarefa)" cria uma tarefa com responsável e prazo (usa a
próxima ação e a data preenchidas). **Mensagens prontas:**
os botões WhatsApp D+2, D+5 e D+10 abrem o WhatsApp com o
texto pronto da PROCTYPE.

## Orçamento ↔ etapa (automático)

- **Aprovado** → cliente vira **Cliente** no funil (já
  existia) e regista a atividade.
- **Recusado** (pelo menu de status) → pede o **motivo da
  perda** e o cliente vira **Perdido**.
- **Expirado** (validade passou) → cliente vira **Perdido**
  com o motivo "Proposta expirou sem resposta" — só se não
  houver outra proposta em aberto para o mesmo cliente.

## Captura de lead pelo formulário

Quando o cliente responde um formulário (pelo link ou colando
a resposta do WhatsApp), o sistema já criava o lead. Agora
também regista: origem "Formulário" com o detalhe (quais
formulários), data do último contato e a atividade
"Respondeu: …" na linha do tempo.

## Rodar o SQL (passo do Yerardo)

1. Abrir o SQL Editor do Supabase.
2. Colar o conteúdo de `supabase/fase7-crm.sql` e rodar.
   Pode rodar de novo: não apaga dados.
3. Sem rodar, o sistema continua a funcionar: as atividades
   caem no histórico antigo até o SQL estar rodado.

## Limites honestos

- **Sem aviso push no sino para follow-up.** Os alertas
  aparecem no Painel e no menu Clientes quando o sistema está
  aberto. A tabela `notificacoes` só aceita escrita pelas
  funções do banco e não há rotina agendada a verificar leads
  parados — isso ficaria para a fase de automações.
- **Atividades precisam do banco on-line.** Sem login no
  Supabase (ou antes de rodar o SQL), a linha do tempo mostra
  o histórico antigo e regista nele.
- **Gravar atividades:** só CEO, gerente e comercial
  (RLS no banco). Os agentes leem, não gravam.
- **Conversão por etapa/origem** (funil analítico) ainda não
  existe: há só a taxa de fechamento geral de orçamentos no
  Painel. Fica para a fase de relatórios do CRM.
