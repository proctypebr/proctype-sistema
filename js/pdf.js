/* Gera o PDF (papel timbrado, A4, várias páginas) como arquivo, para anexar no WhatsApp.
   Usa html2canvas + jsPDF carregados da internet na primeira vez. Sem internet, cai para "Imprimir → Salvar como PDF". */
App.loadScript = function (src) {
  return new Promise((ok, fail) => { if ([...document.scripts].some(s => s.src === src)) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = fail; document.head.appendChild(s); });
};
App.pdfLibs = async function () {
  if (!window.html2canvas) await App.loadScript('https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js');
  if (!window.jspdf) await App.loadScript('https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js');
};

App.pdfBlob = async function (inner, selo) {
  await App.pdfLibs();
  const MM = 96 / 25.4, W = 210, H = 297, TOP = 45, BOT = 21, AREA = H - TOP - BOT;
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-10000px;top:0;width:210mm;background:#fff;color:#14121C;font:10pt/1.5 var(--f-body)';
  const head = document.createElement('div'); head.className = 'tb-head'; head.style.position = 'relative';
  head.innerHTML = `<img src="${TIMBRADO.cab}">` + (selo && selo !== 'ORÇAMENTO' ? `<div class="tb-selo ${selo.length > 10 ? 'long' : ''}">${App.esc(selo)}</div>` : '');
  const body = document.createElement('div'); body.className = 'tb-body'; body.innerHTML = inner;
  body.querySelectorAll('mark.ph').forEach(m => m.replaceWith(document.createTextNode(m.textContent)));
  host.append(head, body); document.body.appendChild(host);
  try {
    if (document.fonts) await document.fonts.ready;
    await Promise.all([...host.querySelectorAll('img')].map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
    const scale = 2;
    const headCv = await html2canvas(head, { scale, backgroundColor: '#ffffff', useCORS: true });
    const bodyCv = await html2canvas(body, { scale, backgroundColor: '#ffffff', windowWidth: host.offsetWidth, useCORS: true, imageTimeout: 8000 });
    // pontos de quebra: fim de cada bloco (não corta linha ao meio)
    const bTop = body.getBoundingClientRect().top;
    const breaks = [...body.querySelectorAll('p,li,tr,h1,h2,table,.tot,.box,.opts,.steps,.sign,.kicker,.sub,.ans,ul,ol,.keep')]
      .filter(e => e.classList.contains('keep') || !e.parentElement.closest('.keep,.tot,.opts,.steps,.sign'))
      .map(e => e.getBoundingClientRect().bottom - bTop).filter(y => y > 0).sort((a, b) => a - b);
    const keepStart = [...body.querySelectorAll('h2')].map(e => e.getBoundingClientRect().top - bTop);
    const totalPx = body.offsetHeight, areaPx = AREA * MM;
    const cuts = [0]; let start = 0;
    while (totalPx - start > areaPx) {
      let cut = start + areaPx;
      const cand = breaks.filter(y => y <= start + areaPx && y > start + areaPx * 0.55);
      if (cand.length) cut = cand[cand.length - 1];
      // não deixar um título sozinho no fim da página
      const orphan = keepStart.find(y => y < cut && y > cut - 12 * MM && y > start + areaPx * 0.55);
      if (orphan) cut = orphan - 2;
      cuts.push(cut); start = cut;
    }
    cuts.push(totalPx);
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
    const headImg = headCv.toDataURL('image/png'), headH = W * headCv.height / headCv.width;
    for (let p = 0; p < cuts.length - 1; p++) {
      if (p) pdf.addPage();
      pdf.addImage(headImg, 'PNG', 0, 0, W, headH);
      const y0 = cuts[p] * scale, hh = Math.min((cuts[p + 1] - cuts[p]) * scale, bodyCv.height - y0);
      const sl = document.createElement('canvas'); sl.width = bodyCv.width; sl.height = Math.max(1, Math.round(hh));
      sl.getContext('2d').drawImage(bodyCv, 0, y0, bodyCv.width, hh, 0, 0, bodyCv.width, hh);
      pdf.addImage(sl.toDataURL('image/jpeg', 0.92), 'JPEG', 0, TOP, W, W * sl.height / sl.width);
      pdf.addImage(TIMBRADO.rod, 'PNG', 0, H - 15.75, W, 15.75);
      pdf.setFont('helvetica', 'normal'); pdf.setFontSize(7); pdf.setTextColor(140);
      if (cuts.length > 2) pdf.text(`${p + 1}/${cuts.length - 1}`, W - 12, H - 17.5, { align: 'right' });
    }
    return pdf.output('blob');
  } finally { host.remove(); }
};

App.orcMsgCurta = function (o) {
  const A = App, c = A.db.config, cl = A.cliente(o.clienteId) || {}, t = A.totalOrc(o);
  const nome = (cl.nome || cl.empresa || '').split(' ')[0];
  return `Olá, ${nome}! Tudo bem? 😊

Conforme conversamos, segue em anexo o orçamento *${o.numero}* para *${o.titulo}*.

💰 *${A.money(t.total)}*${t.total ? ` — ou ${A.money(t.total * (1 - c.descontoPix / 100))} à vista no Pix` : ''}${t.mensal ? `\n🔁 + ${A.money(t.mensal)}/mês` : ''}
⏱️ Prazo: ${o.prazo || 'a combinar'}
📅 Válido até ${A.fdate(o.validade)}

Fico à disposição para qualquer dúvida. Se estiver tudo certo, é só responder *"Aprovado"* que já te envio o contrato. 💜

${o.atendente || c.socioB} · ${c.empresa}`;
};

App.orcEnviar = function (o) {
  const A = App, cl = A.cliente(o.clienteId) || {};
  const m = A.modal({
    title: 'Enviar orçamento ' + o.numero, wide: false,
    body: `${A.tabs([['curta', 'Mensagem curta'], ['completa', 'Texto completo (sem PDF)']], 'curta')}
      <textarea id="msg" style="min-height:300px;font-size:13px">${A.esc(A.orcMsgCurta(o))}</textarea>
      <div class="alert info" style="font-size:12px" id="dica">📎 <b>Enviar PDF + mensagem</b>: no celular ou no Windows abre o compartilhamento — escolha o WhatsApp e o contato. Se o seu navegador não permitir, o PDF é baixado e a conversa abre com a mensagem: é só anexar o arquivo (📎 → Documento).</div>
      <div id="st" class="muted" style="font-size:12px"></div>`,
    left: [{ label: 'Só baixar PDF', onClick: el => { gerar(el, 'baixar'); return false; } }],
    buttons: [{ label: 'Só a mensagem', onClick: el => { window.open(A.waLink(cl.whatsapp, el.querySelector('#msg').value), '_blank'); marcar(); } }, { label: '📎 Enviar PDF + mensagem', cls: 'lime', onClick: el => { gerar(el, 'enviar'); return false; } }],
    onMount: el => A.bindTabs(el, t => { el.querySelectorAll('[data-tab]').forEach(b => b.classList.toggle('on', b.dataset.tab === t)); el.querySelector('#msg').value = t === 'curta' ? A.orcMsgCurta(o) : A.orcWhats(o); })
  });
  function marcar() { if (o.status === 'rascunho') { o.status = 'enviado'; const c = A.cliente(o.clienteId); if (c) { c.historico = c.historico || []; c.historico.push({ data: A.today(), txt: 'Orçamento ' + o.numero + ' enviado pelo WhatsApp' }); if (['lead', 'contato'].includes(c.etapa)) c.etapa = 'proposta'; } A.save(); } }
  async function gerar(el, modo) {
    const st = el.querySelector('#st'), msg = el.querySelector('#msg').value;
    const h = A.orcPDF(o, 'html');
    st.textContent = '⏳ Gerando o PDF…';
    let blob;
    try { blob = await A.pdfBlob(h.inner, h.selo); }
    catch (e) { st.innerHTML = '⚠️ Não consegui gerar o arquivo aqui (sem internet?). Use <b>Imprimir → Salvar como PDF</b>: vou abrir a impressão.'; A.orcPDF(o); return; }
    const file = new File([blob], h.fileName + '.pdf', { type: 'application/pdf' });
    if (modo === 'enviar') {
      A.copy(msg);
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        try { await navigator.share({ files: [file], text: msg, title: 'Orçamento ' + o.numero }); marcar(); st.textContent = '✓ Compartilhado. A mensagem também foi copiada (cole se o WhatsApp não mostrar o texto).'; return; }
        catch (e) { if (e.name === 'AbortError') { st.textContent = 'Compartilhamento cancelado.'; return; } }
      }
      A.download(file.name, blob, 'application/pdf');
      window.open(A.waLink(cl.whatsapp, msg), '_blank'); marcar();
      st.innerHTML = `✓ PDF <b>${A.esc(file.name)}</b> baixado e conversa aberta com a mensagem. Agora é só anexar o arquivo (📎 → Documento) ou arrastar para a conversa.`;
    } else { A.download(file.name, blob, 'application/pdf'); st.textContent = '✓ PDF baixado: ' + file.name; }
  }
};
