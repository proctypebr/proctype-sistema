-- FASE 1 · Aprovações + Notificações + base de Tarefas
-- Rodar DEPOIS do schema.sql (que já aceita o cargo 'agente'). Pode rodar de novo.
-- Nada de e-mail real, senha ou chave aqui: o repositório é público.
--   URL e chave do Apps Script ficam no Vault (passo 9). E-mails reais dos CEOs ficam nas
--   Propriedades do Apps Script.
create extension if not exists pgcrypto;

create or replace function public.meu_email() returns text
language sql stable as $$ select lower(coalesce(auth.jwt() ->> 'email', '')) $$;

-- 0) Usuários dos agentes (um por agente; cada um cria a senha em "Primeiro acesso")
insert into public.membros (email, nome, papel) values
  ('agente-luci@proctype.app', 'Luci (agente)', 'agente'),
  ('agente-lopez@proctype.app', 'Lopez (agente)', 'agente'),
  ('agente-geraldo@proctype.app', 'Geraldo (agente)', 'agente'),
  ('agente-claudio@proctype.app', 'Cláudio (agente)', 'agente'),
  ('agente-bia@proctype.app', 'Bia (agente)', 'agente'),
  ('agente-diretor@proctype.app', 'Diretor (agente)', 'agente')
on conflict (email) do nothing;

-- 1) Feriados: nacionais calculados sozinhos + tabela para extras (municipais, pontes...)
create table if not exists public.feriados (dia date primary key, nome text);

create or replace function public.pascoa(y int) returns date
language plpgsql immutable as $$
declare a int := y % 19; b int := y / 100; c int := y % 100; d int; e int; f int; g int; h int;
        i int; k int; l int; m int; n int;
begin
  d := b / 4; e := b % 4; f := (b + 8) / 25; g := (b - f + 1) / 3;
  h := (19 * a + b - d - g + 15) % 30; i := c / 4; k := c % 4;
  l := (32 + 2 * e + 2 * i - h - k) % 7; m := (a + 11 * h + 22 * l) / 451;
  n := h + l - 7 * m + 114;
  return make_date(y, n / 31, n % 31 + 1);
end $$;

create or replace function public.eh_feriado(d date) returns boolean
language sql stable set search_path = public as $$
  select to_char(d, 'MM-DD') in ('01-01','04-21','05-01','09-07','10-12','11-02','11-15','11-20','12-25')
      or d = public.pascoa(extract(year from d)::int) - 2          -- Sexta-feira Santa
      or exists (select 1 from public.feriados f where f.dia = d) $$;

-- SLA em horas úteis (seg-sex 9h-18h, America/Sao_Paulo, sem feriados)
create or replace function public.sla_prazo(inicio timestamptz, minutos int)
returns timestamptz language plpgsql stable set search_path = public as $$
declare t timestamp := inicio at time zone 'America/Sao_Paulo'; resto int := minutos; fim timestamp;
begin
  loop
    if extract(isodow from t) >= 6 or public.eh_feriado(t::date) then
      t := date_trunc('day', t) + interval '1 day' + time '09:00'; continue;
    end if;
    if t::time < time '09:00' then t := date_trunc('day', t) + time '09:00'; end if;
    if t::time >= time '18:00' then
      t := date_trunc('day', t) + interval '1 day' + time '09:00'; continue;
    end if;
    fim := date_trunc('day', t) + time '18:00';
    if t + make_interval(mins => resto) <= fim then
      return (t + make_interval(mins => resto)) at time zone 'America/Sao_Paulo';
    end if;
    resto := resto - (extract(epoch from fim - t) / 60)::int;
    t := date_trunc('day', t) + interval '1 day' + time '09:00';
  end loop;
end $$;

