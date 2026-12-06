-- FASE 12 · Automações e avisos (regras), metas por pessoa, busca global, backup.
-- Rodar no SQL Editor do Supabase, depois da Fase 1 (usa a função
-- public._notificar e a tabela public.notificacoes). Pode rodar de novo:
-- não apaga dados.
-- Nada de e-mail real, senha ou chave aqui: o repositório é público.
--
-- O que muda:
-- 1) Função nova public.varrer_automacoes(): lê os dados que já vivem em
--    "registros" e cria avisos na tabela "notificacoes" (tipo novo
--    'automacao') com as 4 regras desta fase:
--      a. lead parado há 7+ dias sem contacto (etapa ativa);
--      b. proposta enviada há 3+ dias sem resposta;
--      c. projeto parado na mesma etapa há 7+ dias (usa etapa_desde, com
--         início do projeto como reserva para os projetos antigos);
--      d. retorno de cliente vencido.
--    O navegador chama esta função ao abrir o sistema (e a cada 30 min com
--    ele aberto) — ver js/automacoes.js. Sem rotina agendada no banco (o
--    plano gratuito não tem pg_cron): o aviso só nasce quando alguém abre
--    o sistema, e só aparece uma vez por item (não cria outro igual
--    enquanto o anterior estiver sem ler).
--    A MENSALIDADE VENCIDA NÃO ESTÁ AQUI: é a cobrança automática da
--    Fase 11 (notificar_cobrancas). Não duplicar.
-- 2) Nenhuma tabela nova. Regras, metas por pessoa e busca global são
--    calculadas no navegador (js/automacoes.js) a partir das coleções que
--    já existem: clientes, orcamentos, projetos, tarefas, membros e
--    crm_atividades. As metas ficam em db.config.metas (coleção "config").
-- 3) A função pode() NÃO muda nesta fase: não há coleção nova e a tela
--    #/automacoes só é aberta por CEO/gerente no navegador (js/cargos.js).
--    Nenhum ajuste de RLS.
-- 4) Backup: nada no banco. O ficheiro .json continua a ser gerado no
--    navegador (Configurações) e o envio automático para o Drive não
--    existe — ver docs/automacoes.md.
--
-- ATENÇÃO — quem mergear/rodar por último: as Fases 8, 9, 10 e 11 recriam
-- a função pode() cada uma com as suas coleções (docs; metricas_instagram;
-- tickets/posvenda/depoimentos/indicacoes; a Fase 11 não toca no pode()).
-- Esta fase NÃO toca no pode(). Quem rodar os SQLs no Supabase precisa
-- garantir que a versão final do pode() contenha as coleções de TODAS as
-- fases juntas — rodar só o arquivo de uma fase por cima apaga as
-- coleções das outras.
--
-- Limites honestos (ver docs/automacoes.md):
-- - O aviso é automático; o envio NÃO é. Não há envio de WhatsApp pelo
--   sistema (não há API oficial): a mensagem continua a ser enviada à
--   mão pelo link wa.me, a partir do Painel ou de #/automacoes.
-- - Sem rodar este SQL, o sino não recebe os avisos desta fase (a função
--   não existe e o navegador só regista isso no console). Os avisos
--   continuam visíveis no Painel e em #/automacoes, calculados na hora
--   a partir dos dados.
-- - O tipo 'automacao' ainda não tem ícone próprio no sino: aparece com
--   o ponto genérico até alguém acrescentar `automacao: '⚙'` ao mapa
--   ICONE em js/notificacoes.js (1 linha, depois de mergear o PR #12).
-- - A regra de projeto parado conta a partir da primeira varredura para
--   os projetos antigos (sem etapa_desde guardada, usa a data de início).

create or replace function public.varrer_automacoes() returns int
language plpgsql security definer set search_path = public as $$
declare
  v_n int := 0;
  v_hoje date := current_date;
  c record;   -- cliente
  o record;   -- orçamento
  p record;   -- projeto
  m record;   -- membro destinatário
  v_nome text;
  v_link text;
  v_titulo text;
  v_texto text;
  v_dias int;
  v_desde date;
begin
  -- 1) Lead parado há 7+ dias sem contacto (etapa ativa).
  --    Último contacto (Fase 7) ou, sem ele, a data de criação.
  for c in
    select chave, dados from public.registros rec
    where rec.colecao = 'clientes'
      and coalesce(rec.dados ->> 'etapa', '') in ('lead', 'contato', 'proposta', 'negociacao')
      and coalesce(nullif(rec.dados ->> 'ultimo_contato_em', ''), rec.dados ->> 'criado', '') <> ''
      and coalesce(nullif(rec.dados ->> 'ultimo_contato_em', ''), rec.dados ->> 'criado')::date <= v_hoje - 7
  loop
    v_dias := v_hoje - (coalesce(nullif(c.dados ->> 'ultimo_contato_em', ''), c.dados ->> 'criado'))::date;
    v_nome := coalesce(c.dados ->> 'empresa', c.dados ->> 'nome', 'Cliente');
    v_link := '#/clientes?id=' || c.chave;
    v_titulo := 'Lead parado há ' || v_dias || ' dias · ' || v_nome;
    v_texto := 'Último contacto ' || coalesce(c.dados ->> 'ultimo_contato_em', c.dados ->> 'criado', '');
    for m in select email from public.membros where papel in ('ceo', 'gerente', 'comercial') loop
      -- desduplica: nada de outro aviso igual enquanto o anterior estiver sem ler
      if not exists (select 1 from public.notificacoes n
                     where n.para = lower(m.email) and n.tipo = 'automacao'
                       and n.link = v_link and n.lida_em is null) then
        perform public._notificar(m.email, 'automacao', v_titulo, v_texto, v_link);
        v_n := v_n + 1;
      end if;
    end loop;
  end loop;

  -- 2) Proposta enviada há 3+ dias sem resposta.
  for o in
    select chave, dados from public.registros rec
    where rec.colecao = 'orcamentos'
      and rec.dados ->> 'status' = 'enviado'
      and nullif(rec.dados ->> 'data', '') is not null
      and (rec.dados ->> 'data')::date <= v_hoje - 3
  loop
    v_dias := v_hoje - (o.dados ->> 'data')::date;
    select coalesce(dados ->> 'empresa', dados ->> 'nome', 'Cliente') into v_nome
      from public.registros where colecao = 'clientes' and chave = o.dados ->> 'clienteId';
    v_link := '#/orcamentos?id=' || o.chave;
    v_titulo := 'Proposta sem resposta há ' || v_dias || ' dias · ' || v_nome;
    v_texto := coalesce(o.dados ->> 'numero', '') || ' · ' || coalesce(o.dados ->> 'titulo', '');
    for m in select email from public.membros where papel in ('ceo', 'gerente', 'comercial') loop
      if not exists (select 1 from public.notificacoes n
                     where n.para = lower(m.email) and n.tipo = 'automacao'
                       and n.link = v_link and n.lida_em is null) then
        perform public._notificar(m.email, 'automacao', v_titulo, v_texto, v_link);
        v_n := v_n + 1;
      end if;
    end loop;
  end loop;

  -- 3) Projeto parado na mesma etapa há 7+ dias.
  --    Usa etapa_desde (carimbada pelo navegador quando a etapa muda); sem
  --    ela, usa a data de início do projeto.
  for p in
    select chave, dados from public.registros rec
    where rec.colecao = 'projetos'
      and coalesce(rec.dados ->> 'etapa', '') <> 'concluido'
      and coalesce(nullif(rec.dados ->> 'etapa_desde', ''), rec.dados ->> 'inicio', '') <> ''
      and coalesce(nullif(rec.dados ->> 'etapa_desde', ''), rec.dados ->> 'inicio')::date <= v_hoje - 7
  loop
    v_desde := (coalesce(nullif(p.dados ->> 'etapa_desde', ''), p.dados ->> 'inicio'))::date;
    v_dias := v_hoje - v_desde;
    select coalesce(dados ->> 'empresa', dados ->> 'nome', 'Cliente') into v_nome
      from public.registros where colecao = 'clientes' and chave = p.dados ->> 'clienteId';
    v_link := '#/servicos?id=' || p.chave;
    v_titulo := 'Projeto parado há ' || v_dias || ' dias · ' || coalesce(p.dados ->> 'titulo', 'Serviço');
    v_texto := v_nome || ' · na etapa desde ' || to_char(v_desde, 'DD/MM/YYYY');
    for m in select email from public.membros where papel in ('ceo', 'gerente', 'operacao') loop
      if not exists (select 1 from public.notificacoes n
                     where n.para = lower(m.email) and n.tipo = 'automacao'
                       and n.link = v_link and n.lida_em is null) then
        perform public._notificar(m.email, 'automacao', v_titulo, v_texto, v_link);
        v_n := v_n + 1;
      end if;
    end loop;
  end loop;

  -- 4) Retorno de cliente vencido.
  for c in
    select chave, dados from public.registros rec
    where rec.colecao = 'clientes'
      and coalesce(rec.dados ->> 'etapa', '') in ('lead', 'contato', 'proposta', 'negociacao')
      and nullif(rec.dados ->> 'retorno', '') is not null
      and (rec.dados ->> 'retorno')::date < v_hoje
  loop
    v_dias := v_hoje - (c.dados ->> 'retorno')::date;
    v_nome := coalesce(c.dados ->> 'empresa', c.dados ->> 'nome', 'Cliente');
    v_link := '#/clientes?id=' || c.chave;
    v_titulo := 'Retorno vencido há ' || v_dias || ' dia' || case when v_dias > 1 then 's' else '' end || ' · ' || v_nome;
    v_texto := coalesce(c.dados ->> 'proximo', 'Retorno') || ' · era ' || to_char((c.dados ->> 'retorno')::date, 'DD/MM/YYYY');
    for m in select email from public.membros where papel in ('ceo', 'gerente', 'comercial') loop
      if not exists (select 1 from public.notificacoes n
                     where n.para = lower(m.email) and n.tipo = 'automacao'
                       and n.link = v_link and n.lida_em is null) then
        perform public._notificar(m.email, 'automacao', v_titulo, v_texto, v_link);
        v_n := v_n + 1;
      end if;
    end loop;
  end loop;

  return v_n;
end $$;

-- Só quem fez login pode chamar (o app chama; anônimos e o público, não).
-- A função é security definer: ela própria lê "registros" e escreve em
-- "notificacoes" (o cliente nunca insere direto nessa tabela).
revoke all on function public.varrer_automacoes() from public, anon;
grant execute on function public.varrer_automacoes() to authenticated;
