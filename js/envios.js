/* Envio de formulários ao cliente (link estilo Google Forms) + importação automática das respostas */
App.formBaseURL = function () {
  const c = App.db.config;
  if (c.urlFormulario) return c.urlFormulario.replace(/index\.html.*$/, '').replace(/\/?$/, '/');
  return location.href.split('#')[0].split('?')[0].replace(/index\.html$/, '').replace(/\/?$/, '/') + 'formulario-cliente/';
};
App.formLink = function (env) {
  const A = App, c = A.db.config, cl = A.cliente(env.clienteId);
  const p = new URLSearchParams({ f: env.forms.join(',') });
  if (env.id) p.set('e', env.id);
  if (cl && cl.nome) p.set('c', cl.nome.split(' ')[0]);
  if (cl && cl.empresa) p.set('n', cl.empresa);
  const w = String(c.whatsapp || '').replace(/\D/g, ''); if (w) p.set('w', w);
  // Planilha configurada e sem site próprio: o formulário abre direto no Google (funciona em qualquer celular)
  if (c.endpoint && !c.urlFormulario) return c.endpoint + '?' + p.toString();
  if (c.endpoint) { const m = /script\.google\.com\/macros\/s\/([^/]+)\/exec/.exec(c.endpoint); p.set('s', m ? m[1] : c.endpoint); }
  return A.formBaseURL() + (A.formLocal() ? 'index.html' : '') + '?' + p.toString();
};
App.formLocal = () => !(App.db.config.endpoint && !App.db.config.urlFormulario) && /^(file:|https?:\/\/(localhost|127\.0\.0\.1))/.test(App.formBaseURL());