-- 2) Tabelas de aprovação
create table if not exists public.solicitacoes (
  id uuid primary key,
  numero bigint generated always as identity unique,
  tipo text not null check (tipo in ('apresentacao','demonstrativo','orcamento','contrato')),
  cliente_id text not null,
  cliente_nome text not null,
  titulo text not null check (char_length(titulo) between 5 and 120),
  descricao text not null check (char_length(descricao) <= 1000),
  texto_apoio text not null,
  valor numeric(12,2) check (valor >= 0),
  prazo date,
  escopo text,
  responsavel text not null,
  agente text check (agente in ('luci','lopez','geraldo','claudio','bia','diretor')),
  aprovador text not null,
  status text not null default 'aguardando',
  versao int not null default 1,
  criado_por text not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  enviado_em timestamptz not null default now(),
  lembrete_em timestamptz not null,
  sla_vence_em timestamptz not null,
  lembrete_enviado_em timestamptz,
  escalado_em timestamptz,
  decidido_por text,
  decidido_em timestamptz,
  enviado_cliente_em timestamptz,
  check (tipo not in ('orcamento','contrato') or (valor is not null and prazo is not null))
);
alter table public.solicitacoes drop constraint if exists solic_status_ok;
alter table public.solicitacoes add constraint solic_status_ok
  check (status in ('aguardando','aprovado','rejeitado','ajustes','enviado'));
create index if not exists solic_status_idx on public.solicitacoes (status, sla_vence_em);

create table if not exists public.solicitacao_anexos (
  id uuid primary key default gen_random_uuid(),
  solicitacao_id uuid not null references public.solicitacoes(id),
  versao int not null,
  caminho text not null unique,
  nome text not null,
  mime text not null,
  tamanho bigint,
  enviado_por text not null,
  enviado_em timestamptz not null default now()
);

create table if not exists public.solicitacao_historico (
  id bigint generated always as identity primary key,
  solicitacao_id uuid not null references public.solicitacoes(id),
  versao int not null,
  acao text not null,
  status_de text,
  status_para text,
  autor text not null,
  comentario text,
  dados jsonb,
  em timestamptz not null default clock_timestamp(),
  hash_anterior text,
  hash text
);
alter table public.solicitacao_historico drop constraint if exists hist_acao_ok;
alter table public.solicitacao_historico add constraint hist_acao_ok check (acao in ('criada','nova_versao',
  'aprovado','rejeitado','ajustes','enviado','comentario','lembrete_1h','sla_estourado','anexo_aberto'));
create index if not exists hist_solic_idx on public.solicitacao_historico (solicitacao_id, id);

-- Histórico e anexos: só inclusão (vale até para o service_role)
create or replace function public.bloquear_alteracao() returns trigger
language plpgsql as $$ begin raise exception 'Registro de auditoria: só inclusão'; end $$;
drop trigger if exists hist_imutavel on public.solicitacao_historico;
create trigger hist_imutavel before update or delete on public.solicitacao_historico
  for each row execute function public.bloquear_alteracao();
drop trigger if exists hist_sem_truncate on public.solicitacao_historico;
create trigger hist_sem_truncate before truncate on public.solicitacao_historico
  for each statement execute function public.bloquear_alteracao();
drop trigger if exists anexos_imutaveis on public.solicitacao_anexos;
create trigger anexos_imutaveis before update or delete on public.solicitacao_anexos
  for each row execute function public.bloquear_alteracao();

-- Hash encadeado (detecta adulteração direta no banco)
create or replace function public.hist_hash() returns trigger
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform pg_advisory_xact_lock(hashtext('hist_hash'));
  select h.hash into new.hash_anterior from public.solicitacao_historico h order by h.id desc limit 1;
  new.hash := encode(digest(coalesce(new.hash_anterior,'') || new.solicitacao_id || new.versao
    || new.acao || coalesce(new.status_para,'') || new.autor || coalesce(new.comentario,'')
    || coalesce(new.dados::text,'') || new.em::text, 'sha256'), 'hex');
  return new;
end $$;
drop trigger if exists hist_hash on public.solicitacao_historico;
create trigger hist_hash before insert on public.solicitacao_historico
  for each row execute function public.hist_hash();

