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

  return { ativo, iniciar, agendar, rodape, sair, equipe, get estado() { return estado; }, get eu() { return eu; }, get sb() { return sb; }, get user() { return user; } };
})();
