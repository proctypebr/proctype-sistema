/* Dados de referência da PROCTYPE: tabela de preços, planos, etapas e formulários.
   Fonte: notas do vault (03 - Preços, 05 - Operação, 06 - Briefings, 16 - Formulários).
   Tabela de TESTE aprovada em 08/12/2026, válida até 31/01/2027: Cardápio QR R$ 297
   (+ atualização opcional R$ 49/mês), Google Meu Negócio R$ 147, Agendamento PROCTYPE
   (setup) R$ 297 (mensalidade R$ 89 mantida), Pacote Restaurante novo R$ 597.
   Institucional R$ 1.490, Loja completa R$ 1.990, Manutenção R$ 99/149/249 — iguais
   aos do cérebro. Os packs de vídeo ainda divergem do cérebro e ficam para decisão
   dos CEOs (ver docs/crm.md). */
window.REF = window.REF || {};

REF.config = {
  empresa: 'PROCTYPE', slogan: 'O padrão certo para construir software.',
  linhas: 'Sites · Sistemas · Vídeos 3D', whatsapp: '+55 12 99755-5079', email: 'proctypebr@gmail.com',
  instagram: '@proctypebr', site: 'proctype.com.br', cidade: 'Atendimento em todo o Brasil',
  socioA: 'Sócio A', socioB: 'Sócio B', responsavelRecibo: '', cpfRecibo: '', cidadeRecibo: '',
  valorHora: 50, risco: 1.2, impostos: 10, caixa: 15, reinvest: 10, socios: 65, splitA: 50,
  taxaCartao: 5, taxaParcelado: 7, parcelasCartao: 3, descontoPix: 5, validadeDias: 7,
  metaMensal: 3077, retiradaDesejada: 2000, conversao: 1.5,
  numOrc: 1, numRecibo: 1, numProjeto: 1, numDoc: 0,
  estadoCivil: '', enderecoContratado: '', pixChave: '', pixTipo: '', pixTitular: '',
  urlFormulario: '', endpoint: '', chave: ''
};

const S = (id, cat, nome, preco, horas, custo, risco, prazo, inclui) => ({ id, cat, nome, preco, horas, custo, risco, tipo: 'unico', prazo, inclui });
const M = (id, cat, nome, preco, custo, limite, inclui) => ({ id, cat, nome, preco, horas: 0, custo, risco: 1, tipo: 'mensal', limite, inclui });

