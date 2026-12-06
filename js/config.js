/* Configurações, backup e dados de exemplo */
App.carregarExemplo = function () {
  const A = App, ex = REF.exemplo(), cfg = ex._cfg; delete ex._cfg;
  const db = A.empty(); Object.assign(db, ex); db.config = Object.assign({}, A.db.config, cfg);
  A.db = db; A.save(); A.toast('Exemplo carregado'); A.go('painel');
};

App.routes.config = function (el) {
  const A = App, db = A.db, c = db.config;
  const f = (k, l, t = 'text', hint = '') => `<div class="field"><label>${l}</label><input name="${k}" type="${t}" value="${A.esc(c[k])}" ${t === 'number' ? 'step="any"' : ''}>${hint ? `<span class="hint">${hint}</span>` : ''}</div>`;
  const ult = localStorage.getItem('proctype-ultimo-backup');
  el.innerHTML = A.header('// empresa, regras e backup', 'Configurações', `<button class="btn pri" id="salvar">Salvar alterações</button>`) +
    `<div class="grid g2" id="cfg">
      <div class="stack"><div class="card"><h3>Empresa (aparece nos documentos)</h3><div class="form-grid">
        ${f('empresa', 'Nome')}${f('slogan', 'Slogan')}${f('linhas', 'Linhas de serviço')}${f('whatsapp', 'WhatsApp')}${f('email', 'E-mail')}${f('instagram', 'Instagram')}${f('site', 'Site')}${f('socioA', 'Sócio A (técnico)')}${f('socioB', 'Sócio B (atendimento)')}
      </div></div>
      <div class="card"><h3>Contratado (contratos e recibos)</h3><div class="form-grid">
        ${f('responsavelRecibo', 'Nome completo de quem assina', 'text', 'contrato e recibo saem no CPF dele')}${f('cpfRecibo', 'CPF', 'text', 'só aparece nos documentos impressos')}
        ${f('estadoCivil', 'Estado civil')}${f('enderecoContratado', 'Endereço (rua, nº, cidade – UF)')}
        ${f('cidadeRecibo', 'Cidade – UF (foro e local de assinatura)')}
      </div></div>
      <div class="card"><h3>Pix (mensagens e contratos)</h3><div class="form-grid">
        ${f('pixTipo', 'Tipo de chave', 'text', 'celular, e-mail, aleatória…')}${f('pixChave', 'Chave Pix')}${f('pixTitular', 'Nome do titular')}
      </div><p class="muted" style="font-size:12px;margin-bottom:0">🔒 Nunca guarde aqui senha, número de cartão ou agência/conta.</p></div>
      <div class="card"><h3>Formulários online (o cliente preenche pelo link)</h3><div class="form-grid">
        <div class="field full"><label>Endereço público da pasta formulario-cliente</label><input name="urlFormulario" value="${A.esc(c.urlFormulario)}" placeholder="https://proctype.com.br/formulario/"><span class="hint">deixe vazio: com a planilha configurada, o formulário abre pelo Google</span></div>
        <div class="field full"><label>URL da planilha (Google Apps Script) — para receber automático</label><input name="endpoint" value="${A.esc(c.endpoint)}" placeholder="https://script.google.com/macros/s/…/exec"></div>
        <div class="field"><label>Chave secreta</label><input name="chave" value="${A.esc(c.chave)}" placeholder="gerada automaticamente"><span class="hint">já vai dentro do código do script</span></div>
        <div class="field" style="justify-content:flex-end"><div class="row"><button type="button" class="btn sm pri" id="gs">1. Pegar o código da planilha</button><button type="button" class="btn sm" id="tst">2. Testar conexão</button></div></div>
      </div></div></div>
      <div class="stack">
        <div class="card"><h3>Preço e pagamento</h3><div class="form-grid">
          ${f('valorHora', 'Valor-hora (R$)', 'number', 'R$ 50 iniciante → R$ 70–90 mês 6+')}${f('descontoPix', 'Desconto Pix à vista (%)', 'number')}
          ${f('taxaCartao', 'Taxa cartão à vista (%)', 'number')}${f('taxaParcelado', 'Taxa cartão parcelado (%)', 'number')}
          ${f('parcelasCartao', 'Parcelas no cartão', 'number')}${f('validadeDias', 'Validade do orçamento (dias)', 'number')}
        </div></div>
        <div class="card"><h3>Divisão de cada real que entra</h3><div class="form-grid">
          ${f('impostos', '🧾 Impostos (%)', 'number')}${f('caixa', '🏦 Caixa / reserva (%)', 'number')}${f('reinvest', '🚀 Reinvestimento (%)', 'number')}${f('socios', '💜 Sócios (%)', 'number')}
          ${f('splitA', '% do Sócio A na divisão', 'number', 'o restante vai para o Sócio B')}${f('metaMensal', 'Meta de faturamento mensal (R$)', 'number')}
        </div><div id="soma" style="margin-top:8px"></div></div>
        <div class="card"><h3>Numeração</h3><div class="form-grid">${f('numOrc', 'Próximo orçamento', 'number')}${f('numRecibo', 'Próximo recibo', 'number')}${f('numProjeto', 'Próximo serviço', 'number')}</div></div>
      </div>
    </div>
    <div class="card" style="margin-top:14px"><h3>Backup e dados</h3>
      <p class="muted" style="margin-top:0">Os dados ficam salvos <b>neste navegador</b> e sincronizam com o <b>banco on-line (Supabase)</b> quando você está logado — é por isso que outro computador vê os mesmos dados. Faça backup toda sexta e guarde o arquivo no Drive. Para usar em outro computador, importe o backup lá.
      ${ult ? `<br>Último backup: <b>${A.fdate(ult)}</b>` : '<br><span style="color:var(--amber)">Nenhum backup feito ainda.</span>'}</p>
      <div class="row"><button class="btn pri" id="exp">⬇ Baixar backup (.json)</button><label class="btn">⬆ Importar backup<input type="file" id="imp" accept=".json" hidden></label>
      <button class="btn" id="demo">Carregar dados de exemplo</button><button class="btn danger" id="zerar">Apagar todos os dados</button></div>
      <label class="row" style="flex-wrap:nowrap;margin-top:10px;font-size:13px"><input type="checkbox" id="lembrete-bkp" ${c.lembreteBackup !== false ? 'checked' : ''}> Lembrar toda semana no Painel quando o backup estiver há mais de 7 dias (o envio automático para o Drive não existe — ver <a href="#/automacoes">Automações e metas</a>)</label>
      <p class="muted" style="font-size:12px;margin-bottom:0">${db.clientes.length} clientes · ${db.orcamentos.length} orçamentos · ${db.projetos.length} serviços · ${db.lancamentos.length} lançamentos · ${db.contas.length} contas · ${db.eventos.length} eventos · ${db.formularios.length} formulários</p></div>`;
  const soma = () => { const d = A.formData(el.querySelector('#cfg')); const s = d.impostos + d.caixa + d.reinvest + d.socios; el.querySelector('#soma').innerHTML = s === 100 ? '<div class="alert ok">Soma 100% ✓</div>' : `<div class="alert warn">A soma está em ${s}% — deveria ser 100%.</div>`; };
  el.querySelectorAll('#cfg input').forEach(i => i.oninput = soma); soma();
  el.querySelector('#tst').onclick = async () => {
    const d = A.formData(el.querySelector('#cfg')); c.endpoint = d.endpoint; c.chave = d.chave; A.save();
    if (!/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(c.endpoint)) { A.toast('Cole a URL do App da Web (termina em /exec)'); return; }
    try { const r = await fetch(c.endpoint + '?chave=' + encodeURIComponent(c.chave)); const j = await r.json();
      if (j && j.erro) A.modal({ title: 'Quase lá', body: `<div class="alert warn">A planilha respondeu, mas a chave não confere. Pegue o código de novo (botão 1), cole no Apps Script e faça <b>Implantar → Gerenciar implantações → editar → Nova versão</b>.</div>` });
      else { A.modal({ title: 'Conectado ✓', body: `<div class="alert ok">A planilha está funcionando. ${Array.isArray(j) ? j.length + ' resposta(s) nela.' : ''} As respostas dos clientes vão aparecer sozinhas em Formulários.</div>` }); A.buscarRespostas(true); }
    } catch (e) { A.modal({ title: 'Não conectou', body: `<div class="alert bad">Não consegui falar com a planilha. Confira: implantação como <b>App da Web</b>, "Executar como: <b>Eu</b>", "Quem pode acessar: <b>Qualquer pessoa</b>", e se a URL termina em <b>/exec</b> (não /dev).</div>` }); }
  };
  el.querySelector('#gs').onclick = async () => {
    if (!el.querySelector('[name=chave]').value) { const k = 'pt-' + Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''); el.querySelector('[name=chave]').value = k; c.chave = k; A.save(); }
    let code; try { code = await A.gerarAppsScript(el.querySelector('[name=chave]').value); } catch (e) { A.modal({ title: 'Abra pelo servidor', body: '<div class="alert warn">Para gerar o código, abra o sistema pelo endereço <b>http://localhost:5600</b> (rode o <code>serve.ps1</code>), não pelo arquivo.</div>' }); return; }
    const jaTem = !!c.endpoint;
    A.modal({ title: 'Formulários online + planilha', wide: true, body: `${jaTem ? '<div class="alert info"><b>Já configurou antes?</b> Só atualize: no Apps Script, apague tudo, cole o código novo, salve e vá em <b>Implantar → Gerenciar implantações → ✏️ → Versão: Nova versão → Implantar</b>. A URL continua a mesma.</div>' : ''}
    <ol style="line-height:1.9;margin-top:0">
      <li>Abra <b>script.google.com</b> (logado na conta da PROCTYPE) → <b>Novo projeto</b>. Apague o que estiver lá, cole o código abaixo e salve (💾).</li>
      <li>No topo, escolha a função <b>configurar</b> e clique em <b>▶ Executar</b>. Autorize: <i>Avançado → Acessar (não seguro) → Permitir</i>. Ele cria a planilha "PROCTYPE · Respostas dos formulários" no seu Drive.</li>
      <li>Clique em <b>Implantar → Nova implantação</b> → tipo <b>App da Web</b> → "Executar como: <b>Eu</b>" e "Quem pode acessar: <b>Qualquer pessoa</b>" → Implantar → autorize com sua conta.</li>
      <li>Copie a <b>URL do app da Web</b> (termina em <code>/exec</code>), cole no campo "URL da planilha" e clique em <b>2. Testar conexão</b>.</li>
      <li>Pronto: cada formulário enviado vira uma linha na planilha <b>e</b> aparece sozinho no sistema (ao abrir ou em <i>Formulários → Buscar respostas</i>).</li></ol>
    <div class="alert warn" style="font-size:12px">Apareceu <b>"Não foi possível abrir"</b>? Quase sempre é porque há <b>mais de uma conta Google logada</b> no navegador. Abra uma <b>janela anônima</b> (Ctrl+Shift+N), entre só com a conta da PROCTYPE e tente de novo.</div>
    <div class="alert info" style="font-size:12px">Os dados ficam na <b>sua</b> conta Google. Só quem tem a chave consegue ler as respostas pelo sistema.</div>
    <textarea id="code" style="min-height:260px;font-family:var(--f-mono);font-size:12px">${A.esc(code)}</textarea>`,
    buttons: [{ label: 'Copiar código', cls: 'pri', onClick: m => { A.copy(m.querySelector('#code').value); return false; } }] }); };
  el.querySelector('#salvar').onclick = () => { const d = A.formData(el.querySelector('#cfg')); el.querySelectorAll('#cfg input[type=number]').forEach(i => d[i.name] = A.fnum(i.value)); Object.assign(c, d); A.save(); A.toast('Configurações salvas'); };
  el.querySelector('#exp').onclick = () => { if (App.baixarBackup) App.baixarBackup(); else { A.download(`proctype-backup-${A.today()}.json`, JSON.stringify(db, null, 1)); localStorage.setItem('proctype-ultimo-backup', A.today()); A.refresh(); } };
  el.querySelector('#lembrete-bkp').onchange = e => { c.lembreteBackup = e.target.checked; A.save(); A.toast(e.target.checked ? 'Lembrete semanal ligado' : 'Lembrete semanal desligado'); };
  el.querySelector('#imp').onchange = e => {
    const file = e.target.files[0]; if (!file) return;
    const rd = new FileReader(); rd.onload = () => {
      try { const d = JSON.parse(rd.result); if (!d.config || !Array.isArray(d.clientes)) throw 0;
        A.confirmBox(`Substituir os dados atuais pelo backup (${d.clientes.length} clientes, ${(d.lancamentos || []).length} lançamentos)?`, () => { localStorage.setItem(A.KEY, JSON.stringify(d)); A.load(); A.save(); A.toast('Backup importado'); A.go('painel'); }, 'Importar');
      } catch (err) { A.toast('Arquivo inválido'); }
    }; rd.readAsText(file);
  };
  el.querySelector('#demo').onclick = () => A.confirmBox('Carregar os dados de exemplo? Isso SUBSTITUI os dados atuais (faça backup antes se tiver algo real).', () => A.carregarExemplo(), 'Carregar');
  el.querySelector('#zerar').onclick = () => A.confirmBox('Apagar TODOS os clientes, orçamentos, serviços e lançamentos deste navegador? Não dá para desfazer (a não ser com um backup).', () => { const cfg = Object.assign({}, c, { numOrc: 1, numRecibo: 1, numProjeto: 1 }); A.db = A.empty(); A.db.config = cfg; A.db.catalogo = db.catalogo; A.save(); A.toast('Dados apagados'); A.go('painel'); }, 'Apagar tudo');
  // aviso de backup na barra lateral
};
(function () {
  const foot = () => {
    const el = document.getElementById('sb-foot'); if (!el) return;
    const nuvem = window.Sync && Sync.rodape();
    if (nuvem) { el.innerHTML = nuvem; return; }
    const u = localStorage.getItem('proctype-ultimo-backup'); const d = u ? App.daysUntil(u) : null;
    el.innerHTML = 'dados salvos neste navegador<br>' + (u ? `backup: ${App.fdate(u)}${d < -7 ? ' ⚠️' : ''}` : '<a href="#/config">⚠️ faça um backup</a>');
  };
  App.ui.foot = foot;
  window.addEventListener('hashchange', foot); document.addEventListener('DOMContentLoaded', foot); setTimeout(foot, 50);
})();
