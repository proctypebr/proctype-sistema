-- FASE 6 · Agenda ↔ Google Calendar (Opção B, ver docs/agenda-sync.md).
-- Rodar DEPOIS da Fase 5 (supabase/fase5-batepapo.sql), no SQL Editor
-- do Supabase. Pode rodar de novo: não apaga dados.
-- Nada de e-mail real, senha ou chave aqui: o repositório é público.
--
-- O que muda:
-- 1) Tabela nova agenda_eventos: os compromissos da Agenda do sistema
--    passam a viver também no banco, para todo mundo ver o mesmo.
--    Cada linha tem dois identificadores, e é por eles que a ponte
--    (scripts/ponte-agenda-google.mjs) encontra o mesmo compromisso
--    dos dois lados sem duplicar:
--      google_event_id — o id do evento no Google Calendar (único
--        quando existe; null enquanto o evento só existe no sistema);
--      local_id — o id do evento neste navegador (db.eventos, único).
--    Sem google_event_id, a ponte compara título + início.
-- 2) Cancelamento é suave (cancelado = true), não apaga a linha:
--    é o cancelado que diz à ponte para cancelar o evento no Google
--    (e vice-versa). Apagar a linha direto só remove o compromisso
--    deste banco; o Google não fica sabendo.
-- 3) RLS: membros leem tudo; cada membro cria e altera os seus
--    próprios eventos; CEO/gerente alteram e cancelam qualquer um.
--    O carimbo (trigger) garante que criado_por é sempre quem está
--    logado e que ninguém muda o passado.
-- 4) A Agenda continua a funcionar só neste navegador quando o banco
--    não responde ou a Fase 6 ainda não foi rodada: o sistema lê a
--    tabela quando ela existe e ignora o erro quando ela não existe.

-- 1) Tabela.
create table if not exists public.agenda_eventos (
  id uuid primary key default gen_random_uuid(),
  local_id text not null unique,
  google_event_id text unique,
  titulo text not null check (char_length(titulo) between 1 and 160),
  tipo text not null default 'reuniao',
  inicio timestamptz not null,
  fim timestamptz,
  descricao text not null default '',
  participantes text not null default '',
  convidados text[] not null default '{}',
  feito boolean not null default false,
  cancelado boolean not null default false,
  origem text not null default 'sistema' check (origem in ('sistema', 'google')),
  criado_por text not null,
  criado_em timestamptz not null default now(),
  atualizado_por text,
  atualizado_em timestamptz not null default now()
);
create index if not exists agenda_eventos_inicio_idx on public.agenda_eventos (inicio);
create index if not exists agenda_eventos_google_idx on public.agenda_eventos (google_event_id);

-- Carimbo: quem criou é sempre quem está logado; ninguém muda o passado.
-- (Mesmo padrão do trigger sala_topicos_carimbo da Fase 2.)
create or replace function public.agenda_eventos_carimbo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.criado_por := coalesce(nullif(public.meu_email(), ''), new.criado_por, 'sistema');
    new.criado_em := now();
  else
    new.criado_por := old.criado_por; new.criado_em := old.criado_em;
  end if;
  new.atualizado_por := coalesce(nullif(public.meu_email(), ''), new.atualizado_por, old.atualizado_por);
  new.atualizado_em := now();
  return new;
end $$;
drop trigger if exists agenda_eventos_carimbo on public.agenda_eventos;
create trigger agenda_eventos_carimbo before insert or update on public.agenda_eventos
  for each row execute function public.agenda_eventos_carimbo();

alter table public.agenda_eventos enable row level security;

grant select, insert, update, delete on public.agenda_eventos to authenticated;

-- 2) Regras de acesso.
drop policy if exists "agenda_eventos: ver" on public.agenda_eventos;
create policy "agenda_eventos: ver" on public.agenda_eventos for select to authenticated
  using (public.eh_membro());
drop policy if exists "agenda_eventos: criar" on public.agenda_eventos;
create policy "agenda_eventos: criar" on public.agenda_eventos for insert to authenticated
  with check (public.eh_membro() and criado_por = public.meu_email());
drop policy if exists "agenda_eventos: alterar" on public.agenda_eventos;
create policy "agenda_eventos: alterar" on public.agenda_eventos for update to authenticated
  using (public.meu_papel() in ('ceo', 'gerente') or criado_por = public.meu_email())
  with check (public.meu_papel() in ('ceo', 'gerente') or criado_por = public.meu_email());
drop policy if exists "agenda_eventos: apagar" on public.agenda_eventos;
create policy "agenda_eventos: apagar" on public.agenda_eventos for delete to authenticated
  using (public.meu_papel() in ('ceo', 'gerente') or criado_por = public.meu_email());

-- Tempo real: a Agenda de todo mundo atualiza quando um evento muda.
do $$ begin alter publication supabase_realtime add table public.agenda_eventos;
exception when duplicate_object then null; end $$;
