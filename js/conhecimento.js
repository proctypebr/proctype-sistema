/* Conhecimento (Fase 8): base de conhecimento tipo Notion dentro do sistema.
   Notas/páginas com busca, pastas, tags, ligação com cliente/projeto e
   templates (briefing, reunião, cliente, projeto). Os dados vivem na
   coleção "docs" da tabela genérica "registros" (js/sync.js já sincroniza
   qualquer coleção de App.db — não há tabela nova; ver
   supabase/fase8-conhecimento.sql para as permissões por cargo).
   DECISÃO DOS CEOs (auditoria 06/12/2026, seção 5 item 6): o vault
   (Obsidian/Drive) continua sendo a FONTE DA VERDADE; o sistema é o
   espelho/consulta do dia a dia. Não há sincronização ao vivo com o
   Drive — a aba "Cérebro" é um índice com links para abrir cada nota
   no Drive. Nada do vault foi migrado. */
(function () {
  const A = App;
  const PASTAS = [['geral', 'Geral'], ['briefing', 'Briefings'], ['reuniao', 'Reuniões'], ['cliente', 'Clientes'], ['projeto', 'Projetos'], ['vendas', 'Vendas'], ['marketing', 'Marketing'], ['financeiro', 'Financeiro'], ['operacao', 'Operação']];
  const VAULT_URL = 'https://drive.google.com/drive/folders/12zMiKg_Ps9jhKfwLa4ctf2TWkyGa8P4T';
  /* Índice do cérebro: atalhos para as notas principais do vault. Os
     links abrem a nota no Drive (o sistema estático não lê o Drive ao
     vivo — se uma nota mudar no vault, o conteúdo novo está no link,
     não aqui; só o índice é mantido à mão). */
  const CEREBRO = [
    ['HOME', 'Cérebro', 'Início do vault: onde ler primeiro, áreas, atalhos do dia a dia e os 5 princípios PROCTYPE.', 'https://docs.google.com/document/d/1KW_PuuxLFL5Y_DSmCS38_uZ3MMayK01B/edit'],
    ['Mapa do Cérebro', 'Cérebro', 'O mapa completo de conexões entre as notas, o ciclo do negócio e todas as notas por área.', 'https://docs.google.com/document/d/1cxeu937JCY2JWmvRN-1ORil7nHH5tL_x/edit'],
    ['Roadmap 90 dias', 'Cérebro', 'O passo a passo do zero até os primeiros clientes (fundação, portfólio, primeiras vendas).', 'https://docs.google.com/document/d/1CoXBCrZDB7UQg1V5cPIeYhMDCAXRu4ml/edit'],
    ['Decisões Pendentes', 'Cérebro', 'O que os sócios precisam decidir juntos (nicho, divisão de lucro, horas, quem recebe, marca).', 'https://docs.google.com/document/d/1c15eA4LJ9Q0Fpc4VO7jtqZOkJgVSGnMI/edit'],
    ['Tabela de Preços', 'Preços', 'Valores avulsos, pacotes, planos e pagamento — a referência oficial de preços.', 'https://docs.google.com/document/d/19fiV3anoFpjigJrogqa5ugNXsXuBjxxS/edit'],
    ['Catálogo de Serviços', 'Serviços', 'Tudo o que a PROCTYPE oferece, com escopo: o que é, para quem, o que inclui e o que não inclui.', 'https://docs.google.com/document/d/15Dg5teUTWW_7OemINNYiL4PyqafL7lTk/edit']
  ];
  /* Templates: os campos vêm do cérebro (briefings, Template Cliente,
     Template Projeto e Template Reunião do Mapa do Cérebro). */
  const TEMPLATES = {
    briefing: {
      titulo: 'Briefing — ', pasta: 'briefing',
      corpo: '# Briefing\n\n**Cliente:** \n**Serviço:** site / loja / agendamento / sistema / vídeo 3D / manutenção\n**Data:** \n\n## Objetivo\nO que o cliente quer alcançar com este serviço?\n\n## Público-alvo\nQuem vai usar/ver? (idade, região, perfil)\n\n## Referências\nSites, perfis ou exemplos que o cliente gosta (com links):\n\n- \n\n## Conteúdo e materiais do cliente\nO que ele já tem (logo, fotos, textos, redes) e o que falta pedir:\n\n- \n\n## Prazo desejado\n\n## Observações\n\n---\n\nLembrar: contrato antes de código — nada começa sem escopo + 50% de entrada. Perguntas de qualificação no cérebro: [[Perguntas de Qualificação]].'
    },
    reuniao: {
      titulo: 'Reunião — ', pasta: 'reuniao',
      corpo: '# Reunião\n\n**Data:** \n**Participantes:** \n**Assunto:** \n\n## Pauta\n\n- \n\n## O que foi discutido\n\n## Decisões\n\n- \n\n## Próximos passos\n\n- [ ]  — responsável:  — até: \n\n---\n\nDecisão formal (a que vale no sistema) é registrada no BATE PAPO, num chat de REUNIÃO — aqui fica o registro da conversa.'
    },
    cliente: {
      titulo: 'Cliente — ', pasta: 'cliente',
      corpo: '# Cliente\n\n**Empresa:** \n**Contato:** \n**WhatsApp:** \n**Segmento (nicho):** \n**Origem:** Instagram / indicação / prospecção / formulário\n\n## Serviços de interesse\n\n- \n\n## O que já foi conversado\n\n## Próximo passo\n\n## Observações\n\n---\n\nNão passe preço antes de qualificar (ver Funil de Vendas no cérebro).'
    },
    projeto: {
      titulo: 'Projeto — ', pasta: 'projeto',
      corpo: '# Projeto\n\n**Cliente:** \n**Serviço:** \n**Início:** \n**Prazo de entrega:** \n**Valor e condição:** \n\n## Escopo\nO que entra e o que NÃO entra:\n\n- \n\n## Checklist\n\n- [ ] Briefing aprovado\n- [ ] Contrato + 50% de entrada\n- [ ] Produção\n- [ ] Revisão com o cliente\n- [ ] Entrega + termo de aceite\n- [ ] 50% final + recibo\n- [ ] Oferta de plano mensal\n\n## Links\nPrévia: \nProdução: \nPasta no Drive: \n\n## Observações\n\n---\n\nPrincípio 5: todo projeto termina com uma oferta de plano mensal.'
    }
  };
  const TPL_BOTOES = [['', 'Em branco'], ['briefing', 'Briefing'], ['reuniao', 'Reunião'], ['cliente', 'Cliente'], ['projeto', 'Projeto']];

  const lista = () => A.db.docs || (A.db.docs = []);
  const podeEscrever = () => !window.Cargos || Cargos.pode('docs', true);
  const agora = () => new Date().toISOString().slice(0, 16).replace('T', ' ');
  const eu = () => ((window.Sync && Sync.eu && Sync.eu.email) || '').toLowerCase();
  const pastaNome = p => (PASTAS.find(x => x[0] === p) || [p, p])[1];
  const tagsDe = s => String(s || '').split(',').map(t => t.trim()).filter(Boolean).slice(0, 10);

  /* ---------- markdown simples (só o que o sistema usa) ---------- */
  function md(src) {
    const inline = s => {
      s = A.esc(s);
      s = s.replace(/`([^`]+)`/g, (m, c) => '<code>' + c + '</code>');
      s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
      s = s.replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>');
      s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
      return s;
    };
    const linhas = String(src || '').split('\n');
    let html = '', listaAberta = null, paragrafo = [];
    const fechaLista = () => { if (listaAberta) { html += listaAberta === 'ul' ? '</ul>' : '</ol>'; listaAberta = null; } };
    const fechaParagrafo = () => { if (paragrafo.length) { html += '<p>' + paragrafo.map(inline).join('<br>') + '</p>'; paragrafo = []; } };
    linhas.forEach(l => {
      const t = l.trim();
      const mTit = /^(#{1,3})\s+(.*)$/.exec(t);
      const mUl = /^[-*]\s+(.*)$/.exec(t);
      const mOl = /^\d+[.)]\s+(.*)$/.exec(t);
      if (mTit) {
        fechaLista(); fechaParagrafo();
        const n = mTit[1].length;
        html += n === 1 ? '<h2>' + inline(mTit[2]) + '</h2>' : n === 2 ? '<h3>' + inline(mTit[2]) + '</h3>' : '<h4>' + inline(mTit[2]) + '</h4>';
      } else if (mUl || mOl) {
        fechaParagrafo();
        const tipo = mUl ? 'ul' : 'ol';
        if (listaAberta !== tipo) { fechaLista(); html += '<' + tipo + '>'; listaAberta = tipo; }
        html += '<li>' + inline((mUl || mOl)[1]) + '</li>';
      } else if (!t) { fechaLista(); fechaParagrafo(); }
      else if (/^---+$/.test(t)) { fechaLista(); fechaParagrafo(); html += '<hr>'; }
      else { fechaLista(); paragrafo.push(l); }
    });
    fechaLista(); fechaParagrafo();
    return html || '<p class="muted">Sem conteúdo.</p>';
  }

  /* ---------- tela ---------- */
  let aba = 'notas', fQ = '', fPasta = '', fArq = false;
  A.routes.conhecimento = function (el, params) {
    const total = lista().length;
    el.innerHTML = A.header('// operação · notas, templates e o cérebro', 'Conhecimento',
      (podeEscrever() ? '<button class="btn pri" id="doc-novo">+ Nova nota</button>' : '') +
      `<a class="btn" href="${VAULT_URL}" target="_blank" rel="noopener">Abrir o vault no Drive ↗</a>`) +
      `<div class="tabs">
        <button data-aba="notas" class="${aba === 'notas' ? 'on' : ''}">Notas (${total})</button>
        <button data-aba="cerebro" class="${aba === 'cerebro' ? 'on' : ''}">Cérebro (Obsidian/Drive)</button>
      </div><div id="doc-box"></div>`;
    el.querySelectorAll('[data-aba]').forEach(b => b.onclick = () => { aba = b.dataset.aba; A.refresh(); });
    const novo = el.querySelector('#doc-novo');
    if (novo) novo.onclick = () => editar(null);
    if (aba === 'cerebro') desenharCerebro(el.querySelector('#doc-box'));
    else desenharNotas(el.querySelector('#doc-box'));
  };

  function desenharNotas(box) {
    box.innerHTML = `<div class="card filtros" style="margin-bottom:14px"><div class="filtros-g">
        <div class="field"><label for="doc-q">Buscar</label><input id="doc-q" value="${A.esc(fQ)}" placeholder="título, conteúdo ou tag"></div>
        <div class="field"><label for="doc-pasta">Pasta</label><select id="doc-pasta">${A.opts(PASTAS, fPasta, 'Todas as pastas')}</select></div>
        <div class="field"><label>&nbsp;</label><label class="checks" style="padding:8px 0"><input type="checkbox" id="doc-arq" ${fArq ? 'checked' : ''}> Mostrar arquivadas</label></div>
      </div></div><div id="doc-lista"></div>`;
    const pintar = () => {
      const q = fQ.toLowerCase();
      const itens = lista().filter(d => {
        if (!fArq && d.arquivado) return false;
        if (fPasta && d.pasta !== fPasta) return false;
        if (q && !((d.titulo || '') + ' ' + (d.corpo || '') + ' ' + (d.tags || []).join(' ')).toLowerCase().includes(q)) return false;
        return true;
      }).sort((a, b) => String(b.atualizadoEm || '').localeCompare(String(a.atualizadoEm || '')));
      box.querySelector('#doc-lista').innerHTML = itens.length ? itens.map(d => `
        <div class="list-item doc-item" data-abrir="${d.id}" role="button" tabindex="0">
          <div style="min-width:0"><div class="t">${A.esc(d.titulo || '(sem título)')} ${d.arquivado ? '<span class="pill">arquivada</span>' : ''}</div>
          <div class="s">${A.esc(pastaNome(d.pasta))}${d.clienteId ? ' · ' + A.esc(A.clienteNome(d.clienteId)) : ''}${d.projetoId ? ' · ' + A.esc((A.db.projetos.find(p => p.id === d.projetoId) || {}).titulo || '') : ''} · atualizada em ${A.esc((d.atualizadoEm || '').slice(0, 10))}</div>
          ${(d.tags || []).length ? `<div style="margin-top:4px">${d.tags.map(t => `<span class="pill pur">${A.esc(t)}</span>`).join(' ')}</div>` : ''}</div>
          <span class="pill">${A.esc(pastaNome(d.pasta))}</span>
        </div>`).join('')
        : `<div class="empty">${lista().length ? 'Nada com esses filtros.' : 'Nenhuma nota ainda. Crie a primeira em "+ Nova nota" — ou comece de um template (briefing, reunião, cliente ou projeto).'}</div>`;
      box.querySelectorAll('[data-abrir]').forEach(n => {
        n.onclick = () => abrir(lista().find(x => x.id === n.dataset.abrir));
        n.onkeydown = e => { if (e.key === 'Enter') n.onclick(); };
      });
    };
    box.querySelector('#doc-q').addEventListener('input', e => { fQ = e.target.value; pintar(); });
    box.querySelector('#doc-pasta').onchange = e => { fPasta = e.target.value; pintar(); };
    box.querySelector('#doc-arq').onchange = e => { fArq = e.target.checked; pintar(); };
    pintar();
  }

  function desenharCerebro(box) {
    box.innerHTML = `<div class="alert info">O vault (Obsidian/Drive) continua sendo a <b>fonte da verdade</b> — decisão dos sócios (auditoria 06/12/2026). O sistema <b>não lê o Drive ao vivo</b>: esta aba é um índice com links para abrir cada nota no Drive. O que você cria em "Notas" vive no sistema; o que está no vault continua no vault.</div>` +
      CEREBRO.map(([nome, area, desc, link]) => `
        <div class="list-item"><div style="min-width:0"><div class="t">${A.esc(nome)}</div>
        <div class="s">${A.esc(area)} · ${A.esc(desc)}</div></div>
        <a class="btn sm" href="${link}" target="_blank" rel="noopener">Abrir no Drive ↗</a></div>`).join('') +
      `<div class="card" style="margin-top:14px"><h3>Vault completo</h3>
        <p class="muted" style="margin:0 0 10px">Todas as notas do cérebro estão na pasta "Obsidian - Proctype" (PROCTYPE / 00 - Cérebro), organizadas por área: Estratégia, Serviços, Preços, Vendas, Operação, Briefings, Documentos, Marketing, Identidade, Jurídico, Agentes de IA, Formulários, Clientes e Projetos.</p>
        <a class="btn" href="${VAULT_URL}" target="_blank" rel="noopener">Abrir a pasta do vault no Drive ↗</a></div>`;
  }

  /* ---------- ler ---------- */
  function abrir(d) {
    if (!d) { A.toast('Nota não encontrada (ou já apagada).'); return; }
    const proj = d.projetoId ? A.db.projetos.find(p => p.id === d.projetoId) : null;
    A.modal({
      title: d.titulo || '(sem título)', wide: true,
      body: `<div class="row" style="margin-bottom:12px">${A.pill(PASTAS, d.pasta)}${d.clienteId ? `<span class="pill">☺ ${A.esc(A.clienteNome(d.clienteId))}</span>` : ''}${proj ? `<span class="pill">⚙ ${A.esc(proj.titulo)}</span>` : ''}${(d.tags || []).map(t => `<span class="pill pur">${A.esc(t)}</span>`).join('')}
        <span class="muted" style="font-size:12px">atualizada em ${A.esc(d.atualizadoEm || '—')}</span></div>
        <div class="doc-corpo">${md(d.corpo)}</div>`,
      left: podeEscrever() ? [{ label: d.arquivado ? 'Desarquivar' : 'Arquivar', onClick: (m, close) => { d.arquivado = !d.arquivado; d.atualizadoEm = agora(); A.save(); close(); A.toast(d.arquivado ? 'Nota arquivada' : 'Nota desarquivada'); A.refresh(); return false; } }] : [],
      buttons: podeEscrever()
        ? [{ label: 'Fechar' }, { label: 'Editar', cls: 'pri', onClick: (m, close) => { close(); editar(d); return false; } }]
        : [{ label: 'Fechar' }]
    });
  }

  /* ---------- criar / editar ---------- */
  function editar(d) {
    const novo = !d;
    d = d || { titulo: '', corpo: '', pasta: 'geral', tags: [], clienteId: '', projetoId: '', arquivado: false };
    const projetos = (A.db.projetos || []).map(p => [p.id, p.titulo]);
    const aplicarTemplate = (m, chave) => {
      const t = TEMPLATES[chave]; if (!t) return;
      m.querySelector('[name="titulo"]').value = t.titulo;
      m.querySelector('[name="pasta"]').value = t.pasta;
      m.querySelector('[name="corpo"]').value = t.corpo;
    };
    const body = `
      <div class="field" style="margin-bottom:12px"><label>Começar de um template</label><div class="row">${TPL_BOTOES.map(([k, l]) => `<button type="button" class="btn sm" data-tpl="${k}">${l}</button>`).join('')}</div></div>
      <div class="field"><label for="d-titulo">Título *</label><input id="d-titulo" name="titulo" required maxlength="160" value="${A.esc(d.titulo)}"></div>
      <div class="grid g2">
        <div class="field"><label for="d-pasta">Pasta</label><select id="d-pasta" name="pasta">${A.opts(PASTAS, d.pasta)}</select></div>
        <div class="field"><label for="d-tags">Tags (separadas por vírgula)</label><input id="d-tags" name="tags" maxlength="200" value="${A.esc((d.tags || []).join(', '))}" placeholder="ex.: site, precos, reuniao"></div>
        <div class="field"><label for="d-cli">Cliente (opcional)</label><select id="d-cli" name="clienteId">${A.clienteOpts(d.clienteId || '')}</select></div>
        <div class="field"><label for="d-proj">Projeto (opcional)</label><select id="d-proj" name="projetoId">${A.opts(projetos, d.projetoId || '', '— sem projeto —')}</select></div>
      </div>
      <div class="field"><label for="d-corpo">Conteúdo</label><textarea id="d-corpo" name="corpo" rows="14" maxlength="20000">${A.esc(d.corpo || '')}</textarea>
      <span class="hint">Markdown simples: # título · ## seção · - lista · 1. lista numerada · **negrito** · *itálico* · \`código\` · [texto](https://link)</span></div>`;
    A.modal({
      title: novo ? 'Nova nota' : 'Editar nota', wide: true, body,
      left: !novo ? [{ label: 'Excluir', cls: 'danger', onClick: (m, close) => { close(); A.confirmBox(`Excluir a nota "${A.esc(d.titulo)}"? Não dá para desfazer.`, () => { const arr = lista(); const i = arr.findIndex(x => x.id === d.id); if (i >= 0) arr.splice(i, 1); A.save(); A.toast('Nota excluída'); A.refresh(); }); return false; } }] : [],
      buttons: [{ label: 'Cancelar' }, {
        label: novo ? 'Criar nota' : 'Salvar', cls: 'pri',
        onClick: (m, close) => {
          const f = A.formData(m);
          if (!f.titulo || f.titulo.length < 2) { A.toast('Escreva um título com pelo menos 2 letras.'); m.querySelector('#d-titulo').focus(); return false; }
          Object.assign(d, { titulo: f.titulo, corpo: f.corpo || '', pasta: f.pasta || 'geral', tags: tagsDe(f.tags), clienteId: f.clienteId || '', projetoId: f.projetoId || '', atualizadoEm: agora() });
          if (novo) { d.id = A.uid(); d.criadoEm = d.atualizadoEm; d.criadoPor = eu(); lista().push(d); }
          A.save(); close(); A.toast(novo ? 'Nota criada ✓' : 'Nota salva ✓'); A.refresh(); return false;
        }
      }],
      onMount: m => { m.querySelectorAll('[data-tpl]').forEach(b => b.onclick = () => aplicarTemplate(m, b.dataset.tpl)); }
    });
  }
})();