App.formEnviarCliente = function (pre) {
  const A = App, db = A.db; db.envios = db.envios || [];
  pre = pre || {};
  const env = { id: A.uid(), clienteId: pre.clienteId || '', forms: pre.forms || [], criado: A.today(), status: 'aguardando' };
  const msg = () => {
    const cl = A.cliente(env.clienteId), nomes = env.forms.map(id => A.formDef(id).nome);
    return `Olá${cl && cl.nome ? ', ' + cl.nome.split(' ')[0] : ''}! Tudo bem? 😊\n\nPara darmos o próximo passo, preparamos ${nomes.length > 1 ? 'alguns formulários rápidos' : 'um formulário rápido'}:\n${nomes.map(n => '• ' + n).join('\n')}\n\n👉 ${A.formLink(env)}\n\nLeva poucos minutos e dá para pausar e continuar depois. Qualquer dúvida, é só chamar! 💜\n— ${db.config.socioB} · ${db.config.empresa}`;
  };
  const m = A.modal({
    title: 'Enviar formulários ao cliente', wide: true,
    body: `<div class="grid g2"><div>
        <div class="field"><label>Cliente (opcional — sem cliente vira link aberto, ex.: pesquisa)</label><select id="ecli">${A.clienteOpts(env.clienteId, '— link aberto / sem cliente —')}</select></div>
        <div class="lbl-sm" style="margin:14px 0 6px">Formulários deste link (pode marcar vários)</div>
        <div class="stack" id="eforms">${REF.formularios.map(f => `<label class="row" style="flex-wrap:nowrap;cursor:pointer;padding:6px 8px;border:1px solid var(--graphite);border-radius:8px"><input type="checkbox" value="${f.id}" ${env.forms.includes(f.id) ? 'checked' : ''}> <span>${f.icon} <b>${A.esc(f.nome)}</b> <span class="muted" style="font-size:12px">· ${A.esc(f.uso)}</span></span></label>`).join('')}</div>
      </div><div>
        <div class="field"><label>Mensagem (WhatsApp)</label><textarea id="emsg" style="min-height:250px;font-size:13px"></textarea></div>
        <div class="field" style="margin-top:10px"><label>Link</label><input id="elink" readonly></div>
        ${db.config.endpoint ? `<div class="alert ok" style="font-size:12px">As respostas chegam sozinhas pela sua planilha Google ✓</div>` : `<div class="alert warn" style="font-size:12px">As respostas <b>chegam sozinhas</b> aqui no sistema. Se o envio do cliente falhar, ele manda pelo <b>WhatsApp</b>, você cola a mensagem em <i>Colar resposta</i> e o formulário respondido aparece aqui. Para receber <b>automaticamente</b>, configure a planilha em <a href="#/config">Configurações → Formulários online</a>.</div>`}
        ${A.formLocal() ? `<div class="alert bad" style="font-size:12px">⚠️ O link aponta para <b>este computador</b>, então o cliente não consegue abrir. Publique a pasta <code>formulario-cliente</code> (junto com o site) e informe o endereço em Configurações. O botão <b>Testar</b> funciona aqui.</div>` : ''}
      </div></div>`,
    left: [{ label: 'Copiar perguntas (texto)', onClick: el => { const ids = [...el.querySelectorAll('#eforms input:checked')].map(i => i.value); if (ids[0]) A.formEnviar(A.formDef(ids[0])); else A.toast('Marque um formulário'); return false; } }],
    buttons: [{ label: 'Testar', onClick: () => { if (!sync()) return false; salvar(); window.open(A.formLink(env), '_blank'); return false; } },
      { label: 'Copiar link', onClick: () => { if (!sync()) return false; salvar(); A.copy(A.formLink(env)); return false; } },
      { label: 'Enviar no WhatsApp', cls: 'pri', onClick: el => { if (!sync()) return false; salvar(); const cl = A.cliente(env.clienteId); window.open(A.waLink(cl ? cl.whatsapp : '', el.querySelector('#emsg').value), '_blank'); A.refresh(); } }]
  });
  const el = m.el;
  function sync(quiet) { env.clienteId = el.querySelector('#ecli').value; env.forms = [...el.querySelectorAll('#eforms input:checked')].map(i => i.value); if (!env.forms.length) { if (!quiet) A.toast('Marque pelo menos um formulário'); return false; } return true; }
  function salvar() { if (!db.envios.includes(env)) { db.envios.push(env); const cl = A.cliente(env.clienteId); if (cl) { cl.historico = cl.historico || []; cl.historico.push({ data: A.today(), txt: 'Formulários enviados: ' + env.forms.map(id => A.formDef(id).nome).join(', ') }); } } A.save(); }
  const upd = () => { const ok = sync(true); el.querySelector('#elink').value = ok ? A.formLink(env) : ''; el.querySelector('#emsg').value = ok ? msg() : ''; };
  el.querySelector('#ecli').onchange = upd; el.querySelector('#eforms').addEventListener('change', upd); upd();
};

