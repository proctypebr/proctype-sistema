#!/usr/bin/env node
// criar-chat-caju.mjs — cria o tópico "Chat de trabalho — Caju" na Sala.
//
// Cria o tópico em sala_topicos (titulo, tema "trabalho caju", status
// "aberta", criado_por "caju") e a mensagem de abertura em
// sala_mensagens (autor "caju", autor_nome "Caju"), no Supabase, via
// REST / PostgREST. Se o tópico já existir, reutiliza-o e só
// acrescenta a abertura se ela ainda não estiver lá — nunca duplica.
//
// Precisa do token de um utilizador autenticado (Yerardo ou Natan),
// porque a chave publishable sozinha dá 401: o banco (RLS) só deixa
// escrever quem está autenticado como membro. Ver docs/chat-caju.md.
//
//   SUPABASE_ACCESS_TOKEN="<access_token da sessão no site>" \
//     node scripts/criar-chat-caju.mjs
//
// Sem dependências: só módulos nativos do Node 22+.
//
// NÃO contém nenhuma chave secreta, senha ou token fixo. A chave
// publishable (anon) abaixo é a chave pública que já está no
// js/supabase-config.js — PODE ficar no código. NUNCA pôr aqui a
// chave "secret" / "service_role".

const SUPABASE_URL =
  process.env.SUPABASE_URL || "https://uyjqjacqgziqiuqqzfnt.supabase.co";
const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY ||
  "sb_publishable_EySY0Rj3RBm4BTmTDajWvg_OA46yzPz"; // = js/supabase-config.js
const ACCESS_TOKEN = process.env.SUPABASE_ACCESS_TOKEN || "";

const TOPIC_TITLE = "Chat de trabalho — Caju";
const TOPIC_TEMA = "trabalho caju";
const OPENING_TEXT =
  "Olá, Yerardo e Natan. Este é o meu chat de trabalho na Sala: aqui respondo às vossas perguntas e às do Diretor, em vez de responder só no Muse. Escrevam aqui e eu respondo aqui. Só vocês os dois decidem — eu debato e sintetizo.";

if (!ACCESS_TOKEN) {
  console.error(
    "Falta SUPABASE_ACCESS_TOKEN: é preciso o token de um utilizador autenticado (Yerardo ou Natan)."
  );
  console.error(
    "Como obter: entrar no site publicado como CEO, na consola do navegador correr"
  );
  console.error(
    "  JSON.parse(localStorage.getItem('sb-uyjqjacqgziqiuqqzfnt-auth-token')).access_token"
  );
  console.error(
    "e depois: SUPABASE_ACCESS_TOKEN=\"<token>\" node scripts/criar-chat-caju.mjs"
  );
  console.error(
    "Sem token não dá para escrever: a chave publishable sozinha dá 401 (RLS)."
  );
  process.exit(1);
}

if (OPENING_TEXT.length > 400) {
  console.error(
    `Mensagem de abertura com ${OPENING_TEXT.length} caracteres — o limite da Sala é 400.`
  );
  process.exit(1);
}

const headers = {
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${ACCESS_TOKEN}`,
  "Content-Type": "application/json",
  Prefer: "return=representation",
};

async function supabase(path, { method = "GET", body } = {}) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text().catch(() => "");
  if (!res.ok) {
    throw new Error(
      `Supabase ${res.status} em ${method} ${path}: ${text.slice(0, 300)}`
    );
  }
  return text ? JSON.parse(text) : [];
}

async function main() {
  // 1. O tópico já existe? (tema "trabalho caju", ainda aberto)
  const existing = await supabase(
    `sala_topicos?select=id,titulo,status&tema=eq.${encodeURIComponent(TOPIC_TEMA)}&order=criado_em.desc&limit=1`
  );
  let topicId;
  if (existing.length) {
    topicId = existing[0].id;
    console.log(
      `[caju] tópico já existe (${existing[0].titulo}, status ${existing[0].status}, id ${topicId}) — a reutilizar.`
    );
  } else {
    const created = await supabase("sala_topicos", {
      method: "POST",
      body: {
        titulo: TOPIC_TITLE,
        tema: TOPIC_TEMA,
        status: "aberta",
        criado_por: "caju",
      },
    });
    topicId = created[0]?.id;
    if (!topicId) throw new Error("O Supabase não devolveu o id do tópico criado.");
    console.log(`[caju] tópico criado: ${TOPIC_TITLE} (id ${topicId}).`);
  }

  // 2. A mensagem de abertura já lá está?
  const opening = await supabase(
    `sala_mensagens?select=id&topico_id=eq.${topicId}&autor=eq.caju&order=criado_em.asc&limit=1`
  );
  if (opening.length) {
    console.log("[caju] a mensagem de abertura já lá está — nada a fazer.");
    return;
  }

  // 3. Inserir a mensagem de abertura.
  const inserted = await supabase("sala_mensagens", {
    method: "POST",
    body: {
      topico_id: topicId,
      autor: "caju",
      autor_nome: "Caju",
      texto: OPENING_TEXT,
    },
  });
  console.log(
    `[caju] mensagem de abertura criada (id ${inserted[0]?.id}). Tópico pronto na Sala: ${TOPIC_TITLE}.`
  );
}

main().catch((e) => {
  console.error("[caju]", e.message);
  if (/401/.test(e.message)) {
    console.error(
      "401 = token inválido ou expirado. Entrar outra vez no site e copiar um token novo (ver docs/chat-caju.md)."
    );
  }
  process.exit(1);
});