-- 3) Notificações (sino do sistema)
create table if not exists public.notificacoes (
  id bigint generated always as identity primary key,
  para text not null,            -- e-mail de login do membro
  tipo text not null,            -- aprovacao, decisao, sla, tarefa, comentario
  titulo text not null,
  texto text,
  link text,
  criada_em timestamptz not null default now(),
  lida_em timestamptz
);
create index if not exists notif_para_idx on public.notificacoes (para, lida_em, criada_em desc);

create or replace function public._notificar(p_para text, p_tipo text, p_titulo text, p_texto text, p_link text)
returns void language plpgsql security definer set search_path = public as $$
begin
  -- não avisa a própria pessoa que fez a ação
  if coalesce(p_para, '') = '' or lower(p_para) = public.meu_email() then return; end if;
  insert into public.notificacoes (para, tipo, titulo, texto, link)
  values (lower(p_para), p_tipo, left(p_titulo, 160), left(p_texto, 500), p_link);
end $$;

create or replace function public._notificar_ceos(p_tipo text, p_titulo text, p_texto text, p_link text,
  p_exceto text default null) returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select email from public.membros where papel = 'ceo'
           and lower(email) <> lower(coalesce(p_exceto, '')) loop
    perform public._notificar(r.email, p_tipo, p_titulo, p_texto, p_link);
  end loop;
end $$;

create or replace function public.marcar_lidas(p_ids bigint[] default null) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  update public.notificacoes set lida_em = now()
   where para = public.meu_email() and lida_em is null and (p_ids is null or id = any(p_ids));
  get diagnostics n = row_count;
  return n;
end $$;

-- 4) Tarefas (base para a Fase 2; a tela vem depois, o aviso já funciona)
create table if not exists public.tarefas (
  id uuid primary key default gen_random_uuid(),
  titulo text not null check (char_length(titulo) between 3 and 160),
  descricao text,
  prioridade text not null default 'media' check (prioridade in ('urgente','alta','media','baixa')),
  status text not null default 'a_fazer' check (status in ('a_fazer','fazendo','revisao','feito','cancelada')),
  responsavel text,               -- e-mail de login (pessoa ou agente)
  prazo date,
  cliente_id text,
  projeto_id text,
  criado_por text not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  concluida_em timestamptz
);
create index if not exists tarefas_idx on public.tarefas (status, prioridade, prazo);

create or replace function public.tarefas_carimbo() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.criado_por := coalesce(nullif(public.meu_email(), ''), new.criado_por, 'sistema');
    new.criado_em := now();
  else
    new.criado_por := old.criado_por; new.criado_em := old.criado_em;
  end if;
  new.responsavel := lower(nullif(trim(new.responsavel), ''));
  if new.responsavel is not null and not exists (select 1 from public.membros where email = new.responsavel) then
    raise exception 'Responsável não está na equipe';
  end if;
  new.atualizado_em := now();
  if new.status = 'feito' then
    if tg_op = 'INSERT' or old.status <> 'feito' then new.concluida_em := now(); end if;
  else new.concluida_em := null; end if;
  return new;
end $$;
drop trigger if exists tarefas_carimbo on public.tarefas;
create trigger tarefas_carimbo before insert or update on public.tarefas
  for each row execute function public.tarefas_carimbo();

create or replace function public.notificar_tarefa() returns trigger
language plpgsql security definer set search_path = public as $$
declare p text; x text; l text;
begin
  p := case new.prioridade when 'urgente' then 'URGENTE' when 'alta' then 'alta'
                           when 'media' then 'média' else 'baixa' end;
  x := new.titulo || coalesce(' · prazo ' || to_char(new.prazo, 'DD/MM'), '');
  l := '#/tarefas?id=' || new.id;
  if tg_op = 'INSERT' then
    perform public._notificar(new.responsavel, 'tarefa', 'Nova tarefa para você (' || p || ')', x, l);
    perform public._notificar_ceos('tarefa', 'Nova tarefa (' || p || ')', x, l, new.responsavel);
  elsif new.responsavel is distinct from old.responsavel then
    perform public._notificar(new.responsavel, 'tarefa', 'Tarefa passada para você (' || p || ')', x, l);
  end if;
  return new;
