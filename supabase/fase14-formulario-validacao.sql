-- Fase 14 (aplicada em 14/12/2026): enviar_formulario passa a recusar respostas vazias ou com tipos errados.
create or replace function public.enviar_formulario(p jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p is null or jsonb_typeof(p) is distinct from 'object' or jsonb_typeof(p->'forms') is distinct from 'object'
     or jsonb_typeof(p->'ident') is distinct from 'object' or coalesce(p->>'id', '') !~ '^[a-z0-9]{8,30}$' or octet_length(p::text) > 60000
     or jsonb_typeof(p->'enviadoEm') is distinct from 'string' or p->'forms' = '{}'::jsonb
     -- o formulário público só envia anexo como texto; objeto com id/url é forjado
     or jsonb_path_exists(p->'forms', '$.**.id') or jsonb_path_exists(p->'forms', '$.**.url') then
    raise exception 'resposta invalida';
  end if;
  if exists (select 1 from jsonb_each(p->'forms') e where jsonb_typeof(e.value) <> 'object')
     or exists (select 1 from jsonb_each(p->'ident') e where jsonb_typeof(e.value) <> 'string') then
    raise exception 'resposta invalida';
  end if;
  if (select count(*) from public.respostas_formulario where recebido_em > now() - interval '1 hour') >= 60
     or (select count(*) from public.respostas_formulario) >= 5000 then
    raise exception 'limite de envios atingido';
  end if;
  insert into public.respostas_formulario (id, dados) values (p->>'id', p) on conflict (id) do nothing;
end $$;
