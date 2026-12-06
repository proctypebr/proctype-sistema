#!/usr/bin/env node
// ponte-agenda-google.mjs — ponte Agenda do sistema ↔ Google Calendar (Fase 6).
//
// O que faz: compara a tabela `agenda_eventos` do Supabase com o
// Google Calendar (conta proctypebr@gmail.com, calendário primary) e
// cria / altera / cancela dos dois lados, sem duplicar. A chave é o
// `google_event_id`: é por ele que a ponte sabe que a linha do banco
// e o evento do Google são o mesmo compromisso. Sem ele, compara
// título + início.
//
// Quem roda: o Muse, nesta VM (não no PC da Proctype, não no
// navegador). O Google é acessado pelo `hatch_gws_cli` — o mesmo
// comando que o Muse usa para ler e criar eventos no Google
// Calendar. O Supabase é acessado por HTTPS (REST), como o
// agente-local.mjs.
//
//   SUPABASE_SERVICE_ROLE_KEY="<service_role>" node scripts/ponte-agenda-google.mjs [--dry-run]
//   SUPABASE_SERVICE_ROLE_KEY="<service_role>" node scripts/ponte-agenda-google.mjs --intervalo-ms 300000
//
// Segurança (ler docs/agenda-sync.md antes de rodar):
// - A autenticação no Supabase vem SÓ por variável de ambiente:
//   SUPABASE_SERVICE_ROLE_KEY (preferida, não expira, ignora o RLS).
//   NUNCA pôr service_role neste arquivo, no chat ou no repo.
//   A chave publishable abaixo é a chave pública que já está em
//   js/supabase-config.js — PODE ficar no código.
// - Sem SUPABASE_SERVICE_ROLE_KEY, o script falha com mensagem clara
//   (a chave publishable sozinha não grava: o RLS exige usuário logado).
// - --dry-run só mostra o plano, não muda nada em nenhum dos lados.
// - Cancelamento é suave no banco (cancelado = true): a ponte cancela
//   no Google e depois limpa o google_event_id da linha, para o
//   evento não voltar a ser criado. Apagar a linha direto no banco
//   NÃO cancela no Google.
//
// Limites honestos (ver docs/agenda-sync.md):
// - O script não roda sozinho: precisa de um cron/hook do Muse que o
//   chame de tempos em tempos (ainda não ativado — ver o doc).
// - Só eventos com hora são sincronizados; eventos de dia inteiro no
//   Google são ignorados (a Agenda do sistema sempre tem hora).
// - A janela de comparação é de JANELA_DIAS (padrão 90) para a frente:
//   evento do Google fora da janela não é visto, e evento do banco
//   cancelado no Google só é marcado quando o início está na janela.
// - Conflito (mudou dos dois lados): vence o lado alterado por último
//   (atualizado_em no banco vs updated no Google).
//
// Sem dependências: só módulos nativos do Node 22+.

import { execFile } from "node:child_process";

const SUPABASE_URL =
  process.env.SUPABASE_URL || "https://uyjqjacqgziqiuqqzfnt.supabase.co";
const SUPABASE_ANON_KEY =
  process.env.SUPABASE_ANON_KEY ||
  "sb_publishable_EySY0Rj3RBm4BTmTDajWvg_OA46yzPz"; // = js/supabase-config.js
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY || "";
const GWS_CLI = process.env.GWS_CLI || "/opt/hatch/bin/hatch_gws_cli";
const CALENDAR_ID = process.env.GOOGLE_CALENDAR_ID || "primary";
const JANELA_DIAS = Number(process.env.JANELA_DIAS || 90);
const FUSO = "America/Sao_Paulo";

const args = process.argv.slice(2);
const DRY_RUN = args.includes("--dry-run");
const _idxIntervalo = args.indexOf("--intervalo-ms");
const INTERVALO_MS = _idxIntervalo >= 0 ? Number(args[_idxIntervalo + 1] || 0) : 0;