end $$;
drop trigger if exists notificar_tarefa on public.tarefas;
create trigger notificar_tarefa after insert or update of responsavel on public.tarefas
  for each row execute function public.notificar_tarefa();

-- 5) Funções internas das aprovações (sem grant para o app)
create or replace function public.dono_da_pasta(pasta text) returns text
language sql stable security definer set search_path = public as $$
  select criado_por from public.solicitacoes where id::text = pasta $$;

create or replace function public._registrar_anexos(p_id uuid, p_versao int, p_anexos jsonb)
returns void language plpgsql security definer set search_path = public, storage as $$
declare a jsonb;
begin
  for a in select * from jsonb_array_elements(coalesce(p_anexos, '[]'::jsonb)) loop
    if (a->>'caminho') not like p_id::text || '/v' || p_versao || '/%' then
      raise exception 'Anexo fora da pasta da solicitação: %', a->>'caminho';
    end if;
    if not exists (select 1 from storage.objects o where o.bucket_id = 'aprovacoes'
                   and o.name = a->>'caminho' and o.owner_id = auth.uid()::text) then
      raise exception 'Anexo não encontrado ou não é seu: %', a->>'caminho';
    end if;
    insert into public.solicitacao_anexos (solicitacao_id, versao, caminho, nome, mime, tamanho, enviado_por)
    values (p_id, p_versao, a->>'caminho', a->>'nome', a->>'mime', (a->>'tamanho')::bigint, public.meu_email());
  end loop;
end $$;

create or replace function public._hist(p_id uuid, p_acao text, p_de text, p_para text,
  p_autor text, p_coment text, p_foto boolean) returns void
language plpgsql security definer set search_path = public as $$
declare s public.solicitacoes;
begin
  select * into s from public.solicitacoes where id = p_id;
  insert into public.solicitacao_historico (solicitacao_id, versao, acao, status_de, status_para, autor, comentario, dados)
  values (p_id, s.versao, p_acao, p_de, p_para, p_autor, p_coment, case when p_foto then to_jsonb(s) end);
end $$;

-- 6) RPCs chamadas pela tela e pelos agentes
create or replace function public.criar_solicitacao(
  p_id uuid, p_tipo text, p_cliente_id text, p_titulo text, p_descricao text, p_texto_apoio text,
  p_valor numeric, p_prazo date, p_escopo text, p_responsavel text, p_aprovador text,
  p_agente text default null, p_anexos jsonb default '[]')
returns bigint language plpgsql security definer set search_path = public as $$
declare v_email text := public.meu_email(); v_cli text; v_num bigint;
begin
  if public.meu_papel() is null then raise exception 'Sem acesso'; end if;
  if lower(p_aprovador) = v_email then raise exception 'Quem cria não pode ser o aprovador'; end if;
  if not exists (select 1 from public.membros where email = lower(p_aprovador) and papel = 'ceo') then
    raise exception 'Aprovador precisa ser CEO';
  end if;
  select coalesce(nullif(dados->>'empresa', ''), dados->>'nome') into v_cli
    from public.registros where colecao = 'clientes' and chave = p_cliente_id;
  if v_cli is null then raise exception 'Cliente/lead não encontrado'; end if;
  insert into public.solicitacoes (id, tipo, cliente_id, cliente_nome, titulo, descricao, texto_apoio,
    valor, prazo, escopo, responsavel, agente, aprovador, criado_por, lembrete_em, sla_vence_em)
  values (p_id, p_tipo, p_cliente_id, v_cli, p_titulo, p_descricao, p_texto_apoio,
    p_valor, p_prazo, p_escopo, p_responsavel, p_agente, lower(p_aprovador), v_email,
    public.sla_prazo(now(), 60), public.sla_prazo(now(), 120))
  returning numero into v_num;
  perform public._registrar_anexos(p_id, 1, p_anexos);
  perform public._hist(p_id, 'criada', null, 'aguardando', v_email, null, true);
  return v_num;
end $$;

