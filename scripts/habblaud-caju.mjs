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
// O que faz:
// 1. De 10 em 10 s lê as mensagens novas do Caju em sala_mensagens
//    (Supabase, via REST, só leitura) e envia um evento `prompt` por
//    mensagem ao Habblaud, com a sessão "caju-sala" na sala (cwd) do
//    projeto proctype-sistema. Depois do lote, volta a `idle` (ou a
//    `activity`, se houver trabalho em curso — ver 2).
// 2. Sinal de trabalho do Caju (AUTOMÁTICO, sem ninguém mandar nada
//    na mão): o hook do vigia, aqui no Muse, corre de minuto a minuto
//    (bash puro, sem tokens) e escreve o que o Caju está a fazer em
//    C:\Users\caju\.proctype\caju-atividade.json:
//      {"estado":"trabalho"|"reuniao", "titulo":"A trabalhar",
//       "texto":"A trabalhar: <o que o Caju está a fazer>",
//       "atualizado_em":"2026-12-06T19:40:00Z"}
//    O hook deteta sozinho: reunião a decorrer no Google Calendar,
//    mensagens novas no BATE PAPO para responder, ou o Caju ativo num
//    turno no Muse (ficheiros de sessão recentes). A ponte lê esse
//    ficheiro no mesmo polling e envia `activity` (com o texto do
//    trabalho atual) quando o texto muda, e repete a `activity` de
//    20 em 20 min enquanto o ficheiro estiver fresco, para o Habblaud
//    mostrar o Caju a trabalhar e não "ocioso". Sem ficheiro, com o
//    texto vazio ou com `atualizado_em` há mais de 10 min, a ponte
//    volta a mandar `idle` — ou seja, o Caju aparece parado poucos
//    minutos depois de parar de trabalhar.
//    A ponte também deteta sozinha reuniões no BATE PAPO: um chat de
//    REUNIÃO (tema `reuniao`) com mensagens nos últimos 10 min mostra
//    "Em reunião: <título>" mesmo sem evento no calendário.
//    O helper `caju-atividade.sh` (scripts/) continua a existir, mas
//    é só fallback para o Caju escrever a atividade à mão.
//    Ver docs/ponte-ao-vivo.md para os estados e os limites honestos
//    (ex.: "a pensar" não existe no Habblaud — pensar e trabalhar
//    aparecem ambos como trabalhando).
//
// Limites oficiais (README do Habblaud): sem terminal, histórico,
// tokens, resposta ou mensagem de volta — o Habblaud não fala com a
// ferramenta; agentes externos nunca vão para o Habblaud World (só
// aparecem no painel de sessões, com o texto da atividade atual);
// uma sessão sem eventos por HABBLAUD_EXTERNAL_TTL minutos (padrão
// 30) sai sozinha. HABBLAUD_EXTERNAL=0 desliga os agentes externos.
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
//   SUPABASE_SERVICE_ROLE_KEY="<só no PC, nunca no repo>" \
//   node scripts/habblaud-caju.mjs
//   # sem a service_role, aceita a publishable (anon), mas aí a leitura
//   # da Sala falha (ver nota acima) e só o sinal de atividade funciona:
//   SUPABASE_URL="https://<projeto>.supabase.co" \
//   SUPABASE_ANON_KEY="<chave publishable do js/supabase-config.js>" \
//   node scripts/habblaud-caju.mjs
//   # ou, com a pasta do projeto explícita:
//   node scripts/habblaud-caju.mjs --cwd "C:\\caminho\\proctype-sistema"
// Parar: Ctrl+C (envia `end` e sai).

import fs from "node:fs";