REF.catalogo = [
  S('onepage', 'Sites', 'Site One-page / Landing page', 497, 7, 15, 1.2, '5 dias úteis', ['Página com até 7 seções (início, serviços, galeria, depoimentos, mapa e contato)', 'Botão de WhatsApp + formulário de contato', 'Versão para celular e otimização para o Google', 'Publicação no seu domínio + Google Search Console', '2 rodadas de ajustes']),
  S('institucional', 'Sites', 'Site institucional (até 5 páginas)', 1490, 15, 20, 1.3, '7 a 14 dias', ['Até 5 páginas (ex.: início, sobre, serviços, blog/galeria, contato)', 'Botão de WhatsApp + formulário', 'Versão para celular e SEO básico', 'Publicação no seu domínio', '2 rodadas de ajustes']),
  S('pagina_extra', 'Sites', 'Página extra', 120, 2, 0, 1.2, '+1 dia', ['Página adicional no padrão do site']),
  S('blog', 'Sites', 'Blog configurado', 200, 3, 0, 1.2, '+2 dias', ['Blog com categorias e 1 post modelo']),
  S('redesign', 'Sites', 'Redesign de site existente', 450, 8, 10, 1.3, '7 dias', ['Novo visual para o site atual', 'Ajuste para celular e velocidade']),
  S('vitrine', 'Lojas', 'Vitrine "só divulgação" (botão Whats por produto)', 597, 9, 15, 1.2, '7 dias', ['Vitrine de produtos com botão de WhatsApp por item', 'Categorias e busca', 'Versão para celular']),
  S('catalogo', 'Lojas', 'Catálogo com carrinho → WhatsApp (até 50 itens)', 790, 12, 15, 1.3, '7 a 10 dias', ['Catálogo com carrinho que envia o pedido pelo WhatsApp', 'Até 50 produtos cadastrados', 'Categorias, variações e busca']),
  S('cardapio', 'Lojas', 'Cardápio digital QR Code', 297, 6, 10, 1.2, '5 dias', ['Cardápio digital com categorias e fotos', 'QR Code para mesas', 'Pedido pelo WhatsApp', 'Atualização opcional por R$ 49/mês']),
  S('painel_admin', 'Lojas', 'Painel admin p/ o cliente editar produtos', 300, 5, 0, 1.3, '+3 dias', ['Painel para editar produtos e preços sozinho']),
  S('loja_completa', 'Lojas', 'Loja completa em plataforma (até 30 produtos)', 1990, 18, 20, 1.3, '10 a 14 dias', ['Configuração da loja na plataforma (conta no nome do cliente)', 'Até 30 produtos cadastrados', 'Pagamento, frete e políticas configurados']),
  S('cadastro20', 'Lojas', 'Cadastro extra de produtos (lote de 20)', 80, 1.2, 0, 1.2, '+1 dia', ['Cadastro de 20 produtos']),
  S('agenda_n1', 'Sistemas', 'Agendamento nível 1 (ferramenta pronta configurada)', 297, 4, 10, 1.2, '3 dias', ['Configuração de ferramenta de agendamento pronta', 'Serviços, horários e profissionais cadastrados']),
  S('agenda_setup', 'Sistemas', 'Agendamento PROCTYPE (setup)', 297, 11, 20, 1.3, '7 dias', ['Sistema de agendamento PROCTYPE configurado', 'Serviços, profissionais e horários', 'Link para bio do Instagram e Google']),
  S('sob_medida', 'Sistemas', 'Sistema sob medida (a partir de)', 2000, 22, 50, 1.5, 'por fases', ['Escopo definido em diagnóstico', 'Entregas por fases (MVP primeiro)']),
  S('hora_tecnica', 'Sistemas', 'Hora técnica avulsa', 60, 1, 0, 1, '—', ['Ajustes fora de plano (mín. 1 h)']),
  S('video15', 'Vídeos', 'Vídeo IA 3D curto (até 15 s)', 120, 1.5, 15, 1.2, '48 h', ['1 vídeo até 15 s em 9:16', 'Roteiro + 1 rodada de ajuste']),
  S('video30', 'Vídeos', 'Vídeo IA 3D estendido (até 30 s)', 180, 2.2, 20, 1.2, '3 dias', ['1 vídeo até 30 s', 'Roteiro + 1 rodada de ajuste']),
  S('video60', 'Vídeos', 'Vídeo 60 s / explicativo', 280, 3.5, 30, 1.2, '4 dias', ['1 vídeo até 60 s', 'Roteiro + 1 rodada de ajuste']),
  S('logo_animado', 'Vídeos', 'Logo animado 3D (5–8 s)', 150, 1.8, 15, 1.2, '3 dias', ['Abertura com o logo em 3D']),
  S('locucao', 'Vídeos', 'Locução com IA (adicional)', 30, 0.3, 5, 1.2, '—', ['Locução com voz de IA']),
  S('formato_extra', 'Vídeos', 'Versão extra de formato (1:1, 16:9)', 20, 0.2, 0, 1.2, '—', ['Versão em outro formato']),
  S('pack4', 'Vídeos', 'Pack 4 vídeos (15 s)', 400, 4.8, 50, 1.2, 'até 90 dias', ['4 vídeos até 15 s (R$ 100 cada)', 'Roteiros aprovados em lote', 'Uso em até 90 dias']),
  S('pack8', 'Vídeos', 'Pack 8 vídeos (15 s) ⭐', 720, 8.5, 90, 1.2, 'até 90 dias', ['8 vídeos até 15 s (R$ 90 cada)', 'Roteiros aprovados em lote', 'Uso em até 90 dias']),
  S('pack12', 'Vídeos', 'Pack 12 vídeos (15 s)', 960, 12, 120, 1.2, 'até 90 dias', ['12 vídeos até 15 s (R$ 80 cada)', 'Roteiros aprovados em lote', 'Uso em até 90 dias']),
  S('gmn', 'Extras', 'Google Meu Negócio (criação/otimização)', 147, 2.5, 0, 1.2, '3 dias', ['Perfil no Google criado/otimizado', 'Fotos, horários, serviços e categoria']),
  S('biolink', 'Extras', 'Bio link personalizado', 97, 1.2, 0, 1.2, '2 dias', ['Página de links com a sua marca']),
  S('fotos_ia', 'Extras', 'Fotos de produto melhoradas com IA (10)', 120, 1.5, 10, 1.2, '3 dias', ['10 fotos tratadas com IA']),
  S('copy', 'Extras', 'Textos do site (copywriting completo)', 150, 2, 0, 1.2, '+2 dias', ['Todos os textos do site escritos']),
  S('start_local', 'Combos', 'Combo START LOCAL', 690, 9, 15, 1.2, '7 dias', ['One-page', 'Google Meu Negócio', 'Bio link personalizado', '1 mês de manutenção Básico grátis']),
  S('presenca_pro', 'Combos', 'Combo PRESENÇA PRO ⭐', 1190, 14, 45, 1.2, '10 dias', ['One-page ou catálogo com WhatsApp', 'Google Meu Negócio', '2 vídeos IA 3D (15 s)', 'Logo animado', '2 meses de manutenção Básico grátis']),
  S('agenda_cheia', 'Combos', 'Combo AGENDA CHEIA (+ R$ 89/mês)', 1390, 16, 20, 1.3, '10 dias', ['One-page', 'Sistema de agendamento PROCTYPE (setup)', 'Google Meu Negócio', '2 vídeos IA 3D', 'Mensalidade do sistema à parte (R$ 89/mês, manutenção incluída)']),
  S('loja_combo', 'Combos', 'Combo LOJA COMPLETA', 1790, 22, 80, 1.3, '14 dias', ['Loja em plataforma (até 30 produtos)', '4 vídeos de produto IA 3D', '10 fotos de produto com IA', 'Google Meu Negócio']),
  S('lancamento', 'Combos', 'Combo LANÇAMENTO (campanha)', 790, 10, 45, 1.2, '7 dias', ['Landing page de campanha', '3 vídeos IA (anúncio, contagem regressiva, depoimento)', 'Ativa por 60 dias']),
  S('pacote_restaurante', 'Combos', 'Pacote Restaurante', 597, 12, 30, 1.2, '7 a 10 dias', ['Site simples (one-page)', 'Cardápio digital QR Code', 'Google Meu Negócio', 'QR Code para mesas']),
  M('manut_basico', 'Planos mensais', 'Manutenção Básico', 99, 2, '2 alterações/mês', ['Hospedagem gerenciada + SSL', 'Monitoramento + backup', '2 alterações/mês · 72 h úteis']),
  M('manut_pro', 'Planos mensais', 'Manutenção Pro ⭐', 149, 2, '5 alterações/mês', ['Hospedagem gerenciada + SSL', 'Monitoramento + backup', '5 alterações/mês · 48 h úteis', 'Relatório mensal', '5% off em novos serviços']),
  M('manut_premium', 'Planos mensais', 'Manutenção Premium', 249, 5, '10 alterações + 1 vídeo', ['Tudo do Pro', '10 alterações/mês · 24 h úteis', 'Google Meu Negócio (1 post/semana)', '1 vídeo IA 15 s/mês', '10% off em novos serviços']),
  M('assin_onepage', 'Planos mensais', 'One-page por assinatura (12 meses)', 99, 2, 'fidelidade 12 meses', ['One-page + manutenção Pro', 'Sem entrada · fidelidade 12 meses']),
  M('assin_catalogo', 'Planos mensais', 'Catálogo por assinatura (12 meses)', 129, 3, 'fidelidade 12 meses', ['Catálogo WhatsApp + painel + manutenção Pro']),
  M('assin_agenda', 'Planos mensais', 'Agenda por assinatura (12 meses)', 149, 5, 'fidelidade 12 meses', ['One-page + agendamento PROCTYPE + manutenção']),
  M('cardapio_atualizacao', 'Planos mensais', 'Atualização do cardápio (opcional)', 49, 1, 'atualização mensal', ['Atualização de itens, preços e fotos do cardápio', 'QR Code continua o mesmo']),
  M('video_start', 'Planos mensais', 'Vídeo Start (2 vídeos/mês)', 200, 20, '2 × 15 s', ['2 vídeos de 15 s por mês']),
  M('video_pro', 'Planos mensais', 'Vídeo Pro (4 vídeos/mês) ⭐', 360, 40, '4 × 15 s', ['4 vídeos de 15 s por mês']),
  M('video_max', 'Planos mensais', 'Vídeo Max (8 vídeos/mês)', 640, 80, '8 × 15 s', ['8 vídeos de 15 s por mês']),
  M('video_max_estr', 'Planos mensais', 'Vídeo Max + Estratégia', 790, 90, '8 vídeos + calendário', ['8 vídeos + calendário de postagem + legendas']),
  M('agenda_solo', 'Planos mensais', 'Agendamento Solo (1 profissional)', 69, 5, 'suporte leve', ['Sistema de agendamento · 1 profissional']),
  M('agenda_equipe', 'Planos mensais', 'Agendamento Equipe (até 4) ⭐', 89, 5, 'suporte leve', ['Sistema de agendamento · até 4 profissionais', 'Manutenção do site incluída']),
  M('agenda_studio', 'Planos mensais', 'Agendamento Studio (até 10)', 149, 8, 'suporte leve', ['Sistema de agendamento · até 10 profissionais']),
  M('presenca_total', 'Planos mensais', 'Combo mensal Presença Total', 399, 42, 'manut. Pro + Vídeo Pro', ['Manutenção Pro + Vídeo Pro']),
  M('automatico', 'Planos mensais', 'Combo mensal Negócio no Automático', 339, 27, 'agenda + manut. + vídeo', ['Agendamento Equipe + Manutenção Pro + Vídeo Start'])
];

