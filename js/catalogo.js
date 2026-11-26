/* Catálogo de serviços: criar, editar, duplicar, ativar/desativar e apagar serviços, combos e planos */
App.servicoModal = function (s, base) {
  const A = App, db = A.db, novo = !s;
  s = s || Object.assign({ id: '', cat: 'Sites', nome: '', preco: 0, horas: 1, custo: 0, risco: 1.2, tipo: 'unico', prazo: '', limite: '', inclui: [], ativo: true }, base || {});
  const cats = [...new Set(db.catalogo.map(x => x.cat).concat(['Sites', 'Lojas', 'Sistemas', 'Vídeos', 'Extras', 'Combos', 'Planos mensais']))];
  A.modal({
    title: novo ? 'Novo serviço' : 'Editar serviço',
    body: `<div class="form-grid">
      <div class="field full"><label>Nome do serviço</label><input name="nome" value="${A.esc(s.nome)}" placeholder="Ex.: Site One-page / Landing page"></div>
      <div class="field"><label>Categoria</label><input name="cat" value="${A.esc(s.cat)}" list="catl"><datalist id="catl">${cats.map(c => `<option value="${A.esc(c)}">`).join('')}</datalist><span class="hint">escolha ou digite uma nova</span></div>
      <div class="field"><label>Tipo de cobrança</label><select name="tipo" id="tp">${A.opts([['unico', 'Valor único (projeto)'], ['mensal', 'Mensal (plano / recorrência)']], s.tipo)}</select></div>
      <div class="field"><label>Preço (R$)</label><input type="number" step="0.01" name="preco" value="${s.preco}"></div>
      <div class="field"><label>Custos diretos (R$)</label><input type="number" step="0.01" name="custo" value="${s.custo}"><span class="hint">IA, freelancer, ferramentas${s.tipo === 'mensal' ? ' (por mês)' : ''}</span></div>
      <div class="field ux"><label>Horas estimadas</label><input type="number" step="0.1" name="horas" value="${s.horas}"></div>
      <div class="field ux"><label>Fator de risco</label><input type="number" step="0.1" name="risco" value="${s.risco}"></div>
      <div class="field"><label>Prazo de entrega</label><input name="prazo" value="${A.esc(s.prazo || '')}" placeholder="5 dias úteis"></div>
      <div class="field"><label>Limite / observação</label><input name="limite" value="${A.esc(s.limite || '')}" placeholder="Ex.: 5 alterações/mês"></div>
      <div class="field full"><label>O que inclui (um item por linha — aparece no orçamento e no contrato)</label><textarea name="inclui" style="min-height:110px">${A.esc((s.inclui || []).join('\n'))}</textarea></div>
      <div class="field"><label class="row"><input type="checkbox" name="ativo" ${s.ativo !== false ? 'checked' : ''}> Ativo (aparece nos orçamentos)</label></div>
    </div><div id="calcbox"></div>`,
    left: novo ? [] : [{ label: 'Apagar', cls: 'danger', onClick: () => { A.confirmBox(`Apagar "${A.esc(s.nome)}" do catálogo? Orçamentos já feitos não mudam.`, () => { db.catalogo = db.catalogo.filter(x => x !== s); A.save(); A.toast('Serviço apagado'); A.refresh(); }, 'Apagar'); } },
      { label: 'Duplicar', onClick: () => { setTimeout(() => A.servicoModal(null, Object.assign(JSON.parse(JSON.stringify(s)), { nome: s.nome + ' (cópia)' })), 50); } }],
    buttons: [{ label: 'Cancelar' }, { label: 'Salvar', cls: 'pri', onClick: el => {
      const d = A.formData(el); if (!d.nome) { A.toast('Dê um nome ao serviço'); return false; }
      d.inclui = d.inclui.split('\n').map(x => x.trim()).filter(Boolean);
      Object.assign(s, d);
      if (novo) { s.id = A.fileSafe(d.nome).toLowerCase().slice(0, 24) + '_' + A.uid().slice(-4); db.catalogo.push(s); }
      A.save(); A.toast('Catálogo atualizado'); A.refresh();
    } }],
    onMount: el => {
      const upd = () => {
        const d = A.formData(el), c = db.config; el.querySelectorAll('.ux').forEach(x => x.style.display = d.tipo === 'mensal' ? 'none' : '');
        if (d.tipo === 'mensal') { const lucro = d.preco - d.custo - d.preco * c.impostos / 100; el.querySelector('#calcbox').innerHTML = `<div class="alert info">Lucro mensal ${A.money(lucro)} · cobre ${(lucro / c.valorHora).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} h de trabalho por mês (valor-hora ${A.money(c.valorHora)}).</div>`; return; }
        const k = A.calc({ valorHora: c.valorHora, horas: d.horas, custo: d.custo, risco: d.risco || 1, taxa: 0, impostos: c.impostos }), r = A.resultado(d.preco, { horas: d.horas, custo: d.custo, taxa: 0, impostos: c.impostos });
        el.querySelector('#calcbox').innerHTML = `<div class="alert ${d.preco >= k.minimo - .005 ? 'ok' : 'bad'}">Preço mínimo ${A.money(k.minimo)} · lucro ${A.money(r.lucro)} · ${A.money(r.lucroHora)}/h ${d.preco >= k.minimo - .005 ? '✅' : '⚠️ abaixo do mínimo'}</div>`;
      };
      el.querySelectorAll('input,select,textarea').forEach(i => i.addEventListener('input', upd)); upd();
    }
  });
};