const log = (...a) => console.log(new Date().toISOString(), ...a);
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ---------- Supabase (REST) ---------- */
function sbHeaders() {
  return {
    apikey: SERVICE_ROLE_KEY || SUPABASE_ANON_KEY,
    Authorization: "Bearer " + (SERVICE_ROLE_KEY || SUPABASE_ANON_KEY),
    "Content-Type": "application/json",
    Prefer: "return=representation",
  };
}
async function sbGet(path) {
  const r = await fetch(SUPABASE_URL + "/rest/v1/" + path, { headers: sbHeaders() });
  if (!r.ok) throw new Error("Supabase GET " + path + ": " + r.status + " " + (await r.text()).slice(0, 200));
  return r.json();
}
async function sbPost(table, linha) {
  const r = await fetch(SUPABASE_URL + "/rest/v1/" + table, { method: "POST", headers: sbHeaders(), body: JSON.stringify(linha) });
  if (!r.ok) throw new Error("Supabase POST " + table + ": " + r.status + " " + (await r.text()).slice(0, 200));
  return r.json();
}
async function sbPatch(table, query, linha) {
  const r = await fetch(SUPABASE_URL + "/rest/v1/" + table + "?" + query, { method: "PATCH", headers: sbHeaders(), body: JSON.stringify(linha) });
  if (!r.ok) throw new Error("Supabase PATCH " + table + ": " + r.status + " " + (await r.text()).slice(0, 200));
  return r.json();
}

/* ---------- Google Calendar (via hatch_gws_cli) ---------- */
function gws(argv) {
  return new Promise((resolve, reject) => {
    execFile(GWS_CLI, argv, { maxBuffer: 10 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) return reject(new Error("hatch_gws_cli " + argv.slice(0, 2).join(" ") + ": " + (stderr || err.message).slice(0, 300)));
      try { resolve(JSON.parse(stdout)); } catch (e) { reject(new Error("hatch_gws_cli devolveu JSON inválido")); }
    });
  });
}
async function googleListar(timeMin, timeMax) {
  const out = [];
  let pageToken = null;
  for (;;) {
    const params = { calendarId: CALENDAR_ID, timeMin, timeMax, singleEvents: true, orderBy: "startTime", maxResults: 250 };
    if (pageToken) params.pageToken = pageToken;
    const r = await gws(["calendar", "events", "list", "--params", JSON.stringify(params)]);
    out.push(...(r.items || []));
    pageToken = r.nextPageToken || null;
    if (!pageToken) break;
  }
  return out;
}
async function googleCriar(ev) {
  const r = await gws(["calendar", "events", "insert", "--params", JSON.stringify({ calendarId: CALENDAR_ID, sendUpdates: "all" }), "--json", JSON.stringify(ev)]);
  return r;
}
async function googleAlterar(id, ev) {
  return gws(["calendar", "events", "patch", "--params", JSON.stringify({ calendarId: CALENDAR_ID, eventId: id, sendUpdates: "all" }), "--json", JSON.stringify(ev)]);
}
async function googleCancelar(id) {
  return gws(["calendar", "events", "delete", "--params", JSON.stringify({ calendarId: CALENDAR_ID, eventId: id, sendUpdates: "all" })]);
}

