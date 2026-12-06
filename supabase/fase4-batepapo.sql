-- FASE 4 · Bate Papo: apagar chat, editar título/descrição,
-- criar chat com pessoa, agente de IA ou grupo, fixar chat,
-- pesquisar, responder, reagir, anexos, áudio, presença/digitando,
-- lido/visto, silenciar, arquivar, encaminhar.
-- Rodar DEPOIS da Fase 3 (supabase/fase3-batepapo.sql), no SQL Editor do Supabase.
-- Pode rodar de novo: não apaga dados, não cria tabela nova (só as
-- tabelas novas da Fase 4, se ainda não existirem).
-- Nada de e-mail real, senha ou chave aqui: o repositório é público.
--
-- O que muda:
-- 1) sala_topicos: + descricao (texto opcional, até 300 caracteres)
--    e + fixado (boolean, padrão false = chat fixado no topo da lista).
-- 2) sala_mensagens: + responde_a (resposta a outra mensagem, apaga
--    junto com a original vira null) e + anexo_url (link de foto,
--    arquivo ou áudio enviado). As mensagens continuam imutáveis
--    (o trigger da Fase 2 bloqueia update/delete nelas).
-- 3) Tabelas novas: sala_reacoes (emoji numa mensagem), sala_leituras
--    (lido/visto por chat e por membro) e sala_silenciados (silenciar
--    é por pessoa: só quem silenciou deixa de ver o chat como novo).
-- 4) Criar: qualquer membro pode criar conversa direta (tema 'direto'),
--    com agente de IA (tema 'agente') ou em grupo (tema 'grupo');
--    chats de decisão continuam só para CEO/gerente, como na Fase 3.
-- 5) Editar/fixar: quem criou o chat ou CEO/gerente pode editar título
--    e descrição e fixar/desafixar — mas NÃO pode decidir: a policy
--    "sala_topicos: editar" só deixa passar se status, decisao e
--    decidido_* ficarem iguais aos atuais. Decidir continua só
--    CEO/gerente (policy "sala_topicos: decidir").
-- 6) Arquivar/reabrir: quem criou o chat ou CEO/gerente pode arquivar
--    (status 'arquivada') ou reabrir (status 'aberta'), sem mudar
--    mais nada (policy "sala_topicos: arquivar").
-- 7) Apagar: quem criou o chat ou CEO/gerente pode apagar o chat;
--    as mensagens são apagadas junto (FK on delete cascade da Fase 2).
-- 8) Storage (foto, arquivo, áudio): o código envia para o bucket
--    'bate-papo' do Supabase Storage. ATENÇÃO: hoje NÃO existe nenhum
--    bucket no projeto (verificado em 06/12/2026: lista de buckets
--    vazia). Sem criar o bucket, o envio falha e o Bate Papo avisa
--    "Upload ainda não configurado". Para ligar: criar o bucket
--    'bate-papo' (público) no Dashboard do Supabase > Storage, e
--    rodar a seção 9 abaixo (policies de storage.objects). O áudio
--    gravado sem bucket não é enviado: fica só tocável na hora, no
--    próprio navegador, e o Bate Papo avisa isso.
-- Limite honesto: os agentes de IA não respondem sozinhos — só
-- respondem quando a sessão deles no Claude Code estiver vigiando o
-- Bate Papo, ou quando forem chamados com @menção. O tema 'agente'
-- só organiza o chat; não liga resposta automática nenhuma.

-- 1) Colunas novas em sala_topicos
alter table public.sala_topicos
  add column if not exists descricao text check (descricao is null or char_length(descricao) <= 300),
  add column if not exists fixado boolean not null default false;

-- 2) Colunas novas em sala_mensagens
alter table public.sala_mensagens
  add column if not exists responde_a bigint references public.sala_mensagens(id) on delete set null,
  add column if not exists anexo_url text;

-- 3) Tabelas novas
create table if not exists public.sala_reacoes (
  id bigint generated always as identity primary key,
  mensagem_id bigint not null references public.sala_mensagens(id) on delete cascade,
  autor text not null,
  emoji text not null check (emoji in ('👍', '❤️', '😂', '🎉', '👏', '😮')),
  criado_em timestamptz not null default now(),
  unique (mensagem_id, autor, emoji)
);
create index if not exists sala_reacoes_idx on public.sala_reacoes (mensagem_id);

create table if not exists public.sala_leituras (
  topico_id uuid not null references public.sala_topicos(id) on delete cascade,
  leitor text not null,
  lido_ate bigint,
  atualizado_em timestamptz not null default now(),
  primary key (topico_id, leitor)
);

create table if not exists public.sala_silenciados (
  topico_id uuid not null references public.sala_topicos(id) on delete cascade,
  usuario text not null,
  criado_em timestamptz not null default now(),
  primary key (topico_id, usuario)
);

alter table public.sala_reacoes enable row level security;
alter table public.sala_leituras enable row level security;
alter table public.sala_silenciados enable row level security;

grant select, insert, delete on public.sala_reacoes to authenticated;
grant select, insert, update on public.sala_leituras to authenticated;
grant select, insert, delete on public.sala_silenciados to authenticated;

drop policy if exists "sala_reacoes: ver" on public.sala_reacoes;
create policy "sala_reacoes: ver" on public.sala_reacoes for select to authenticated
  using (public.eh_membro());
drop policy if exists "sala_reacoes: criar" on public.sala_reacoes;
create policy "sala_reacoes: criar" on public.sala_reacoes for insert to authenticated
  with check (public.eh_membro() and autor = public.meu_email());
