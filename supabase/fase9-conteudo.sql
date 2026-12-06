-- FASE 9 · Marketing/conteúdo (Conteúdo): permissões das coleções
-- "conteudo" e "metricas_instagram" na tabela genérica "registros".
-- Rodar no SQL Editor do Supabase. Pode rodar de novo: não apaga dados.
-- Nada de e-mail real, senha ou chave aqui: o repositório é público.
--
-- O que muda:
-- 1) NENHUMA tabela nova. As peças do calendário vivem em "registros"
--    (colecao = 'conteudo', uma linha por peça, com os dados em JSONB) — a
--    MESMA coleção que o Painel da equipe já lia para mostrar "a peça de
--    amanhã" (js/painel-equipe.js). As leituras de métricas do Instagram
--    vivem em "registros" (colecao = 'metricas_instagram', uma linha por
--    leitura). As políticas de RLS de "registros" já existem e já usam a
--    função public.pode() — por isso este arquivo só atualiza essa função.
--    O tempo real também já cobre "registros" (schema.sql).
-- 2) Função public.pode() recriada (CREATE OR REPLACE, igual à do
--    schema.sql) com as duas coleções:
--      - CEO e gerente: tudo (como nas outras coleções).
--      - comercial, financeiro e operação: leem as métricas (não gravam).
--        "conteudo" continua como estava para eles (só leem).
--      - agente (IA): grava "conteudo" e "metricas_instagram" — é o Caju
--        (agente-caju@proctype.app) quem agenda os posts e lança as
--        métricas do Instagram. Antes o agente só lia clientes/leads.
--    A MESMA tabela está em js/cargos.js — ao mudar um cargo aqui,
--    mude lá também (e vice-versa).
--
-- O que NÃO muda:
-- - Nenhuma tabela, política, trigger ou bucket é criado ou alterado.
-- - O Instagram NÃO é lido pelo sistema: as métricas são lançadas à mão
--   (ver docs/conteudo.md). Nenhuma credencial do Instagram vai para o
--   banco ou para o repositório.
--
-- ATENÇÃO — ordem: rode este SQL logo depois do merge. Antes dele, só
-- CEO e gerente conseguem sincronizar peças e métricas (os outros cargos
-- veem "sem permissão" ao salvar, porque o pode() antigo não conhece
-- a coleção 'metricas_instagram' e não deixa o agente gravar 'conteudo').
-- Sem o banco on-line (só neste navegador), tudo funciona para todos os
-- cargos sem rodar nada.
--
-- ATENÇÃO — PR #8 (Fase 8, base de conhecimento): ele também recria
-- public.pode() acrescentando a coleção 'docs'. Este arquivo parte do
-- pode() da main (2057e33) e NÃO inclui 'docs'. Quem mergear por
-- segundo precisa juntar as duas versões: o pode() final tem que
-- conhecer 'docs' E 'conteudo'/'metricas_instagram' com as regras
-- acima. Se o PR #8 mergear primeiro, some as linhas de 'docs' dele
-- a este arquivo antes de rodar; se este mergear primeiro, o PR #8
-- precisa somar 'metricas_instagram' e a escrita do agente em
-- 'conteudo' ao SQL dele antes de rodar.

create or replace function public.pode(col text, gravar boolean) returns boolean
language sql stable security definer set search_path = public as $$
  select case public.meu_papel()
    when 'ceo'     then true
    when 'gerente' then true
    when 'comercial' then
      col in ('clientes','orcamentos','formularios','documentos','envios','importados','eventos')
      or (not gravar and col in ('config','catalogo','projetos','conteudo','metricas_instagram'))
    when 'financeiro' then
      col in ('contas','lancamentos','recorrentes','assinaturas','eventos','documentos')
      or (not gravar and col in ('config','catalogo','clientes','orcamentos','projetos','conteudo','metricas_instagram'))
    when 'operacao' then
      col in ('projetos','eventos','formularios','documentos')
      or (not gravar and col in ('config','catalogo','clientes','orcamentos','conteudo','metricas_instagram'))
    when 'agente' then
      col in ('conteudo','metricas_instagram') -- Caju: agenda posts e lança métricas do Instagram
      or (not gravar and col = 'clientes') -- agentes de IA: só leem clientes/leads
    else false
  end;
$$;
revoke all on function public.pode(text, boolean) from public;
grant execute on function public.pode(text, boolean) to authenticated;
