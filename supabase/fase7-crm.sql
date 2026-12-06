-- FASE 7 · CRM completo: linha do tempo de atividades por cliente.
-- Rodar DEPOIS da Fase 5, no SQL Editor do Supabase. Pode rodar de novo:
-- não apaga dados.
-- Nada de e-mail real, senha ou chave aqui: o repositório é público.
--
-- O que muda:
-- 1) Tabela nova crm_atividades: cada contato com o cliente vira uma
--    linha (ligação, WhatsApp, reunião, e-mail, visita, formulário,
--    outro), com resultado, próxima ação e data. O cliente continua em
--    "registros" (coleção clientes); o id do cliente aqui é o mesmo id
--    de lá (cliente_id text). Sem FK: as linhas de "registros" não são
--    uma tabela com PK que o Postgres possa referenciar.
-- 2) O histórico antigo (lista de texto dentro do cliente) migra para
--    cá sozinho na primeira abertura da ficha do cliente, uma só vez
--    (js/crm.js). Nada é apagado do histórico antigo.
-- 3) RLS no padrão da tabela "tarefas": membros leem; gravar é para
--    CEO, gerente e comercial. O autor é carimbado pelo banco.
-- 4) Os preços do catálogo NÃO mudam por SQL: o catálogo salvo no
--    banco é uma cópia do padrão e a migração para os valores de
--    06/12/2026 (Institucional R$ 1.490, Loja R$ 1.990, Manutenção
--    R$ 99/149/249) acontece no navegador, uma só vez, só nos itens
--    que ainda têm o preço antigo (js/crm.js). Quem editou o preço à
--    mão não é tocado.
--
-- Limites honestos (ver docs/crm.md):
-- - Os alertas de follow-up aparecem no Painel e no menu Clientes.
--   Não há aviso push no sino para follow-up: a tabela
--   "notificacoes" só aceita escrita pelas funções do banco e não há
--   nenhuma rotina agendada a verificar leads parados.
-- - Sem o SQL rodado, a linha do tempo cai no histórico antigo
--   (nada se perde, só não fica na tabela nova).

create table if not exists public.crm_atividades (
  id uuid primary key default gen_random_uuid(),
  cliente_id text not null,              -- id do cliente em "registros"
  tipo text not null check (tipo in ('ligacao', 'whatsapp', 'reuniao', 'email', 'visita', 'formulario', 'outro')),
  texto text not null check (char_length(texto) between 1 and 1000),
  resultado text not null default 'conversamos' check (resultado in ('sem_resposta', 'conversamos', 'avancou', 'perdido')),
  proxima_acao text,
  proxima_data date,
  autor text,                            -- e-mail de quem registou (carimbo)
  criado_em timestamptz not null default now()
);
create index if not exists crm_atividades_idx on public.crm_atividades (cliente_id, criado_em desc);

create or replace function public.crm_atividades_carimbo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  new.autor := coalesce(nullif(public.meu_email(), ''), new.autor, 'sistema');
  return new;
end $$;
drop trigger if exists crm_atividades_carimbo on public.crm_atividades;
create trigger crm_atividades_carimbo before insert on public.crm_atividades
  for each row execute function public.crm_atividades_carimbo();

alter table public.crm_atividades enable row level security;

revoke all on public.crm_atividades from anon, authenticated;
grant select, insert, update, delete on public.crm_atividades to authenticated;

drop policy if exists "crm_atividades: ver" on public.crm_atividades;
create policy "crm_atividades: ver" on public.crm_atividades for select to authenticated
  using (public.eh_membro());
drop policy if exists "crm_atividades: criar" on public.crm_atividades;
create policy "crm_atividades: criar" on public.crm_atividades for insert to authenticated
  with check (public.meu_papel() in ('ceo', 'gerente', 'comercial'));
drop policy if exists "crm_atividades: alterar" on public.crm_atividades;
create policy "crm_atividades: alterar" on public.crm_atividades for update to authenticated
  using (public.meu_papel() in ('ceo', 'gerente') or autor = public.meu_email())
  with check (public.eh_membro());
drop policy if exists "crm_atividades: apagar" on public.crm_atividades;
create policy "crm_atividades: apagar" on public.crm_atividades for delete to authenticated
  using (public.meu_papel() in ('ceo', 'gerente') or autor = public.meu_email());

do $$ begin alter publication supabase_realtime add table public.crm_atividades;
exception when duplicate_object then null; end $$;
