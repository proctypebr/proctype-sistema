-- FASE 11 · Financeiro projetado: DRE, fluxo de caixa projetado e cobrança automática.
-- Rodar no SQL Editor do Supabase, depois da Fase 1. Pode rodar de novo:
-- não apaga dados.
-- Nada de e-mail real, senha ou chave aqui: o repositório é público.
--
-- O que muda:
-- 1) Função nova public.notificar_cobrancas(): lê as contas e os planos
--    recorrentes que já vivem em "registros" e cria avisos na tabela
--    "notificacoes" (tipo novo 'cobranca') para os CEOs e para o cargo
--    financeiro. O navegador chama esta função ao abrir o sistema (e a
--    cada 30 min com ele aberto) — ver js/financeiro-projecao.js.
--    Sem rotina agendada no banco (o plano gratuito não tem pg_cron):
--    o aviso só nasce quando alguém abre o sistema, e só aparece uma vez
--    por conta (não cria outro igual enquanto o anterior estiver sem ler).
-- 2) Nenhuma tabela nova. DRE, fluxo projetado e custo por projeto/cliente
--    são calculados no navegador (js/financeiro-projecao.js) a partir das
--    coleções que já existem: lancamentos, contas, recorrentes,
--    assinaturas, orcamentos, projetos e catalogo.
-- 3) A função pode() NÃO muda nesta fase: não há coleção nova e o cargo
--    financeiro já lê e grava contas, lancamentos, recorrentes e
--    assinaturas (schema.sql e js/cargos.js). Nenhum ajuste de RLS.
--
-- ATENÇÃO — quem mergear/rodar por último: as Fases 8, 9 e 10 recriam a
-- função pode() cada uma com as suas coleções (docs; metricas_instagram;
-- tickets/posvenda/depoimentos/indicacoes). Esta fase NÃO toca no pode().
-- Quem rodar os SQLs no Supabase precisa garantir que a versão final do
-- pode() contenha as coleções de TODAS as fases juntas — rodar só o
-- arquivo de uma fase por cima apaga as coleções das outras.
--
-- Limites honestos (ver docs/financeiro-projetado.md):
-- - O aviso é automático; o envio NÃO é. Não há envio de WhatsApp pelo
--   sistema (não há API oficial): a mensagem continua a ser enviada à
--   mão pelo link wa.me, a partir do Painel ou da aba Projeção.
-- - Sem rodar este SQL, o sino não recebe os avisos de cobrança (a
--   função não existe e o navegador só regista isso no console). Os
--   avisos continuam visíveis no Painel e na aba Projeção, calculados
--   na hora a partir dos dados.
-- - A projeção é estimativa com base nos dados lançados. O "caixa
--   lançado" é a soma dos lançamentos, não o saldo do banco.

create or replace function public.notificar_cobrancas() returns int
language plpgsql security definer set search_path = public as $$
declare
  v_n int := 0;
  v_hoje date := current_date;
  v_mes text := to_char(current_date, 'YYYY-MM');
  c record;   -- conta a receber
  r record;   -- plano recorrente
  m record;   -- membro destinatário
  v_cli text;
  v_link text;
  v_titulo text;
  v_texto text;
  v_dias int;
begin
  -- 1) Conta a receber vencida, ou vencendo hoje / em até 2 dias.
  --    Só contas abertas; pagas não avisam (já viraram lançamento).
  for c in
    select chave, dados from public.registros rec
    where rec.colecao = 'contas'
      and rec.dados ->> 'natureza' = 'receber'
      and coalesce(rec.dados ->> 'status', 'aberto') <> 'pago'
      and (rec.dados ->> 'venc') is not null
      and (rec.dados ->> 'venc')::date <= v_hoje + 2
  loop
    v_dias := v_hoje - (c.dados ->> 'venc')::date; -- >0 vencida, 0 hoje, <0 vence em N dias
    select coalesce(dados ->> 'empresa', dados ->> 'nome', 'Cliente') into v_cli
      from public.registros where colecao = 'clientes' and chave = c.dados ->> 'clienteId';
    v_link := '#/financeiro?tab=proj&cob=' || c.chave;
    v_titulo := case
      when v_dias > 0 then 'Cobrança vencida há ' || v_dias || ' dia' || case when v_dias > 1 then 's' else '' end || ' · ' || v_cli
      when v_dias = 0 then 'Cobrança vence hoje · ' || v_cli
      else 'Cobrança vence em ' || (-v_dias) || ' dia' || case when v_dias < -1 then 's' else '' end || ' · ' || v_cli end;
    v_texto := coalesce(c.dados ->> 'desc', '') || ' · R$ ' || coalesce(c.dados ->> 'valor', '');
    for m in select email from public.membros where papel in ('ceo', 'financeiro') loop
      -- desduplica: nada de outro aviso igual enquanto o anterior estiver sem ler
      if not exists (select 1 from public.notificacoes n
                     where n.para = lower(m.email) and n.tipo = 'cobranca'
                       and n.link = v_link and n.lida_em is null) then
        perform public._notificar(m.email, 'cobranca', v_titulo, v_texto, v_link);
        v_n := v_n + 1;
      end if;
    end loop;
  end loop;

  -- 2) Mensalidade do mês corrente ainda não gerada (plano ativo, dentro
  --    da vigência, sem conta com recId + comp do mês). É o lembrete de
  --    mensalidade antes do vencimento: sem a conta, não há o que cobrar.
  for r in
    select chave, dados from public.registros rec
    where rec.colecao = 'recorrentes'
      and coalesce((rec.dados ->> 'ativo')::boolean, true)
      and ((rec.dados ->> 'inicio') is null or left(rec.dados ->> 'inicio', 7) <= v_mes)
      and ((rec.dados ->> 'fim') is null or left(rec.dados ->> 'fim', 7) >= v_mes)
      and not exists (select 1 from public.registros x
                      where x.colecao = 'contas'
                        and x.dados ->> 'recId' = rec.chave
                        and x.dados ->> 'comp' = v_mes)
  loop
    select coalesce(dados ->> 'empresa', dados ->> 'nome', 'Cliente') into v_cli
      from public.registros where colecao = 'clientes' and chave = r.dados ->> 'clienteId';
    v_link := '#/financeiro?tab=proj&cob=rec:' || r.chave || ':' || v_mes;
    v_titulo := 'Mensalidade sem cobrança gerada · ' || v_cli;
    v_texto := coalesce(r.dados ->> 'plano', '') || ' · R$ ' || coalesce(r.dados ->> 'valor', '') || ' · use "Gerar cobranças do mês" no Financeiro';
    for m in select email from public.membros where papel in ('ceo', 'financeiro') loop
      if not exists (select 1 from public.notificacoes n
                     where n.para = lower(m.email) and n.tipo = 'cobranca'
                       and n.link = v_link and n.lida_em is null) then
        perform public._notificar(m.email, 'cobranca', v_titulo, v_texto, v_link);
        v_n := v_n + 1;
      end if;
    end loop;
  end loop;

  return v_n;
end $$;

-- Só quem fez login pode chamar (o app chama; anônimos e o público, não).
-- A função é security definer: ela própria lê "registros" e escreve em
-- "notificacoes" (o cliente nunca insere direto nessa tabela).
revoke all on function public.notificar_cobrancas() from public, anon;
grant execute on function public.notificar_cobrancas() to authenticated;
