/* Conteúdo (Fase 9): calendário editorial + métricas do Instagram (@proctypebr).
   As peças vivem na coleção "conteudo" da tabela genérica "registros" — A MESMA
   coleção que o Painel da equipe já lê para mostrar "a peça de amanhã"
   (js/painel-equipe.js): não há segunda fonte de dados. Cada peça tem os campos
   que o Painel usa (titulo, formato, data, hora, status, proposito) mais:
   responsavel (Lopez/Caju), postId (P03–P15, arte na pasta Posts do Drive),
   linkArte, aprovadoPor/aprovadoEm e origem (de onde a peça veio).
   As métricas vivem na coleção nova "metricas_instagram" (também em "registros";
   ver supabase/fase9-conteudo.sql para as permissões por cargo).
   Fluxo real (06/12/2026): o Lopez produz a arte e deixa na pasta "Posts" do
   Drive; o Caju agenda; a decisão final de quais posts vão é do Yerardo na
   reunião de criativo, todo dia às 9h30 no BATE PAPO. Nada é publicado sem o
   "aprovado" — a tela mostra "Aguardando decisão" até alguém registrar quem
   aprovou. LIMITES HONESTOS: o sistema estático não lê o Instagram nem o Drive
   ao vivo. As métricas são lançadas à mão (pelo Caju, que tem o acesso ao
   Instagram, ou por quem preencher); os links da pasta Posts abrem o Drive,
   mas o conteúdo novo está lá, não aqui. Ver docs/conteudo.md. */
