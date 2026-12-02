/* Equipe: quem usa o sistema e com qual cargo (só CEO; o banco também confere) */
App.routes.equipe = function (el) {
  const A = App, S = window.Sync;
  el.innerHTML = A.header('// quem usa o sistema e o que cada um pode fazer', 'Equipe', `<button class="btn pri" id="novo">+ Adicionar pessoa</button>`) +
    `<div class="alert info" style="margin-bottom:14px">Depois de adicionar, a pessoa abre o sistema, clica em <b>Primeiro acesso: criar minha senha</b> e cria a própria senha com o usuário cadastrado aqui.</div>
    <div class="card"><div class="table-wrap" id="lista"><div class="empty">Carregando…</div></div></div>
    <div class="card" style="margin-top:14px"><h3>O que cada cargo faz</h3><div class="table-wrap"><table><tbody>
    ${Cargos.LISTA.map(([, n, d]) => `<tr><td><b>${A.esc(n)}</b></td><td class="muted">${A.esc(d)}</td></tr>`).join('')}</tbody></table></div></div>`;
  const opcoes = sel => A.opts(Cargos.LISTA.map(([v, n]) => [v, n]), sel);
  async function draw() {
    const box = el.querySelector('#lista');
    let lista;
    try { lista = await S.equipe.listar(); } catch (e) { box.innerHTML = `<div class="alert bad">Não deu para carregar a equipe: ${A.esc(e.message)}</div>`; return; }
    const eu = S.eu ? S.eu.email : '';
    box.innerHTML = `<table><thead><tr><th>Usuário</th><th>Nome</th><th>Cargo</th><th>Desde</th><th></th></tr></thead><tbody>
      ${lista.map(m => `<tr><td><b>${A.esc(S.equipe.usuario(m.email))}</b>${m.email === eu ? ' <span class="pill ok">você</span>' : ''}</td><td>${A.esc(m.nome || '')}</td>
        <td>${m.email === eu ? A.esc(Cargos.nome(m.papel)) : `<select data-cargo="${A.esc(m.email)}">${opcoes(m.papel)}</select>`}</td>
        <td class="muted">${A.fdate((m.criado_em || '').slice(0, 10))}</td>
        <td class="right">${m.email === eu ? '' : `<button class="icon-btn" data-rm="${A.esc(m.email)}" title="Remover da equipe">🗑</button>`}</td></tr>`).join('')}
      </tbody></table>`;
    box.querySelectorAll('[data-cargo]').forEach(s => s.onchange = async () => {
      const m = lista.find(x => x.email === s.dataset.cargo);
      try { await S.equipe.salvar(m.email, m.nome, s.value); A.toast('Cargo alterado: ' + Cargos.nome(s.value)); } catch (e) { A.toast('Erro: ' + e.message); draw(); }
    });
    box.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => A.confirmBox(`Remover <b>${A.esc(S.equipe.usuario(b.dataset.rm))}</b> da equipe? A pessoa perde o acesso na hora.`, async () => {
      try { await S.equipe.remover(b.dataset.rm); A.toast('Removido da equipe'); } catch (e) { A.toast('Erro: ' + e.message); }
      draw();
    }, 'Remover'));
  }
  el.querySelector('#novo').onclick = () => A.modal({
    title: 'Adicionar pessoa à equipe',
    body: `<div class="field"><label>Usuário (para entrar)</label><input name="usuario" placeholder="ex.: maria" autocapitalize="none" spellcheck="false"><span class="hint">Minúsculas, sem espaço. É o que a pessoa digita para entrar.</span></div>
      <div class="field"><label>Nome</label><input name="nome" placeholder="ex.: Maria Souza"></div>
      <div class="field"><label>Cargo</label><select name="papel">${opcoes('comercial')}</select></div>`,
    buttons: [{ label: 'Cancelar' }, { label: 'Adicionar', cls: 'pri', onClick: m => {
      const d = A.formData(m), u = (d.usuario || '').toLowerCase();
      if (!/^[a-z0-9._-]{2,30}$/.test(u) && !u.includes('@')) { A.toast('Usuário: só letras minúsculas, números, ponto ou traço'); return false; }
      S.equipe.salvar(u, d.nome, d.papel).then(() => { A.toast('Adicionado. Agora a pessoa cria a senha em "Primeiro acesso".'); draw(); }).catch(e => A.toast('Erro: ' + e.message));
    } }]
  });
  draw();
};