-- Decide o aprovador indicado; depois que o SLA vence, o outro CEO também pode decidir.
create or replace function public.decidir_solicitacao(p_id uuid, p_versao int, p_acao text, p_comentario text)
returns void language plpgsql security definer set search_path = public as $$
declare v_email text := public.meu_email(); s public.solicitacoes;
begin
  if coalesce(public.meu_papel(), '') <> 'ceo' then raise exception 'Só CEO decide'; end if;
  if p_acao not in ('aprovado','rejeitado','ajustes') then raise exception 'Ação inválida'; end if;
  select * into s from public.solicitacoes where id = p_id for update;
  if s.id is null then raise exception 'Solicitação não encontrada'; end if;
  if s.status <> 'aguardando' then raise exception 'Só dá para decidir o que está aguardando'; end if;
  if s.versao <> p_versao then raise exception 'Há uma versão mais nova; recarregue'; end if;
  if s.criado_por = v_email then raise exception 'Quem criou não aprova'; end if;
  if s.aprovador <> v_email and s.sla_vence_em > now() then
    raise exception 'Só o aprovador indicado decide até o SLA vencer';
  end if;
  if p_acao <> 'aprovado' and coalesce(trim(p_comentario), '') = '' then
    raise exception 'Escreva o motivo';
  end if;
  update public.solicitacoes set status = p_acao, decidido_por = v_email,
    decidido_em = now(), atualizado_em = now() where id = p_id;
  perform public._hist(p_id, p_acao, 'aguardando', p_acao, v_email, nullif(trim(p_comentario), ''), false);
end $$;

-- Fecha o ciclo: material aprovado já foi enviado ao cliente (pelo Sócio B / comercial)
create or replace function public.marcar_enviado(p_id uuid, p_comentario text default null)
returns void language plpgsql security definer set search_path = public as $$
declare v_email text := public.meu_email(); s public.solicitacoes;
begin
  if coalesce(public.meu_papel(), '') not in ('ceo','gerente','comercial') then raise exception 'Sem permissão'; end if;
  select * into s from public.solicitacoes where id = p_id for update;
  if s.id is null or s.status <> 'aprovado' then raise exception 'Só o que foi aprovado pode ser marcado como enviado'; end if;
  update public.solicitacoes set status = 'enviado', enviado_cliente_em = now(), atualizado_em = now() where id = p_id;
  perform public._hist(p_id, 'enviado', 'aprovado', 'enviado', v_email, nullif(trim(p_comentario), ''), false);
end $$;

create or replace function public.nova_versao(p_id uuid, p_campos jsonb, p_anexos jsonb, p_comentario text)
returns int language plpgsql security definer set search_path = public as $$
declare v_email text := public.meu_email(); s public.solicitacoes; v int;
begin
  select * into s from public.solicitacoes where id = p_id for update;
  if s.id is null or s.status <> 'ajustes' then raise exception 'Só após pedido de ajustes'; end if;
  if s.criado_por <> v_email and coalesce(public.meu_papel(), '') <> 'gerente' then raise exception 'Sem permissão'; end if;
  v := s.versao + 1;
  update public.solicitacoes set
    descricao   = coalesce(p_campos->>'descricao', descricao),
    texto_apoio = coalesce(p_campos->>'texto_apoio', texto_apoio),
    valor       = coalesce((p_campos->>'valor')::numeric, valor),
    prazo       = coalesce((p_campos->>'prazo')::date, prazo),
    escopo      = coalesce(p_campos->>'escopo', escopo),
    responsavel = coalesce(p_campos->>'responsavel', responsavel),
    versao = v, status = 'aguardando', enviado_em = now(), atualizado_em = now(),
    lembrete_em = public.sla_prazo(now(), 60), sla_vence_em = public.sla_prazo(now(), 120),
    lembrete_enviado_em = null, escalado_em = null, decidido_por = null, decidido_em = null
  where id = p_id;
  perform public._registrar_anexos(p_id, v, p_anexos);
  perform public._hist(p_id, 'nova_versao', 'ajustes', 'aguardando', v_email, p_comentario, true);
  return v;
end $$;