/* ---------- comparação ---------- */
const ms = s => (s ? new Date(s).getTime() : 0);
const chaveTituloInicio = (titulo, inicio) => String(titulo || "").trim().toLowerCase() + "|" + ms(inicio);
function paraGoogle(linha) {
  return {
    summary: linha.titulo,
    description: linha.descricao || "",
    start: { dateTime: new Date(linha.inicio).toISOString(), timeZone: FUSO },
    end: { dateTime: new Date(linha.fim || new Date(ms(linha.inicio) + 3600e3).toISOString()).toISOString(), timeZone: FUSO },
    attendees: (linha.convidados || []).map(email => ({ email })),
  };
}
function paraBanco(g) {
  const ini = g.start.dateTime, fim = g.end ? g.end.dateTime : null;
  return {
    local_id: "g:" + g.id,
    google_event_id: g.id,
    titulo: String(g.summary || "Compromisso").slice(0, 160),
    tipo: "reuniao",
    inicio: ini, fim,
    descricao: g.description || "",
    participantes: (g.attendees || []).map(a => a.email).join(", "),
    convidados: (g.attendees || []).map(a => a.email),
    feito: false, cancelado: false, origem: "google",
    criado_por: "ponte-agenda",
  };
}
function googleMudou(linha, g) {
  const a = paraGoogle(linha);
  const mesmosConvidados = JSON.stringify((linha.convidados || []).slice().sort()) === JSON.stringify((g.attendees || []).map(x => x.email).sort());
  return (
    a.summary !== (g.summary || "") ||
    ms(a.start.dateTime) !== ms(g.start.dateTime) ||
    ms(a.end.dateTime) !== ms(g.end ? g.end.dateTime : null) ||
    (a.description || "") !== (g.description || "") ||
    !mesmosConvidados
  );
}
function bancoMudou(linha, g) {
  return (
    linha.titulo !== (g.summary || "") ||
    ms(linha.inicio) !== ms(g.start.dateTime) ||
    ms(linha.fim) !== ms(g.end ? g.end.dateTime : null) ||
    (linha.descricao || "") !== (g.description || "")
  );
}