App.routes.catalogo = function (el) {
  const A = App, db = A.db;
  let busca = '', cat = A.ui.catF || '';
  el.innerHTML = A.header('// serviços, combos e planos que vocês vendem', 'Catálogo de <em>serviços</em>',
    `<input class="search" id="busca" placeholder="Buscar…"><button class="btn ghost" id="reset">Restaurar padrão</button><button class="btn pri" id="novo">+ Novo serviço</button>`) +
    `<div class="row" id="cats" style="margin-bottom:12px"></div><div id="lista"></div>`;
  function draw() {
    const cats = [...new Set(db.catalogo.map(s => s.cat))];
    el.querySelector('#cats').innerHTML = [''].concat(cats).map(c => `<button class="btn sm ${cat === c ? 'pri' : ''}" data-c="${A.esc(c)}">${c || 'Todos'} <span class="muted">${c ? db.catalogo.filter(s => s.cat === c).length : db.catalogo.length}</span></button>`).join('');
    el.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { cat = A.ui.catF = b.dataset.c; draw(); });
    const list = db.catalogo.filter(s => (!cat || s.cat === cat) && (!busca || (s.nome + s.cat + (s.inclui || []).join(' ')).toLowerCase().includes(busca)));
    const grupos = [...new Set(list.map(s => s.cat))];
    el.querySelector('#lista').innerHTML = grupos.length ? grupos.map(g => `<div class="card" style="margin-bottom:14px"><h3>${A.esc(g)}</h3><div class="table-wrap"><table><thead><tr><th>Serviço</th><th class="num">Preço</th><th>Prazo / limite</th><th>Inclui</th><th class="num">R$/h</th><th>Status</th><th></th></tr></thead><tbody>
      ${list.filter(s => s.cat === g).map(s => { const r = s.tipo === 'mensal' ? null : A.resultado(s.preco, { horas: s.horas, custo: s.custo, taxa: 0, impostos: db.config.impostos });
        const k = s.tipo === 'mensal' ? null : A.calc({ valorHora: db.config.valorHora, horas: s.horas, custo: s.custo, risco: s.risco || 1, taxa: 0, impostos: db.config.impostos });
        return `<tr class="click" data-id="${s.id}" style="${s.ativo === false ? 'opacity:.5' : ''}"><td style="min-width:200px"><b>${A.esc(s.nome)}</b></td><td class="num">${A.money(s.preco)}${s.tipo === 'mensal' ? '<span class="muted">/mês</span>' : ''}</td><td>${A.esc(s.prazo || s.limite || '—')}</td>
          <td class="muted" style="font-size:12px;max-width:280px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${A.esc((s.inclui || []).slice(0, 3).join(' · '))}${(s.inclui || []).length > 3 ? ' …' : ''}</td>
          <td class="num">${r && s.horas ? A.money(r.lucroHora) + (s.preco >= k.minimo - .005 ? '' : ' ⚠️') : '—'}</td><td>${s.ativo === false ? '<span class="pill">Inativo</span>' : '<span class="pill ok">Ativo</span>'}</td>
          <td class="right"><div class="row" style="flex-wrap:nowrap;justify-content:flex-end"><button class="icon-btn" data-dup="${s.id}" title="Duplicar">⧉</button><button class="icon-btn" data-del="${s.id}" title="Apagar">🗑</button></div></td></tr>`; }).join('')}
      </tbody></table></div></div>`).join('') : '<div class="empty">Nenhum serviço encontrado.</div>';
    const g = id => db.catalogo.find(s => s.id === id);
    el.querySelectorAll('tr[data-id]').forEach(tr => tr.onclick = e => { if (e.target.closest('[data-dup],[data-del]')) return; A.servicoModal(g(tr.dataset.id)); });
    el.querySelectorAll('[data-dup]').forEach(b => b.onclick = () => { const s = g(b.dataset.dup); A.servicoModal(null, Object.assign(JSON.parse(JSON.stringify(s)), { nome: s.nome + ' (cópia)' })); });
    el.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { const s = g(b.dataset.del); A.confirmBox(`Apagar "${A.esc(s.nome)}" do catálogo? Orçamentos já feitos não mudam.`, () => { db.catalogo = db.catalogo.filter(x => x !== s); A.save(); A.toast('Serviço apagado'); draw(); }, 'Apagar'); });
  }
  el.querySelector('#busca').oninput = e => { busca = e.target.value.toLowerCase(); draw(); };
  el.querySelector('#novo').onclick = () => A.servicoModal(null, cat ? { cat, tipo: cat === 'Planos mensais' ? 'mensal' : 'unico' } : null);
  el.querySelector('#reset').onclick = () => A.confirmBox('Restaurar o catálogo padrão (Tabela de Preços do vault)? Serviços criados ou editados por vocês serão perdidos.', () => { db.catalogo = JSON.parse(JSON.stringify(REF.catalogo)); A.save(); draw(); }, 'Restaurar');
  draw();
};