/* Lê a mensagem legível que o cliente manda pelo WhatsApp (linhas "[P01] resposta" sob "📋 *Formulário* [id]") */
App.lerMensagem = function (texto) {
  const pega = re => { const m = re.exec(texto); return m ? m[1].trim() : ''; };
  const p = { id: '', envio: '', enviadoEm: new Date().toISOString(), ident: { nome: pega(/Nome:\s*(.+)/), negocio: pega(/Neg[oó]cio:\s*(.+)/).replace(/^-$/, ''), whatsapp: pega(/WhatsApp:\s*(.+)/) }, forms: {} };
  const ref = /Ref:\s*(\S+)\s*·\s*(\S+)/.exec(texto);
  if (ref) { p.envio = ref[1] === '-' ? '' : ref[1]; p.id = ref[2]; }
  let atual = null;
  texto.split(/\r?\n/).forEach(l => {
    const h = /\[([a-z_]+)\]\s*$/.exec(l); if (h && App.formDef(h[1])) { atual = h[1]; p.forms[atual] = {}; return; }
    if (!atual) return;
    const valor = (q, s) => q.type === 'check' ? s.split('; ').filter(Boolean) : q.type === 'arquivo' ? s.split('; ').filter(Boolean).map(u => ({ nome: 'arquivo', url: u.trim() })) : s.trim();
    const todas = App.formDef(atual).secoes.flatMap(s => s.qs);
    const g = /^\s*\[([A-Z0-9]+)#(\d+)\.([A-Z0-9]+)\]\s?(.*)$/.exec(l);
    if (g) { const gq = todas.find(x => x.c === g[1]); const sq = gq && gq.qs.find(x => x.c === g[3]); if (!sq) return;
      const arr = p.forms[atual][g[1]] = p.forms[atual][g[1]] || []; const it = arr[+g[2] - 1] = arr[+g[2] - 1] || {}; it[sq.c] = valor(sq, g[4]); return; }
    const a = /^\s*\[([A-Z0-9]+)\]\s?(.*)$/.exec(l); if (!a) return;
    const q = todas.find(x => x.c === a[1]); if (!q) return;
    p.forms[atual][q.c] = valor(q, a[2]);
  });
  if (!Object.keys(p.forms).length) throw new Error('Não encontrei respostas na mensagem. Cole a mensagem inteira que o cliente mandou.');
  if (!p.id) p.id = 'msg-' + Array.from(texto).reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7).toString(36);
  return p;
};
App.decodeCodigo = async function (texto) {
  const m = /PROCTYPE([01])#([A-Za-z0-9_-]+)/.exec(texto || ''); if (!m) return App.lerMensagem(texto || '');
  const s = m[2].replace(/-/g, '+').replace(/_/g, '/'), pad = s + '='.repeat((4 - s.length % 4) % 4);
  let bytes = Uint8Array.from(atob(pad), ch => ch.charCodeAt(0));
  if (m[1] === '1') { const ds = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')); bytes = new Uint8Array(await new Response(ds).arrayBuffer()); }
  return JSON.parse(new TextDecoder().decode(bytes));
};

App.importarPayload = function (p) {
  const A = App, db = A.db; db.importados = db.importados || []; db.envios = db.envios || [];
  if (!p || !p.forms || db.importados.includes(p.id)) return 0;
  const env = db.envios.find(e => e.id === p.envio);
  let clienteId = env && env.clienteId;
  const id = p.ident || {};
  if (!clienteId && id.whatsapp) { const dig = String(id.whatsapp).replace(/\D/g, '').slice(-8); const c = dig.length >= 8 && db.clientes.find(x => String(x.whatsapp || '').replace(/\D/g, '').endsWith(dig)); if (c) clienteId = c.id; }
  if (!clienteId) {
    const c = { id: A.uid(), nome: id.nome || '', empresa: id.negocio || '', nicho: '', whatsapp: id.whatsapp || '', email: '', instagram: '', cidade: '', etapa: 'lead', classif: 'morno', origem: 'Formulário', proximo: 'Ler as respostas do formulário', retorno: A.addDays(A.today(), 1), obs: '', historico: [], criado: A.today() };
    db.clientes.push(c); clienteId = c.id;
  }
  const cl = A.cliente(clienteId); let n = 0;
  if (cl && !cl.whatsapp && id.whatsapp) cl.whatsapp = id.whatsapp;
  const data = String(p.enviadoEm || '').slice(0, 10) || A.today();
  Object.entries(p.forms).forEach(([tipo, resp]) => {
    if (!A.formDef(tipo)) return;
    const ex = env && db.formularios.find(f => f.envioId === env.id && f.tipo === tipo && (!f.respondente || f.respondente === id.whatsapp));
    if (ex && env.clienteId) { ex.respostas = resp; ex.data = data; }
    else db.formularios.push({ id: A.uid(), tipo, clienteId, data, respostas: resp, origem: 'cliente', envioId: env ? env.id : '', respondente: id.whatsapp || '' });
    if (tipo === 'qualificacao' && cl) { const k = A.classificar(resp).k; if (k) cl.classif = k; }
    n++;
  });
  if (env) { env.status = 'respondido'; env.respondido = A.today(); env.respostas = (env.respostas || 0) + 1; }
  if (cl) {
    cl.ultimo_contato_em = A.today();
    if (!cl.fonte_detalhe) cl.fonte_detalhe = 'Formulário: ' + Object.keys(p.forms).map(t => (A.formDef(t) || {}).nome).join(', ');
    if (window.CRM) CRM.registrar(clienteId, { tipo: 'formulario', texto: 'Respondeu: ' + Object.keys(p.forms).map(t => (A.formDef(t) || {}).nome).join(', '), resultado: 'conversamos' }).catch(() => { });
    else { cl.historico = cl.historico || []; cl.historico.push({ data: A.today(), txt: 'Respondeu: ' + Object.keys(p.forms).map(t => (A.formDef(t) || {}).nome).join(', ') }); }
  }
  db.eventos.push({ id: A.uid(), data: A.today(), hora: '', titulo: '📋 Ler respostas do formulário — ' + A.clienteNome(clienteId), tipo: 'tarefa', clienteId, obs: '', feito: false });
  db.importados.push(p.id); A.save();
  return n;
};

App.colarResposta = function () {
  const A = App;
  A.modal({ title: 'Colar resposta do WhatsApp', body: `<p class="muted" style="margin-top:0">Cole aqui a mensagem inteira que o cliente mandou pelo WhatsApp (a que começa com "Respondi o formulário da PROCTYPE"). O sistema monta o formulário já respondido.</p><textarea id="cod" style="min-height:200px;font-family:var(--f-mono);font-size:12px"></textarea><div id="res"></div>`,
    buttons: [{ label: 'Cancelar' }, { label: 'Importar', cls: 'pri', onClick: el => {
      A.decodeCodigo(el.querySelector('#cod').value).then(p => { const n = A.importarPayload(p); el.closest('.modal-bg').remove(); A.toast(n ? n + ' formulário(s) importado(s) ✓' : 'Essa resposta já tinha sido importada'); A.refresh(); })
        .catch(e => { el.querySelector('#res').innerHTML = `<div class="alert bad">${A.esc(e.message || 'Código inválido')}</div>`; });
      return false; } }] });
};

App.buscarRespostas = async function (silencioso) {
  const A = App, c = A.db.config;
  if (!c.endpoint) { if (!silencioso) A.toast('Configure a planilha em Configurações'); return; }
  try {
    const r = await fetch(c.endpoint + (c.endpoint.includes('?') ? '&' : '?') + 'chave=' + encodeURIComponent(c.chave || ''));
    const data = await r.json(); if (data && data.erro) throw new Error(data.erro);
    let n = 0; (Array.isArray(data) ? data : []).forEach(p => n += A.importarPayload(p));
    if (n) { A.toast(n + ' formulário(s) respondido(s) chegaram ✓'); A.refresh(); } else if (!silencioso) A.toast('Nenhuma resposta nova');
  } catch (e) { if (!silencioso) A.toast('Não consegui buscar: ' + (e.message || 'sem conexão')); }
};

App.APPS_SCRIPT = `// PROCTYPE · formulários dos clientes + planilha de respostas
// Este script MOSTRA o formulário para o cliente (link script.google.com/...) e GUARDA as respostas na planilha.
const CHAVE = 'troque-esta-chave';

// Funciona num projeto avulso em script.google.com (cria a planilha sozinho no seu Drive)
function planilha_() {
  const ativa = SpreadsheetApp.getActiveSpreadsheet();
  if (ativa) return ativa;
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('PLANILHA');
  if (id) return SpreadsheetApp.openById(id);
  const nova = SpreadsheetApp.create('PROCTYPE · Respostas dos formulários');
  props.setProperty('PLANILHA', nova.getId());
  return nova;
}
// Rode esta função 1 vez (▶ Executar) para autorizar e criar a planilha. O link aparece no registro.
function configurar() {
  aba_();
  Logger.log('Planilha pronta: ' + planilha_().getUrl());
  Logger.log('Pasta das fotos: ' + pastaRaiz_().getUrl());
}
// Fotos e arquivos que o cliente anexa: ficam no SEU Drive, numa pasta por cliente/pedido (não ficam públicos)
function pastaRaiz_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('PASTA');
  if (id) { try { return DriveApp.getFolderById(id); } catch (x) {} }
  const f = DriveApp.createFolder('PROCTYPE · Arquivos dos clientes');
  props.setProperty('PASTA', f.getId());
  return f;
}
function salvarArquivo(o) {
  if (!o || !o.b64 || o.b64.length > 28000000) throw new Error('Arquivo grande demais (máx. ~20 MB)');
  const raiz = pastaRaiz_();
  const nomePasta = String(o.pasta || 'Sem nome').slice(0, 120);
  const it = raiz.getFoldersByName(nomePasta);
  const pasta = it.hasNext() ? it.next() : raiz.createFolder(nomePasta);
  const arq = pasta.createFile(Utilities.newBlob(Utilities.base64Decode(o.b64), o.mime || 'application/octet-stream', String(o.nome || 'arquivo').slice(0, 120)));
  return { id: arq.getId(), url: arq.getUrl(), nome: arq.getName() };
}
function aba_() {
  const ss = planilha_();
  let sh = ss.getSheetByName('Respostas');
  if (!sh) { sh = ss.insertSheet('Respostas'); sh.appendRow(['Recebido em', 'ID', 'Nome', 'Negócio', 'WhatsApp', 'Formulários', 'Dados (não editar)']); }
  return sh;
}
function salvar_(d) {
  const id = d.ident || {};
  aba_().appendRow([new Date(), d.id, id.nome || '', id.negocio || '', id.whatsapp || '', Object.keys(d.forms || {}).join(', '), JSON.stringify(d)]);
}
function receber(json) { salvar_(JSON.parse(json)); return true; }
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function doPost(e) { salvar_(JSON.parse(e.postData.contents)); return json_({ ok: true }); }
function doGet(e) {
  const p = (e && e.parameter) || {};
  if (p.chave !== undefined) {
    if (p.chave !== CHAVE) return json_({ erro: 'chave inválida' });
    const linhas = aba_().getDataRange().getValues().slice(1);
    return json_(linhas.map(l => { try { return JSON.parse(l[6]); } catch (x) { return null; } }).filter(Boolean));
  }
  if (p.f) {
    const html = PAGINA.replace('/*__PARAMS__*/', 'window.__PARAMS=' + JSON.stringify(p).replace(/</g, '\\\\u003c') + ';');
    return HtmlService.createHtmlOutput(html).setTitle('Formulário · PROCTYPE')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1')
      .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
  }
  return ContentService.createTextOutput('PROCTYPE · formulários funcionando ✓');
}

// ===== Página do formulário (gerada pelo sistema — não editar) =====
const PAGINA = __PAGINA__;
`;

/* Monta o código final: chave + página do formulário embutida (com as perguntas atuais) */
App.gerarAppsScript = async function (chave) {
  const base = location.href.split('#')[0].split('?')[0].replace(/index\.html$/, '').replace(/\/?$/, '/');
  const [html, defs] = await Promise.all([fetch(base + 'formulario-cliente/index.html').then(r => r.text()), fetch(base + 'formulario-cliente/formularios-def.js').then(r => r.text())]);
  const pagina = html.replace('<script src="formularios-def.js"></script>', () => '<script>\n' + defs + '\n</script>');
  return App.APPS_SCRIPT.replace("'troque-esta-chave'", () => JSON.stringify(chave)).replace('__PAGINA__', () => JSON.stringify(pagina));
};

/* aba "Envios" dentro de Formulários */
App.envioTabela = function (box) {
  const A = App, db = A.db; db.envios = db.envios || [];
  const list = db.envios.slice().sort((a, b) => b.criado.localeCompare(a.criado));
  box.innerHTML = list.length ? `<table><thead><tr><th>Enviado</th><th>Cliente</th><th>Formulários</th><th>Status</th><th></th></tr></thead><tbody>${list.map(e => `<tr><td>${A.fdate(e.criado)}</td><td><b>${A.esc(e.clienteId ? A.clienteNome(e.clienteId) : 'Link aberto')}</b></td><td>${e.forms.map(id => (A.formDef(id) || {}).icon + ' ' + A.esc((A.formDef(id) || {}).nome)).join('<br>')}</td>
    <td>${e.status === 'respondido' ? `<span class="pill ok">Respondido${e.respostas > 1 ? ' ×' + e.respostas : ''}</span> <span class="muted" style="font-size:11px">${A.fdateShort(e.respondido)}</span>` : '<span class="pill warn">Aguardando</span>'}</td>
    <td class="right"><div class="row" style="flex-wrap:nowrap;justify-content:flex-end"><button class="btn sm" data-cl="${e.id}">Copiar link</button>${e.clienteId && A.cliente(e.clienteId) && A.cliente(e.clienteId).whatsapp && e.status !== 'respondido' ? `<button class="btn sm" data-lb="${e.id}">Lembrar</button>` : ''}<button class="icon-btn" data-rm="${e.id}" title="Remover">✕</button></div></td></tr>`).join('')}</tbody></table>` : '<div class="empty">Nenhum formulário enviado ainda. Use "Enviar ao cliente".</div>';
  const g = id => db.envios.find(e => e.id === id);
  box.querySelectorAll('[data-cl]').forEach(b => b.onclick = () => A.copy(A.formLink(g(b.dataset.cl))));
  box.querySelectorAll('[data-lb]').forEach(b => b.onclick = () => { const e = g(b.dataset.lb), cl = A.cliente(e.clienteId); window.open(A.waLink(cl.whatsapp, `Oi, ${(cl.nome || '').split(' ')[0]}! Tudo bem? Passando para lembrar do formulário, leva poucos minutinhos 😊\n👉 ${A.formLink(e)}`), '_blank'); });
  box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => A.confirmBox('Remover este envio da lista? (as respostas já importadas continuam)', () => { db.envios = db.envios.filter(e => e.id !== b.dataset.rm); A.save(); A.refresh(); }, 'Remover'));
};
setTimeout(() => { if (App.db && App.db.config.endpoint) App.buscarRespostas(true); }, 2500);

/* Respostas enviadas direto ao banco pelo formulário: importa assim que o sistema carrega e a cada minuto */
App.buscarRespostasOnline = async function () {
  const A = App;
  if (!window.Sync || !Sync.sb || !Sync.eu || !['ceo', 'gerente', 'comercial'].includes(Sync.eu.papel) || Sync.estado !== 'ok' || !A.db) return false;
  const { data, error } = await Sync.sb.from('respostas_formulario').select('dados').order('recebido_em');
  if (error) { console.error('[respostas]', error); return false; }
  let n = 0; data.forEach(l => { try { n += A.importarPayload(l.dados); } catch (e) { console.error('[respostas] ignorada', e); } });
  if (n) { A.toast(n + ' formulário(s) respondido(s) chegaram ✓'); A.refresh(); }
  return true;
};
(function repetir() { setTimeout(async () => { let ok = false; try { ok = await App.buscarRespostasOnline(); } catch (e) { console.error('[respostas]', e); } repetir.feito = repetir.feito || ok; repetir(); }, repetir.feito ? 60000 : 4000); })();