const HABBLAUD_URL = process.env.HABBLAUD_URL || "http://localhost:4747/api/external/events";
const SUPABASE_URL = process.env.SUPABASE_URL || "";
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || "";
// A chave publishable (anon) NÃO consegue ler a Sala: o SQL da Fase 2
// só deu GRANT nas tabelas da Sala a `authenticated`, e as políticas RLS
// também só cobrem utilizadores autenticados. Por isso a ponte prefere
// a service_role (só para ler, via REST) quando ela existe no ambiente
// do PC — nunca no repo, nunca em chat. Sem ela, a ponte continua a
// funcionar para o sinal de atividade, mas não espelha as mensagens da
// Sala (o polling falha com 401 e fica só a registar o aviso).
const SUPABASE_SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const SUPABASE_KEY = SUPABASE_SERVICE_ROLE_KEY || SUPABASE_ANON_KEY;
const POLL_MS = Number(process.env.POLL_MS || 10000);
// Sem gastar tokens: a cada 20 min sem mensagem nova, manda `idle` (ou
// `activity`, se houver trabalho em curso) para o Habblaud manter o
// Caju visível. 20 min < TTL padrão de 30 min.
const HEARTBEAT_MS = Number(process.env.HEARTBEAT_MS || 20 * 60 * 1000);
// Ficheiro de atividade do Caju (ver cabeçalho). Uma atividade é
// "fresca" até 10 min depois de `atualizado_em`; passado isso, o Caju
// passa a ocioso até o ficheiro ser atualizado outra vez. O hook
// reescreve o ficheiro de minuto a minuto enquanto o Caju trabalha,
// por isso 10 min chegam e o "ocioso" aparece poucos minutos depois
// de o trabalho parar.
const ATIVIDADE_ARQ = process.env.CAJU_ATIVIDADE || "C:\\Users\\caju\\.proctype\\caju-atividade.json";
const ATIVIDADE_VALIDA_MS = Number(process.env.ATIVIDADE_VALIDA_MIN || 10) * 60 * 1000;
let lastEvent = 0;
let atividadeEnviada = ""; // texto da última `activity` enviada
let atividadeAtiva = false; // já enviámos `activity` e ainda não voltámos a `idle`
const TOOL = "caju";
const SESSION = "caju-sala";

const args = process.argv.slice(2);
const cwdArg = args[args.indexOf("--cwd") + 1];
const CWD = cwdArg || process.env.PROCTYPE_SISTEMA_DIR || process.cwd();

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error("Falta SUPABASE_URL ou uma chave (SUPABASE_SERVICE_ROLE_KEY ou SUPABASE_ANON_KEY). Veja o cabeçalho do script.");
  console.error('Ex.: SUPABASE_URL="https://<projeto>.supabase.co" SUPABASE_ANON_KEY="<publishable>" node scripts/habblaud-caju.mjs');
  process.exit(1);
}
if (!SUPABASE_SERVICE_ROLE_KEY) {
  console.warn("[caju] sem SUPABASE_SERVICE_ROLE_KEY: a leitura da Sala vai falhar (anon não tem GRANT); só o sinal de atividade funciona.");
}

const headers = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  "Content-Type": "application/json",
};

