#!/usr/bin/env node
// habblaud-caju.mjs — ponte local: Caju aparece no Habblaud (oficina ao vivo).
//
// Roda NA MÁQUINA Proctype (localhost), NUNCA de fora via Tailscale:
// o endpoint POST /api/external/events do Habblaud só aceita este
// computador (localhost). Não é fork nem modificação do Habblaud — usa
// o caminho oficial para agentes externos, documentado no README dele:
//   POST http://localhost:4747/api/external/events
//   body: {tool, toolLabel?, session, event, cwd?, title?, model?,
//          text?, kind?, detail?, toolName?, input?}
//   eventos: start, prompt, activity, waiting, idle, end
//   tool vira conta, sessão vira personagem, com a badge do tool (CAJU).
//
// O que faz: de 10 em 10 s lê as mensagens novas do Caju em
// sala_mensagens (Supabase, via REST, só leitura) e envia um evento
// `prompt` por mensagem ao Habblaud, com a sessão "caju-sala" na sala
// (cwd) do projeto proctype-sistema. Depois do lote, envia `idle`.
//
// Limites oficiais (README do Habblaud): sem terminal, histórico,
// tokens, resposta ou mensagem de volta — o Habblaud não fala com a
// ferramenta; agentes externos nunca vão para o Habblaud World; uma
// sessão sem eventos por HABBLAUD_EXTERNAL_TTL minutos (padrão 30)
// sai sozinha. HABBLAUD_EXTERNAL=0 desliga os agentes externos.
//
// Como as mensagens do Caju chegam a sala_mensagens: o Caju não tem
// conta no Supabase. Quem escreve na Sala com autor "caju" (ou nome
// "Caju") é quem copia a resposta dele para a Sala — o CEO, ou a
// rotina do Diretor. Este script só espelha o que já lá está.
//
// Sem dependências: só módulos nativos do Node 22+.
//
// Uso (na máquina Proctype, na pasta do proctype-sistema):
//   SUPABASE_URL="https://<projeto>.supabase.co" \
//   SUPABASE_ANON_KEY="<chave publishable do js/supabase-config.js>" \
//   node scripts/habblaud-caju.mjs
//   # ou, com a pasta do projeto explícita:
//   node scripts/habblaud-caju.mjs --cwd "C:\\caminho\\proctype-sistema"
// Parar: Ctrl+C (envia `end` e sai).

const HABBLAUD_URL = process.env.HABBLAUD_URL || "http://localhost:4747/api/external/events";
const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";
const POLL_MS = Number(process.env.POLL_MS || 10000);
// Sem gastar tokens: a cada 20 min sem mensagem nova, manda `idle` para
// o Habblaud manter o Caju visível como ocioso, igual aos agentes do
// Claude quando estão parados. 20 min < TTL padrão de 30 min.
const HEARTBEAT_MS = Number(process.env.HEARTBEAT_MS || 20 * 60 * 1000);
let lastEvent = 0;
const TOOL = "caju";
const SESSION = "caju-sala";

const args = process.argv.slice(2);
const cwdArg = args[args.indexOf("--cwd") + 1];
const CWD = cwdArg || process.env.PROCTYPE_SISTEMA_DIR || process.cwd();

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
  console.error("Falta SUPABASE_URL ou SUPABASE_ANON_KEY. Veja o cabeçalho do script.");
  console.error('Ex.: SUPABASE_URL="https://<projeto>.supabase.co" SUPABASE_ANON_KEY="<publishable>" node scripts/habblaud-caju.mjs');
  process.exit(1);
}

const headers = {
  apikey: SUPABASE_ANON_KEY,
  Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
  "Content-Type": "application/json",
};

async function habblaud(event, extra = {}) {
  const body = { tool: TOOL, session: SESSION, event, cwd: CWD, ...extra };
  const res = await fetch(HABBLAUD_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`Habblaud ${res.status}: ${await res.text().catch(() => "")}`);
}

async function supabase(path) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, { headers });
  if (!res.ok) throw new Error(`Supabase ${res.status}: ${await res.text().catch(() => "")}`);
  return res.json();
}

const topicTitles = new Map();
async function topicTitle(id) {
  if (topicTitles.has(id)) return topicTitles.get(id);
  const rows = await supabase(`sala_topicos?select=titulo&id=eq.${id}`);
  const title = rows[0]?.titulo || "Sala de debate";
  topicTitles.set(id, title);
  return title;
}

const isCaju = (m) => /caju/i.test(`${m.autor || ""} ${m.autor_nome || ""}`);
let since = new Date().toISOString(); // só mensagens a partir de agora; sem ficheiro de estado
let started = false;

async function poll() {
  const rows = await supabase(
    `sala_mensagens?select=id,topico_id,autor,autor_nome,texto,criado_em&criado_em=gt.${encodeURIComponent(since)}&order=criado_em.asc&limit=50`
  );
  const fresh = rows.filter(isCaju);
  if (fresh.length) {
    since = fresh[fresh.length - 1].criado_em;
    for (const m of fresh) {
      await habblaud("prompt", { title: await topicTitle(m.topico_id), text: m.texto });
      console.log(`[caju] prompt → Habblaud: ${m.texto.slice(0, 80)}`);
    }
    await habblaud("idle");
    lastEvent = Date.now();
  } else if (rows.length) {
    since = rows[rows.length - 1].criado_em;
  }
  // Heartbeat sem tokens: sem mensagem nova há 20 min, manda `idle`
  // para o Habblaud não tirar o Caju. Mostra ele ocioso, como o Claude.
  if (Date.now() - lastEvent >= HEARTBEAT_MS) {
    await habblaud("idle", { title: "Sala de debate" });
    lastEvent = Date.now();
    console.log("[caju] idle → Habblaud (heartbeat, sem tokens)");
  }
}

async function main() {
  await habblaud("start", { title: "Sala de debate" });
  started = true;
  lastEvent = Date.now();
  console.log(`[caju] no Habblaud (sessão ${SESSION}, sala ${CWD}). A vigiar a Sala de ${since}. Ctrl+C para sair.`);
  for (;;) {
    try { await poll(); } catch (e) { console.warn("[caju] a tentar outra vez:", e.message); }
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}

async function shutdown() {
  if (started) { try { await habblaud("end"); } catch { /* sair na mesma */ } }
  console.log("[caju] saiu do Habblaud.");
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

main().catch((e) => { console.error("[caju]", e.message); process.exit(1); });
