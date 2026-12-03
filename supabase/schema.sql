-- Banco de dados do Sistema PROCTYPE (Supabase)
-- Rode este arquivo inteiro em: Supabase > SQL Editor > New query > colar > Run.
-- Pode rodar de novo sem problema (não apaga dados).

-- 1) Equipe: quem pode usar o sistema e com qual cargo
create table if not exists public.membros (
  email text primary key,
  nome  text,
  criado_em timestamptz not null default now()
);
alter table public.membros add column if not exists papel text not null default 'operacao';
alter table public.membros alter column papel set default 'operacao';
update public.membros set papel = 'operacao' where papel not in ('ceo','gerente','comercial','financeiro','operacao','agente');
alter table public.membros drop constraint if exists membros_papel_ok;
alter table public.membros add constraint membros_papel_ok
  check (papel in ('ceo','gerente','comercial','financeiro','operacao','agente'));
alter table public.membros enable row level security;

create or replace function public.meu_papel() returns text
language sql stable security definer set search_path = public as $$
  select papel from public.membros
  where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''));
$$;
create or replace function public.eh_membro() returns boolean
language sql stable security definer set search_path = public as $$
  select public.meu_papel() is not null;
$$;

-- Permissões por cargo (a mesma tabela está em js/cargos.js)
create or replace function public.pode(col text, gravar boolean) returns boolean
language sql stable security definer set search_path = public as $$
  select case public.meu_papel()
    when 'ceo'     then true
    when 'gerente' then true
    when 'comercial' then
      col in ('clientes','orcamentos','formularios','documentos','envios','importados','eventos')
      or (not gravar and col in ('config','catalogo','projetos','conteudo'))
    when 'financeiro' then
      col in ('contas','lancamentos','recorrentes','assinaturas','eventos','documentos')
      or (not gravar and col in ('config','catalogo','clientes','orcamentos','projetos','conteudo'))
    when 'operacao' then
      col in ('projetos','eventos','formularios','documentos')
      or (not gravar and col in ('config','catalogo','clientes','orcamentos','conteudo'))
    when 'agente' then (not gravar and col = 'clientes') -- agentes de IA: só leem clientes/leads
    else false
  end;
$$;
revoke all on function public.meu_papel() from public;
revoke all on function public.eh_membro() from public;
revoke all on function public.pode(text, boolean) from public;
grant execute on function public.meu_papel() to authenticated;
grant execute on function public.eh_membro() to authenticated;
grant execute on function public.pode(text, boolean) to authenticated;

drop policy if exists "membros: ler a propria linha" on public.membros;
drop policy if exists "membros: equipe ve a equipe"  on public.membros;
drop policy if exists "membros: ceo inclui"          on public.membros;
drop policy if exists "membros: ceo altera"          on public.membros;
drop policy if exists "membros: ceo remove"          on public.membros;
create policy "membros: equipe ve a equipe" on public.membros for select to authenticated using (public.eh_membro());
create policy "membros: ceo inclui"  on public.membros for insert to authenticated with check (public.meu_papel() = 'ceo');
create policy "membros: ceo altera"  on public.membros for update to authenticated using (public.meu_papel() = 'ceo') with check (public.meu_papel() = 'ceo');
create policy "membros: ceo remove"  on public.membros for delete to authenticated using (public.meu_papel() = 'ceo' and lower(email) <> lower(auth.jwt() ->> 'email'));

-- 2) Os dados do sistema: cada item (cliente, orçamento, lançamento...) é uma linha
create table if not exists public.registros (
  colecao        text not null,          -- clientes, orcamentos, contas, config...
  chave          text not null,          -- id do item ('_' para a configuração)
  ordem          integer not null default 0,
  dados          jsonb not null,
  atualizado_em  timestamptz not null default now(),
  atualizado_por uuid default auth.uid(),
  primary key (colecao, chave)
);
alter table public.registros enable row level security;

drop policy if exists "registros: membros leem"     on public.registros;
drop policy if exists "registros: membros inserem"  on public.registros;
drop policy if exists "registros: membros alteram"  on public.registros;
drop policy if exists "registros: membros apagam"   on public.registros;
drop policy if exists "registros: ler pelo cargo"     on public.registros;
drop policy if exists "registros: incluir pelo cargo" on public.registros;
drop policy if exists "registros: alterar pelo cargo" on public.registros;
drop policy if exists "registros: apagar pelo cargo"  on public.registros;
create policy "registros: ler pelo cargo"     on public.registros for select to authenticated using (public.pode(colecao, false));
create policy "registros: incluir pelo cargo" on public.registros for insert to authenticated with check (public.pode(colecao, true));
create policy "registros: alterar pelo cargo" on public.registros for update to authenticated using (public.pode(colecao, true)) with check (public.pode(colecao, true));
create policy "registros: apagar pelo cargo"  on public.registros for delete to authenticated using (public.pode(colecao, true));

create or replace function public.registros_carimbo() returns trigger
language plpgsql as $$
begin
  new.atualizado_em := now();
  new.atualizado_por := auth.uid();
  return new;
end $$;
drop trigger if exists registros_carimbo on public.registros;
create trigger registros_carimbo before insert or update on public.registros
  for each row execute function public.registros_carimbo();

-- Acesso às tabelas só para quem fez login (as regras acima decidem o que cada um vê).
-- Projetos novos do Supabase não dão esse acesso sozinhos. Visitante sem login: nada.
grant usage on schema public to authenticated;
grant select, insert, update, delete on public.registros to authenticated;
grant select, insert, update, delete on public.membros   to authenticated;
revoke all on public.registros from anon;
revoke all on public.membros   from anon;

-- 3) Tempo real: o que um sócio salva aparece na tela do outro
do $$ begin
  alter publication supabase_realtime add table public.registros;
exception when duplicate_object then null; end $$;

-- 4) Só quem está na equipe consegue criar conta (botão "Primeiro acesso" do sistema)
create or replace function public.so_socios_cadastram() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.membros where lower(email) = lower(new.email)) then
    raise exception 'Cadastro recusado: usuário não está na equipe';
  end if;
  return new;
end $$;
drop trigger if exists so_socios_cadastram on auth.users;
create trigger so_socios_cadastram before insert on auth.users
  for each row execute function public.so_socios_cadastram();

-- 5) Os sócios (CEO). Login por usuário: "natan" no sistema = "natan@proctype.app" aqui.
--    Novas pessoas: um CEO cadastra pela tela Equipe do sistema; a pessoa cria a senha em
--    "Primeiro acesso: criar minha senha". ("Confirm email" precisa ficar DESLIGADO no Supabase.)
insert into public.membros (email, nome, papel) values
  ('yerardo@proctype.app', 'Yerardo', 'ceo'),
  ('natan@proctype.app', 'Natan', 'ceo')
on conflict (email) do update set papel = 'ceo';