create or replace function public.comentar_solicitacao(p_id uuid, p_texto text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.solicitacoes where id = p_id
    and (coalesce(public.meu_papel(), '') in ('ceo','gerente') or criado_por = public.meu_email())) then
    raise exception 'Sem acesso';
  end if;
  if coalesce(trim(p_texto), '') = '' then raise exception 'Comentário vazio'; end if;
  perform public._hist(p_id, 'comentario', null, null, public.meu_email(), left(p_texto, 2000), false);
end $$;

create or replace function public.registrar_abertura_anexo(p_id uuid, p_caminho text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if public.meu_papel() is null then raise exception 'Sem acesso'; end if;
  perform public._hist(p_id, 'anexo_aberto', null, null, public.meu_email(), p_caminho, false);
end $$;

-- 7) Avisos externos: Apps Script (Google Agenda + e-mail) via pg_net. Segredos no Vault (passo 9).
--    Falha de rede NUNCA impede a gravação: o erro vira só um aviso no log.
create or replace function public._post_apps_script(p_corpo jsonb) returns void
language plpgsql security definer set search_path = public, extensions, vault as $$
declare u text; k text;
begin
  select decrypted_secret into u from vault.decrypted_secrets where name = 'apps_script_url';
  select decrypted_secret into k from vault.decrypted_secrets where name = 'apps_script_chave';
  if u is null then return; end if;
  perform net.http_post(url := u, headers := '{"Content-Type":"application/json"}'::jsonb,
    body := p_corpo || jsonb_build_object('acao', 'aprovacao', 'chave', k));
exception when others then
  raise warning 'Aviso ao Apps Script falhou: %', sqlerrm;
end $$;

create or replace function public.avisar_historico() returns trigger
language plpgsql security definer set search_path = public as $$
declare s public.solicitacoes; rot text; l text; rotulo text;
begin
  select * into s from public.solicitacoes where id = new.solicitacao_id;
  rot := 'APR-' || lpad(s.numero::text, 4, '0') || ' · ' || s.cliente_nome || ' · ' || s.titulo;
  l := '#/aprovacoes?id=' || s.id;
  -- a) sino do sistema
  case new.acao
    when 'criada' then perform public._notificar_ceos('aprovacao', 'Nova solicitação de aprovação', rot, l);
    when 'nova_versao' then perform public._notificar_ceos('aprovacao', 'Nova versão para aprovar (v' || s.versao || ')', rot, l);
    when 'lembrete_1h' then perform public._notificar(s.aprovador, 'sla', 'Aprovação esperando há 1 h útil', rot, l);
    when 'sla_estourado' then perform public._notificar_ceos('sla', 'SLA estourado: qualquer CEO pode decidir', rot, l);
    when 'aprovado', 'rejeitado', 'ajustes' then
      rotulo := case new.acao when 'aprovado' then 'Aprovado' when 'rejeitado' then 'Rejeitado' else 'Ajustes solicitados' end;
      perform public._notificar(s.criado_por, 'decisao', rotulo || ': APR-' || lpad(s.numero::text, 4, '0'),
        s.titulo || coalesce(' · ' || new.comentario, ''), l);
    when 'comentario' then
      perform public._notificar(s.criado_por, 'comentario', 'Comentário em APR-' || lpad(s.numero::text, 4, '0'), left(new.comentario, 200), l);
      if s.aprovador <> s.criado_por then
        perform public._notificar(s.aprovador, 'comentario', 'Comentário em APR-' || lpad(s.numero::text, 4, '0'), left(new.comentario, 200), l);
      end if;
    else null;
  end case;
  -- b) Google Agenda + e-mail (sem anexos, sem texto ao cliente, sem dados pessoais)
  if new.acao not in ('comentario', 'anexo_aberto') then
    perform public._post_apps_script(jsonb_build_object('evento', new.acao,
      'id', s.id, 'numero', s.numero, 'tipo', s.tipo, 'cliente', s.cliente_nome, 'titulo', s.titulo,
      'valor', s.valor, 'prazo', s.prazo, 'aprovador', s.aprovador, 'status', s.status, 'versao', s.versao,
      'sla_vence_em', s.sla_vence_em, 'comentario', new.comentario));
  end if;
  return new;