drop policy if exists "sala_reacoes: apagar" on public.sala_reacoes;
create policy "sala_reacoes: apagar" on public.sala_reacoes for delete to authenticated
  using (autor = public.meu_email());

drop policy if exists "sala_leituras: ver" on public.sala_leituras;
create policy "sala_leituras: ver" on public.sala_leituras for select to authenticated
  using (public.eh_membro());
drop policy if exists "sala_leituras: escrever" on public.sala_leituras;
create policy "sala_leituras: escrever" on public.sala_leituras for insert to authenticated
  with check (leitor = public.meu_email());
drop policy if exists "sala_leituras: atualizar" on public.sala_leituras;
create policy "sala_leituras: atualizar" on public.sala_leituras for update to authenticated
  using (leitor = public.meu_email()) with check (leitor = public.meu_email());

drop policy if exists "sala_silenciados: ver" on public.sala_silenciados;
create policy "sala_silenciados: ver" on public.sala_silenciados for select to authenticated
  using (public.eh_membro());
drop policy if exists "sala_silenciados: criar" on public.sala_silenciados;
create policy "sala_silenciados: criar" on public.sala_silenciados for insert to authenticated
  with check (usuario = public.meu_email());
drop policy if exists "sala_silenciados: apagar" on public.sala_silenciados;
create policy "sala_silenciados: apagar" on public.sala_silenciados for delete to authenticated
  using (usuario = public.meu_email());

do $$ begin alter publication supabase_realtime add table public.sala_reacoes;
exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.sala_leituras;
exception when duplicate_object then null; end $$;

-- 4) Criar: Fase 3 + tema 'agente' e tema 'grupo' para qualquer membro.
drop policy if exists "sala_topicos: criar" on public.sala_topicos;
create policy "sala_topicos: criar" on public.sala_topicos for insert to authenticated
  with check (
    public.meu_papel() in ('ceo', 'gerente')
    or (public.eh_membro() and tema in ('direto', 'agente', 'grupo'))
  );

-- 5) Decidir: só CEO/gerente (como na Fase 2).
drop policy if exists "sala_topicos: decidir" on public.sala_topicos;
create policy "sala_topicos: decidir" on public.sala_topicos for update to authenticated
  using (public.meu_papel() in ('ceo', 'gerente'))
  with check (public.meu_papel() in ('ceo', 'gerente'));

-- Editar título/descrição e fixar/desafixar: criador ou CEO/gerente,
-- sem mudar status, decisão ou quem/quando decidiu. O subselect lê a
-- linha como ela está antes da atualização (snapshot da transação).
drop policy if exists "sala_topicos: editar" on public.sala_topicos;
create policy "sala_topicos: editar" on public.sala_topicos for update to authenticated
  using (public.meu_papel() in ('ceo', 'gerente') or criado_por = public.meu_email())
  with check (
    status = (select s.status from public.sala_topicos s where s.id = sala_topicos.id)
    and decisao is not distinct from (select s.decisao from public.sala_topicos s where s.id = sala_topicos.id)
    and decidido_por is not distinct from (select s.decidido_por from public.sala_topicos s where s.id = sala_topicos.id)
    and decidido_em is not distinct from (select s.decidido_em from public.sala_topicos s where s.id = sala_topicos.id)
  );

-- 6) Arquivar/reabrir: criador ou CEO/gerente, só muda o status entre
-- 'arquivada' e 'aberta', sem mudar mais nada.
drop policy if exists "sala_topicos: arquivar" on public.sala_topicos;
create policy "sala_topicos: arquivar" on public.sala_topicos for update to authenticated
  using (public.meu_papel() in ('ceo', 'gerente') or criado_por = public.meu_email())
  with check (
    status in ('arquivada', 'aberta')
    and titulo is not distinct from (select s.titulo from public.sala_topicos s where s.id = sala_topicos.id)
    and descricao is not distinct from (select s.descricao from public.sala_topicos s where s.id = sala_topicos.id)
    and fixado is not distinct from (select s.fixado from public.sala_topicos s where s.id = sala_topicos.id)
    and decisao is not distinct from (select s.decisao from public.sala_topicos s where s.id = sala_topicos.id)
    and decidido_por is not distinct from (select s.decidido_por from public.sala_topicos s where s.id = sala_topicos.id)
    and decidido_em is not distinct from (select s.decidido_em from public.sala_topicos s where s.id = sala_topicos.id)
  );

-- 7) Apagar: criador ou CEO/gerente. As mensagens vão junto (cascade).
drop policy if exists "sala_topicos: apagar" on public.sala_topicos;
create policy "sala_topicos: apagar" on public.sala_topicos for delete to authenticated
  using (public.meu_papel() in ('ceo', 'gerente') or criado_por = public.meu_email());

-- 9) Storage: só vale DEPOIS de criar o bucket público 'bate-papo'
--    no Dashboard > Storage. Membros autenticados enviam e apagam
--    os próprios arquivos; qualquer pessoa com o link abre o arquivo
--    (bucket público). Se o bucket não existir, estas policies são
--    criadas mas não fazem nada — e o envio no Bate Papo falha com
--    aviso, sem quebrar o chat.
drop policy if exists "bate-papo: enviar" on storage.objects;
create policy "bate-papo: enviar" on storage.objects for insert to authenticated
  with check (bucket_id = 'bate-papo');
drop policy if exists "bate-papo: ver" on storage.objects;
create policy "bate-papo: ver" on storage.objects for select to authenticated
  using (bucket_id = 'bate-papo');
drop policy if exists "bate-papo: apagar" on storage.objects;
create policy "bate-papo: apagar" on storage.objects for delete to authenticated
  using (bucket_id = 'bate-papo');