REF.etapasCliente = [
  ['lead', 'Lead', ''], ['contato', 'Em conversa', ''], ['proposta', 'Proposta enviada', 'pur'],
  ['negociacao', 'Negociação', 'warn'], ['fechado', 'Cliente', 'ok'], ['perdido', 'Perdido', 'bad']
];
REF.classif = [['quente', '🟢 Quente'], ['morno', '🟡 Morno'], ['frio', '🔴 Frio']];
REF.origens = ['Instagram', 'WhatsApp', 'Google Maps', 'Indicação', 'Site', 'Prospecção ativa', 'Outro'];

REF.etapasProjeto = [
  ['entrada', 'Aguardando entrada'], ['briefing', 'Briefing e materiais'], ['producao', 'Produção'],
  ['revisao', 'Revisão do cliente'], ['entrega', 'Publicação / entrega'], ['concluido', 'Concluído']
];
REF.checklistProjeto = [
  'Contrato assinado', 'Entrada recebida', 'Briefing + materiais completos (prazo começa)', 'Prévia enviada',
  'Ajustes rodada 1', 'Ajustes rodada 2', 'QA interno (Checklist de Entrega)', 'Pagamento final recebido',
  'Publicado / entregue', 'Termo de aceite + recibo', 'Oferta de plano mensal'
];
REF.statusOrc = [['rascunho', 'Rascunho', ''], ['enviado', 'Enviado', 'pur'], ['aprovado', 'Aprovado', 'ok'], ['recusado', 'Recusado', 'bad'], ['expirado', 'Expirado', 'warn']];

