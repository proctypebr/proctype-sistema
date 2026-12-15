-- Fase 13: respostas do formulário gravam direto no banco (aplicada em 14/12/2026, migração formulario_online_respostas).
create table if not exists public.respostas_formulario (id text primary key, dados jsonb not null, recebido_em timestamptz not null default now());
alter table public.respostas_formulario enable row level security;
revoke all on public.respostas_formulario from anon, authenticated;
grant select on public.respostas_formulario to authenticated;
drop policy if exists "respostas: equipe le" on public.respostas_formulario;
create policy "respostas: equipe le" on public.respostas_formulario for select to authenticated using (public.pode('formularios', false));
create or replace function public.enviar_formulario(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p is null or jsonb_typeof(p) is distinct from 'object' or jsonb_typeof(p->'forms') is distinct from 'object'
     or jsonb_typeof(p->'ident') is distinct from 'object' or coalesce(p->>'id', '') !~ '^[a-z0-9]{8,30}$' or octet_length(p::text) > 60000 then
    raise exception 'resposta invalida';
  end if;
  if (select count(*) from public.respostas_formulario where recebido_em > now() - interval '1 hour') >= 60
     or (select count(*) from public.respostas_formulario) >= 5000 then
    raise exception 'limite de envios atingido';
  end if;
  insert into public.respostas_formulario (id, dados) values (p->>'id', p) on conflict (id) do nothing;
end $$;
revoke all on function public.enviar_formulario(jsonb) from public;
grant execute on function public.enviar_formulario(jsonb) to anon, authenticated;
