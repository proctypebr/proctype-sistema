#!/usr/bin/env node
// agente-local.mjs — agente local da PROCTYPE: terminal do Bit na Sala.
//
// Roda NA MÁQUINA Proctype (Windows), NUNCA de fora via Tailscale/SSH:
// o OpenSSH Server do Windows falha em silêncio nesta máquina e o
// Tailscale SSH server não é suportado no Windows, por isso o acesso
// ao terminal é por polling outbound — este script sai da máquina
// para o Supabase (HTTPS), não abre nenhuma porta inbound.
//
// O que faz: de 5 em 5 s lê as mensagens novas em sala_mensagens
// com o prefixo "@terminal " (no tópico "Chat de trabalho \u2014 Caju"
// ou em qualquer tópico aberto), executa o comando localmente via
// PowerShell e devolve o resultado como mensagem nova na Sala.
//
//   @terminal dir
//   @terminal git status
//   @terminal npm run build
//
// Porquê polling e não SSH:
// - SSH seria instantâneo; o polling tem um atraso de até 5 s por
//   comando. Para uma conversa na Sala, a diferença é de segundos,
//   não de minutos — e não precisa de abrir portas nem de reparar
//   um serviço que não arranca.
// - O script só executa o que o CEO (ou o Bit, via CEO) escreve
//   na Sala. Sem mensagem na Sala, não faz nada.
//
// Segurança (ler docs/agente-local.md antes de correr):
// - Comandos destrutivos (del, format, shutdown, Remove-Item
//   -Recurse, etc.) são recusados, a menos que a mensagem contenha
//   "!confirmo" — e mesmo assim só correm se o CEO os escreveu.
// - Timeout de 60 s por comando; saída limitada a 4000 caracteres,
//   devolvida em mensagens de no máximo 400 caracteres (o limite
//   da Sala), divididas em várias mensagens curtas.
// - NUNCA contém token, senha ou service_role fixo. A autenticação
//   vem só por variável de ambiente, por uma de duas vias:
//     (1) SUPABASE_SERVICE_ROLE_KEY — PREFERIDA. Chave "service_role"
//         do Supabase, que não expira e ignora o RLS. Só no PC do
//         CEO, nunca no chat, em foto ou no repo.
//     (2) SUPABASE_ACCESS_TOKEN — token JWT do CEO logado, que expira
//         com a sessão. Foi a via original; em 06/12/2026 o Yerardo
//         pegou um token novo e mesmo assim recebeu 401, por isso
//         a via (1) passou a ser a preferida. Causas possíveis do
//         401 com token: expiração rápida, token truncado na
//         colagem no PowerShell, ou chave publishable errada.
//   Sem nenhuma das duas, o script falha com mensagem clara.
//   A chave publishable abaixo é a chave pública que já está em
//   js/supabase-config.js — PODE ficar no código. NUNCA pôr aqui
//   a chave "secret" / "service_role".
//
// Uso (na máquina Proctype, na pasta do proctype-sistema):
//   SUPABASE_SERVICE_ROLE_KEY="<service_role>" node scripts/agente-local.mjs
//   # ou, em alternativa: SUPABASE_ACCESS_TOKEN="<token do CEO logado>" node scripts/agente-local.mjs
//   # SUPABASE_URL e SUPABASE_ANON_KEY já têm os valores do projeto.
// Parar: Ctrl+C (envia `end` ao Habblaud e sai).
//
// Sem dependências: só módulos nativos do Node 22+.

import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

// VIGIA (06/12/2026): avisar o Bit no Muse quando alguém escreve na
// Sala, sem gastar tokens. O agente já lê TODAS as mensagens novas
// de 5 em 5 s (polling gratuito, sem IA); antes só reagia a
// "@terminal". Agora, cada mensagem nova que NÃO é do Bit e NÃO é
// comando @terminal vai para uma fila local (vigia-fila.json) no PC.
// Um hook no Muse lê essa fila de minuto a minuto (script bash, sem
// agente, sem tokens) e só acorda o Bit quando a fila tem algo.
// Sem mensagem nova, o Muse não gasta nada. A fila é consumida
// (apagada) pelo Muse depois de entregar; `ultimo_visto` persiste
// em vigia-estado.json para um reinício não perder nem repetir
// mensagens.
const VIGIA_DIR = process.env.VIGIA_DIR || path.join(os.homedir(), ".proctype");
const VIGIA_FILA = process.env.VIGIA_FILA || path.join(VIGIA_DIR, "vigia-fila.json");
const VIGIA_ESTADO = process.env.VIGIA_ESTADO || path.join(VIGIA_DIR, "vigia-estado.json");
const VIGIA_MAX_FILA = 100;