end $$;
drop trigger if exists avisar_apps_script on public.solicitacao_historico;
drop trigger if exists avisar_historico on public.solicitacao_historico;
create trigger avisar_historico after insert on public.solicitacao_historico
  for each row execute function public.avisar_historico();

-- 8) SLA automático e resumo diário (pg_cron)
create or replace function public.verificar_sla() returns void
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  for r in select id from public.solicitacoes
           where status = 'aguardando' and lembrete_enviado_em is null and lembrete_em <= now() loop
    update public.solicitacoes set lembrete_enviado_em = now() where id = r.id;
    perform public._hist(r.id, 'lembrete_1h', null, null, 'sistema', null, false);
  end loop;
  for r in select id from public.solicitacoes
           where status = 'aguardando' and escalado_em is null and sla_vence_em <= now() loop
    update public.solicitacoes set escalado_em = now() where id = r.id;
    perform public._hist(r.id, 'sla_estourado', null, null, 'sistema', null, false);
  end loop;
  delete from public.notificacoes where lida_em < now() - interval '90 days';
end $$;

create or replace function public.resumo_aprovacoes() returns void
language plpgsql security definer set search_path = public as $$
declare itens jsonb;
begin
  if public.eh_feriado((now() at time zone 'America/Sao_Paulo')::date) then return; end if;
  select jsonb_agg(jsonb_build_object('numero', numero, 'tipo', tipo, 'cliente', cliente_nome, 'titulo', titulo,
           'aprovador', aprovador, 'sla_vence_em', sla_vence_em, 'estourado', sla_vence_em <= now()) order by sla_vence_em)
    into itens from public.solicitacoes where status = 'aguardando';
  if itens is null then return; end if;
  perform public._post_apps_script(jsonb_build_object('evento', 'resumo', 'itens', itens));
end $$;

-- 9) Permissões: leitura por RLS; escrita só pelas RPCs (tarefas: escrita direta com RLS)
alter table public.solicitacoes          enable row level security;
alter table public.solicitacao_anexos    enable row level security;
alter table public.solicitacao_historico enable row level security;
alter table public.feriados              enable row level security;
alter table public.notificacoes          enable row level security;
alter table public.tarefas               enable row level security;

revoke all on public.solicitacoes, public.solicitacao_anexos, public.solicitacao_historico,
  public.feriados, public.notificacoes, public.tarefas from anon, authenticated;
grant select on public.solicitacoes, public.solicitacao_anexos, public.solicitacao_historico,
  public.feriados, public.notificacoes to authenticated;
grant select, insert, update, delete on public.tarefas to authenticated;

drop policy if exists "solic: ver" on public.solicitacoes;
create policy "solic: ver" on public.solicitacoes for select to authenticated
  using (public.meu_papel() in ('ceo','gerente') or criado_por = public.meu_email()
         or (public.meu_papel() = 'comercial' and status in ('aprovado','enviado')));
drop policy if exists "anexos: ver" on public.solicitacao_anexos;
create policy "anexos: ver" on public.solicitacao_anexos for select to authenticated
  using (exists (select 1 from public.solicitacoes s where s.id = solicitacao_id));
drop policy if exists "hist: ver" on public.solicitacao_historico;
create policy "hist: ver" on public.solicitacao_historico for select to authenticated
  using (exists (select 1 from public.solicitacoes s where s.id = solicitacao_id));
drop policy if exists "feriados: ver" on public.feriados;
create policy "feriados: ver" on public.feriados for select to authenticated using (public.eh_membro());
drop policy if exists "notif: minhas" on public.notificacoes;
create policy "notif: minhas" on public.notificacoes for select to authenticated
  using (para = public.meu_email());

drop policy if exists "tarefas: ver" on public.tarefas;
drop policy if exists "tarefas: criar" on public.tarefas;
drop policy if exists "tarefas: alterar" on public.tarefas;
drop policy if exists "tarefas: apagar" on public.tarefas;
create policy "tarefas: ver" on public.tarefas for select to authenticated using (public.eh_membro());
create policy "tarefas: criar" on public.tarefas for insert to authenticated with check (public.eh_membro());
create policy "tarefas: alterar" on public.tarefas for update to authenticated
  using (public.meu_papel() in ('ceo','gerente') or responsavel = public.meu_email() or criado_por = public.meu_email())
  with check (public.eh_membro());
