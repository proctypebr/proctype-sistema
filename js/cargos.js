/* Cargos e permissões. A MESMA tabela está no banco (supabase/schema.sql, função "pode"):
   o banco é quem garante; aqui é só para o menu e para não tentar gravar o que não pode.
   Ao mudar um cargo aqui, mude também no schema.sql e rode-o de novo no Supabase.
   Fase 12: a tela #/automacoes só abre para CEO/gerente (mesma regra da
   config); não há coleção nova — regras e metas vivem em db.config — por
   isso o pode() do banco NÃO muda nesta fase. */
window.Cargos = (function () {
  const TODAS = ['config', 'catalogo', 'clientes', 'orcamentos', 'projetos', 'contas', 'lancamentos', 'recorrentes', 'assinaturas', 'eventos', 'formularios', 'documentos', 'envios', 'importados', 'conteudo', 'docs', 'metricas_instagram', 'tickets', 'posvenda', 'depoimentos', 'indicacoes'];
  const LISTA = [
    ['ceo', 'CEO', 'Tudo, inclusive equipe e configurações'],
    ['gerente', 'Gerente', 'Tudo, menos a equipe'],
    ['comercial', 'Comercial', 'Clientes, orçamentos, formulários, documentos e agenda'],
    ['financeiro', 'Financeiro', 'Financeiro, documentos e agenda (vê clientes, orçamentos e serviços)'],
    ['operacao', 'Operação', 'Serviços em andamento, formulários, documentos e agenda'],
    ['agente', 'Agente de IA', 'Cria solicitações de aprovação, lê clientes e grava conteúdo e métricas do Instagram']
  ];
  const MATRIZ = { // [grava, só lê]
  comercial: [['clientes', 'orcamentos', 'formularios', 'documentos', 'envios', 'importados', 'eventos', 'docs', 'tickets', 'posvenda', 'depoimentos', 'indicacoes'], ['config', 'catalogo', 'projetos', 'conteudo', 'metricas_instagram']],
  financeiro: [['contas', 'lancamentos', 'recorrentes', 'assinaturas', 'eventos', 'documentos', 'docs'], ['config', 'catalogo', 'clientes', 'orcamentos', 'projetos', 'conteudo', 'metricas_instagram', 'tickets', 'posvenda', 'depoimentos', 'indicacoes']],
  operacao: [['projetos', 'eventos', 'formularios', 'documentos', 'docs', 'tickets'], ['config', 'catalogo', 'clientes', 'orcamentos', 'conteudo', 'metricas_instagram', 'posvenda', 'depoimentos', 'indicacoes']],
  agente: [['conteudo', 'metricas_instagram'], ['clientes', 'conteudo', 'metricas_instagram', 'docs', 'tickets']]
  };
  /* tela -> coleção principal (a tela aparece no menu se o cargo puder LER essa coleção) */
  const TELAS = { clientes: 'clientes', calculadora: 'catalogo', orcamentos: 'orcamentos', formularios: 'formularios', documentos: 'documentos', catalogo: 'catalogo', servicos: 'projetos', suporte: 'tickets', agenda: 'eventos', financeiro: 'lancamentos', conhecimento: 'docs', conteudo: 'conteudo' };

  let papel = null; // null = sem banco on-line (tudo liberado, como antes)
  function pode(col, gravar) {
    if (papel === null || papel === 'ceo' || papel === 'gerente') return true;
    const m = MATRIZ[papel]; if (!m) return false;
    return m[0].includes(col) || (!gravar && m[1].includes(col));
  }
  function podeTela(r) {
    if (r === 'painel') return true;
    if (r === 'config') return papel === null || papel === 'ceo' || papel === 'gerente';
    if (r === 'automacoes') return papel === null || papel === 'ceo' || papel === 'gerente';
    if (r === 'equipe') return papel === 'ceo';
    if (r === 'relatorios') return papel === null || papel === 'ceo' || papel === 'gerente';
    if (r === 'aprovacoes' || r === 'tarefas' || r === 'sala') return papel !== null; // precisa do banco on-line; o banco filtra o que cada um vê
    return TELAS[r] ? pode(TELAS[r], false) : true;
  }
  function aplicarMenu() {
    document.querySelectorAll('#nav a[data-r]').forEach(a => { a.hidden = !podeTela(a.dataset.r); });
    // esconde títulos de grupo (// VENDAS...) sem nenhuma tela visível
    document.querySelectorAll('#nav .sep').forEach(s => {
      let n = s.nextElementSibling, algum = false;
      while (n && !n.classList.contains('sep')) { if (!n.hidden) algum = true; n = n.nextElementSibling; }
      s.hidden = !algum;
    });
  }
  const nome = p => (LISTA.find(x => x[0] === p) || [p, p])[1];
  return { LISTA, TODAS, pode, podeTela, aplicarMenu, nome, get papel() { return papel; }, set papel(v) { papel = v; } };
})();