/* ---------- uma passagem ---------- */
async function umaPassagem() {
  const agora = new Date();
  const timeMin = new Date(agora.getTime() - 24 * 3600e3).toISOString();
  const timeMax = new Date(agora.getTime() + JANELA_DIAS * 24 * 3600e3).toISOString();

  const linhas = await sbGet("agenda_eventos?select=*&order=inicio");
  const gevents = (await googleListar(timeMin, timeMax)).filter(g => g.start && g.start.dateTime); // dia inteiro não sincroniza
  const porIdGoogle = new Map(gevents.map(g => [g.id, g]));
  const porTituloInicio = new Map(gevents.map(g => [chaveTituloInicio(g.summary, g.start.dateTime), g]));

  const plano = [];
  const vistosGoogle = new Set();

  for (const l of linhas) {
    const g = (l.google_event_id && porIdGoogle.get(l.google_event_id)) ||
      porTituloInicio.get(chaveTituloInicio(l.titulo, l.inicio));
    if (l.cancelado) {
      if (g) { plano.push({ acao: "cancelar_no_google", google_event_id: g.id, titulo: l.titulo }); vistosGoogle.add(g.id); }
      continue;
    }
    if (!g) {
      if (l.google_event_id && ms(l.inicio) >= ms(timeMin) && ms(l.inicio) <= ms(timeMax)) {
        // existia no Google e sumiu de lá: alguém cancelou no Google
        plano.push({ acao: "cancelar_no_banco", local_id: l.local_id, titulo: l.titulo });
      } else if (!l.google_event_id) {
        plano.push({ acao: "criar_no_google", local_id: l.local_id, titulo: l.titulo });
      }
      continue;
    }
    vistosGoogle.add(g.id);
    if (!l.google_event_id) plano.push({ acao: "ligar_ids", local_id: l.local_id, google_event_id: g.id, titulo: l.titulo });
    if (googleMudou(l, g) && bancoMudou(l, g)) {
      // mudou dos dois lados: vence o alterado por último
      if (ms(l.atualizado_em) >= ms(g.updated)) plano.push({ acao: "atualizar_no_google", google_event_id: g.id, titulo: l.titulo });
      else plano.push({ acao: "atualizar_no_banco", local_id: l.local_id, titulo: l.titulo, google: g.id });
    } else if (googleMudou(l, g)) {
      plano.push({ acao: "atualizar_no_google", google_event_id: g.id, titulo: l.titulo });
    } else if (bancoMudou(l, g)) {
      plano.push({ acao: "atualizar_no_banco", local_id: l.local_id, titulo: l.titulo, google: g.id });
    }
  }
  for (const g of gevents) {
    if (vistosGoogle.has(g.id)) continue;
    if (porTituloInicio.has(chaveTituloInicio(g.summary, g.start.dateTime)) && linhas.some(l => !l.google_event_id && chaveTituloInicio(l.titulo, l.inicio) === chaveTituloInicio(g.summary, g.start.dateTime))) continue;
    plano.push({ acao: "criar_no_banco", google_event_id: g.id, titulo: g.summary || "Compromisso" });
  }

  const resumo = { banco: linhas.length, google: gevents.length, acoes: plano.length, por_acao: {} };
  for (const p of plano) resumo.por_acao[p.acao] = (resumo.por_acao[p.acao] || 0) + 1;
  log("plano:", JSON.stringify(resumo));
  for (const p of plano) log(" -", p.acao, "·", p.titulo, p.google_event_id || p.local_id || "");
  if (DRY_RUN) { log("dry-run: nada foi alterado."); return resumo; }

  for (const p of plano) {
    const l = p.local_id ? linhas.find(x => x.local_id === p.local_id) : null;
    if (p.acao === "criar_no_google") {
      const criado = await googleCriar(paraGoogle(l));
      await sbPatch("agenda_eventos", "local_id=eq." + encodeURIComponent(l.local_id), { google_event_id: criado.id });
      log("criado no Google:", l.titulo, "->", criado.id);
    } else if (p.acao === "atualizar_no_google") {
      await googleAlterar(p.google_event_id, paraGoogle(l));
      log("atualizado no Google:", l.titulo);
    } else if (p.acao === "cancelar_no_google") {
      await googleCancelar(p.google_event_id);
      await sbPatch("agenda_eventos", "google_event_id=eq." + encodeURIComponent(p.google_event_id), { google_event_id: null });
      log("cancelado no Google:", p.titulo);
    } else if (p.acao === "cancelar_no_banco") {
      await sbPatch("agenda_eventos", "local_id=eq." + encodeURIComponent(l.local_id), { cancelado: true });
      log("marcado cancelado no banco:", l.titulo);
    } else if (p.acao === "ligar_ids") {
      await sbPatch("agenda_eventos", "local_id=eq." + encodeURIComponent(l.local_id), { google_event_id: p.google_event_id });
      log("ligado google_event_id:", l.titulo);
    } else if (p.acao === "atualizar_no_banco") {
      const g = porIdGoogle.get(p.google);
      await sbPatch("agenda_eventos", "local_id=eq." + encodeURIComponent(l.local_id), {
        titulo: String(g.summary || l.titulo).slice(0, 160),
        inicio: g.start.dateTime, fim: g.end ? g.end.dateTime : null,
        descricao: g.description || "",
        participantes: (g.attendees || []).map(a => a.email).join(", "),
        convidados: (g.attendees || []).map(a => a.email),
        google_event_id: g.id,
      });
      log("atualizado no banco:", l.titulo);
    } else if (p.acao === "criar_no_banco") {
      const g = porIdGoogle.get(p.google_event_id);
      await sbPost("agenda_eventos", paraBanco(g));
      log("criado no banco:", g.summary || "Compromisso");
    }
  }
  return resumo;
}

/* ---------- entrada ---------- */
async function main() {
  if (!SERVICE_ROLE_KEY) {
    console.error("Falta SUPABASE_SERVICE_ROLE_KEY: a chave publishable sozinha não grava no banco (o RLS exige usuário logado).");
    console.error("Uso: SUPABASE_SERVICE_ROLE_KEY=\"<service_role>\" node scripts/ponte-agenda-google.mjs [--dry-run]");
    process.exit(1);
  }
  for (;;) {
    try { await umaPassagem(); } catch (e) { console.error("ponte-agenda erro:", e.message || e); if (!INTERVALO_MS) process.exit(1); }
    if (!INTERVALO_MS) break;
    log("próxima passagem em " + INTERVALO_MS + " ms…");
    await sleep(INTERVALO_MS);
  }
}
main();