function lerFila() {
  try {
    // Tira o BOM: ficheiros escritos pelo PowerShell (Set-Content)
    // trazem BOM e o JSON.parse rebenta sem isto.
    const raw = fs.readFileSync(VIGIA_FILA, "utf8").replace(/^\uFEFF/, "");
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

function gravarFila(fila) {
  try {
    fs.mkdirSync(VIGIA_DIR, { recursive: true });
    fs.writeFileSync(VIGIA_FILA, JSON.stringify(fila, null, 2), "utf8");
  } catch (e) {
    console.warn(`[vigia] não consegui gravar a fila (${e.message})`);
  }
}

function gravarEstado(ultimoVisto) {
  try {
    fs.mkdirSync(VIGIA_DIR, { recursive: true });
    fs.writeFileSync(VIGIA_ESTADO, JSON.stringify({ ultimo_visto: ultimoVisto }, null, 2), "utf8");
  } catch (e) {
    console.warn(`[vigia] não consegui gravar o estado (${e.message})`);
  }
}

function lerEstado() {
  try {
    const raw = fs.readFileSync(VIGIA_ESTADO, "utf8").replace(/^\uFEFF/, "");
    const obj = JSON.parse(raw);
    return typeof obj?.ultimo_visto === "string" ? obj.ultimo_visto : null;
  } catch {
    return null;
  }
}

const ehDoBit = (m) => /caju|bit/i.test(`${m.autor || ""} ${m.autor_nome || ""}`);

function enfileirarParaBit(m, tituloTopico) {
  const fila = lerFila();
  if (fila.some((x) => x.id === m.id)) return false;
  fila.push({
    id: m.id,
    topico_id: m.topico_id,
    topico: tituloTopico || "Sala de debate",
    autor: m.autor || "",
    autor_nome: m.autor_nome || "",
    texto: m.texto || "",
    criado_em: m.criado_em || "",
  });
  while (fila.length > VIGIA_MAX_FILA) fila.shift();
  gravarFila(fila);
  console.log(`[vigia] na fila para o Bit: ${m.autor_nome || m.autor} no chat "${tituloTopico}" — ${(m.texto || "").slice(0, 80)}`);
  return true;
}

const SUPABASE_URL =
  process.env.SUPABASE_URL || "https://uyjqjacqgziqiuqqzfnt.supabase.co";
const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY ||
  "sb_publishable_EySY0Rj3RBm4BTmTDajWvg_OA46yzPz"; // = js/supabase-config.js
const ACCESS_TOKEN = process.env.SUPABASE_ACCESS_TOKEN || "";
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
// Via preferida: service_role não expira e ignora o RLS, por isso
// é usada como Bearer e como apikey quando está definida.
const AUTH_MODE = SERVICE_ROLE_KEY ? "service_role" : "access_token";
const AUTH_TOKEN = SERVICE_ROLE_KEY || ACCESS_TOKEN;
const HABBLAUD_URL =
  process.env.HABBLAUD_URL || "http://localhost:4747/api/external/events";
const POLL_MS = Number(process.env.POLL_MS || 5000);
const CMD_TIMEOUT_MS = Number(process.env.CMD_TIMEOUT_MS || 60000);
const MAX_OUTPUT = 4000; // caracteres de saída guardados por comando
const MAX_MSG = 380; // margem abaixo do limite de 400 da Sala
const TOOL = "bit";
const SESSION = "bit-sala";
const AGENT_NAME = "Bit (agente local)";

if (!AUTH_TOKEN) {
  console.error(
    "[agente-local] Falta autenticação: defina SUPABASE_SERVICE_ROLE_KEY (preferida, não expira) ou SUPABASE_ACCESS_TOKEN (token do CEO logado)."
  );
  console.error(
    "[agente-local] Via service_role: no Supabase Dashboard, projeto uyjqjacqgziqiuqqzfnt, Settings > API, copiar a chave \"service_role\" (secreta — só no PC do CEO, nunca no chat, em foto ou no repo) e correr:"
  );
  console.error(
    "[agente-local]   SUPABASE_SERVICE_ROLE_KEY=\"<service_role>\" node scripts/agente-local.mjs"
  );
  console.error(
    "[agente-local] Via token: entrar no site publicado como CEO, na consola do navegador correr"
  );
  console.error(
    "[agente-local]   JSON.parse(localStorage.getItem('sb-uyjqjacqgziqiuqqzfnt-auth-token')).access_token"
  );
  console.error(
    "[agente-local] e depois: SUPABASE_ACCESS_TOKEN=\"<token>\" node scripts/agente-local.mjs"
  );
  console.error(
    "[agente-local] Sem autenticação não dá para ler nem escrever: a chave publishable sozinha dá 401 (RLS)."
  );
  console.error(
    "[agente-local] Token e service_role são credenciais: não os partilhar, não os guardar em ficheiro."
  );
  process.exit(1);
}

// Diagnóstico de 401 SEM vazar o token: só metadados — nunca o
// valor do token ou da chave. Mostra a expiração (exp) do JWT, se
// já expirou, o tamanho do token e o formato da chave publishable.
// Um token colado a meio no PowerShell chega truncado (sem as 3
// partes de um JWT) e dá 401 mesmo sendo "novo" — é o que isto
// deteta sem expor o token.
function decodeJwtExp(token) {
  try {
    const parts = token.split(".");
    if (parts.length !== 3) return { parts: parts.length, exp: null };
    const payload = JSON.parse(Buffer.from(parts[1].replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8"));
    return { parts: 3, exp: typeof payload.exp === "number" ? payload.exp : null };
  } catch {
    return { parts: token.split(".").length, exp: null };
  }
}

function anonKeyKind(key) {
  if (!key) return "em falta";
  if (key.startsWith("sb_publishable_")) return "sb_publishable_… (formato publishable atual)";
  if (key.startsWith("eyJ")) return "eyJ… (JWT legado)";
  return "outro formato";
}

function log401Diagnostics() {
  const now = Math.floor(Date.now() / 1000);
  console.warn(`[agente-local] 401 — via de autenticação: ${AUTH_MODE}.`);
  console.warn(`[agente-local] 401 — chave publishable/anon: ${anonKeyKind(SUPABASE_ANON_KEY)} (tamanho ${SUPABASE_ANON_KEY.length}).`);
  const { parts, exp } = decodeJwtExp(AUTH_TOKEN);
  console.warn(`[agente-local] 401 — credencial: ${parts} parte(s), tamanho ${AUTH_TOKEN.length} caracteres.`);
  if (exp === null) {
    console.warn("[agente-local] 401 — não consegui ler a expiração (exp) do JWT: a credencial pode estar truncada na colagem ou não ser um JWT.");
  } else {
    const expDate = new Date(exp * 1000).toISOString();
    const expired = exp < now;
    console.warn(`[agente-local] 401 — exp do JWT: ${expDate}; agora: ${new Date(now * 1000).toISOString()}; expirado: ${expired ? "SIM" : "não"} (${expired ? Math.round((now - exp) / 60) : Math.round((exp - now) / 60)} min).`);
  }
  if (AUTH_MODE === "access_token") {
    console.warn("[agente-local] 401 — com token, as causas habituais são: token expirado, token truncado na colagem, ou sessão de outro utilizador. Solução preferida: trocar para SUPABASE_SERVICE_ROLE_KEY (ver docs/agente-local.md).");
  } else {
    console.warn("[agente-local] 401 — com service_role a chave nunca expira: verificar se foi copiada por inteiro (sem espaços nem cortes) e se é do projeto uyjqjacqgziqiuqqzfnt (Settings > API).");
  }
}

const headers = {
  // Com service_role, a própria chave é a apikey; com token, é a publishable.
  apikey: SERVICE_ROLE_KEY || SUPABASE_ANON_KEY,
  Authorization: `Bearer ${AUTH_TOKEN}`,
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
    throw new Error(`Supabase ${res.status} em ${method} ${path}: ${text.slice(0, 300)}`);
  }
  return text ? JSON.parse(text) : [];
}

async function habblaud(event, extra = {}) {
  try {
    const body = { tool: TOOL, session: SESSION, event, cwd: process.cwd(), ...extra };
    const res = await fetch(HABBLAUD_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`Habblaud ${res.status}`);
  } catch (e) {
    // O Habblaud é só um espelho: se estiver desligado, o agente continua.
    console.warn(`[agente-local] Habblaud indisponível (${e.message}) — a continuar sem ele.`);
  }
}

// Comandos destrutivos: recusados sem "!confirmo" na mensagem.
// A lista é deliberadamente curta e legível — não é uma sandbox:
// quem escreve na Sala é o CEO, e o agente só corre o que lá está.
const BLOCKED = [
  /\bdel\b/i,
  /\bformat\b/i,
  /\bshutdown\b/i,
  /\bRemove-Item\b/i,
  /\brmdir\s+\/s/i,
  /\bmkfs\b/i,
  /\bdd\s+.*\bof=/i,
  /\breg\s+delete\b/i,
  /\bdiskpart\b/i,
  /\bbcdedit\b/i,
  /\bStop-Computer\b/i,
  /\bRestart-Computer\b/i,
  /\bRemove-Item\b.*-Recurse/i,
  /\brm\s+(-rf|--recursive)/i,
];

function isBlocked(command) {
  return BLOCKED.some((re) => re.test(command));
}

function splitIntoMessages(text) {
  const chunks = [];
  let rest = text;
  while (rest.length > 0) {
    chunks.push(rest.slice(0, MAX_MSG));
    rest = rest.slice(MAX_MSG);
  }
  return chunks.length ? chunks : [""];
}

async function sendMessage(topicoId, texto) {
  // autor: "caju" é um placeholder — com token de CEO, o trigger
  // sala_mensagens_carimbo substitui-o pelo e-mail de quem está
  // autenticado; com service_role não há utilizador autenticado,
  // por isso o autor fica "caju". O autor_nome "Bit (agente
  // local)" é preservado em ambos os casos (ver docs/automacao-bit.md).
  const inserted = await supabase("sala_mensagens", {
    method: "POST",
    body: { topico_id: topicoId, autor: "caju", autor_nome: AGENT_NAME, texto },
  });
  return inserted[0]?.id;
}

async function sendResult(topicoId, output) {
  const clean = (output || "").trim() || "(sem saída)";
  const limited = clean.length > MAX_OUTPUT ? clean.slice(0, MAX_OUTPUT) + "\n…(saída cortada)" : clean;
  for (const chunk of splitIntoMessages(limited)) {
    await sendMessage(topicoId, chunk);
  }
}

function runCommand(command) {
  return new Promise((resolve) => {
    const isWin = process.platform === "win32";
    const file = isWin ? "powershell.exe" : "/bin/sh";
    const args = isWin
      ? ["-NoProfile", "-NonInteractive", "-Command", command]
      : ["-c", command];
    execFile(file, args, { timeout: CMD_TIMEOUT_MS, maxBuffer: 1024 * 1024 * 10 }, (err, stdout, stderr) => {
      const out = `${stdout || ""}${stderr ? `\n[stderr]\n${stderr}` : ""}`.trim();
      if (err && err.killed) {
        resolve(`⏱ Tempo esgotado (${CMD_TIMEOUT_MS / 1000}s): ${command.slice(0, 100)}`);
      } else if (err) {
        resolve(`${out || `Erro (código ${err.code}): ${command.slice(0, 100)}`}`);
      } else {
        resolve(out);
      }
    });
  });
}

const processedIds = new Set();
// Vigia: retoma do último visto gravado (reinício não perde mensagens
// nem repete as já enfileiradas — a fila deduz por id).
let since = lerEstado() || new Date().toISOString(); // só mensagens a partir daqui
let started = false;
let last401Warn = 0;

async function poll() {
  // 1. Só tópicos abertos — um tópico decidido/arquivado não aceita ordens.
  const topics = await supabase(
    "sala_topicos?select=id,titulo&status=eq.aberta&order=criado_em.desc&limit=50"
  );
  const openIds = new Set(topics.map((t) => t.id));
  const titulos = new Map(topics.map((t) => [t.id, t.titulo]));
  if (!openIds.size) return;

  // 2. Mensagens novas desde a última volta.
  const rows = await supabase(
    `sala_mensagens?select=id,topico_id,autor,autor_nome,texto,criado_em&criado_em=gt.${encodeURIComponent(since)}&order=criado_em.asc&limit=50`
  );
  if (rows.length) {
    since = rows[rows.length - 1].criado_em;
    gravarEstado(since);
  }

  for (const m of rows) {
    if (processedIds.has(m.id)) continue;
    processedIds.add(m.id);
    if (!openIds.has(m.topico_id)) continue;
    // Não responder às próprias mensagens (evita loops).
    if ((m.autor_nome || "").includes("agente local")) continue;
    const texto = (m.texto || "").trim();
    // Vigia: tudo o que não é do Bit e não é comando vai para a fila
    // do Muse — inclui "@caju/@bit", perguntas e mensagens dos outros agentes.
    if (!ehDoBit(m) && !/^@terminal(\s|$)/i.test(texto)) {
      enfileirarParaBit(m, titulos.get(m.topico_id));
    }
    if (!/^@terminal(\s|$)/i.test(texto)) continue;

    const confirmed = /!confirmo/i.test(texto);
    const command = texto.replace(/^@terminal\s*/i, "").replace(/!confirmo/gi, "").trim();
    if (!command) {
      await sendMessage(m.topico_id, "Uso: @terminal <comando> — ex.: @terminal git status");
      continue;
    }
    if (isBlocked(command) && !confirmed) {
      await sendMessage(
        m.topico_id,
        `Recusado sem confirmação: "${command.slice(0, 120)}" parece destrutivo. Reenvia com !confirmo se é mesmo isso.`
      );
      console.log(`[agente-local] recusado (sem !confirmo): ${command.slice(0, 120)}`);
      continue;
    }

    console.log(`[agente-local] a correr: ${command.slice(0, 120)}`);
    await habblaud("prompt", { title: "Sala de debate", text: `@terminal ${command.slice(0, 100)}` });
    await habblaud("activity", { kind: "run", text: "A correr comando na Sala", detail: command.slice(0, 100) });
    const output = await runCommand(command);
    await sendResult(m.topico_id, output);
    await habblaud("idle");
  }
}

async function main() {
  // Aviso cedo, sem vazar nada: um token truncado na colagem
  // (menos de 3 partes) nunca vai passar do 401.
  if (AUTH_MODE === "access_token" && AUTH_TOKEN.split(".").length !== 3) {
    console.warn(
      `[agente-local] Aviso: o SUPABASE_ACCESS_TOKEN tem ${AUTH_TOKEN.split(".").length} parte(s) em vez de 3 — parece truncado na colagem. Se der 401, copiar o token outra vez por inteiro.`
    );
  }
  // Vigia: garante a fila (vazia, se é a primeira vez) e regista de
  // onde retoma, para o hook do Muse saber que o vigia está vivo.
  if (!fs.existsSync(VIGIA_FILA)) gravarFila([]);
  console.log(`[vigia] fila em ${VIGIA_FILA}; retoma de ${since}.`);
  await habblaud("start", { title: "Sala de debate" });
  started = true;
  console.log(
    `[agente-local] a vigiar a Sala de ${since} (polling de ${POLL_MS} ms, timeout ${CMD_TIMEOUT_MS / 1000}s). Ctrl+C para sair.`
  );
  for (;;) {
    try {
      await poll();
    } catch (e) {
      if (/401/.test(e.message)) {
        const now = Date.now();
        if (now - last401Warn > 60000) {
          last401Warn = now;
          log401Diagnostics();
        }
      } else {
        console.warn("[agente-local] a tentar outra vez:", e.message);
      }
    }
    await new Promise((r) => setTimeout(r, POLL_MS));
  }
}

async function shutdown() {
  if (started) {
    try {
      await habblaud("end");
    } catch {
      /* sair na mesma */
    }
  }
  console.log("[agente-local] saiu.");
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);

main().catch((e) => {
  console.error("[agente-local]", e.message);
  process.exit(1);
});