create policy "tarefas: apagar" on public.tarefas for delete to authenticated
  using (public.meu_papel() in ('ceo','gerente') or criado_por = public.meu_email());

revoke all on function public.dono_da_pasta(text), public._registrar_anexos(uuid,int,jsonb),
  public._hist(uuid,text,text,text,text,text,boolean), public.verificar_sla(), public.resumo_aprovacoes(),
  public._post_apps_script(jsonb), public._notificar(text,text,text,text,text),
  public._notificar_ceos(text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.dono_da_pasta(text) to authenticated; -- usada nas policies do Storage
revoke all on function public.criar_solicitacao(uuid,text,text,text,text,text,numeric,date,text,text,text,text,jsonb),
  public.decidir_solicitacao(uuid,int,text,text), public.nova_versao(uuid,jsonb,jsonb,text),
  public.marcar_enviado(uuid,text), public.comentar_solicitacao(uuid,text),
  public.registrar_abertura_anexo(uuid,text), public.marcar_lidas(bigint[]) from public, anon;
grant execute on function public.criar_solicitacao(uuid,text,text,text,text,text,numeric,date,text,text,text,text,jsonb),
  public.decidir_solicitacao(uuid,int,text,text), public.nova_versao(uuid,jsonb,jsonb,text),
  public.marcar_enviado(uuid,text), public.comentar_solicitacao(uuid,text),
  public.registrar_abertura_anexo(uuid,text), public.marcar_lidas(bigint[]) to authenticated;

do $$ begin alter publication supabase_realtime add table public.solicitacoes;
exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.notificacoes;
exception when duplicate_object then null; end $$;
do $$ begin alter publication supabase_realtime add table public.tarefas;
exception when duplicate_object then null; end $$;

-- 10) Bucket privado de anexos (até 20 MB; PNG, JPG, WebP, PDF, DOCX, PPTX, XLSX)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('aprovacoes', 'aprovacoes', false, 20971520, array[
  'image/png','image/jpeg','image/webp','application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "aprov: ler"   on storage.objects;
drop policy if exists "aprov: enviar" on storage.objects;
create policy "aprov: ler" on storage.objects for select to authenticated using (
  bucket_id = 'aprovacoes' and (
    public.meu_papel() in ('ceo','gerente')
    or public.dono_da_pasta((storage.foldername(name))[1]) = public.meu_email()
    or owner_id = auth.uid()::text));
create policy "aprov: enviar" on storage.objects for insert to authenticated with check (
  bucket_id = 'aprovacoes' and public.meu_papel() is not null and (
    public.dono_da_pasta((storage.foldername(name))[1]) is null
    or exists (select 1 from public.solicitacoes s
               where s.id::text = (storage.foldername(name))[1]
                 and s.criado_por = public.meu_email() and s.status = 'ajustes')));
-- Sem policies de UPDATE/DELETE: ninguém troca nem apaga anexo. Upload sempre com upsert:false.

-- 11) Agendamentos (precisa da extensão pg_cron ativa; se não estiver, ative e rode só este bloco)
do $$ begin
  perform cron.schedule('sla-aprovacoes', '*/10 * * * *', 'select public.verificar_sla()');
  perform cron.schedule('resumo-aprovacoes', '0 12 * * 1-5', 'select public.resumo_aprovacoes()'); -- 9h de Brasília
exception when others then raise notice 'pg_cron ainda não está ativo: ative em Database > Extensions e rode este bloco de novo';
end $$;

-- 12) Segredos do Apps Script (rodar UMA vez, à mão, trocando os valores; não salvar no repositório):
--   select vault.create_secret('https://script.google.com/macros/s/XXXX/exec', 'apps_script_url');
--   select vault.create_secret('<mesma chave longa das Propriedades do Apps Script>', 'apps_script_chave');
