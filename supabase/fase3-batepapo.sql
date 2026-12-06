-- FASE 3 · Bate Papo: conversas diretas entre pessoas
-- Rodar DEPOIS da Fase 2 (supabase/fase2-sala.sql), no SQL Editor do Supabase.
-- Pode rodar de novo: não apaga dados, não cria tabela nova.
-- Nada de e-mail real, senha ou chave aqui: o repositório é público.
--
-- O que muda: qualquer membro pode criar uma conversa direta
-- (tema = 'direto') com outra pessoa do time. Os chats de decisão
-- (qualquer outro tema) continuam só para CEO/gerente, como na Fase 2.
-- Ler e escrever mensagens não muda: qualquer membro lê e escreve
-- em qualquer chat aberto; mensagens continuam imutáveis.

-- A policy "sala_topicos: criar" da Fase 2 só deixava CEO/gerente
-- criar tópicos. Substituir por: CEO/gerente criam qualquer chat;
-- qualquer membro cria conversa direta (tema 'direto').
drop policy if exists "sala_topicos: criar" on public.sala_topicos;
create policy "sala_topicos: criar" on public.sala_topicos for insert to authenticated
  with check (
    public.meu_papel() in ('ceo', 'gerente')
    or (public.eh_membro() and tema = 'direto')
  );
