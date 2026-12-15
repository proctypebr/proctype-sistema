/* Definição dos formulários — usada pelo sistema E pela página que o cliente preenche. */
window.REF = window.REF || {};
(function () {
const q = (c, t, type = 'text', extra = {}) => Object.assign({ c, t, type }, extra);
REF.formularios = [
  { id: 'qualificacao', nome: 'Qualificação (primeira conversa)', icon: '📋', uso: 'Vendas · 5–10 min',
    desc: 'Descobrir se vale a pena, o que vender e quanto o cliente pode investir. Escolha 5–8 perguntas conforme a conversa.',
    secoes: [
      { t: 'O negócio', qs: [q('Q01', 'O que vocês vendem/fazem e há quanto tempo?', 'area'), q('Q02', 'Quem é o cliente típico?'), q('Q03', 'Atendem só na loja, em domicílio, delivery, online?'), q('Q04', 'Quantas pessoas trabalham com você?')] },
      { t: 'Situação atual (a dor)', qs: [q('Q05', 'Como os clientes encontram vocês hoje?', 'check', { opts: ['Indicação', 'Instagram', 'Google', 'Passando na frente', 'Outro'] }), q('Q06', 'Como recebem pedidos/agendamentos? Quanto tempo isso toma do dia?', 'area'), q('Q07', 'Já perdeu cliente por demorar a responder ou não ser encontrado?'), q('Q08', 'Já teve site? O que aconteceu com ele?'), q('Q09', 'O que mais incomoda hoje na divulgação/atendimento?', 'area')] },
      { t: 'Objetivo (o resultado)', qs: [q('Q10', 'Se fizermos um trabalho perfeito, o que muda daqui a 3 meses?', 'area'), q('Q11', 'Tem alguma meta? (ex.: +20 clientes/mês)'), q('Q12', 'Algum concorrente ou site que admira?')] },
      { t: 'Decisão e orçamento', qs: [q('Q13', 'Quem decide junto com você?'), q('Q14', 'Para quando precisa pronto? Alguma data importante?'), q('Q15', 'Faixa de investimento', 'text', { hint: 'Projetos vão de R$ 120 num vídeo até R$ 1.500 num pacote completo' }), q('Q16', 'Prefere pagar de uma vez ou por mensalidade?', 'radio', { opts: ['De uma vez', 'Parcelado', 'Mensalidade (assinatura)'] })] },
      { t: '🚦 Classificação do lead', classif: true, qs: [
        q('C1', 'Dor', 'radio', { opts: ['Clara e urgente', 'Existe, sem urgência', '"Só curiosidade"'] }),
        q('C2', 'Orçamento', 'radio', { opts: ['Tem/aceita a faixa', 'Precisa de assinatura', 'Quer de graça'] }),
        q('C3', 'Decisor', 'radio', { opts: ['É ele', 'Precisa consultar', 'Não sabe'] }),
        q('C4', 'Prazo', 'radio', { opts: ['< 30 dias', '1–3 meses', 'Indefinido'] })] }
    ] },
  { id: 'previa', nome: 'Prévia do site', icon: '👀', uso: 'Antes de fechar · 5 min',
    desc: 'São só 10 perguntas. Com elas montamos um exemplo de como o site pode ficar, sem compromisso.',
    secoes: [{ t: 'Dados para a prévia', qs: [
      q('P01', 'Nome do seu negócio', 'text', { req: 1 }), q('P02', 'O que você vende ou faz?', 'area', { req: 1 }), q('P03', 'Bairro e cidade', 'text', { req: 1 }),
      q('P04', 'WhatsApp para contato', 'text', { req: 1 }), q('P05', 'Instagram (se tiver)'),
      q('P06', 'O que você mais quer que o site faça?', 'check', { req: 1, opts: ['Aparecer no Google', 'Receber mensagens no WhatsApp', 'Mostrar produtos/cardápio', 'Receber agendamentos', 'Passar mais profissionalismo', 'Vender online'] }),
      q('P07', 'Quais cores combinam com o seu negócio?'), q('P08', 'Que estilo você prefere?', 'radio', { opts: ['Moderno e escuro', 'Claro e clean', 'Colorido e alegre', 'Elegante/luxo', 'Rústico/artesanal', 'Deixo com vocês'] }),
      q('P09', '3 produtos/serviços principais (com preço, se quiser mostrar)', 'area'), q('IMG01', 'Seu logo (se não tiver, tudo bem)', 'arquivo'), q('IMG02', 'Até 3 fotos do negócio ou dos produtos', 'arquivo'), q('P10', 'Algum site que você acha bonito?')] }] },
  { id: 'site', nome: 'Briefing de Site', icon: '🌐', uso: 'Depois de fechar · 10 min',
    desc: 'One-page, institucional ou landing page. Quanto mais detalhes, mais o site vai ter a cara do cliente.',
    secoes: [
      { t: 'Dados da empresa', qs: [q('S01', 'Nome da empresa (como deve aparecer no site)', 'text', { req: 1 }), q('S02', 'Responsável e cargo'), q('S03', 'WhatsApp para o botão do site'), q('S04', 'E-mail para receber os contatos do formulário'), q('S05', 'Endereço completo e bairros/cidades que atende', 'area'), q('S06', 'Horário de funcionamento'), q('S07', 'Instagram / Facebook / TikTok / outros links'), q('S08', 'Já possui domínio? Qual e onde foi registrado?'), q('S09', 'CNPJ ou CPF para registro do domínio (o domínio será seu)')] },
      { t: 'O negócio', qs: [q('S10', 'Descreva sua empresa em 3 a 5 frases', 'area'), q('S11', 'Produtos/serviços para mostrar (com descrição e preço)', 'area'), q('S12', 'Principal diferencial: por que o cliente escolhe você?', 'area'), q('S13', 'Quem é o cliente ideal?'), q('S14', 'As 5 dúvidas mais perguntadas (vira o FAQ)', 'area'), q('S15', 'Depoimentos/avaliações que podemos usar', 'area'), q('S16', 'Números que impressionam (anos, clientes, avaliações)')] },
      { t: 'Objetivo do site', qs: [q('S17', 'Principal ação do visitante', 'check', { opts: ['Chamar no WhatsApp', 'Agendar', 'Pedir orçamento', 'Comprar', 'Ligar', 'Ir até a loja'] }), q('S18', 'Promoção ou serviço para destacar'), q('S19', 'Seções desejadas', 'check', { opts: ['Sobre', 'Serviços', 'Galeria', 'Depoimentos', 'Equipe', 'FAQ', 'Mapa', 'Blog'] })] },
      { t: 'Visual', qs: [q('S20', 'Logotipo (PNG ou SVG, de boa qualidade)', 'arquivo'), q('S21', 'Cores da marca (ou que gosta/não gosta)'), q('S22', '3 sites que acha bonitos e o que gosta neles', 'area'), q('S23', 'Sites de concorrentes'), q('S24', 'Estilo desejado', 'radio', { opts: ['Moderno/tecnológico', 'Elegante/luxo', 'Divertido/colorido', 'Minimalista', 'Rústico/aconchegante', 'Outro'] }), q('S25', 'Tem fotos profissionais? Ou prefere banco/IA?')] },
      { t: 'Extras', qs: [q('S26', 'Precisa de', 'check', { opts: ['Vídeo no topo (IA 3D)', 'Google Meu Negócio', 'E-mail profissional', 'Manutenção mensal'] }), q('S27', 'Data ideal para o site estar no ar', 'date'), q('S28', 'Algo mais que devemos saber?', 'area'), q('S29', 'Autoriza usar o site no portfólio da PROCTYPE?', 'radio', { opts: ['Sim', 'Não'] })] }
    ] },
  { id: 'loja', nome: 'Briefing de Loja / Cardápio', icon: '🛍️', uso: 'Depois de fechar · 15 min',
    desc: 'Vitrine, catálogo com WhatsApp, cardápio digital ou loja completa.',
    secoes: [
      { t: 'Tipo de loja', qs: [q('L01', 'Como quer vender?', 'radio', { opts: ['Vitrine (só divulgação)', 'Catálogo com carrinho → WhatsApp', 'Cardápio digital QR Code', 'Loja completa (checkout + frete)'] }), q('L02', 'Já vende online hoje? Onde?'), q('L03', 'Quantos pedidos por semana, em média?')] },
      { t: 'Produtos', qs: [q('L04', 'Quantos produtos/itens no total? Quantas categorias?'), q('L05', 'Os produtos têm variações? (tamanho, cor, sabor, adicionais)'), q('L06', 'Planilha de produtos (nome · categoria · descrição · preço · variações · foto)', 'arquivo'), q('L07', 'Os preços mudam com frequência? Quem vai atualizar?'), q('L08', 'Tem controle de estoque hoje? Como?')] },
      { t: 'Pedidos, pagamento e entrega', qs: [q('L09', 'Formas de pagamento aceitas', 'check', { opts: ['Pix', 'Cartão', 'Dinheiro', 'Boleto'] }), q('L10', 'Entrega', 'check', { opts: ['Retirada', 'Entrega própria', 'Correios/transportadora', 'Motoboy app'] }), q('L11', 'Pedido mínimo? Horário para pedidos?'), q('L12', '(Loja completa) Conta em Mercado Pago/PagBank? CNPJ ou CPF?'), q('L13', '(Loja completa) Política de troca e devolução', 'area'), q('L14', '(Cardápio) Quantas mesas? Precisa imprimir os QR Codes?')] },
      { t: 'Operação', qs: [q('L15', 'Quem vai receber os pedidos (WhatsApp de quem)?'), q('L16', 'Precisa de painel para alterar produtos/preços?', 'radio', { opts: ['Sim', 'Não'] }), q('L17', 'Precisa de fotos melhores dos produtos (IA)?', 'radio', { opts: ['Sim', 'Não'] }), q('L18', 'Quer vídeos 3D de produtos?', 'radio', { opts: ['Sim', 'Não'] })] }
    ] },
  { id: 'agendamento', nome: 'Briefing de Agendamento', icon: '📅', uso: 'Depois de fechar · 10 min',
    desc: 'Sistema de agendamento online (barbearia, clínica, estética, aulas).',
    secoes: [{ t: 'Configuração da agenda', qs: [
      q('A01', 'Serviços: nome · duração · preço · intervalo', 'area'), q('A02', 'Profissionais: nome · serviços · dias e horários', 'area'), q('A03', 'Horário de funcionamento e pausas'),
      q('A04', 'Antecedência: até quantos dias e mínimo quantas horas antes?'), q('A05', 'Cliente pode cancelar/remarcar sozinho? Até quando?'),
      q('A06', 'Precisa de pagamento antecipado/sinal?', 'radio', { opts: ['Sim', 'Não'] }), q('A07', 'Como quer ser avisado de novos agendamentos?', 'check', { opts: ['WhatsApp', 'E-mail', 'Painel'] }),
      q('A08', 'Lembrete automático para o cliente final', 'check', { opts: ['E-mail', 'WhatsApp (custo de API)'] }), q('A09', 'Dados que o cliente final informa', 'check', { opts: ['Nome', 'Telefone', 'E-mail', 'Observação'] }),
      q('A10', 'Usa algum sistema hoje? Precisa importar clientes?'), q('A11', 'Quantos agendamentos por semana?'), q('A12', 'Onde o link vai aparecer?', 'check', { opts: ['Bio do Instagram', 'Site', 'Google'] }), q('IMG01', 'Fotos dos profissionais e do espaço', 'arquivo')] }] },
  { id: 'reservas', nome: 'Novo site e gestão completa', icon: '🎟️', uso: 'Diagnóstico · 15 min',
    desc: 'Day use, parques e chácaras. Marque o que fizer sentido; o que não souber, deixe em branco e conversamos depois.',
    secoes: [
      { t: 'Funcionamento e vagas', qs: [
        q('R01', 'Nome do negócio e do responsável', 'text', { req: 1 }),
        q('R02', 'Como recebem as reservas hoje?', 'check', { opts: ['WhatsApp', 'Telefone', 'Instagram', 'No local', 'Outro'] }),
        q('R03', 'Em quais dias abrem?', 'check', { opts: ['Sábado', 'Domingo', 'Feriados', 'Dias de semana', 'Datas específicas'] }),
        q('R04', 'Quantas vagas por dia?', 'text', { req: 1 }),
        q('R05', 'Quem vai entrar no painel para alterar as vagas e fechar datas?'),
        q('R06', 'Valores da entrada (adulto, criança, isenções) e o que está incluso', 'area', { req: 1 })] },
      { t: 'Pagamento pelo site (InfinitePay)', qs: [
        q('R07', 'O pagamento é sempre do valor total no site?', 'radio', { opts: ['Sim, total', 'Aceitamos sinal', 'O cliente escolhe'] }),
        q('R08', 'Formas aceitas no site', 'check', { opts: ['Pix', 'Cartão de crédito', 'Cartão de débito'] }),
        q('R09', 'Regras de cancelamento, remarcação e dia de chuva', 'area'),
        q('R10', 'O que mais pode ser pago junto com a reserva? (ex.: passeios extras)', 'area')] },
      { t: 'Comanda digital no local', qs: [
        q('R11', 'Como o cliente vai se identificar no local?', 'radio', { opts: ['QR Code', 'Cartão ou pulseira NFC', 'Os dois', 'Quero uma sugestão'] }),
        q('R12', 'Como a comanda será paga?', 'radio', { opts: ['Acerta na saída', 'Paga a cada pedido', 'Coloca crédito antes', 'Quero uma sugestão'] }),
        q('R13', 'Onde há vendas dentro do local?', 'check', { opts: ['Restaurante', 'Bar ou quiosque', 'Passeios e atrações', 'Loja'] }),
        q('R14', 'Quantos pontos de venda e quantos atendentes em um dia cheio?'),
        q('R15', 'Lista de produtos e preços vendidos no local', 'area'),
        q('R16', 'Como é a internet (Wi-Fi ou sinal de celular) nesses pontos?', 'radio', { opts: ['Boa em todos', 'Falha em alguns', 'Ruim'] }),
        q('R17', 'Usam maquininha, impressora ou algum sistema de caixa? Quais?')] },
      { t: 'Gestão do negócio', qs: [
        q('R21', 'O que o sistema de gestão deve controlar?', 'check', { opts: ['Reservas e vagas', 'Caixa e financeiro', 'Contas a pagar', 'Estoque', 'Produtos e preços', 'Equipe e permissões', 'Cadastro de clientes'] }),
        q('R22', 'Quem vai usar o sistema e o que cada pessoa pode ver ou alterar?', 'area'),
        q('R23', 'Como controlam caixa e estoque hoje? O que mais dá problema?', 'area')] },
      { t: 'O novo site de boas-vindas', qs: [
        q('R26', 'Além do sistema, propomos renovar o site para que tudo fique no mesmo padrão. O que acham?', 'radio', { opts: ['Queremos renovar o site inteiro', 'Queremos ver uma prévia antes de decidir', 'Preferimos manter o site atual'], hint: 'O site é a primeira visita do cliente: ele pode encantar, mostrar o dia na fazenda e já levar à reserva.' }),
        q('R27', 'Ideias para a primeira tela (marque as que gostarem)', 'check', { opts: ['Vídeo ou foto aérea em tela cheia', 'Animação com o clima da fazenda', 'Botão "Reservar meu dia" sempre visível', 'Vagas do próximo fim de semana', 'Nota e avaliações do Google'] }),
        q('R28', 'Ideias para mostrar a experiência', 'check', { opts: ['Roteiro do dia, da chegada à saída', 'Uma seção para cada atração', 'Galeria de fotos e vídeos', 'Mapa interativo da fazenda', 'Cardápio com fotos', 'Depoimentos de visitantes', 'A história da fazenda'] }),
        q('R24', 'Ideias para facilitar a vida do visitante', 'check', { opts: ['Calendário com vagas', 'Pagamento online', 'Confirmação no WhatsApp', 'O que está incluso e o que é à parte', 'O que levar no dia', 'Perguntas frequentes', 'Como chegar', 'Página para grupos, escolas e aniversários'] }),
        q('R29', 'O que mais gostam e o que mudariam no site atual?', 'area'),
        q('R30', 'Que sensação o site deve passar?', 'check', { opts: ['Natureza e tranquilidade', 'Diversão para a família', 'Aventura', 'Rústico e acolhedor', 'Moderno'] }),
        q('R25', 'Já possuem domínio (endereço do site)? Qual?'),
        q('IMG01', 'Logo, fotos e vídeos do local', 'arquivo')] },
      { t: 'Para fechar', qs: [
        q('R18', 'Relatórios que vocês querem ver', 'check', { opts: ['Reservas por dia', 'Vendas do dia', 'Produtos mais vendidos', 'Fechamento de caixa'] }),
        q('R19', 'Para quando precisam?'),
        q('R20', 'Algo mais que devemos saber?', 'area')] }
    ] },
  { id: 'sistema', nome: 'Briefing de Sistema sob medida', icon: '⚙️', uso: 'Diagnóstico · 20 min',
    desc: 'Controle de pedidos, estoque, orçamentos, área do aluno, painel admin…',
    secoes: [{ t: 'Diagnóstico do sistema', qs: [
      q('X01', 'Qual processo vamos melhorar? Como é feito hoje, passo a passo', 'area', { req: 1 }), q('X02', 'Quem vai usar? Quantas pessoas? Tipos de usuário', 'area'),
      q('X03', 'Quais informações o sistema precisa guardar?', 'area'), q('X04', 'O que o sistema precisa gerar? (relatórios, PDFs, notificações)', 'area'),
      q('X05', 'Planilha atual de exemplo (sem dados sensíveis)', 'arquivo'), q('X06', 'Precisa funcionar no celular? Offline?'), q('X07', 'Integrações (WhatsApp, pagamento, nota fiscal, outro sistema)'),
      q('X08', 'As 3 funções indispensáveis do MVP', 'area', { req: 1 }), q('X09', 'O que seria "bom ter" depois?', 'area'), q('X10', 'Prazo e orçamento previsto'),
      q('X11', 'Dados pessoais/sensíveis envolvidos? (saúde, financeiro → LGPD)')] }] },
  { id: 'video', nome: 'Briefing de Vídeo 3D', icon: '🎬', uso: 'Antes de produzir · 5 min',
    desc: 'Vídeos com IA 3D: produto, promoção, logo animado, anúncio.',
    secoes: [{ t: 'Vídeo', qs: [
      q('V01', 'Objetivo do vídeo', 'check', { opts: ['Divulgar produto', 'Promoção', 'Apresentar a empresa', 'Anúncio pago', 'Data comemorativa', 'Abertura (logo)', 'Outro'] }),
      q('V02', 'Onde vai ser usado', 'check', { opts: ['Reels/TikTok', 'Stories', 'Feed', 'Topo do site', 'Anúncio', 'TV/telão da loja'] }),
      q('V03', 'Duração', 'radio', { opts: ['Até 15 s', 'Até 30 s', '60 s'] }), q('V04', 'Produto/serviço em destaque', 'area'), q('V15', 'Fotos do produto (vários ângulos, fundo limpo)', 'arquivo'),
      q('V05', 'Mensagem principal em uma frase'), q('V06', 'Texto na tela (preço, endereço, @, telefone)'),
      q('V07', 'CTA final', 'radio', { opts: ['Peça pelo WhatsApp', 'Agende agora', 'Link na bio', 'Outro'] }),
      q('V08', 'Estilo', 'radio', { opts: ['3D cinematográfico', 'Divertido/cartoon', 'Luxo/elegante', 'Futurista', 'Minimalista'] }), q('V09', 'Referências (links de vídeos que gosta)'),
      q('V10', 'Locução', 'radio', { opts: ['Sim, voz masculina', 'Sim, voz feminina', 'Não, só música'] }), q('V11', 'Música', 'radio', { opts: ['Animada', 'Calma', 'Épica', 'Sem preferência'] }),
      q('V12', 'Logo e cores (se ainda não enviou)'), q('V13', 'Proibido/evitar (cores, elementos, palavras)'), q('V14', 'Prazo/data de postagem', 'date')] }] },
  { id: 'manut_entrada', nome: 'Entrada no plano de manutenção', icon: '🔧', uso: 'Uma vez, ao assinar',
    desc: 'Dados para atender o cliente do plano mensal.',
    secoes: [{ t: 'Plano', qs: [
      q('P01', 'Nome do negócio e endereço do site', 'text', { req: 1 }), q('P02', 'Plano contratado', 'radio', { opts: ['Básico', 'Pro', 'Premium', 'Site por assinatura'] }),
      q('P03', 'Quem pode pedir alterações? (nomes e WhatsApp)', 'area'), q('P04', 'Site foi feito pela PROCTYPE? Se não, quem fez e em que plataforma?'),
      q('P05', 'Onde está o domínio e quem tem o acesso? (não envie senha)'), q('P06', 'Datas importantes do ano (promoções, sazonalidade)', 'area'), q('P07', 'Melhor dia do mês para o relatório')] }] },
  { id: 'manut_pedido', nome: 'Pedido de alteração (manutenção)', icon: '✏️', uso: 'Sempre que o cliente pedir',
    desc: 'Um pedido por formulário. Prazo conforme o plano: Básico 72 h úteis · Pro 48 h · Premium 24 h.',
    secoes: [{ t: 'Pedido', qs: [
      q('M01', 'Nome do negócio', 'text', { req: 1 }), q('M02', 'Tipo de pedido', 'radio', { opts: ['Trocar texto', 'Trocar/adicionar foto', 'Mudar preço', 'Adicionar produto/serviço', 'Promoção/banner', 'Algo quebrou', 'Nova seção/página', 'Outro'] }),
      q('M03', 'Em qual página/seção? (link ou print)'), q('M04', 'O que está hoje → como deve ficar', 'area', { req: 1 }), q('M05', 'Urgência', 'radio', { opts: ['Normal', 'Urgente (algo errado no ar)'] }),
      q('M06', 'Data para entrar no ar (ou sair)', 'date'), q('IMG01', 'Imagens novas ou print do que mudar', 'arquivo'), q('M07', 'Observações', 'area')] }] },
  { id: 'pesquisa_satisfacao', nome: 'Pesquisa de satisfação', icon: '⭐', uso: 'Pós-entrega · 2 min',
    desc: 'Queremos saber como foi trabalhar com a gente. Leva 2 minutos e ajuda muito!',
    secoes: [{ t: 'Sua experiência', qs: [
      q('N01', 'De 0 a 10, quanto você recomendaria a PROCTYPE a um amigo?', 'scale', { req: 1, min: 0, max: 10 }),
      q('N02', 'Como avalia o resultado entregue?', 'radio', { opts: ['Excelente', 'Bom', 'Regular', 'Ruim'] }),
      q('N03', 'E o atendimento (prazo, comunicação)?', 'radio', { opts: ['Excelente', 'Bom', 'Regular', 'Ruim'] }),
      q('N04', 'O que mais gostou?', 'area'), q('N05', 'O que podemos melhorar?', 'area'),
      q('N06', 'Podemos usar seu comentário como depoimento?', 'radio', { opts: ['Sim, com meu nome', 'Sim, sem meu nome', 'Não'] }),
      q('N07', 'Tem interesse em algum destes?', 'check', { opts: ['Manutenção mensal', 'Vídeos 3D', 'Google Meu Negócio', 'Loja / cardápio online', 'Agendamento online', 'Nada por agora'] }),
      q('N08', 'Conhece alguém que precisa de site ou vídeo? (nome e WhatsApp — ganha 10% off)')] }] },
  { id: 'pesquisa_mercado', nome: 'Pesquisa rápida (presença digital)', icon: '📊', uso: 'Prospecção / enquete · 3 min',
    desc: 'Pesquisa rápida sobre como o seu negócio aparece na internet. Sem compromisso.',
    secoes: [{ t: 'Seu negócio no digital', qs: [
      q('R01', 'Nome do negócio', 'text', { req: 1 }), q('R02', 'Segmento', 'radio', { opts: ['Beleza / estética', 'Alimentação', 'Saúde', 'Comércio / loja', 'Serviços', 'Educação', 'Outro'] }),
      q('R03', 'Onde seus clientes te encontram hoje?', 'check', { opts: ['Instagram', 'WhatsApp', 'Google', 'Indicação', 'iFood / apps', 'Site próprio'] }),
      q('R04', 'Você tem site?', 'radio', { opts: ['Sim, e funciona bem', 'Sim, mas está desatualizado', 'Não'] }),
      q('R05', 'O que mais te toma tempo no atendimento?', 'radio', { opts: ['Responder preço/horário no WhatsApp', 'Agendar horários', 'Anotar pedidos', 'Divulgar nas redes', 'Nada disso'] }),
      q('R06', 'Qual dessas soluções mais ajudaria?', 'check', { opts: ['Site profissional', 'Agendamento online', 'Cardápio / catálogo online', 'Vídeos para redes sociais', 'Aparecer no Google'] }),
      q('R07', 'De 0 a 10, quanto a presença digital é prioridade este ano?', 'scale', { min: 0, max: 10 }),
      q('R08', 'Quer receber uma prévia grátis do seu site?', 'radio', { opts: ['Sim!', 'Talvez depois', 'Não'] })] }] },

  /* ---- Vídeos: um bloco por vídeo (o cliente adiciona quantos precisar) ---- */
  { id: 'video_criacao', nome: 'Pedido de vídeo (ideia e roteiro)', icon: '🎬', uso: 'Antes de produzir · 1 bloco por vídeo',
    desc: 'Conte a ideia de cada vídeo. Se for mais de um, use "Adicionar outro vídeo": cada um fica separado e organizado. Não tem roteiro? Tudo bem, a gente cria.',
    secoes: [
      { t: 'Sobre o pedido', qs: [
        q('VC01', 'Para quando precisa dos vídeos?', 'date'),
        q('VC02', 'Onde vão ser postados?', 'check', { opts: ['Reels / TikTok', 'Stories', 'Feed', 'Anúncio pago', 'Site', 'TV / telão da loja', 'WhatsApp'] }),
        q('VC03', 'Seu logo e identidade (se ainda não mandou)', 'arquivo')] },
      { t: 'Os vídeos', qs: [
        q('VID', 'Vídeos', 'grupo', { item: 'Vídeo', titulo: 'C01', min: 1, max: 12, qs: [
          q('C01', 'Nome curto do vídeo', 'text', { req: 1, hint: 'Ex.: "Bolo de Natal", "Promoção de terça"' }),
          q('C02', 'Objetivo', 'radio', { opts: ['Divulgar produto', 'Promoção', 'Apresentar a empresa', 'Anúncio pago', 'Data comemorativa', 'Abertura (logo)', 'Outro'] }),
          q('C03', 'Duração', 'radio', { opts: ['Até 15 s', 'Até 30 s', '60 s'] }),
          q('C04', 'Formato', 'check', { opts: ['Vertical 9:16 (Reels/Stories)', 'Quadrado 1:1 (Feed)', 'Horizontal 16:9 (site/YouTube)'] }),
          q('C05', 'A ideia: o que deve acontecer no vídeo?', 'area', { req: 1, hint: 'Ex.: o bolo gira em 3D, aparece o preço e termina com o logo' }),
          q('C06', 'Roteiro ou falas (se já tiver)', 'area', { hint: 'Se não tiver, deixe em branco que a gente escreve e manda para você aprovar' }),
          q('C07', 'Mensagem principal em uma frase'),
          q('C08', 'Texto que aparece na tela (preço, @, endereço, telefone)'),
          q('C09', 'Chamada final', 'radio', { opts: ['Peça pelo WhatsApp', 'Agende agora', 'Link na bio', 'Visite a loja', 'Outro'] }),
          q('C10', 'Estilo', 'radio', { opts: ['3D cinematográfico', 'Divertido / cartoon', 'Luxo / elegante', 'Futurista', 'Minimalista', 'Vocês escolhem'] }),
          q('C11', 'Locução', 'radio', { opts: ['Voz feminina', 'Voz masculina', 'Sem locução, só música'] }),
          q('C12', 'Referências (links de vídeos que você gosta)'),
          q('C13', 'Fotos do produto ou referências', 'arquivo'),
          q('C14', 'Evitar / observações', 'area')] })] }
    ] },
  { id: 'video_ajuste', nome: 'Pedido de ajuste em vídeo', icon: '✂️', uso: 'Revisão · 1 bloco por vídeo',
    desc: 'Um bloco para cada vídeo que precisa de ajuste. Seja específico: o momento do vídeo e como deve ficar. Lembrete: 1 rodada de ajustes por vídeo está inclusa; mudar a ideia inteira conta como vídeo novo.',
    secoes: [
      { t: 'Sobre o pedido', qs: [q('VA01', 'Pacote ou projeto', 'text', { hint: 'Ex.: Pack 8 de Natal' })] },
      { t: 'Vídeos a ajustar', qs: [
        q('AJ', 'Ajustes', 'grupo', { item: 'Vídeo', titulo: 'D01', min: 1, max: 12, qs: [
          q('D01', 'Qual vídeo? (nome ou número)', 'text', { req: 1, hint: 'Ex.: "Vídeo 3 - Panetone"' }),
          q('D02', 'Link do vídeo (se tiver)'),
          q('D03', 'O que precisa ajustar?', 'check', { req: 1, opts: ['Texto na tela', 'Cores', 'Música', 'Locução / voz', 'Cortes / ritmo', 'Imagem do produto', 'Logo', 'Duração', 'Formato', 'Outro'] }),
          q('D04', 'Em que momento do vídeo?', 'text', { hint: 'Ex.: de 0:05 a 0:08, ou "no final"' }),
          q('D05', 'Como está → como deve ficar', 'area', { req: 1, hint: 'Ex.: o preço aparece R$ 49,90 → trocar para R$ 45,90' }),
          q('D06', 'Prints ou imagens novas', 'arquivo'),
          q('D07', 'Prioridade', 'radio', { opts: ['Normal', 'Urgente'] })] })] },
      { t: 'Para fechar', qs: [q('VA02', 'Observações gerais', 'area')] }
    ] }
];
})();
