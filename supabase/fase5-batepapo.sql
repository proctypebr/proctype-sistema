-- FASE 5 · Bate Papo: chat de REUNIÃO (tema 'reuniao'), painel de
-- decisões (tabela sala_decisoes) e /CLEAR (função sala_limpar_chat).
-- Rodar DEPOIS da Fase 4 (supabase/fase4-batepapo.sql), no SQL Editor
-- do Supabase. Pode rodar de novo: não apaga dados.
-- Nada de e-mail real, senha ou chave aqui: o repositório é público.
--
-- O que muda:
-- 1) Criar: qualquer membro pode criar chat de reunião (tema
--    'reuniao'), além de direta, agente e grupo (Fase 4). Chats de
--    decisão continuam só para CEO/gerente, como antes — mas atenção:
--    na Fase 5 o botão Decidir só aparece em chats de reunião; os
--    outros chats não decidem mais (ver docs/bate-papo.md).
-- 2) Tabela nova sala_decisoes: as decisões de uma reunião, uma por
--    linha, sem fechar o chat. Só CEO/gerente regista decisões
--    (decidido_por = quem está logado). Membros leem.
-- 3) /CLEAR: função sala_limpar_chat(p_topico) que apaga TODAS as
--    mensagens de um chat. Porquê uma função? As mensagens são
--    imutáveis: o trigger sala_msgs_imutaveis da Fase 2 bloqueia
--    UPDATE/DELETE direto em sala_mensagens para toda a gente,
--    incluindo pelo cliente. A função corre como SECURITY DEFINER
--    (dono postgres), verifica no banco se quem chamou criou o chat
--    ou é CEO/gerente, desliga o trigger só durante a limpeza,
--    apaga as mensagens e as leituras do chat, volta a ligar o
--    trigger e devolve quantas mensagens apagou — com tratamento de
--    erro para o trigger nunca ficar desligado. Sem a Fase 5, o
--    /CLEAR no Bate Papo responde "rode a Fase 5 no Supabase".
--    O chat em si NÃO é apagado: só as mensagens. A próxima rodada
--    dos agentes começa do zero, sem reler o histórico — é por isso
--    que o /CLEAR existe (economiza tokens).
-- 4) Nada muda em foto/arquivo/áudio: continuam no bucket
--    'bate-papo' (Fase 4).

-- 1) Criar reunião para qualquer membro.
drop policy if exists "sala_topicos: criar" on public.sala_topicos;
create policy "sala_topicos: criar" on public.sala_topicos for insert to authenticated
  with check (
    public.meu_papel() in ('ceo', 'gerente')
    or (public.eh_membro() and tema in ('direto', 'agente', 'grupo', 'reuniao'))
  );

-- 2) Decisões da reunião.
create table if not exists public.sala_decisoes (
  id bigint generated always as identity primary key,
  topico_id uuid not null references public.sala_topicos(id) on delete cascade,
  decisao text not null check (char_length(decisao) between 1 and 1000),
  decidido_por text not null,
  decidido_em timestamptz not null default now()
);
create index if not exists sala_decisoes_idx on public.sala_decisoes (topico_id, decidido_em);

alter table public.sala_decisoes enable row level security;

grant select, insert on public.sala_decisoes to authenticated;

drop policy if exists "sala_decisoes: ver" on public.sala_decisoes;
create policy "sala_decisoes: ver" on public.sala_decisoes for select to authenticated
  using (public.eh_membro());
drop policy if exists "sala_decisoes: criar" on public.sala_decisoes;
create policy "sala_decisoes: criar" on public.sala_decisoes for insert to authenticated
  with check (public.meu_papel() in ('ceo', 'gerente') and decidido_por = public.meu_email());
-- Sem policies de UPDATE/DELETE: decisões registadas não se editam nem se apagam.

do $$ begin alter publication supabase_realtime add table public.sala_decisoes;
exception when duplicate_object then null; end $$;

-- 3) /CLEAR: apagar todas as mensagens de um chat (ver o cabeçalho).
create or replace function public.sala_limpar_chat(p_topico uuid)
returns integer language plpgsql security definer set search_path = public as $$
declare v_criador text; v_n integer := 0;
begin
  select criado_por into v_criador from public.sala_topicos where id = p_topico;
  if v_criador is null then raise exception 'Chat não encontrado'; end if;
  if not (public.meu_papel() in ('ceo', 'gerente') or v_criador = public.meu_email()) then
    raise exception 'Só quem criou o chat ou um CEO/gerente limpa as mensagens';
  end if;
  begin
    alter table public.sala_mensagens disable trigger sala_msgs_imutaveis;
    delete from public.sala_mensagens where topico_id = p_topico;
    get diagnostics v_n = row_count;
    delete from public.sala_leituras where topico_id = p_topico;
    alter table public.sala_mensagens enable trigger sala_msgs_imutaveis;
  exception when others then
    alter table public.sala_mensagens enable trigger sala_msgs_imutaveis;
    raise;
  end;
  return v_n;
end $$;
grant execute on function public.sala_limpar_chat(uuid) to authenticated;
