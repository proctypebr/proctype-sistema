/* Núcleo: estado, utilidades, roteador, modal, impressão */
window.App = (function () {
  const KEY = 'proctype-sistema-v1';
  const empty = () => ({
    config: Object.assign({}, REF.config), catalogo: JSON.parse(JSON.stringify(REF.catalogo)),
    clientes: [], orcamentos: [], projetos: [], contas: [], lancamentos: [], recorrentes: [], assinaturas: [], eventos: [], formularios: [], documentos: [], envios: [], importados: [], conteudo: [], docs: [], metricas_instagram: [], tickets: [], posvenda: [], depoimentos: [], indicacoes: []
  });
  let db;
  /* Migração da tabela de preços de teste (08/12/2026, válida até 31/01/2027):
     o catálogo em uso vive salvo no banco (db.catalogo), então mudar só o
     js/data.js não altera nada. Na abertura, aplica os novos valores uma vez
     (marca em db.config.tabelaPrecos) e salva — o Sync leva ao banco on-line.
     Só muda o preço se ainda estiver no valor antigo: preço editado à mão
     na tela de Catálogo não é sobrescrito. Orçamentos já feitos não mudam
     (guardam o preço unitário na hora da criação). */
  const TABELA_PRECOS_VERSAO = '2026-12-08-teste';
  function migrarTabelaPrecos() {
    if (!db || !Array.isArray(db.catalogo)) return;
    db.config = db.config || {};
    if (db.config.tabelaPrecos === TABELA_PRECOS_VERSAO) return;
    const porId = id => db.catalogo.find(s => s.id === id);
    const trocar = (id, antigo, novo) => { const s = porId(id); if (s && s.preco === antigo) s.preco = novo; };
    trocar('cardapio', 397, 297);
    const c = porId('cardapio');
    if (c) { c.inclui = c.inclui || []; if (!c.inclui.includes('Atualização opcional por R$ 49/mês')) c.inclui.push('Atualização opcional por R$ 49/mês'); }
    trocar('gmn', 197, 147);
    trocar('agenda_setup', 790, 297);
    if (!porId('pacote_restaurante')) db.catalogo.push({ id: 'pacote_restaurante', cat: 'Combos', nome: 'Pacote Restaurante', preco: 597, horas: 12, custo: 30, risco: 1.2, tipo: 'unico', prazo: '7 a 10 dias', inclui: ['Site simples (one-page)', 'Cardápio digital QR Code', 'Google Meu Negócio', 'QR Code para mesas'] });
    if (!porId('cardapio_atualizacao')) db.catalogo.push({ id: 'cardapio_atualizacao', cat: 'Planos mensais', nome: 'Atualização do cardápio (opcional)', preco: 49, horas: 0, custo: 1, risco: 1, tipo: 'mensal', limite: 'atualização mensal', inclui: ['Atualização de itens, preços e fotos do cardápio', 'QR Code continua o mesmo'] });
    db.config.tabelaPrecos = TABELA_PRECOS_VERSAO;
    save();
  }
  /* load() lê a cópia deste navegador; load(dados) usa os dados vindos do banco on-line */
  function load(data) {
    if (data === undefined) { try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; } }
    else db = data;
    if (!db) db = empty();
    const base = empty();
    for (const k in base) if (db[k] === undefined) db[k] = base[k];
    db.config = Object.assign({}, REF.config, db.config);
    migrarTabelaPrecos();
  }
  /* salva neste navegador (cópia) e, com o banco on-line ligado, envia só o que mudou */
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { }
    if (window.Sync && Sync.ativo) Sync.agendar();
  }

  /* ---------- utilidades ---------- */
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const num = v => { if (typeof v === 'number') return v; const n = parseFloat(String(v || '').replace(/\./g, '').replace(',', '.')); return isNaN(n) ? 0 : n; };
  const fnum = v => { const n = parseFloat(String(v).replace(',', '.')); return isNaN(n) ? 0 : n; };
  const money = v => (Number(v) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const money0 = v => 'R$ ' + Math.round(Number(v) || 0).toLocaleString('pt-BR');
  const pct = v => (Number(v) || 0).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
  const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  const today = () => ymd(new Date());
  const parse = s => { if (!s) return null; const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addDays = (s, n) => { const d = parse(s) || new Date(); d.setDate(d.getDate() + n); return ymd(d); };
  const fdate = s => { const d = parse(s); return d ? d.toLocaleDateString('pt-BR') : '—'; };
  const fdateShort = s => { const d = parse(s); return d ? d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) : '—'; };
  const monthKey = s => (s || '').slice(0, 7);
  const monthName = k => { const [y, m] = k.split('-').map(Number); return new Date(y, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' }); };
  const daysUntil = s => { const d = parse(s); if (!d) return null; const t = parse(today()); return Math.round((d - t) / 864e5); };
  const byId = (arr, id) => db[arr].find(x => x.id === id);
  const cliente = id => db.clientes.find(c => c.id === id);
  const clienteNome = id => { const c = cliente(id); return c ? (c.empresa || c.nome) : '—'; };
  const opts = (list, sel, blank) => (blank !== undefined ? `<option value="">${esc(blank)}</option>` : '') +
    list.map(o => { const [v, l] = Array.isArray(o) ? o : [o, o]; return `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(l)}</option>`; }).join('');
  const clienteOpts = (sel, blank = '— sem cliente —') => opts(db.clientes.slice().sort((a, b) => (a.empresa || a.nome).localeCompare(b.empresa || b.nome)).map(c => [c.id, (c.empresa || c.nome) + (c.empresa && c.nome ? ' · ' + c.nome : '')]), sel, blank);
  const pill = (list, v) => { const it = list.find(x => x[0] === v) || [v, v, '']; return `<span class="pill ${it[2] || ''}">${esc(it[1])}</span>`; };
  const waLink = (phone, text) => { let p = String(phone || '').replace(/\D/g, ''); if (p && p.length <= 11) p = '55' + p; return `https://wa.me/${p}?text=${encodeURIComponent(text || '')}`; };

  function extenso(valor) {
    const u = ['', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'quatorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
    const dz = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
    const c = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
    const tri = n => {
      if (n === 100) return 'cem';
      const p = []; const h = Math.floor(n / 100), r = n % 100;
      if (h) p.push(c[h]);
      if (r) { if (r < 20) p.push(u[r]); else { p.push(dz[Math.floor(r / 10)] + (r % 10 ? ' e ' + u[r % 10] : '')); } }
      return p.join(' e ');
    };
    const inteiro = n => {
      if (n === 0) return 'zero';
      const mi = Math.floor(n / 1e6), mil = Math.floor((n % 1e6) / 1000), r = n % 1000; const p = [];
      if (mi) p.push(mi === 1 ? 'um milhão' : tri(mi) + ' milhões');
      if (mil) p.push(mil === 1 ? 'mil' : tri(mil) + ' mil');
      if (r) p.push(tri(r));
      if (p.length === 1) return p[0];
      const last = p.pop();
      const ligaE = !r || r < 100 || r % 100 === 0;
      return p.join(' ') + (ligaE ? ' e ' : ' ') + last;
    };
    const v = Math.round((Number(valor) || 0) * 100); const r = Math.floor(v / 100), cts = v % 100;
    let out = '';
    if (r) out = inteiro(r) + (r === 1 ? ' real' : (r % 1e6 === 0 ? ' de reais' : ' reais'));
    if (cts) out += (r ? ' e ' : '') + inteiro(cts) + (cts === 1 ? ' centavo' : ' centavos');
    return out || 'zero reais';
  }

  /* ---------- UI ---------- */
  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg;
    document.body.appendChild(t); setTimeout(() => t.remove(), 2200);
  }
  function modal({ title, body, wide, buttons = [], left = [], onMount }) {
    const root = document.getElementById('modal-root');
    const bg = document.createElement('div'); bg.className = 'modal-bg';
    bg.innerHTML = `<div class="modal ${wide ? 'wide' : ''}"><div class="modal-h"><h2>${esc(title)}</h2><button class="icon-btn" data-x>✕</button></div>
      <div class="modal-b">${body}</div>
      ${(buttons.length || left.length) ? `<div class="modal-f"><div class="l"></div></div>` : ''}</div>`;
    const el = bg.querySelector('.modal');
    const close = () => { bg.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    bg.querySelector('[data-x]').onclick = close;
    bg.addEventListener('mousedown', e => { if (e.target === bg) close(); });
    const foot = el.querySelector('.modal-f');
    const mk = (b, parent) => { const x = document.createElement('button'); x.className = 'btn ' + (b.cls || ''); x.textContent = b.label; x.onclick = () => { const r = b.onClick ? b.onClick(el, close) : undefined; if (r !== false) close(); }; parent.appendChild(x); };
    if (foot) { left.forEach(b => mk(b, foot.querySelector('.l'))); buttons.forEach(b => mk(b, foot)); }
    root.appendChild(bg);
    if (onMount) onMount(el, close);
    const first = el.querySelector('.modal-b input, .modal-b select, .modal-b textarea'); if (first) first.focus();
    return { el, close };
  }
  function confirmBox(msg, onYes, label = 'Excluir') {
    modal({ title: 'Confirmar', body: `<p>${msg}</p>`, buttons: [{ label: 'Cancelar' }, { label, cls: 'pri', onClick: () => onYes() }] });
  }
  function formData(el) {
    const o = {};
    el.querySelectorAll('[name]').forEach(i => {
      const n = i.name;
      if (i.type === 'checkbox') { if (i.dataset.multi) { o[n] = o[n] || []; if (i.checked) o[n].push(i.value); } else o[n] = i.checked; }
      else if (i.type === 'radio') { if (i.checked) o[n] = i.value; else if (!(n in o)) o[n] = ''; }
      else if (i.type === 'number' || i.dataset.num) o[n] = fnum(i.value);
      else o[n] = i.value.trim();
    });
    return o;
  }
  /* Impressão em papel timbrado: cabeçalho e rodapé oficiais (_assets/timbrado-*.png) repetidos em todas as páginas */
  function printDoc(html, fileName) {
    const pa = document.getElementById('print-area'); pa.innerHTML = html;
    const old = document.title; if (fileName) document.title = fileName;
    const imgs = [...pa.querySelectorAll('img')].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; }));
    Promise.all([document.fonts ? document.fonts.ready : 0].concat(imgs)).then(() => setTimeout(() => {
      window.print(); setTimeout(() => { document.title = old; }, 500);
    }, 120));
  }
  function docShell(inner, title, selo) {
    selo = selo || 'ORÇAMENTO';
    const overlay = selo === 'ORÇAMENTO' ? '' : `<div class="tb-selo ${selo.length > 10 ? 'long' : ''}">${esc(selo)}</div>`;
    return `<div class="tb-head"><img src="${window.TIMBRADO ? TIMBRADO.cab : 'assets/timbrado-cabecalho.png'}" alt="">${overlay}</div>
      <div class="tb-foot"><img src="${window.TIMBRADO ? TIMBRADO.rod : 'assets/timbrado-rodape.png'}" alt=""></div>
      <table class="tb-page"><thead><tr><td><div class="tb-sp-h"></div></td></tr></thead>
      <tbody><tr><td><div class="tb-body">${inner}</div></td></tr></tbody>
      <tfoot><tr><td><div class="tb-sp-f"></div></td></tr></tfoot></table>`;
  }
  const fileSafe = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '_').replace(/^_|_$/g, '');
  function copy(text) {
    (navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject()).then(() => toast('Copiado ✓')).catch(() => {
      const t = document.createElement('textarea'); t.value = text; document.body.appendChild(t); t.select(); document.execCommand('copy'); t.remove(); toast('Copiado ✓');
    });
  }
  function download(name, text, type = 'application/json') {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  }
  function header(tag, title, actions = '') {
    return `<div class="topbar"><div><div class="tag">${esc(tag)}</div><h1>${title}</h1></div><div class="actions">${actions}</div></div>`;
  }
  function tabs(list, cur, onPick, el) {
    const html = `<div class="tabs">${list.map(([k, l]) => `<button data-tab="${k}" class="${k === cur ? 'on' : ''}">${l}</button>`).join('')}</div>`;
    return html;
  }
  function bindTabs(el, fn) { el.querySelectorAll('[data-tab]').forEach(b => b.onclick = () => fn(b.dataset.tab)); }

  /* ---------- regras de negócio compartilhadas ---------- */
  function totalOrc(o) {
    const unico = o.itens.filter(i => !i.mensal).reduce((s, i) => s + num(i.qtd) * num(i.unit), 0);
    const mensal = o.itens.filter(i => i.mensal).reduce((s, i) => s + num(i.qtd) * num(i.unit), 0);
    const desc = unico * (num(o.desconto) / 100);
    return { bruto: unico, desc, total: unico - desc, mensal };
  }
  function parcelasPorCondicao(cond, total) {
    const r = v => Math.round(v * 100) / 100;
    if (cond === '100%') return [['Pagamento integral (antecipado)', total, 0]];
    if (cond === '30/40/30') return [['Entrada 30%', r(total * .3), 0], ['Fase intermediária 40%', r(total * .4), 7], ['Entrega 30%', r(total - r(total * .3) - r(total * .4)), 14]];
    if (cond === 'entrada+2x') return [['Entrada 50%', r(total * .5), 0], ['Parcela 1/2', r(total * .25), 30], ['Parcela 2/2', r(total - r(total * .5) - r(total * .25)), 60]];
    return [['Entrada 50%', r(total * .5), 0], ['Final 50% (na entrega)', r(total - r(total * .5)), 7]];
  }
  function sugerirCondicao(o, total) {
    const soVideo = o.itens.filter(i => !i.mensal).every(i => { const c = db.catalogo.find(x => x.id === i.ref); return c && c.cat === 'Vídeos'; });
    if (soVideo && o.itens.some(i => !i.mensal)) return total > 700 ? '50/50' : '100%';
    if (total > 2000) return '30/40/30';
    return '50/50';
  }
  const condicoes = [['50/50', '50% entrada + 50% na entrega'], ['entrada+2x', '50% entrada + 2 parcelas mensais'], ['30/40/30', '30% entrada + 40% intermediária + 30% entrega'], ['100%', '100% antecipado']];

  function contaStatus(c) {
    if (c.status === 'pago') return ['pago', c.natureza === 'pagar' ? 'Pago' : 'Recebido', 'ok'];
    const d = daysUntil(c.venc);
    if (d !== null && d < 0) return ['atrasado', `Atrasado ${-d}d`, 'bad'];
    if (d !== null && d <= 3) return ['vence', d === 0 ? 'Vence hoje' : `Vence em ${d}d`, 'warn'];
    return ['aberto', 'A vencer', ''];
  }
  function pagoProjeto(pid) { return db.contas.filter(c => c.projetoId === pid && c.natureza === 'receber' && c.status === 'pago').reduce((s, c) => s + num(c.valor), 0); }

  /* registra pagamento de uma conta → lançamento + (opcional) recibo */
  function baixarConta(conta, { data, forma }) {
    conta.status = 'pago'; conta.pagoEm = data; conta.forma = forma;
    const l = { id: uid(), data, tipo: conta.natureza === 'receber' ? 'entrada' : 'saida', desc: (conta.clienteId ? clienteNome(conta.clienteId) + ' · ' : '') + conta.desc, categoria: conta.categoria || (conta.natureza === 'receber' ? 'Receita-Projeto' : 'Outras saídas'), valor: num(conta.valor), forma, clienteId: conta.clienteId || '', projetoId: conta.projetoId || '', contaId: conta.id };
    if (conta.natureza === 'receber') { l.recibo = new Date().getFullYear() + '-' + String(db.config.numRecibo++).padStart(3, '0'); }
    db.lancamentos.push(l); conta.lancId = l.id;
    if (conta.projetoId) { const p = byId('projetos', conta.projetoId); if (p && p.check) { if (/entrada/i.test(conta.desc)) p.check[1] = true; if (/final|entrega/i.test(conta.desc)) p.check[7] = true; } }
    save(); return l;
  }

  /* ---------- roteador ---------- */
  const routes = {};
  let current = 'painel';
  let params = {};
  function render() {
    const h = location.hash.replace(/^#\/?/, '') || 'painel';
    const [r, qs] = h.split('?'); current = routes[r] ? r : 'painel';
    if (window.Cargos) { Cargos.aplicarMenu(); if (!Cargos.podeTela(current)) current = 'painel'; }
    params = Object.fromEntries(new URLSearchParams(qs || ''));
    document.querySelectorAll('#nav a').forEach(a => a.classList.toggle('active', a.dataset.r === current));
    const view = document.getElementById('view');
    view.innerHTML = '';
    routes[current](view, params);
    window.scrollTo(0, 0);
  }
  function refresh() { const view = document.getElementById('view'); const y = window.scrollY; view.innerHTML = ''; routes[current](view, params); window.scrollTo(0, y); }
  function go(r) { if (location.hash === '#/' + r) refresh(); else location.hash = '#/' + r; }
  function start() {
    const abrir = () => { window.addEventListener('hashchange', render); render(); if (App.ui.foot) App.ui.foot(); };
    if (!(window.Sync && Sync.ativo)) { load(); abrir(); return; }
    document.getElementById('view').innerHTML = '<div class="card" style="margin:40px auto;max-width:420px;text-align:center">Conectando ao banco de dados…</div>';
    Sync.iniciar().then(r => {
      if (r) { load(r.db); if (r.subir) save(); }
      else { load(); toast('Banco ainda não respondeu: tentando de novo sozinho…'); }
      abrir();
    }).catch(e => { console.error(e); load(); abrir(); toast('Erro ao conectar ao banco'); });
  }

  return {
    get db() { return db; }, set db(v) { db = v; }, ui: {}, KEY, empty, load, save, start, routes, go, refresh, render,
    uid, esc, num, fnum, money, money0, pct, ymd, today, parse, addDays, fdate, fdateShort, monthKey, monthName, daysUntil,
    byId, cliente, clienteNome, opts, clienteOpts, pill, waLink, extenso,
    toast, modal, confirmBox, formData, printDoc, docShell, fileSafe, copy, download, header, tabs, bindTabs,
    totalOrc, parcelasPorCondicao, sugerirCondicao, condicoes, contaStatus, pagoProjeto, baixarConta
  };
})();