(function () {
  const A = App;
  const POSTS_URL = 'https://drive.google.com/drive/folders/1K6infJkTdui3Ipk4WXQ-6y0ZqlueMi7J';
  const DOC = id => 'https://docs.google.com/document/d/' + id + '/edit';
  const FORMATOS = [['post', 'Post feed'], ['carrossel', 'Carrossel'], ['reels', 'Reels'], ['story', 'Story'], ['video3d', 'Vídeo 3D']];
  const STATUS = [['ideia', 'Ideia', ''], ['arte_pronta', 'Arte pronta', 'warn'], ['agendado', 'Agendado', 'ok'], ['publicado', 'Publicado', 'pur']];
  const RESPONSAVEIS = [['Lopez', 'Lopez (criativo — produz a arte)'], ['Caju', 'Caju (agenda e publica)']];
  const APROVADORES = [['', '— aguardando decisão —'], ['Yerardo', 'Yerardo'], ['Natan', 'Natan']];
  const SEED_FLAG = '2026-12-06';

  const lista = () => A.db.conteudo || (A.db.conteudo = []);
  const metricas = () => A.db.metricas_instagram || (A.db.metricas_instagram = []);
  const podeConteudo = () => !window.Cargos || Cargos.pode('conteudo', true);
  const podeMetricas = () => !window.Cargos || Cargos.pode('metricas_instagram', true);
  const eu = () => ((window.Sync && Sync.eu && Sync.eu.email) || '').replace('@proctype.app', '') || 'este navegador';
  const agora = () => new Date().toISOString().slice(0, 16).replace('T', ' ');
  const fmt = f => (FORMATOS.find(x => x[0] === f) || [f, f])[1];
  const stPill = s => { const it = STATUS.find(x => x[0] === s) || [s, s, 'pur']; return `<span class="pill ${it[2]}">${A.esc(it[1])}</span>`; };

  /* ---------- semente: o calendário de 30 dias do cérebro ----------
     Fonte: "Calendário Editorial 30 dias" (vault, modificado 01/12/2026) —
     ritmo seg/qua/sex no feed (+ sábado opcional) e stories todo dia, 4 semanas
     temáticas (1 Apresentação, 2 Educação, 3 Prova e IA, 4 Oferta), especial de
     Natal ("Vídeo de Natal 3D da sua loja — R$ 120", até 20/12) e janeiro
     ("Comece o ano com site novo"). Janela: 07/12/2026 (seg) a 05/01/2027 (ter).
     postId: quando um post P03–P15 da pasta Posts casa com o tema da peça, a
     peça aponta para ele (sugestão de arte — quem confirma é a reunião de
     criativo das 9h30). Os P03–P15 sem encaixe no calendário entram como
     "banco de artes" (status arte pronta, sem data). Títulos dos P03–P15
     conferidos na pasta Posts do Drive em 06/12/2026. */
  const FEED = [
    ['2026-12-07', 'carrossel', 'Prazer, PROCTYPE', 'P09', 'Semana 1 — Apresentação (Ideias de Carrossel #9)'],
    ['2026-12-09', 'reels', 'Foto → vídeo 3D', 'P07', 'Semana 1 — Apresentação'],
    ['2026-12-11', 'reels', 'Rolagem do site da PROCTYPE', '', 'Semana 1 — Apresentação'],
    ['2026-12-12', 'post', 'Parceiros Fundadores', '', 'Semana 1 — Apresentação (sábado opcional)'],
    ['2026-12-14', 'carrossel', '5 sinais de que precisa de site', 'P10', 'Semana 2 — Educação'],
    ['2026-12-14', 'video3d', 'Vídeo de Natal 3D da sua loja — R$ 120', '', 'Oferta de Natal — válida até 20/12 (inserir na semana 1–2)'],
    ['2026-12-16', 'reels', 'Site de barbearia conceito em 60 s', '', 'Semana 2 — Educação'],
    ['2026-12-18', 'carrossel', 'Domínio, hospedagem e site', '', 'Semana 2 — Educação'],
    ['2026-12-19', 'reels', 'Logo animado 3D', '', 'Semana 2 — Educação (sábado opcional)'],
    ['2026-12-21', 'carrossel', 'Do briefing ao ar em 5 dias', 'P12', 'Semana 3 — Prova e IA'],
    ['2026-12-23', 'carrossel', 'Foto de celular → vídeo 3D', '', 'Semana 3 — Prova e IA'],
    ['2026-12-25', 'post', 'Depoimento do 1º parceiro', '', 'Semana 3 — Prova e IA'],
    ['2026-12-26', 'reels', 'Pare de mandar cardápio em PDF', 'P11', 'Semana 3 — Prova e IA (sábado opcional)'],
    ['2026-12-28', 'carrossel', 'Quanto custa um site?', '', 'Semana 4 — Oferta'],
    ['2026-12-30', 'reels', 'Antes x Depois', '', 'Semana 4 — Oferta'],
    ['2027-01-01', 'post', 'Pacote Presença Pro / site sem entrada', '', 'Semana 4 — Oferta'],
    ['2027-01-02', 'reels', 'Um dia na PROCTYPE', '', 'Semana 4 — Oferta (sábado opcional)'],
    ['2027-01-04', 'post', 'Comece o ano com site novo', '', 'Janeiro: começo de ano com site novo']
  ];
  const STORIES = [
    ['2026-12-07', 'Bastidores do lançamento + enquete "tem site?"'], ['2026-12-08', 'Caixinha de perguntas'],
    ['2026-12-09', 'Making of do vídeo'], ['2026-12-10', 'Quiz domínio'],
    ['2026-12-11', '"Estamos escolhendo 3 parceiros fundadores"'], ['2026-12-12', 'Repost + link WhatsApp'],
    ['2026-12-13', 'Descanso / 1 story leve'], ['2026-12-14', 'Sequência Diagnóstico'],
    ['2026-12-15', 'Bastidores de projeto-demo'], ['2026-12-16', 'Enquete "isso ou aquilo" (layouts)'],
    ['2026-12-17', 'Responder caixinha'], ['2026-12-18', 'Sequência de venda (one-page)'],
    ['2026-12-19', '"Quer o seu? Comenta EU QUERO"'], ['2026-12-20', 'Vídeo de Natal 3D — último dia da oferta (R$ 120)'],
    ['2026-12-21', 'Bastidores'], ['2026-12-22', 'Print de cliente/parceiro (com autorização)'],
    ['2026-12-23', 'Votação próximo vídeo'], ['2026-12-24', 'Dica relâmpago Google Meu Negócio'],
    ['2026-12-25', 'Sequência de venda (vídeos)'], ['2026-12-26', 'Link cardápio demo'],
    ['2026-12-27', 'Story leve do dia'], ['2026-12-28', 'Enquete "Qual pacote faz sentido pra você?"'],
    ['2026-12-29', 'Bastidores de entrega'], ['2026-12-30', 'Contagem regressiva de oferta'],
    ['2026-12-31', 'Caixinha "dúvidas sobre preço"'], ['2027-01-01', 'Sequência de venda completa'],
    ['2027-01-02', 'Agradecimento do mês + resultados'], ['2027-01-03', 'Story leve do dia'],
    ['2027-01-04', 'Bastidores: planejamento de janeiro'], ['2027-01-05', 'Story leve do dia']
  ];
  const BANCO_ARTES = [
    ['P03', 'Venda pelo WhatsApp, sem taxa', '1wDt-3UZNQ7blExGyRMIIYGXDxgJhkaSM'],
    ['P04', 'Agenda cheia, sem ligação', '1PKHczdBIiqmnQ1NON_PKwifcRFUv84y8'],
    ['P05', 'Sistemas sob medida', '1dYaQxnJH2h1z9YKLn3kiHDInKpAf3XO8'],
    ['P06', 'Seu site sempre em dia', '1WuqBKLsKbGOvtcPP-TKz_d7PY51fvu6G'],
    ['P08', 'Simples, do início ao fim', '1wzUoz8uPQ732hAGynBi0qzie5SX7CFod'],
    ['P13', 'Pesquise o nome do seu negócio', '15bVk3K0evtYRSIDO-hVQYqkJMKDsZ2KK'],
    ['P14', 'O teste do celular em 4 perguntas', '1oDKhqshVKaTDwO1UEZoBBEa_Ye7Xa2_Y'],
    ['P15', 'O site responde por você', '1og-cmGlhJLm_bXxVddmbl-q7j7u3dbyz']
  ];
  const POST_DOC = { P07: '1GwvWU7qmHXkqVdDryMfs_-Mr-C1tuq0Z', P09: '1NVwWUtRd6wcR_kGnq-rlhT0OZEK4aDBw', P10: '1Trc8YqZrJ4Kzbd94O-gk8Ub7v0y5PfX7', P11: '1yazKkovJcg77Y1pIslGS9vivgKkYGxBJ', P12: '1p11owgITeSYVSgU7KmbGnqKHroSSl5G_' };
  const ORIGEM_CAL = 'Calendário Editorial 30 dias (cérebro, 01/12/2026)';
  const ORIGEM_BANCO = 'Pasta Posts do Drive — arte pronta, sem data no calendário';

  function semear() {
    const pecas = [];
    FEED.forEach(([data, formato, titulo, postId, proposito]) => pecas.push({
      id: A.uid(), titulo, formato, data, hora: formato === 'story' ? '' : '19:00', status: 'ideia',
      responsavel: 'Lopez', postId, linkArte: postId && POST_DOC[postId] ? DOC(POST_DOC[postId]) : '',
      aprovadoPor: '', aprovadoEm: '', proposito, origem: ORIGEM_CAL, criadoEm: agora()
    }));
    STORIES.forEach(([data, titulo]) => {
      const semana = data < '2026-12-14' ? 'Semana 1 — Apresentação' : data < '2026-12-21' ? 'Semana 2 — Educação' : data < '2026-12-28' ? 'Semana 3 — Prova e IA' : data < '2027-01-04' ? 'Semana 4 — Oferta' : 'Janeiro';
      pecas.push({ id: A.uid(), titulo, formato: 'story', data, hora: '', status: 'ideia', responsavel: 'Lopez', postId: '', linkArte: '', aprovadoPor: '', aprovadoEm: '', proposito: semana + ' · stories todo dia', origem: ORIGEM_CAL, criadoEm: agora() });
    });
    BANCO_ARTES.forEach(([postId, titulo, docId]) => pecas.push({
      id: A.uid(), titulo: postId + ' — ' + titulo, formato: 'post', data: '', hora: '', status: 'arte_pronta',
      responsavel: 'Lopez', postId, linkArte: DOC(docId), aprovadoPor: '', aprovadoEm: '',
      proposito: 'Arte pronta na pasta Posts — aguardando encaixe no calendário', origem: ORIGEM_BANCO, criadoEm: agora()
    }));
    A.db.conteudo = pecas;
    if (!metricas().length) metricas().push({
      id: A.uid(), data: '2026-12-05', seguidores: 6, alcance: '', visualizacoes: '', interacoes: '',
      observacao: 'Baseline: 4 posts e 6 seguidores (auditoria do Instagram, 05/12/2026). Alcance, visualizações e interações ainda não medidos.',
      atualizadoPor: 'Caju (auditoria)', atualizadoEm: '2026-12-06 12:00'
    });
    A.db.config.sementeConteudo = SEED_FLAG;
    A.save();
    return pecas.length;
  }

  /* ---------- tela ---------- */
  let aba = 'cal', vista = 'semana', fStatus = '', fFormato = '';
  let semanaRef = null, mesRef = '', diaSel = '';
  const segundaDe = s => { const d = A.parse(s) || new Date(); const off = (d.getDay() + 6) % 7; d.setDate(d.getDate() - off); return A.ymd(d); };
  const filtradas = () => lista().filter(p => {
    if (fStatus && p.status !== fStatus) return false;
    if (fFormato && p.formato !== fFormato) return false;
    return true;
  }).sort((a, b) => (a.data || '9999').localeCompare(b.data || '9999') || String(a.hora || '').localeCompare(String(b.hora || '')));

  A.routes.conteudo = function (el, params) {
    let avisoSeed = '';
    if (!A.db.config.sementeConteudo) {
      if (podeConteudo()) { const n = semear(); avisoSeed = `<div class="alert ok">Calendário inicial carregado: ${n} peças do "Calendário Editorial 30 dias" do cérebro (07/12/2026 a 05/01/2027) + artes prontas P03–P15 da pasta Posts. Todas com status "ideia" — a decisão de quais vão é na reunião de criativo das 9h30.</div>`; }
      else avisoSeed = `<div class="alert warn">O calendário inicial de 30 dias ainda não foi carregado — peça a um CEO/gerente ou ao Caju para abrir esta tela (só quem pode gravar em "conteudo" semeia).</div>`;
    }
    if (!semanaRef) { // abre na semana da próxima peça (a semana atual costuma estar vazia no 1º uso)
      const prox = filtradas().filter(p => p.data && p.data >= A.today()).map(p => p.data).sort()[0];
      semanaRef = segundaDe(prox || A.today());
    }
    if (!mesRef) mesRef = A.today().slice(0, 7);
    if (!diaSel) diaSel = A.today();
    el.innerHTML = A.header('// marketing · calendário editorial e Instagram', 'Conteúdo',
      (podeConteudo() ? '<button class="btn pri" id="ct-nova">+ Nova peça</button>' : '') +
      `<a class="btn" href="${POSTS_URL}" target="_blank" rel="noopener">Pasta Posts no Drive ↗</a>`) +
      `<div class="alert info">Fluxo: arte com o <b>Lopez</b> (pasta Posts do Drive) · agendamento com o <b>Caju</b> · decisão final do <b>Yerardo na reunião de criativo, todo dia às 9h30 no BATE PAPO</b>. Nada é publicado sem o "aprovado" — peça sem aprovador aparece como <b>Aguardando decisão</b>.</div>` +
      avisoSeed +
      `<div class="tabs">
        <button data-aba="cal" class="${aba === 'cal' ? 'on' : ''}">Calendário editorial (${lista().length})</button>
        <button data-aba="met" class="${aba === 'met' ? 'on' : ''}">Métricas do Instagram</button>
      </div><div id="ct-box"></div>`;
    el.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => { aba = b.dataset.aba; A.refresh(); });
    const nova = el.querySelector('#ct-nova');
    if (nova) nova.onclick = () => editar(null);
    if (aba === 'met') desenharMetricas(el.querySelector('#ct-box'));
    else desenharCalendario(el.querySelector('#ct-box'));
  };

  /* ---------- calendário ---------- */
  function cardPeca(p) {
    const aprov = p.aprovadoPor ? `<span class="pill ok">Aprovado por ${A.esc(p.aprovadoPor)}</span>` : '<span class="pill warn">Aguardando decisão</span>';
    return `<div class="list-item ct-peca" data-abrir="${p.id}" role="button" tabindex="0">
      <div style="min-width:0"><div class="t">${A.esc(p.titulo || '(sem título)')}</div>
      <div class="s">${A.esc(fmt(p.formato))}${p.data ? ' · ' + A.fdate(p.data) : ' · sem data'}${p.hora ? ' · ' + A.esc(p.hora) : ''} · ${A.esc(p.responsavel || '—')}${p.postId ? ' · ' + A.esc(p.postId) : ''}</div>
      ${p.proposito ? `<div class="s">${A.esc(p.proposito)}</div>` : ''}</div>
      <span style="display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end">${stPill(p.status)}${aprov}</span></div>`;
  }
  function ligarCliques(box) {
    box.querySelectorAll('[data-abrir]').forEach(n => {
      n.onclick = () => abrir(lista().find(x => x.id === n.dataset.abrir));
      n.onkeydown = e => { if (e.key === 'Enter') n.onclick(); };
    });
  }

  function desenharCalendario(box) {
    box.innerHTML = `<div class="card filtros" style="margin-bottom:14px"><div class="filtros-g">
        <div class="field"><label for="ct-status">Status</label><select id="ct-status">${A.opts(STATUS, fStatus, 'Todos os status')}</select></div>
        <div class="field"><label for="ct-formato">Formato</label><select id="ct-formato">${A.opts(FORMATOS, fFormato, 'Todos os formatos')}</select></div>
        <div class="field"><label>Visão</label><div class="row">
          <button class="btn sm ${vista === 'semana' ? 'pri' : ''}" data-vista="semana">Semana</button>
          <button class="btn sm ${vista === 'mes' ? 'pri' : ''}" data-vista="mes">Mês</button>
          <button class="btn sm ${vista === 'lista' ? 'pri' : ''}" data-vista="lista">Lista</button></div></div>
      </div></div><div id="ct-cal"></div>`;
    box.querySelector('#ct-status').onchange = e => { fStatus = e.target.value; A.refresh(); };
    box.querySelector('#ct-formato').onchange = e => { fFormato = e.target.value; A.refresh(); };
    box.querySelectorAll('[data-vista]').forEach(b => b.onclick = () => { vista = b.dataset.vista; A.refresh(); });
    const cal = box.querySelector('#ct-cal');
    if (vista === 'semana') desenharSemana(cal);
    else if (vista === 'mes') desenharMes(cal);
    else desenharLista(cal);
  }

  function desenharSemana(cal) {
    const dias = Array.from({ length: 7 }, (_, i) => A.addDays(semanaRef, i));
    const ini = A.fdate(dias[0]), fim = A.fdate(dias[6]);
    cal.innerHTML = `<div class="row between" style="margin-bottom:10px"><b>${ini} — ${fim}</b>
      <span class="row"><button class="btn sm" id="ct-ant">‹ Anterior</button><button class="btn sm" id="ct-hoje">Esta semana</button><button class="btn sm" id="ct-prox">Próxima ›</button></span></div>
      <div class="ct-semana">${dias.map(d => {
        const pecas = filtradas().filter(p => p.data === d);
        const hoje = d === A.today();
        return `<div class="card ct-dia ${hoje ? 'ct-hoje' : ''}"><div class="ct-dia-h">${A.parse(d).toLocaleDateString('pt-BR', { weekday: 'short' })} ${A.fdateShort(d)}${hoje ? ' · hoje' : ''}</div>
          ${pecas.length ? pecas.map(cardPeca).join('') : '<div class="muted ct-vazio">Sem peças.</div>'}</div>`;
      }).join('')}</div>`;
    cal.querySelector('#ct-ant').onclick = () => { semanaRef = A.addDays(semanaRef, -7); A.refresh(); };
    cal.querySelector('#ct-prox').onclick = () => { semanaRef = A.addDays(semanaRef, 7); A.refresh(); };
    cal.querySelector('#ct-hoje').onclick = () => { semanaRef = segundaDe(A.today()); A.refresh(); };
    ligarCliques(cal);
  }

  function desenharMes(cal) {
    const [y, m] = mesRef.split('-').map(Number);
    const primeiro = new Date(y, m - 1, 1);
    const off = (primeiro.getDay() + 6) % 7;
    const diasNoMes = new Date(y, m, 0).getDate();
    const celulas = [];
    for (let i = 0; i < off; i++) celulas.push('');
    for (let d = 1; d <= diasNoMes; d++) celulas.push(y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'));
    while (celulas.length % 7) celulas.push('');
    const doDia = filtradas().filter(p => p.data === diaSel);
    cal.innerHTML = `<div class="row between" style="margin-bottom:10px"><b>${A.esc(A.monthName(mesRef))}</b>
      <span class="row"><button class="btn sm" id="ct-ant">‹ Anterior</button><button class="btn sm" id="ct-hoje">Este mês</button><button class="btn sm" id="ct-prox">Próximo ›</button></span></div>
      <div class="ct-mes"><div class="ct-mes-h">seg</div><div class="ct-mes-h">ter</div><div class="ct-mes-h">qua</div><div class="ct-mes-h">qui</div><div class="ct-mes-h">sex</div><div class="ct-mes-h">sáb</div><div class="ct-mes-h">dom</div>
      ${celulas.map(d => {
        if (!d) return '<div class="ct-cel vazia"></div>';
        const n = filtradas().filter(p => p.data === d).length;
        return `<button class="ct-cel ${d === diaSel ? 'on' : ''} ${d === A.today() ? 'hoje' : ''}" data-dia="${d}"><span class="ct-num">${Number(d.slice(8))}</span>${n ? `<span class="ct-n">${n} peça${n > 1 ? 's' : ''}</span>` : ''}</button>`;
      }).join('')}</div>
      <h3 style="margin:16px 0 8px">${A.fdate(diaSel)}</h3>
      <div id="ct-dia-lista">${doDia.length ? doDia.map(cardPeca).join('') : '<div class="empty">Sem peças neste dia.</div>'}</div>`;
    const mudaMes = dd => { const d = A.parse(mesRef + '-01'); d.setMonth(d.getMonth() + dd); mesRef = A.ymd(d).slice(0, 7); A.refresh(); };
    cal.querySelector('#ct-ant').onclick = () => mudaMes(-1);
    cal.querySelector('#ct-prox').onclick = () => mudaMes(1);
    cal.querySelector('#ct-hoje').onclick = () => { mesRef = A.today().slice(0, 7); diaSel = A.today(); A.refresh(); };
    cal.querySelectorAll('[data-dia]').forEach(b => b.onclick = () => { diaSel = b.dataset.dia; A.refresh(); });
    ligarCliques(cal);
  }

  function desenharLista(cal) {
    const comData = filtradas().filter(p => p.data);
    const semData = filtradas().filter(p => !p.data);
    const porDia = {};
    comData.forEach(p => (porDia[p.data] = porDia[p.data] || []).push(p));
    cal.innerHTML = Object.keys(porDia).sort().map(d =>
      `<h3 style="margin:16px 0 8px">${A.fdate(d)}</h3>` + porDia[d].map(cardPeca).join('')
    ).join('') +
      (semData.length ? `<h3 style="margin:16px 0 8px">Sem data — banco de artes prontas</h3><div class="muted" style="margin-bottom:8px">Artes prontas na pasta Posts, sem dia no calendário. Encaixe numa data (editar a peça) ou aguarde a decisão da reunião de criativo.</div>` + semData.map(cardPeca).join('') : '') +
      (!comData.length && !semData.length ? '<div class="empty">Nenhuma peça com esses filtros.</div>' : '');
    ligarCliques(cal);
  }

  /* ---------- ler / editar peça ---------- */
  function abrir(p) {
    if (!p) { A.toast('Peça não encontrada (ou já apagada).'); return; }
    A.modal({
      title: p.titulo || '(sem título)', wide: true,
      body: `<div class="row" style="margin-bottom:12px">${stPill(p.status)}<span class="pill">${A.esc(fmt(p.formato))}</span>
        <span class="muted" style="font-size:12px">${p.data ? A.fdate(p.data) + (p.hora ? ' · ' + A.esc(p.hora) : '') : 'sem data prevista'}</span></div>
        ${p.aprovadoPor ? `<p><b>Aprovado por ${A.esc(p.aprovadoPor)}</b>${p.aprovadoEm ? ' em ' + A.esc(p.aprovadoEm) : ''} — pode agendar/publicar.</p>` : '<p><b>Aguardando decisão</b> — a decisão é do Yerardo na reunião de criativo (todo dia, 9h30, no BATE PAPO). Não agende nem publique antes do "aprovado".</p>'}
        <p><b>Responsável:</b> ${A.esc(p.responsavel || '—')} · <b>Arte:</b> ${p.linkArte ? `<a href="${A.esc(p.linkArte)}" target="_blank" rel="noopener">${A.esc(p.postId || 'abrir a arte no Drive')} ↗</a>` : (p.postId ? A.esc(p.postId) + ' (link da arte não cadastrado)' : 'a produzir pelo Lopez — sem P correspondente na pasta Posts')}</p>
        ${p.proposito ? `<p><b>Propósito/tema:</b> ${A.esc(p.proposito)}</p>` : ''}
        ${p.origem ? `<p class="muted" style="font-size:12px">Origem: ${A.esc(p.origem)}</p>` : ''}`,
      left: podeConteudo() && p.id ? [{ label: 'Excluir', cls: 'danger', onClick: (m, close) => { close(); A.confirmBox(`Excluir a peça "${A.esc(p.titulo)}"? Não dá para desfazer.`, () => { const arr = lista(); const i = arr.findIndex(x => x.id === p.id); if (i >= 0) arr.splice(i, 1); A.save(); A.toast('Peça excluída'); A.refresh(); }); return false; } }] : [],
      buttons: podeConteudo()
        ? [{ label: 'Fechar' }, { label: 'Editar', cls: 'pri', onClick: (m, close) => { close(); editar(p); return false; } }]
        : [{ label: 'Fechar' }]
    });
  }

  function editar(p) {
    const novo = !p;
    p = p || { titulo: '', formato: 'post', data: A.today(), hora: '19:00', status: 'ideia', responsavel: 'Lopez', postId: '', linkArte: '', aprovadoPor: '', aprovadoEm: '', proposito: '', origem: '' };
    const body = `
      <div class="field"><label for="p-titulo">Título *</label><input id="p-titulo" name="titulo" required maxlength="160" value="${A.esc(p.titulo)}"></div>
      <div class="grid g2">
        <div class="field"><label for="p-formato">Formato</label><select id="p-formato" name="formato">${A.opts(FORMATOS, p.formato)}</select></div>
        <div class="field"><label for="p-status">Status</label><select id="p-status" name="status">${A.opts(STATUS, p.status)}</select></div>
        <div class="field"><label for="p-data">Data prevista (vazio = sem data, fica no banco de artes)</label><input id="p-data" name="data" type="date" value="${A.esc(p.data || '')}"></div>
        <div class="field"><label for="p-hora">Hora prevista</label><input id="p-hora" name="hora" type="time" value="${A.esc(p.hora || '')}"></div>
        <div class="field"><label for="p-resp">Responsável</label><select id="p-resp" name="responsavel">${A.opts(RESPONSAVEIS, p.responsavel)}</select></div>
        <div class="field"><label for="p-apr">Aprovado por (decisão da reunião de criativo 9h30)</label><select id="p-apr" name="aprovadoPor">${A.opts(APROVADORES, p.aprovadoPor)}</select></div>
        <div class="field"><label for="p-post">Post na pasta Posts (ex.: P07)</label><input id="p-post" name="postId" maxlength="10" value="${A.esc(p.postId || '')}" placeholder="P03 a P15, ou vazio"></div>
        <div class="field"><label for="p-link">Link da arte no Drive</label><input id="p-link" name="linkArte" type="url" maxlength="300" value="${A.esc(p.linkArte || '')}" placeholder="https://..."></div>
      </div>
      <div class="field"><label for="p-prop">Propósito / tema</label><input id="p-prop" name="proposito" maxlength="200" value="${A.esc(p.proposito || '')}" placeholder="ex.: Semana 2 — Educação"></div>
      <div class="field"><label for="p-origem">Origem (de onde veio esta peça)</label><input id="p-origem" name="origem" maxlength="200" value="${A.esc(p.origem || '')}" placeholder="ex.: Calendário Editorial 30 dias"></div>`;
    A.modal({
      title: novo ? 'Nova peça' : 'Editar peça', wide: true, body,
      buttons: [{ label: 'Cancelar' }, {
        label: novo ? 'Criar peça' : 'Salvar', cls: 'pri',
        onClick: (m, close) => {
          const f = A.formData(m);
          if (!f.titulo || f.titulo.length < 2) { A.toast('Escreva um título com pelo menos 2 letras.'); m.querySelector('#p-titulo').focus(); return false; }
          if (f.aprovadoPor && !p.aprovadoPor) p.aprovadoEm = A.today();
          if (!f.aprovadoPor) p.aprovadoEm = '';
          Object.assign(p, { titulo: f.titulo, formato: f.formato || 'post', data: f.data || '', hora: f.hora || '', status: f.status || 'ideia', responsavel: f.responsavel || 'Lopez', postId: f.postId || '', linkArte: f.linkArte || '', aprovadoPor: f.aprovadoPor || '', proposito: f.proposito || '', origem: f.origem || '' });
          if (novo) { p.id = A.uid(); p.criadoEm = agora(); lista().push(p); }
          A.save(); close(); A.toast(novo ? 'Peça criada ✓' : 'Peça salva ✓'); A.refresh(); return false;
        }
      }]
    });
  }

  /* ---------- métricas do Instagram ---------- */
  const numOuVazio = v => (v === '' || v == null ? '' : Number(v));
  const fmtNum = v => (v === '' || v == null ? '—' : Number(v).toLocaleString('pt-BR'));
  const ultimaMetrica = () => metricas().slice().sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')))[0] || null;

  function desenharMetricas(box) {
    const ult = ultimaMetrica();
    const hist = metricas().slice().sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')));
    box.innerHTML = `<div class="alert info">Leitura <b>manual</b>: o sistema estático <b>não lê a API do Instagram ao vivo</b>. Quem atualiza é o <b>Caju</b> (que tem o acesso ao Instagram) ou quem preencher aqui — registre uma leitura por semana (a rotina do Lopez é seg, 9h) e compare com a anterior.</div>` +
      (ult ? `<div class="card" style="margin-bottom:14px"><h3 style="margin-top:0">Última leitura — ${A.fdate(ult.data)}</h3>
        <div class="ct-kpis">
          <div><span class="val">${fmtNum(ult.seguidores)}</span><span class="lbl">seguidores</span></div>
          <div><span class="val">${fmtNum(ult.alcance)}</span><span class="lbl">alcance</span></div>
          <div><span class="val">${fmtNum(ult.visualizacoes)}</span><span class="lbl">visualizações</span></div>
          <div><span class="val">${fmtNum(ult.interacoes)}</span><span class="lbl">interações</span></div>
        </div>
        <p class="muted" style="margin:10px 0 0;font-size:12px">Última atualização: ${A.esc(ult.atualizadoEm || ult.data)} · por ${A.esc(ult.atualizadoPor || '—')}${ult.observacao ? ' · ' + A.esc(ult.observacao) : ''}</p></div>`
        : '<div class="empty">Nenhuma leitura registrada ainda.</div>') +
      (podeMetricas() ? `<div class="card" style="margin-bottom:14px"><h3 style="margin-top:0">Registrar leitura</h3>
        <div class="grid g2">
          <div class="field"><label for="m-data">Data da leitura *</label><input id="m-data" type="date" value="${A.today()}"></div>
          <div class="field"><label for="m-seg">Seguidores</label><input id="m-seg" type="number" min="0" inputmode="numeric" placeholder="ex.: 6"></div>
          <div class="field"><label for="m-alc">Alcance</label><input id="m-alc" type="number" min="0" inputmode="numeric" placeholder="contas alcançadas"></div>
          <div class="field"><label for="m-vis">Visualizações</label><input id="m-vis" type="number" min="0" inputmode="numeric" placeholder="visualizações"></div>
          <div class="field"><label for="m-int">Interações</label><input id="m-int" type="number" min="0" inputmode="numeric" placeholder="curtidas + comentários + salvamentos"></div>
          <div class="field"><label for="m-obs">Observação</label><input id="m-obs" maxlength="200" placeholder="ex.: semana da oferta de Natal"></div>
        </div>
        <button class="btn pri" id="m-salvar">Salvar leitura</button>
        <span class="hint">Os números são os do app do Instagram (Insights) na data informada. Deixe em branco o que não foi medido — em branco aparece como "—", nunca como zero inventado.</span></div>`
        : '<div class="alert warn">Seu cargo só lê as métricas — quem registra é o Caju, um CEO ou um gerente.</div>') +
      (hist.length ? `<h3>Histórico</h3>` + hist.map(mt => `<div class="list-item"><div><div class="t">${A.fdate(mt.data)} · ${fmtNum(mt.seguidores)} seguidores · alcance ${fmtNum(mt.alcance)} · ${fmtNum(mt.visualizacoes)} visualizações · ${fmtNum(mt.interacoes)} interações</div>
        <div class="s">atualizado em ${A.esc(mt.atualizadoEm || '—')} · por ${A.esc(mt.atualizadoPor || '—')}${mt.observacao ? ' · ' + A.esc(mt.observacao) : ''}</div></div>
        ${podeMetricas() ? `<button class="btn sm danger" data-del-met="${mt.id}">Excluir</button>` : ''}</div>`).join('') : '');
    const salvar = box.querySelector('#m-salvar');
    if (salvar) salvar.onclick = () => {
      const data = box.querySelector('#m-data').value;
      if (!data) { A.toast('Informe a data da leitura.'); return; }
      const val = id => box.querySelector(id).value.trim();
      const mt = { id: A.uid(), data, seguidores: numOuVazio(val('#m-seg')), alcance: numOuVazio(val('#m-alc')), visualizacoes: numOuVazio(val('#m-vis')), interacoes: numOuVazio(val('#m-int')), observacao: val('#m-obs'), atualizadoPor: eu(), atualizadoEm: agora() };
      const i = metricas().findIndex(x => x.data === data);
      if (i >= 0) metricas()[i] = Object.assign(metricas()[i], mt, { id: metricas()[i].id });
      else metricas().push(mt);
      A.save(); A.toast('Leitura salva ✓'); A.refresh();
    };
    box.querySelectorAll('[data-del-met]').forEach(b => b.onclick = () => {
      const mt = metricas().find(x => x.id === b.dataset.delMet);
      if (!mt) return;
      A.confirmBox(`Excluir a leitura de ${A.fdate(mt.data)}? Não dá para desfazer.`, () => {
        const arr = metricas(); const i = arr.findIndex(x => x.id === mt.id);
        if (i >= 0) arr.splice(i, 1);
        A.save(); A.toast('Leitura excluída'); A.refresh();
      });
    });
  }
})();
