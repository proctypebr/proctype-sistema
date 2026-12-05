-- FASE 2 · Sala de debate (chat assíncrono, por tópicos)
-- Rodar DEPOIS do schema.sql e do supabase/fase1-aprovacoes.sql
-- (usa public.meu_email(), public.meu_papel() e public.eh_membro()).
-- Pode rodar de novo: não apaga dados.
-- Nada de e-mail real, senha ou chave aqui: o repositório é público.
create extension if not exists pgcrypto;

-- 1) Tópicos: um por decisão. Só CEO/gerente cria e decide (RLS abaixo).
create table if not exists public.sala_topicos (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 3 and 160),
  tema text,
  status text not null default 'aberta' check (status in ('aberta','decidida','arquivada')),
  criado_por text not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  decidido_por text,
  decidido_em timestamptz,
  decisao text
);
create index if not exists sala_topicos_idx on public.sala_topicos (status, criado_em desc);

-- 2) Mensagens: 1 ideia por mensagem, até 400 caracteres. Imutáveis.
create table if not exists public.sala_mensagens (
  id bigint generated always as identity primary key,
  topico_id uuid not null references public.sala_topicos(id) on delete cascade,
  autor text not null,
  autor_nome text,
  texto text not null check (char_length(texto) between 1 and 400),
  criado_em timestamptz not null default now()
);
create index if not exists sala_msgs_idx on public.sala_mensagens (topico_id, criado_em, id);

-- Carimbos: quem escreveu é sempre quem está logado; ninguém muda o passado.
create or replace function public.sala_topicos_carimbo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.criado_por := coalesce(nullif(public.meu_email(), ''), new.criado_por, 'sistema');
    new.criado_em := now();
  else
    new.criado_por := old.criado_por; new.criado_em := old.criado_em;
  end if;
  new.atualizado_em := now();
  return new;
end $$;
drop trigger if exists sala_topicos_carimbo on public.sala_topicos;
create trigger sala_topicos_carimbo before insert or update on public.sala_topicos
  for each row execute function public.sala_topicos_carimbo();

create or replace function public.sala_mensagens_carimbo() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_status text;
begin
  select status into v_status from public.sala_topicos where id = new.topico_id;
  if v_status is null then raise exception 'Tópico não encontrado'; end if;
  if v_status <> 'aberta' then raise exception 'Tópico não está aberto'; end if;
  new.texto := trim(new.texto);
  if new.texto = '' then raise exception 'Mensagem vazia'; end if;
  new.autor := coalesce(nullif(public.meu_email(), ''), new.autor, 'sistema');
  new.autor_nome := coalesce(nullif(trim(new.autor_nome), ''),
    (select nome from public.membros where email = new.autor), new.autor);
  new.criado_em := now();
  return new;
end $$;
drop trigger if exists sala_mensagens_carimbo on public.sala_mensagens;
create trigger sala_mensagens_carimbo before insert on public.sala_mensagens
  for each row execute function public.sala_mensagens_carimbo();

-- Mensagem não se edita nem se apaga, nem a própria.
create or replace function public.sala_bloquear_alteracao() returns trigger
language plpgsql as $$ begin raise exception 'Mensagem da sala: só inclusão'; end $$;
drop trigger if exists sala_msgs_imutaveis on public.sala_mensagens;
create trigger sala_msgs_imutaveis before update or delete on public.sala_mensagens
  for each row execute function public.sala_bloquear_alteracao();
drop trigger if exists sala_msgs_sem_truncate on public.sala_mensagens;
create trigger sala_msgs_sem_truncate before truncate on public.sala_mensagens
  for each statement execute function public.sala_bloquear_alteracao();

-- 3) Permissões: leitura por RLS; escrita direta com RLS (como "tarefas").
alter table public.sala_topicos enable row level security;
alter table public.sala_mensagens enable row level security;

revoke all on public.sala_topicos, public.sala_mensagens from anon, authenticated;
grant select, insert, update, delete on public.sala_topicos to authenticated;
grant select, insert on public.sala_mensagens to authenticated;

drop policy if exists "sala_topicos: ver" on public.sala_topicos;
create policy "sala_topicos: ver" on public.sala_topicos for select to authenticated
  using (public.eh_membro());
drop policy if exists "sala_topicos: criar" on public.sala_topicos;
create policy "sala_topicos: criar" on public.sala_topicos for insert to authenticated
  with check (public.meu_papel() in ('ceo','gerente'));
drop policy if exists "sala_topicos: decidir" on public.sala_topicos;
create policy "sala_topicos: decidir" on public.sala_topicos for update to authenticated
  using (public.meu_papel() in ('ceo','gerente'))
  with check (public.meu_papel() in ('ceo','gerente'));
drop policy if exists "sala_topicos: apagar" on public.sala_topicos;
create policy "sala_topicos: apagar" on public.sala_topicos for delete to authenticated
  using (public.meu_papel() in ('ceo','gerente'));

drop policy if exists "sala_msgs: ver" on public.sala_mensagens;
create policy "sala_msgs: ver" on public.sala_mensagens for select to authenticated
  using (public.eh_membro());
drop policy if exists "sala_msgs: criar" on public.sala_mensagens;
create policy "sala_msgs: criar" on public.sala_mensagens for insert to authenticated
  with check (public.eh_membro() and autor = public.meu_email());
-- Sem policies de UPDATE/DELETE em sala_mensagens: ninguém edita nem apaga mensagem.

-- 4) Realtime (a sala atualiza sem recarregar a página).
do $$ begin alter publication supabase_realtime add table public.sala_topicos;
exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.sala_mensagens;
exception when duplicate_object then null; end $$;