async function habblaud(event, extra = {}) {
  // toolLabel fixo: o painel do Habblaud mostra sempre CAJU, e não o
  // nome da pasta do cwd nem outro nome.
  const body = { tool: TOOL, toolLabel: "CAJU", session: SESSION, event, cwd: CWD, ...extra };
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

// Lê o ficheiro de atividade do Caju. Devolve null quando não há
// trabalho em curso: ficheiro ausente, JSON inválido, texto vazio ou
// `atualizado_em` demasiado antigo. O ficheiro pode trazer BOM (o
// PowerShell escreve com BOM) — remove-se antes do JSON.parse.
function lerAtividade() {
  try {
    const raw = fs.readFileSync(ATIVIDADE_ARQ, "utf8").replace(/^\uFEFF/, "");
    const j = JSON.parse(raw);
    if (!j || typeof j.texto !== "string" || !j.texto.trim()) return null;
    const ts = Date.parse(j.atualizado_em || "");
    if (Number.isNaN(ts)) return null;
    if (Date.now() - ts > ATIVIDADE_VALIDA_MS) return null;
    return {
      estado: j.estado === "reuniao" ? "reuniao" : "trabalho",
      titulo: typeof j.titulo === "string" && j.titulo.trim() ? j.titulo.trim().slice(0, 80) : "A trabalhar",
      texto: j.texto.trim().slice(0, 200),
    };
  } catch {
    return null;
  }
}

const topicInfoCache = new Map();
async function topicInfo(id) {
  if (topicInfoCache.has(id)) return topicInfoCache.get(id);
  const rows = await supabase(`sala_topicos?select=titulo,tema&id=eq.${id}`);
  const info = rows[0] ? { titulo: rows[0].titulo || "Sala de debate", tema: rows[0].tema || "" } : null;
  topicInfoCache.set(id, info);
  return info;
}

// Reunião a decorrer num chat de REUNIÃO do BATE PAPO: mensagens nos
// últimos 10 min num tópico de tema `reuniao`. Verificado no máximo
// de minuto a minuto (a reunião muda devagar); devolve o título do
// tópico ou null. Nunca rebenta o polling: sem Sala, devolve null.
const REUNIAO_CHECK_MS = 60 * 1000;
const REUNIAO_JANELA_MS = 10 * 60 * 1000;
let reuniaoCache = { titulo: null, verificadoEm: 0 };
async function detectarReuniaoSala() {
  if (Date.now() - reuniaoCache.verificadoEm < REUNIAO_CHECK_MS) return reuniaoCache.titulo;
  reuniaoCache.verificadoEm = Date.now();
  reuniaoCache.titulo = null;
  try {
    const desde = new Date(Date.now() - REUNIAO_JANELA_MS).toISOString();
    const msgs = await supabase(
      `sala_mensagens?select=topico_id,criado_em&criado_em=gt.${encodeURIComponent(desde)}&order=criado_em.desc&limit=20`
    );
    for (const m of msgs) {
      const info = await topicInfo(m.topico_id);
      if (info && info.tema === "reuniao") {
        reuniaoCache.titulo = info.titulo;
        break;
      }
    }
  } catch (e) {
    console.warn("[caju] reunião na Sala por verificar:", e.message);
  }
  return reuniaoCache.titulo;
}

// O que o Caju está a mostrar neste momento: {titulo, texto} para
// `activity`, ou null para `idle`. Precedência: reunião (ficheiro do
// hook ou chat de REUNIÃO na Sala) > trabalho (ficheiro) > nada.
async function alvoAtividade() {
  const atv = lerAtividade();
  if (atv && atv.estado === "reuniao") return { titulo: atv.titulo, texto: atv.texto };
  const reuniao = await detectarReuniaoSala();
  if (reuniao) return { titulo: "Em reunião", texto: `Em reunião: ${reuniao}`.slice(0, 200) };
  if (atv) return { titulo: atv.titulo, texto: atv.texto };
  return null;
}

// Sinal de trabalho + heartbeat. A leitura do ficheiro é local e não
// depende do Supabase: mesmo que a Sala falhe, o Caju continua visível.
// - Atividade nova ou alterada → `activity` na hora.
// - Atividade fresca há mais de 20 min sem evento → repete `activity`.
// - Atividade acabou / caducou depois de ativa → `idle` uma vez.
// - Sem atividade há mais de 20 min sem evento → `idle` (heartbeat).
async function verificarAtividade() {
  const alvo = await alvoAtividade();
  if (alvo) {
    if (alvo.texto !== atividadeEnviada) {
      await habblaud("activity", { title: alvo.titulo, kind: "run", text: alvo.texto });
      atividadeEnviada = alvo.texto;
      atividadeAtiva = true;
      lastEvent = Date.now();
      console.log(`[caju] activity → Habblaud: ${alvo.texto.slice(0, 80)}`);
    } else if (Date.now() - lastEvent >= HEARTBEAT_MS) {
      await habblaud("activity", { title: alvo.titulo, kind: "run", text: alvo.texto });
      lastEvent = Date.now();
      console.log("[caju] activity → Habblaud (a manter o sinal de trabalho)");
    }
    return;
  }
  if (atividadeAtiva) {
    await habblaud("idle", { title: "Sala de debate" });
    atividadeEnviada = "";
    atividadeAtiva = false;
    lastEvent = Date.now();
    console.log("[caju] idle → Habblaud (atividade terminou ou caducou)");
    return;
  }
  if (Date.now() - lastEvent >= HEARTBEAT_MS) {
    await habblaud("idle", { title: "Sala de debate" });
    lastEvent = Date.now();
    console.log("[caju] idle → Habblaud (heartbeat, sem tokens)");
  }
}

// Depois de um lote de mensagens da Sala: volta a mostrar o trabalho
// em curso, se houver, senão fica ocioso.
async function repouso() {
  const alvo = await alvoAtividade();
  if (alvo) {
    await habblaud("activity", { title: alvo.titulo, kind: "run", text: alvo.texto });
    atividadeEnviada = alvo.texto;
    atividadeAtiva = true;
  } else {
    await habblaud("idle");
    atividadeEnviada = "";
    atividadeAtiva = false;
  }
}

const isCaju = (m) => /caju/i.test(`${m.autor || ""} ${m.autor_nome || ""}`);
let since = new Date().toISOString(); // só mensagens a partir de agora; sem ficheiro de estado
let started = false;

async function poll() {
  await verificarAtividade();
  const rows = await supabase(
    `sala_mensagens?select=id,topico_id,autor,autor_nome,texto,criado_em&criado_em=gt.${encodeURIComponent(since)}&order=criado_em.asc&limit=50`
  );
  const fresh = rows.filter(isCaju);
  if (fresh.length) {
    since = fresh[fresh.length - 1].criado_em;
    for (const m of fresh) {
      const info = await topicInfo(m.topico_id);
      await habblaud("prompt", { title: info ? info.titulo : "Sala de debate", text: m.texto });
      console.log(`[caju] prompt → Habblaud: ${m.texto.slice(0, 80)}`);
    }
    await repouso();
    lastEvent = Date.now();
  } else if (rows.length) {
    since = rows[rows.length - 1].criado_em;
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