REF.catEntrada = ['Receita-Projeto', 'Receita-Recorrente', 'Outras entradas'];
REF.catSaida = ['Freelancer', 'Ferramenta/Assinatura', 'Marketing', 'Materiais', 'Domínio/Hospedagem', 'Impostos', 'Retirada sócios', 'Outras saídas'];
REF.formasPag = ['Pix', 'Cartão', 'Link de pagamento', 'Boleto', 'Dinheiro', 'Transferência'];
REF.tiposEvento = [['reuniao', 'Reunião'], ['retorno', 'Follow-up / retorno'], ['entrega', 'Entrega'], ['tarefa', 'Tarefa'], ['receber', 'Cobrança'], ['pagar', 'Pagamento'], ['outro', 'Outro']];

/* ---------- Dados de exemplo (opcional) ---------- */
REF.exemplo = function () {
  const t = new Date(); const y = t.getFullYear(), m = t.getMonth();
  const d = (day, mo = 0) => { const x = new Date(y, m + mo, day); return x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); };
  return {
    clientes: [
      { id: 'c1', nome: 'Rafael Souza', empresa: 'Barbearia Navalha de Ouro', nicho: 'Barbearia', whatsapp: '12 99999-0001', email: '', instagram: '@navalhadeouro', cidade: 'Taubaté/SP', etapa: 'fechado', classif: 'quente', origem: 'Instagram', proximo: 'Enviar prévia da agenda', retorno: d(3, 1), obs: 'Quer acabar com o vai-e-vem de horário no WhatsApp.', historico: [{ data: d(2), txt: 'Primeira conversa pelo Instagram' }], criado: d(1) },
      { id: 'c2', nome: 'Dra. Paula Lima', empresa: 'Clínica Pele Viva', nicho: 'Estética', whatsapp: '12 99999-0002', email: 'contato@peleviva.com', instagram: '@clinicapeleviva', cidade: 'São José dos Campos/SP', etapa: 'fechado', classif: 'quente', origem: 'Indicação', proximo: 'Cobrar 2ª parcela', retorno: d(26), obs: '', historico: [], criado: d(1) },
      { id: 'c3', nome: 'Marcos Pet', empresa: 'Pet Feliz Banho e Tosa', nicho: 'Pet shop', whatsapp: '12 99999-0003', email: '', instagram: '@petfeliz', cidade: 'Jacareí/SP', etapa: 'fechado', classif: 'morno', origem: 'Google Maps', proximo: 'Relatório mensal', retorno: d(10, 1), obs: '', historico: [], criado: d(1) },
      { id: 'c4', nome: 'Giovana', empresa: 'Doce Encanto Confeitaria', nicho: 'Confeitaria', whatsapp: '12 99999-0004', email: '', instagram: '@doceencanto', cidade: 'Campinas/SP', etapa: 'proposta', classif: 'quente', origem: 'Instagram', proximo: 'Follow-up da proposta de vídeos', retorno: d(Math.min(28, t.getDate() + 2)), obs: 'Vídeos de Natal', historico: [], criado: d(5) },
      { id: 'c5', nome: 'Carlos', empresa: 'Pizzaria do Bairro', nicho: 'Delivery', whatsapp: '12 99999-0005', email: '', instagram: '', cidade: 'Belo Horizonte/MG', etapa: 'lead', classif: 'morno', origem: 'Prospecção ativa', proximo: 'Mandar prévia do cardápio', retorno: d(Math.min(28, t.getDate() + 4)), obs: '', historico: [], criado: d(8) }
    ],
    orcamentos: [
      { id: 'o1', numero: y + '-001', clienteId: 'c1', titulo: 'Agenda Cheia para a Barbearia', data: d(3), validade: d(10), status: 'aprovado', itens: [{ ref: 'agenda_cheia', desc: 'Combo AGENDA CHEIA', qtd: 1, unit: 1390, mensal: false }, { ref: 'agenda_equipe', desc: 'Agendamento Equipe (até 4)', qtd: 1, unit: 89, mensal: true }], desconto: 0, condicao: '50/50', prazo: '10 dias úteis após o material', obs: '', inclui: '', naoInclui: '', projetoId: 'p1' },
      { id: 'o2', numero: y + '-002', clienteId: 'c4', titulo: 'Vídeos de Natal', data: d(Math.max(1, t.getDate() - 2)), validade: d(Math.min(28, t.getDate() + 5)), status: 'enviado', itens: [{ ref: 'pack8', desc: 'Pack 8 vídeos (15 s)', qtd: 1, unit: 720, mensal: false }, { ref: 'locucao', desc: 'Locução com IA', qtd: 2, unit: 30, mensal: false }], desconto: 0, condicao: '100%', prazo: 'até 90 dias', obs: '', inclui: '', naoInclui: '' }
    ],
    projetos: [
      { id: 'p1', numero: 1, clienteId: 'c1', orcamentoId: 'o1', titulo: 'Agenda Cheia — Barbearia Navalha', servico: 'Combo AGENDA CHEIA', etapa: 'producao', inicio: d(4), entrega: d(Math.min(28, t.getDate() + 3)), valor: 1390, responsavel: 'Sócio A', check: [true, true, true, true, false, false, false, false, false, false, false], links: { previa: '', producao: '', drive: '' }, notas: '', pedidos: [] },
      { id: 'p2', numero: 2, clienteId: 'c2', titulo: 'Site institucional — Clínica Pele Viva', servico: 'Site institucional', etapa: 'revisao', inicio: d(1), entrega: d(Math.min(28, t.getDate() + 1)), valor: 1490, responsavel: 'Sócio A', check: [true, true, true, true, true, false, false, false, false, false, false], links: {}, notas: '', pedidos: [] },
      { id: 'p3', numero: 3, clienteId: 'c3', titulo: 'Manutenção Pro — Pet Feliz', servico: 'Manutenção Pro', etapa: 'concluido', inicio: d(1, -1), entrega: d(5, -1), valor: 0, responsavel: 'Sócio B', check: Array(11).fill(true), links: {}, notas: '', pedidos: [{ data: d(6), txt: 'Trocar foto da equipe', feito: true }] }
    ],
    contas: [
      { id: 'r1', natureza: 'receber', clienteId: 'c1', projetoId: 'p1', desc: 'Agenda Cheia · entrada 50%', categoria: 'Receita-Projeto', valor: 695, venc: d(4), status: 'pago', pagoEm: d(4), forma: 'Pix', lancId: 'l1' },
      { id: 'r2', natureza: 'receber', clienteId: 'c1', projetoId: 'p1', desc: 'Agenda Cheia · final 50%', categoria: 'Receita-Projeto', valor: 695, venc: d(Math.min(28, t.getDate() + 3)), status: 'aberto' },
      { id: 'r3', natureza: 'receber', clienteId: 'c2', projetoId: 'p2', desc: 'Site institucional · final 50%', categoria: 'Receita-Projeto', valor: 745, venc: d(Math.max(1, t.getDate() - 5)), status: 'aberto' },
      { id: 'r4', natureza: 'receber', clienteId: 'c3', desc: 'Manutenção Pro · mensalidade', categoria: 'Receita-Recorrente', valor: 149, venc: d(10), status: 'pago', pagoEm: d(10), forma: 'Pix', lancId: 'l3', recId: 'rc1', comp: (y + '-' + String(m + 1).padStart(2, '0')) },
      { id: 'pg1', natureza: 'pagar', desc: 'Freelancer edição (2 vídeos)', categoria: 'Freelancer', valor: 80, venc: d(Math.min(28, t.getDate() + 6)), status: 'aberto' }
    ],
    lancamentos: [
      { id: 'l1', data: d(4), tipo: 'entrada', desc: 'Barbearia Navalha · 50% Agenda Cheia', categoria: 'Receita-Projeto', valor: 695, forma: 'Pix', clienteId: 'c1', recibo: y + '-001' },
      { id: 'l2', data: d(5), tipo: 'saida', desc: 'Cartões de visita (100 un.)', categoria: 'Materiais', valor: 45, forma: 'Pix' },
      { id: 'l3', data: d(10), tipo: 'entrada', desc: 'Pet Feliz · Manutenção Pro', categoria: 'Receita-Recorrente', valor: 149, forma: 'Pix', clienteId: 'c3', recibo: y + '-002' }
    ],
    recorrentes: [
      { id: 'rc1', clienteId: 'c3', plano: 'Manutenção Pro', valor: 149, dia: 10, inicio: d(1, -1), fim: d(1, 2), ativo: true },
      { id: 'rc2', clienteId: 'c1', plano: 'Agendamento Equipe', valor: 89, dia: 10, inicio: d(1, 1), fim: d(1, 12), ativo: true }
    ],
    assinaturas: [
      { id: 'a1', nome: 'Registro.br — proctype.com.br', para: 'Domínio', valor: 40, ciclo: 'anual', venc: d(15, 3), resp: 'Sócio A', ativo: true },
      { id: 'a2', nome: 'Canva', para: 'Artes', valor: 0, ciclo: 'mensal', venc: '', resp: 'Sócio B', ativo: true }
    ],
    eventos: [
      { id: 'e1', data: d(Math.min(28, t.getDate() + 1)), hora: '10:00', titulo: 'Reunião de diagnóstico — Pizzaria do Bairro', tipo: 'reuniao', clienteId: 'c5', obs: 'Google Meet', feito: false },
      { id: 'e2', data: d(Math.min(28, t.getDate() + 2)), hora: '15:00', titulo: 'Enviar prévia da agenda online', tipo: 'tarefa', clienteId: 'c1', obs: '', feito: false }
    ],
    formularios: [
      { id: 'f1', tipo: 'previa', clienteId: 'c5', data: d(8), respostas: { P01: 'Pizzaria do Bairro', P02: 'Pizza artesanal com delivery', P03: 'Centro, Belo Horizonte', P04: '31 99999-0005', P06: ['Mostrar produtos/cardápio', 'Receber mensagens no WhatsApp'], P08: 'Moderno e escuro', P09: 'Margherita R$ 49\nCalabresa R$ 45\nQuatro queijos R$ 55' } }
    ],
    _cfg: { numOrc: 3, numRecibo: 3, numProjeto: 4 }
  };
};
