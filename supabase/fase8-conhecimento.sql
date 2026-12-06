-- FASE 8 · Base de conhecimento (Conhecimento): permissões da coleção
-- "docs" na tabela genérica "registros".
-- Rodar no SQL Editor do Supabase. Pode rodar de novo: não apaga dados.
-- Nada de e-mail real, senha ou chave aqui: o repositório é público.
--
-- O que muda:
-- 1) NENHUMA tabela nova. As notas vivem em "registros" (colecao =
--    'docs', uma linha por nota, com os dados em JSONB), no mesmo
--    padrão das outras coleções do sistema. As políticas de RLS de
--    "registros" já existem e já usam a função public.pode() — por
--    isso este arquivo só atualiza essa função. O tempo real também
--    já cobre "registros" (schema.sql).
-- 2) Função public.pode() recriada (CREATE OR REPLACE, igual à do
--    schema.sql) com a coleção 'docs':
--      - CEO e gerente: tudo (como nas outras coleções).
--      - comercial, financeiro e operação: criam e editam notas.
--      - agente (IA): só lê notas (não edita nada, como no resto).
--    A MESMA tabela está em js/cargos.js — ao mudar um cargo aqui,
--    mude lá também (e vice-versa).
--
-- O que NÃO muda:
-- - Nenhuma tabela, política, trigger ou bucket é criado ou alterado.
-- - O vault (Obsidian/Drive) NÃO é tocado: continua sendo a fonte da
--   verdade do conhecimento. O sistema não lê o Drive ao vivo; a aba
--   "Cérebro (Obsidian/Drive)" é só um índice com links (ver
--   docs/conhecimento.md).
--
-- ATENÇÃO — ordem: rode este SQL logo depois do merge. Antes dele,
-- só CEO e gerente conseguem sincronizar notas (os outros cargos
-- veem "sem permissão" ao salvar, porque o pode() antigo não conhece
-- a coleção 'docs'). Sem o banco on-line (só neste navegador), tudo
-- funciona para todos os cargos sem rodar nada.

create or replace function public.pode(col text, gravar boolean) returns boolean
language sql stable security definer set search_path = public as $$
  select case public.meu_papel()
    when 'ceo'     then true
    when 'gerente' then true
    when 'comercial' then
      col in ('clientes','orcamentos','formularios','documentos','envios','importados','eventos','docs')
      or (not gravar and col in ('config','catalogo','projetos','conteudo'))
    when 'financeiro' then
      col in ('contas','lancamentos','recorrentes','assinaturas','eventos','documentos','docs')
      or (not gravar and col in ('config','catalogo','clientes','orcamentos','projetos','conteudo'))
    when 'operacao' then
      col in ('projetos','eventos','formularios','documentos','docs')
      or (not gravar and col in ('config','catalogo','clientes','orcamentos','conteudo'))
    when 'agente' then (not gravar and col in ('clientes','docs')) -- agentes de IA: só leem clientes/leads e notas
    else false
  end;
$$;
revoke all on function public.pode(text, boolean) from public;
grant execute on function public.pode(text, boolean) to authenticated;
