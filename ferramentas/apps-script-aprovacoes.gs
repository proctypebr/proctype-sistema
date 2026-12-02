/* PROCTYPE · Avisos das aprovações: Google Agenda + e-mail.
   Projeto Apps Script SEPARADO (não mexe no da planilha de formulários).
   O banco (Supabase, pg_net) chama este App da Web a cada evento do histórico e no resumo das 9h.

   Configurações do projeto > Propriedades do script (NADA disso vai no código, o repositório é público):
     CHAVE       = chave longa aleatória (a mesma guardada no Vault do Supabase como apps_script_chave)
     EMAILS      = {"yerardo@proctype.app":"<e-mail real>","natan@proctype.app":"<e-mail real>"}
     SISTEMA_URL = https://proctypebr.github.io/proctype-sistema/
   Fuso do projeto: America/Sao_Paulo (Configurações do projeto). */

const P = PropertiesService.getScriptProperties();
const TIPOS = { apresentacao: 'Apresentação', demonstrativo: 'Prévia / demonstrativo', orcamento: 'Orçamento', contrato: 'Contrato' };
const RESULTADO = { aprovado: '[APROVADO] ', rejeitado: '[REJEITADO] ', ajustes: '[AJUSTES] ', enviado: '[ENVIADO] ' };

function cfg_() {
  return { chave: P.getProperty('CHAVE'), emails: JSON.parse(P.getProperty('EMAILS') || '{}'), url: P.getProperty('SISTEMA_URL') || '' };
}
function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function nro_(n) { return 'APR-' + ('000' + n).slice(-4); }
function real_(c, login) { return c.emails[String(login || '').toLowerCase()] || ''; }
function ceos_(c) { return Object.keys(c.emails).map(k => c.emails[k]).filter(String); }
function dinheiro_(v) { return v == null ? '' : 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2 }); }
function link_(c, id) { return c.url + '#/aprovacoes?id=' + id; }
function dataLocal_(s) { const p = String(s).split('-').map(Number); return new Date(p[0], p[1] - 1, p[2]); }
function resumo_(c, d) {
  return [TIPOS[d.tipo] + ' · ' + d.cliente, d.titulo, d.valor != null ? 'Valor: ' + dinheiro_(d.valor) : '',
    'Versão: ' + d.versao, 'Aprovador: ' + (real_(c, d.aprovador) || d.aprovador), '', 'Abrir no sistema: ' + link_(c, d.id)]
    .filter(x => x !== null).join('\n');
}

function doGet() { return json_({ ok: true, servico: 'avisos-aprovacoes' }); }

function doPost(e) {
  let d;
  try { d = JSON.parse(e.postData.contents); } catch (x) { return json_({ erro: 'json' }); }
  const c = cfg_();
  // Pareamento automático: sem CHAVE salva, guarda a do 1º aviso do Supabase (ninguém precisa copiar a chave à mão).
  if (!c.chave && typeof d.chave === 'string' && d.chave.length >= 32) { P.setProperty('CHAVE', d.chave); c.chave = d.chave; }
  if (!c.chave || d.chave !== c.chave) return json_({ erro: 'chave' });
  if (d.acao !== 'aprovacao') return json_({ erro: 'acao' });
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    if (d.evento === 'resumo') return json_(resumoDiario_(c, d.itens || []));
    const cal = CalendarApp.getDefaultCalendar(), n = nro_(d.numero);
    switch (d.evento) {
      case 'criada':
      case 'nova_versao': {
        const ini = new Date(d.sla_vence_em), fim = new Date(ini.getTime() + 15 * 60000);
        const titulo = 'APROVAR ' + n + ' · ' + TIPOS[d.tipo] + ' · ' + d.cliente;
        const idEv = P.getProperty('ev_' + d.id);
        let ev = idEv ? cal.getEventById(idEv) : null;
        if (ev) { ev.setTitle(titulo); ev.setTime(ini, fim); ev.setDescription(resumo_(c, d)); }
        else {
          ev = cal.createEvent(titulo, ini, fim, { description: resumo_(c, d), guests: ceos_(c).join(','), sendInvites: true });
          P.setProperty('ev_' + d.id, ev.getId());
        }
        ev.removeAllReminders(); ev.addPopupReminder(60); ev.addPopupReminder(0);
        if (d.prazo) {
          const idPz = P.getProperty('pz_' + d.id), dia = dataLocal_(d.prazo);
          let pz = idPz ? cal.getEventById(idPz) : null;
          if (pz) pz.setAllDayDate(dia);
          else { pz = cal.createAllDayEvent('Prazo ' + n + ' · ' + d.cliente, dia, { description: link_(c, d.id), guests: ceos_(c).join(','), sendInvites: false }); P.setProperty('pz_' + d.id, pz.getId()); }
        }
        break;
      }
      case 'lembrete_1h': {
        const para = real_(c, d.aprovador);
        if (para) MailApp.sendEmail(para, 'Lembrete: ' + n + ' aguarda sua aprovação', 'Faz 1 hora útil que este pedido espera a sua decisão.\n\n' + resumo_(c, d));
        break;
      }
      case 'sla_estourado': {
        const todos = ceos_(c);
        if (todos.length) MailApp.sendEmail(todos.join(','), 'SLA estourado: ' + n, 'O prazo de 2 horas úteis venceu. Agora qualquer CEO pode decidir.\n\n' + resumo_(c, d));
        break;
      }
      case 'aprovado': case 'rejeitado': case 'ajustes': case 'enviado': {
        const idEv = P.getProperty('ev_' + d.id), ev = idEv ? cal.getEventById(idEv) : null;
        if (ev) ev.setTitle(RESULTADO[d.evento] + n + ' · ' + TIPOS[d.tipo] + ' · ' + d.cliente);
        break;
      }
    }
    return json_({ ok: true });
  } finally { lock.releaseLock(); }
}

function resumoDiario_(c, itens) {
  const todos = ceos_(c); if (!todos.length || !itens.length) return { ok: true, enviados: 0 };
  const hora = s => Utilities.formatDate(new Date(s), 'America/Sao_Paulo', 'dd/MM HH:mm');
  const est = itens.filter(i => i.estourado).length;
  const linhas = itens.map(i => (i.estourado ? '[ESTOURADO] ' : '') + nro_(i.numero) + ' · ' + TIPOS[i.tipo] + ' · ' + i.cliente + ' · ' + i.titulo
    + ' · aprovador: ' + (real_(c, i.aprovador) || i.aprovador) + ' · SLA ' + hora(i.sla_vence_em));
  MailApp.sendEmail(todos.join(','), 'Aprovações pendentes: ' + itens.length + (est ? ' (' + est + ' estourada' + (est > 1 ? 's' : '') + ')' : ''),
    'Bom dia! Estes pedidos aguardam decisão:\n\n' + linhas.join('\n') + '\n\nAbrir: ' + c.url + '#/aprovacoes?status=aguardando');
  return { ok: true, enviados: 1 };
}
