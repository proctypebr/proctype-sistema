-- FASE 10 · Suporte e pós-venda (tickets, upsell, depoimentos, indicações):
-- permissões das coleções "tickets", "posvenda", "depoimentos" e "indicacoes"
-- na tabela genérica "registros".
-- Rodar no SQL Editor do Supabase. Pode rodar de novo: não apaga dados.
-- Nada de e-mail real, senha ou chave aqui: o repositório é público.
--
-- O que muda:
-- 1) NENHUMA tabela nova. Tickets, ofertas de pós-venda, depoimentos e
--    indicações vivem em "registros" (colecao = 'tickets' / 'posvenda' /
--    'depoimentos' / 'indicacoes', uma linha por item, com os dados em JSONB),
--    no mesmo padrão das outras coleções do sistema. As políticas de RLS de
--    "registros" já existem e já usam a função public.pode() — por isso este
--    arquivo só atualiza essa função. O tempo real também já cobre
--    "registros" (schema.sql).
-- 2) Função public.pode() recriada (CREATE OR REPLACE, igual à do
--    schema.sql) com as quatro coleções:
--      - CEO e gerente: tudo (como nas outras coleções).
--      - comercial: grava tickets, ofertas, depoimentos e indicações
--        (é quem fala com o cliente); lê o resto como antes.
--      - financeiro: só lê as quatro (para ver plano aceito e indicações).
--      - operação: grava tickets (é quem resolve) e só lê pós-venda,
--        depoimentos e indicações.
--      - agente (IA): só lê tickets (como já lia clientes/leads); não grava
--        nada de suporte — ticket não se fecha sozinho.
--    A MESMA tabela está em js/cargos.js — ao mudar um cargo aqui,
--    mude lá também (e vice-versa).
--
-- O que NÃO muda:
-- - Nenhuma tabela, política, trigger ou bucket é criado ou alterado.
-- - Nenhum envio automático de mensagem: o registro da oferta e das
--   respostas é manual (ver docs/suporte.md).
--
-- ATENÇÃO — ordem: rode este SQL logo depois do merge. Antes dele, só
-- CEO e gerente conseguem sincronizar tickets, ofertas, depoimentos e
-- indicações (os outros cargos veem "sem permissão" ao salvar, porque o
-- pode() antigo não conhece as coleções novas). Sem o banco on-line (só
-- neste navegador), tudo funciona para todos os cargos sem rodar nada.
--
-- ATENÇÃO — PR #8 (Fase 8, base de conhecimento) e PR #10 (Fase 9,
-- conteúdo): eles também recriam public.pode(), acrescentando 'docs'
-- (Fase 8) e 'metricas_instagram' + escrita do agente em 'conteudo'
-- (Fase 9). Este arquivo parte do pode() da main (2057e33) e NÃO inclui
-- 'docs' nem 'metricas_instagram'. QUEM MERGEAR POR ÚLTIMO PRECISA JUNTAR
-- OS pode() DE TODAS AS FASES: o pode() final tem que conhecer 'docs'
-- (Fase 8) E 'conteudo'/'metricas_instagram' (Fase 9) E
-- 'tickets'/'posvenda'/'depoimentos'/'indicacoes' (Fase 10), com as regras
-- de cada fase. Se o PR #8 ou o #10 mergear primeiro, some as linhas
-- deles a este arquivo antes de rodar (e vice-versa).

create or replace function public.pode(col text, gravar boolean) returns boolean
language sql stable security definer set search_path = public as $$
  select case public.meu_papel()
    when 'ceo'     then true
    when 'gerente' then true
    when 'comercial' then
      col in ('clientes','orcamentos','formularios','documentos','envios','importados','eventos','tickets','posvenda','depoimentos','indicacoes')
      or (not gravar and col in ('config','catalogo','projetos','conteudo'))
    when 'financeiro' then
      col in ('contas','lancamentos','recorrentes','assinaturas','eventos','documentos')
      or (not gravar and col in ('config','catalogo','clientes','orcamentos','projetos','conteudo','tickets','posvenda','depoimentos','indicacoes'))
    when 'operacao' then
      col in ('projetos','eventos','formularios','documentos','tickets')
      or (not gravar and col in ('config','catalogo','clientes','orcamentos','conteudo','posvenda','depoimentos','indicacoes'))
    when 'agente' then (not gravar and col in ('clientes','tickets')) -- agentes de IA: só leem clientes/leads e tickets
    else false
  end;
$$;
revoke all on function public.pode(text, boolean) from public;
grant execute on function public.pode(text, boolean) to authenticated;
