/* Banco de dados on-line (Supabase): login dos sócios, carregar, salvar item por item e tempo real.
   Cada item das listas (cliente, orçamento, conta...) vira uma linha em "registros" (colecao, chave).
   Sem SUPABASE_CONFIG preenchido, o sistema funciona como antes (só neste navegador). */
window.Sync = (function () {
  const cfg = window.SUPABASE_CONFIG || {};
  const ativo = !!(cfg.url && cfg.key);
  const T = 'registros', SEP = '\u0001';
  let sb = null, user = null, timer = null, enviando = false, deNovo = false, redesenho = null;
  let estado = 'local', erro = '';
  const avisadas = new Set();
  const snap = new Map(); // o que o banco tem: chave -> texto canônico [ordem, dados]

  /* texto canônico (chaves em ordem), para comparar o local com o banco sem falso "mudou" */
  const canon = v => v === null || typeof v !== 'object' ? JSON.stringify(v === undefined ? null : v)
    : Array.isArray(v) ? '[' + v.map(x => x === undefined ? 'null' : canon(x)).join(',') + ']'
    : '{' + Object.keys(v).filter(x => v[x] !== undefined && typeof v[x] !== 'function').sort().map(x => JSON.stringify(x) + ':' + canon(v[x])).join(',') + '}';
  const kk = (c, ch) => c + SEP + ch;
  const sig = r => canon([r.ordem, r.dados]);

  /* banco local (objeto App.db) -> linhas */
  function linhas(db) {
    const m = new Map();
    for (const col of Object.keys(db)) {
      const v = db[col];
      if (Array.isArray(v)) {
        v.forEach((it, i) => {
          let ch = it && typeof it === 'object' ? (it.id != null && it.id !== '' ? String(it.id) : 'i:' + i) : 'v:' + encodeURIComponent(String(it));
          if (m.has(kk(col, ch))) ch += '#' + i;
          m.set(kk(col, ch), { colecao: col, chave: ch, ordem: i, dados: it });
        });
      } else if (v !== undefined) m.set(kk(col, '_'), { colecao: col, chave: '_', ordem: 0, dados: v });
    }
    return m;
  }
  /* linhas -> banco local */
  function montar(rows) {
    const db = {}, listas = {};
    rows.forEach(r => { if (r.chave === '_') db[r.colecao] = r.dados; else (listas[r.colecao] = listas[r.colecao] || []).push(r); });
    for (const c in listas) db[c] = listas[c].sort((a, b) => a.ordem - b.ordem).map(r => r.dados);
    return db;
  }

  /* ---------- status (rodapé da barra lateral) ---------- */
  function marcar(e, msg) { estado = e; if (msg !== undefined) erro = msg; if (App.ui && App.ui.foot) App.ui.foot(); }
  function rodape() {
    if (!ativo) return null;
    const txt = { ok: '☁️ salvo no banco on-line', salvando: '⏳ salvando…', carregando: '⏳ carregando…', erro: '⚠️ sem conexão: tentando de novo', local: '⚠️ só neste navegador' }[estado] || estado;
    const quem = user ? nomeUsuario(user.email) + (eu && window.Cargos ? ' (' + Cargos.nome(eu.papel) + ')' : '') : '';
    return `${txt}<br><span title="${App.esc(erro)}">${App.esc(quem)}</span> · <a href="#" id="sb-sair">sair</a>`;
  }

  /* ---------- login ---------- */
  /* "natan" vira "natan@proctype.app" (o Supabase exige e-mail; esse não precisa existir) */
  const DOMINIO = 'proctype.app';
  const paraEmail = u => { u = String(u || '').trim().toLowerCase(); return u.includes('@') ? u : u + '@' + DOMINIO; };
  const nomeUsuario = e => String(e || '').replace('@' + DOMINIO, '');
  function telaLogin(msg) {
    return new Promise(resolve => {
      const d = document.createElement('div'); d.className = 'login-bg';
      d.innerHTML = `<form class="login-box" autocomplete="on">
        <div class="brand"><div class="brand-mark">&lt;/&gt;</div><div><b>PROC<span>TYPE</span></b><small>SISTEMA DE GESTÃO</small></div></div>
        <p>Entre com o seu usuário de sócio.</p>
        <div class="field"><label>Usuário</label><input name="email" type="text" autocomplete="username" autocapitalize="none" spellcheck="false" required></div>
        <div class="field"><label>Senha</label><input name="senha" type="password" autocomplete="current-password" required></div>
        <div class="field login-novo" hidden><label>Repita a senha</label><input name="senha2" type="password" autocomplete="new-password"></div>
        <div class="login-msg">${App.esc(msg || '')}</div>
        <button class="btn pri" type="submit">Entrar</button>
        <a href="#" class="login-troca">Primeiro acesso: criar minha senha</a></form>`;
      document.body.appendChild(d);
      const f = d.querySelector('form'), out = f.querySelector('.login-msg'), b = f.querySelector('button');
      const troca = f.querySelector('.login-troca'), novoBox = f.querySelector('.login-novo');
      let novo = false;
      troca.onclick = e => {
        e.preventDefault(); novo = !novo; novoBox.hidden = !novo; out.textContent = '';
        f.elements.senha.autocomplete = novo ? 'new-password' : 'current-password';
        b.textContent = novo ? 'Criar senha e entrar' : 'Entrar';
        troca.textContent = novo ? 'Já tenho senha: entrar' : 'Primeiro acesso: criar minha senha';
      };
      f.onsubmit = async e => {
        e.preventDefault();
        const email = paraEmail(f.elements.email.value), senha = f.elements.senha.value;
        if (novo) {
          if (senha.length < 8) { out.textContent = 'Use uma senha com pelo menos 8 caracteres.'; return; }
          if (senha !== f.elements.senha2.value) { out.textContent = 'As duas senhas não são iguais.'; return; }
        }
        b.disabled = true; out.textContent = novo ? 'Criando…' : 'Entrando…';
        const { data, error } = novo ? await sb.auth.signUp({ email, password: senha }) : await sb.auth.signInWithPassword({ email, password: senha });
        b.disabled = false;
        if (error) {
          const m = error.message || '';
          out.textContent = novo
            ? (/registered|exists/i.test(m) ? 'Este usuário já tem senha. Use "Já tenho senha: entrar".' : /sócio|socio|membro|Database error/i.test(m) ? 'Este usuário não está na lista de sócios.' : 'Não deu para criar: ' + m)
            : (/confirm/i.test(m) ? 'Usuário ainda não confirmado no Supabase.' : 'Usuário ou senha incorretos.');
          return;
        }
        if (!data.session) { out.textContent = 'Senha criada, mas o Supabase pede confirmação por e-mail. Desligue "Confirm email" no Supabase.'; return; }
        d.remove(); resolve(data.user);
      };
      f.elements.email.focus();
    });
  }
  /* a linha da pessoa na equipe (com o cargo), ou null se não estiver na equipe */
  let eu = null;
  async function carregarMembro() {
    const { data, error } = await sb.from('membros').select('email,nome,papel').eq('email', (user.email || '').toLowerCase()).limit(1);
    if (error) throw error;
    eu = data && data[0] || null;
    if (eu && window.Cargos) Cargos.papel = eu.papel;
    return eu;
  }
  /* tela Equipe (só CEO; o banco também confere) */
  const equipe = {
    listar: async () => { const { data, error } = await sb.from('membros').select('email,nome,papel,criado_em').order('criado_em'); if (error) throw error; return data; },
    salvar: async (usuario, nome, papel) => { const { error } = await sb.from('membros').upsert({ email: paraEmail(usuario), nome, papel }, { onConflict: 'email' }); if (error) throw error; },
    remover: async email => { const { error } = await sb.from('membros').delete().eq('email', email); if (error) throw error; },
    usuario: e => nomeUsuario(e)
  };

  /* ---------- carregar ---------- */
  async function baixarTudo() {
    const out = [], N = 1000;
    for (let de = 0; ; de += N) {
      const { data, error } = await sb.from(T).select('colecao,chave,ordem,dados').order('colecao').order('chave').range(de, de + N - 1);
      if (error) throw error;
      out.push(...data); if (data.length < N) break;
    }
    return out;
  }
  /* devolve { db, subir } ou undefined (sem conexão: o sistema usa a cópia deste navegador) */
  async function iniciar() {
    if (!window.supabase) { marcar('erro', 'a biblioteca do Supabase não carregou'); return undefined; }
    sb = window.supabase.createClient(cfg.url, cfg.key, { auth: { persistSession: true, autoRefreshToken: true } });
    const { data: { session } } = await sb.auth.getSession();
    user = session ? session.user : await telaLogin();
    marcar('carregando');
    try {
      // logo depois de criar a senha o Supabase às vezes recusa a 1ª leitura: tenta de novo antes de desistir
      const tentar = async fn => { for (let i = 0; ; i++) { try { return await fn(); } catch (e) { if (i >= 3) throw e; await new Promise(r => setTimeout(r, 1500 * (i + 1))); } } };
      while (!(await tentar(carregarMembro))) {
        await sb.auth.signOut(); localStorage.removeItem(App.KEY);
        user = await telaLogin('Este usuário não está na equipe. Peça para um CEO cadastrar você na tela Equipe.');
      }
      const rows = await tentar(baixarTudo);
      snap.clear(); rows.forEach(r => snap.set(kk(r.colecao, r.chave), sig(r)));
      ouvir(); marcar('ok', '');
      agendaComecar(); // Fase 6: Agenda no banco (espera App.db existir)
      if (!rows.length) { // banco vazio: começa com o que houver neste navegador (ou o padrão)
        let local = null; try { local = JSON.parse(localStorage.getItem(App.KEY)); } catch (e) { }
        return { db: local, subir: true };
      }
      return { db: montar(rows), subir: false };
    } catch (e) {
      marcar('erro', e.message || String(e)); console.error('[sync]', e);
      reconectarDepois();
      return undefined;
    }
  }
  /* sem conexão na abertura: continua tentando. Quando o banco responder, junta os dois lados:
     o que está no banco e não aqui entra na tela; o que foi mudado aqui é enviado (nada é apagado). */
  function reconectarDepois() {
    setTimeout(async () => {
      try {
        if (!(await carregarMembro())) return;
        const rows = await baixarTudo();
        snap.clear(); rows.forEach(r => snap.set(kk(r.colecao, r.chave), sig(r)));
        const local = linhas(App.db);
        rows.forEach(r => { if (!local.has(kk(r.colecao, r.chave))) aplicar(r, false); });
        ouvir(); marcar('ok', ''); App.refresh(); App.toast('Conectado ao banco ✓');
        agendaComecar(); // Fase 6: Agenda no banco
        agendar();
      } catch (e) { marcar('erro', e.message || String(e)); reconectarDepois(); }
    }, 10000);
  }

  /* ---------- salvar (só o que mudou) ---------- */
  function agendar() {
    if (!ativo || !sb || !user) return;
    clearTimeout(timer); marcar('salvando'); timer = setTimeout(enviar, 700);
  }
  async function enviar() {
    timer = null;
    if (enviando) { deNovo = true; return; }
    enviando = true; deNovo = false;
    try {
      const cur = linhas(App.db), up = [], del = {}, bloqueadas = new Set();
      const pode = c => !window.Cargos || Cargos.pode(c, true) || (bloqueadas.add(c), false);
      for (const [k, r] of cur) if (snap.get(k) !== sig(r) && pode(r.colecao)) up.push(r);
      for (const k of snap.keys()) if (!cur.has(k)) { const [c, ch] = k.split(SEP); if (pode(c)) (del[c] = del[c] || []).push(ch); }
      bloqueadas.forEach(c => { if (!avisadas.has(c)) { avisadas.add(c); App.toast('Seu cargo não altera "' + c + '": essa parte não foi salva'); } });
      for (let i = 0; i < up.length; i += 300) {
        const lote = up.slice(i, i + 300);
        const { error } = await sb.from(T).upsert(lote.map(r => ({ colecao: r.colecao, chave: r.chave, ordem: r.ordem, dados: r.dados })), { onConflict: 'colecao,chave' });
        if (error) throw error;
        lote.forEach(r => snap.set(kk(r.colecao, r.chave), sig(r)));
      }
      for (const c in del) for (let i = 0; i < del[c].length; i += 200) {
        const parte = del[c].slice(i, i + 200);
        const { error } = await sb.from(T).delete().eq('colecao', c).in('chave', parte);
        if (error) throw error;
        parte.forEach(ch => snap.delete(kk(c, ch)));
      }
      marcar('ok', '');
    } catch (e) {
      console.error('[sync]', e); marcar('erro', e.message || String(e));
      clearTimeout(timer); timer = setTimeout(enviar, 8000);
    } finally {
      enviando = false;
      if (deNovo) enviar();
    }
  }

  /* ---------- tempo real: mudanças do outro sócio ---------- */
  function acharIdx(arr, col, ch) { for (const r of linhas({ [col]: arr }).values()) if (r.chave === ch) return r.ordem; return -1; }
  function aplicar(r, apagar) {
    const db = App.db; if (!db) return;
    if (r.chave === '_') { if (!apagar) db[r.colecao] = r.dados; return; }
    const arr = Array.isArray(db[r.colecao]) ? db[r.colecao] : (db[r.colecao] = []);
    const i = acharIdx(arr, r.colecao, r.chave);
    if (apagar) { if (i >= 0) arr.splice(i, 1); return; }
    if (i >= 0) arr[i] = r.dados; else arr.splice(Math.min(r.ordem || 0, arr.length), 0, r.dados);
  }
  function ouvir() {
    sb.channel('registros-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: T }, p => {
        const apagar = p.eventType === 'DELETE', r = apagar ? p.old : p.new;
        if (!r || !r.colecao) return;
        const k = kk(r.colecao, r.chave);
        if (apagar) { if (!snap.has(k)) return; snap.delete(k); }
        else { const s = sig(r); if (snap.get(k) === s) return; snap.set(k, s); }
        aplicar(r, apagar);
        try { localStorage.setItem(App.KEY, JSON.stringify(App.db)); } catch (e) { }
        redesenhar();
      })
      .subscribe();
  }

  /* ---------- Agenda no banco (Fase 6: sincronização com o Google Calendar) ----------
     Os compromissos da Agenda passam a viver também na tabela
     `agenda_eventos` (supabase/fase6-agenda-sync.sql), para todo mundo
     ver o mesmo — é por ela que a ponte do Muse
     (scripts/ponte-agenda-google.mjs) leva os eventos para o Google
     Calendar e traz os de lá.
     Sem a tabela (Fase 6 ainda não rodada no Supabase) ou sem
     conexão, nada muda: a Agenda continua só neste navegador, como
     antes. Todo erro aqui só vai para o console, nunca trava a tela. */
  const AGENDA_T = 'agenda_eventos', FUSO_AG = 'America/Sao_Paulo';
  let agendaOuvindo = false, agendaUltimaCarga = 0;

  /* timestamptz -> { data: 'AAAA-MM-DD', hora: 'HH:MM' } no fuso da PROCTYPE */
  function agPartes(iso) {
    const d = new Date(iso); if (isNaN(d)) return { data: '', hora: '' };
    const p = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO_AG, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d);
    const g = k => (p.find(x => x.type === k) || {}).value || '';
    const h = g('hour') === '24' ? '00' : g('hour');
    return { data: g('year') + '-' + g('month') + '-' + g('day'), hora: h + ':' + g('minute') };
  }
  /* { data, hora } -> ISO com o fuso da PROCTYPE. A hora escrita é a
     hora de São Paulo; o fuso é fixo (-03:00) porque o Brasil não tem
     horário de verão desde 2019. */
  function agIso(data, hora) { return (data || '') + 'T' + (hora || '09:00').slice(0, 5) + ':00-03:00'; }
  function agFim(inicioIso) { return new Date(new Date(inicioIso).getTime() + 3600e3).toISOString(); }
  function agExtrairEmails(txt) { return [...new Set([...String(txt || '').matchAll(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g)].map(m => m[0].toLowerCase()))]; }

  function agLinhaParaEvento(r) {
    const ini = agPartes(r.inicio);
    return {
      id: r.local_id || ('g:' + r.id),
      data: ini.data, hora: ini.hora, _fim: r.fim || '',
      titulo: r.titulo, tipo: r.tipo || 'reuniao', clienteId: '',
      obs: r.descricao || '', feito: !!r.feito,
      google_event_id: r.google_event_id || '', origem: r.origem || 'google'
    };
  }

  /* Banco -> este navegador: junta os eventos da tabela com os locais.
     Deduplica por google_event_id (ou por local_id); evento cancelado
     no banco some daqui. Devolve false quando a tabela não existe. */
  async function agendaCarregar() {
    if (!ativo || !sb || !user || !window.App || !App.db) return false;
    const agora = Date.now(); if (agora - agendaUltimaCarga < 5000) return true;
    agendaUltimaCarga = agora;
    let rows;
    try {
      const r = await sb.from(AGENDA_T).select('*').order('inicio');
      if (r.error) throw r.error;
      rows = r.data || [];
    } catch (e) { console.warn('[sync agenda] tabela indisponível:', e.message || e); return false; }
    const local = App.db.eventos || (App.db.eventos = []);
    let mudou = false;
    const porGoogle = new Map(), porLocal = new Map();
    local.forEach(e => { if (e.google_event_id) porGoogle.set(e.google_event_id, e); if (e.id) porLocal.set(e.id, e); });
    rows.forEach(r => {
      const alvo = (r.google_event_id && porGoogle.get(r.google_event_id)) || porLocal.get(r.local_id);
      if (r.cancelado) { if (alvo) { local.splice(local.indexOf(alvo), 1); mudou = true; } return; }
      const ev = agLinhaParaEvento(r);
      if (alvo) {
        if (canon([alvo.titulo, alvo.data, alvo.hora, alvo.obs, alvo.feito]) !== canon([ev.titulo, ev.data, ev.hora, ev.obs, ev.feito])) { Object.assign(alvo, ev); mudou = true; }
        if (!alvo.google_event_id && ev.google_event_id) { alvo.google_event_id = ev.google_event_id; mudou = true; }
      } else { local.push(ev); mudou = true; }
    });
    if (mudou) { try { localStorage.setItem(App.KEY, JSON.stringify(App.db)); } catch (e) {} }
    return true;
  }

  /* Este navegador -> banco: grava (ou atualiza) o compromisso na
     tabela. Sem conexão ou sem a tabela, devolve false e a Agenda
     continua só local — nada se perde. */
  async function agendaSalvar(e) {
    if (!ativo || !sb || !user || !e || !e.id) return false;
    try {
      const inicio = agIso(e.data, e.hora);
      const linha = {
        local_id: e.id, google_event_id: e.google_event_id || null,
        titulo: String(e.titulo || 'Compromisso').slice(0, 160), tipo: e.tipo || 'reuniao',
        inicio, fim: e._fim || agFim(inicio), descricao: e.obs || '',
        participantes: (String(e.obs || '').split('\n').find(l => /^participantes:/i.test(l.trim())) || '').slice(0, 500),
        convidados: agExtrairEmails(e.obs),
        feito: !!e.feito, cancelado: false,
        atualizado_por: (user.email || '').toLowerCase()
      };
      if (e.google_event_id) {
        const { data, error } = await sb.from(AGENDA_T).update(linha).eq('google_event_id', e.google_event_id).select('id');
        if (error) throw error;
        if (!data || !data.length) {
          const r2 = await sb.from(AGENDA_T).insert({ ...linha, origem: 'sistema', criado_por: (user.email || '').toLowerCase() });
          if (r2.error) throw r2.error;
        }
      } else {
        const { error } = await sb.from(AGENDA_T).upsert({ ...linha, origem: 'sistema', criado_por: (user.email || '').toLowerCase() }, { onConflict: 'local_id' });
        if (error) throw error;
      }
      return true;
    } catch (err) { console.warn('[sync agenda] não salvou no banco:', err.message || err); return false; }
  }

  /* Apagar: com google_event_id, só marca cancelado (é o cancelado
     que diz à ponte para cancelar no Google); sem ele, apaga a linha. */
  async function agendaExcluir(e) {
    if (!ativo || !sb || !user || !e) return false;
    try {
      if (e.google_event_id) {
        const { error } = await sb.from(AGENDA_T).update({ cancelado: true, atualizado_por: (user.email || '').toLowerCase() }).eq('google_event_id', e.google_event_id);
        if (error) throw error;
      } else {
        const { error } = await sb.from(AGENDA_T).delete().eq('local_id', e.id);
        if (error) throw error;
      }
      return true;
    } catch (err) { console.warn('[sync agenda] não apagou no banco:', err.message || err); return false; }
  }

  function agendaOuvir() {
    if (agendaOuvindo || !sb) return; agendaOuvindo = true;
    sb.channel('agenda-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: '*', schema: 'public', table: AGENDA_T }, p => {
        if (p.eventType === 'DELETE') {
          const r = p.old; if (!r || !window.App || !App.db) return;
          const l = App.db.eventos || [], i = l.findIndex(e => (r.local_id && e.id === r.local_id) || (r.google_event_id && e.google_event_id === r.google_event_id));
          if (i >= 0) { l.splice(i, 1); try { localStorage.setItem(App.KEY, JSON.stringify(App.db)); } catch (e) {} redesenhar(); }
          return;
        }
        agendaCarregar().then(ok => { if (ok) redesenhar(); });
      })
      .subscribe();
  }
  /* App.db só existe depois de App.load() (ver App.start, js/core.js):
     espera um pouco e só então carrega a Agenda e liga o tempo real. */
  function agendaComecar() {
    if (!ativo || !sb || !user) return;
    (function esperar() {
      if (window.App && App.db) { agendaCarregar().then(() => agendaOuvir()); return; }
      setTimeout(esperar, 500);
    })();
  }

  /* redesenha a tela, mas nunca no meio de uma edição (janela aberta ou campo em uso) */
  function redesenhar() {
    clearTimeout(redesenho);
    redesenho = setTimeout(function tentar() {
      const editando = document.querySelector('#modal-root .modal-bg') || (document.activeElement && document.activeElement.closest && document.activeElement.closest('#view') && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName));
      if (editando) { redesenho = setTimeout(tentar, 1500); return; }
      App.refresh();
    }, 300);
  }

  async function sair() {
    if (timer || enviando) { await enviar(); }
    if (sb) await sb.auth.signOut();
    localStorage.removeItem(App.KEY);
    location.reload();
  }
  document.addEventListener('click', e => { if (e.target && e.target.id === 'sb-sair') { e.preventDefault(); sair(); } });
  window.addEventListener('beforeunload', e => { if (ativo && (timer || enviando)) { e.preventDefault(); e.returnValue = ''; } });

  return { ativo, iniciar, agendar, rodape, sair, equipe, agenda: { carregar: agendaCarregar, salvar: agendaSalvar, excluir: agendaExcluir }, get estado() { return estado; }, get eu() { return eu; }, get sb() { return sb; }, get user() { return user; } };
})();
