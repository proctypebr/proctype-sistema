/* Modelos de documentos do vault (07 - Documentos). Cada modelo recebe o contexto (cliente, orçamento,
   serviço, lançamento, config) e devolve o HTML do documento. Campos sem dado aparecem como [destaque] para editar. */
REF.documentos = (function () {
  const D = [];
  const add = (id, nome, grupo, selo, precisa, desc, gerar) => D.push({ id, nome, grupo, selo, precisa, desc, gerar });

  add('contrato_site', 'Contrato de Prestação de Serviços (Site / Loja / Sistema)', 'Contratos', 'CONTRATO', ['cliente', 'orcamento'],
    'Modelo Contrato Site. Preenche objeto, valor, parcelas, prazo e ajustes a partir do orçamento.', (x, h) => `
    <div class="kicker">// contrato</div><h1>Contrato de prestação de serviços de <em>desenvolvimento digital</em></h1>
    ${h.partes()}
    <p>As partes acima identificadas celebram o presente contrato, que se regerá pelas cláusulas seguintes:</p>
    <h2>Cláusula 1 · <span>Do objeto</span></h2>
    <p>1.1. O CONTRATADO prestará ao CONTRATANTE o serviço de <b>${h.v(x.objeto, 'descrição do serviço')}</b>, conforme o escopo descrito no <b>Anexo I</b> (proposta comercial nº ${h.v(x.orc && x.orc.numero, 'nº')}), que integra este contrato.</p>
    <p>1.2. Qualquer serviço não descrito no Anexo I será considerado adicional e dependerá de novo orçamento aprovado por escrito.</p>
    <h2>Cláusula 2 · <span>Do prazo</span></h2>
    <p>2.1. O prazo de entrega é de <b>${h.v(x.prazo, 'X dias úteis')}</b>, contados a partir da data em que o CONTRATANTE entregar <b>todos</b> os materiais e informações solicitados (briefing, textos, imagens, logotipo e acessos) <b>e</b> efetuar o pagamento da entrada.</p>
    <p>2.2. Atrasos no envio de materiais, aprovações ou respostas por parte do CONTRATANTE prorrogam automaticamente o prazo pelo mesmo período.</p>
    <p>2.3. Se o CONTRATANTE não enviar os materiais ou não se manifestar por <b>30 (trinta) dias</b> consecutivos, o projeto poderá ser considerado suspenso, podendo ser retomado mediante novo agendamento, sem devolução da entrada.</p>
    <h2>Cláusula 3 · <span>Do valor e da forma de pagamento</span></h2>
    <p>3.1. Pelo serviço, o CONTRATANTE pagará o valor total de <b>${h.v(x.total && h.money(x.total), 'R$')} (${h.v(x.total && h.extenso(x.total), 'valor por extenso')})</b>, da seguinte forma:</p>
    <ol type="a">${(x.parcelas || [['entrada', null], ['final', null]]).map(p => `<li><b>${h.v(p[1] && h.money(p[1]), 'R$')}</b> — ${h.esc(p[0])}${/entrada/i.test(p[0]) ? ', na assinatura deste contrato, como sinal e início dos trabalhos' : /entrega|final/i.test(p[0]) ? ', na entrega/aprovação final, antes da publicação definitiva' : ''};</li>`).join('')}</ol>
    <p>3.2. Pagamentos via Pix para a chave ${h.v(x.cfg.pixChave, 'chave Pix')} ou outro meio acordado por escrito. O CONTRATADO emitirá recibo de cada pagamento.</p>
    <p>3.3. Em caso de atraso, incidirão multa de 2% e juros de 1% ao mês sobre o valor devido.</p>
    <p>3.4. Os custos de terceiros (registro de domínio, plataformas, gateways de pagamento, APIs, anúncios, licenças) <b>não estão incluídos</b> e serão pagos diretamente pelo CONTRATANTE aos respectivos fornecedores.</p>
    <h2>Cláusula 4 · <span>Das revisões e aprovação</span></h2>
    <p>4.1. Estão incluídas <b>${h.v(x.rodadas, '2')} rodadas de ajustes</b> dentro do escopo contratado. Ajustes adicionais ou mudanças de escopo serão cobrados à parte (hora técnica de ${h.money(x.horaTecnica)}).</p>
    <p>4.2. Após o envio da versão final, o CONTRATANTE terá <b>5 (cinco) dias úteis</b> para solicitar ajustes. Na ausência de manifestação, o serviço será considerado aprovado.</p>
    <h2>Cláusula 5 · <span>Das obrigações do contratante</span></h2>
    <p>5.1. Fornecer informações, textos, imagens e materiais verdadeiros, sendo <b>exclusivamente responsável pelos direitos de uso</b> de todo material fornecido (fotos, marcas, textos, músicas).</p>
    <p>5.2. Efetuar os pagamentos nas datas acordadas.</p><p>5.3. Responder às solicitações em tempo hábil.</p>
    <p>5.4. Manter em seu nome o domínio e as contas de terceiros (plataformas, hospedagens, gateways), concedendo ao CONTRATADO apenas o acesso técnico necessário.</p>
    <p>5.5. Ser o único responsável pelos produtos/serviços que oferece, pelo atendimento aos seus clientes, pelo cumprimento do Código de Defesa do Consumidor e pelo tratamento dos dados pessoais coletados por meio do site/sistema, na qualidade de controlador, nos termos da LGPD.</p>
    <h2>Cláusula 6 · <span>Das obrigações do contratado</span></h2>
    <p>6.1. Executar os serviços com qualidade técnica, dentro do prazo e escopo.</p><p>6.2. Manter sigilo sobre informações confidenciais do CONTRATANTE.</p>
    <p>6.3. Tratar dados pessoais aos quais tiver acesso apenas para executar este contrato, como operador, adotando medidas razoáveis de segurança.</p>
    <p>6.4. Prestar suporte para correção de <b>erros técnicos</b> (bugs) relacionados ao escopo por <b>30 dias</b> após a entrega, sem custo.</p>
    <h2>Cláusula 7 · <span>Da propriedade e direitos</span></h2>
    <p>7.1. Após a quitação integral, o CONTRATANTE terá o direito de uso do site/sistema entregue e a propriedade sobre o conteúdo (textos, imagens e marca) fornecido por ele.</p>
    <p>7.2. O CONTRATADO mantém o direito sobre componentes, bibliotecas, códigos-base, modelos e ferramentas próprias reutilizáveis (inclusive o sistema PROCTYPE de agendamento, quando aplicável), concedendo ao CONTRATANTE licença de uso ${x.temMensal ? 'enquanto vigente o plano mensal' : 'por prazo indeterminado'}, conforme o Anexo I.</p>
    <p>7.3. Componentes de terceiros (bibliotecas de código aberto, fontes, imagens de bancos gratuitos ou gerados por IA) seguem as licenças de seus respectivos titulares.</p>
    <p>7.4. O CONTRATANTE autoriza ☐ / não autoriza ☐ a divulgação do projeto no portfólio do CONTRATADO e a inclusão discreta do crédito "Desenvolvido por PROCTYPE" no rodapé.</p>
    <h2>Cláusula 8 · <span>Da hospedagem e manutenção</span></h2>
    <p>8.1. A manutenção contínua, hospedagem gerenciada e alterações após a entrega <b>não fazem parte deste contrato</b>, podendo ser contratadas por meio de plano mensal específico.</p>
    <p>8.2. Sem contrato de manutenção, o CONTRATADO não se responsabiliza por indisponibilidades causadas por terceiros, vencimento de domínio, alterações feitas pelo CONTRATANTE ou mudanças em plataformas externas.</p>
    <h2>Cláusula 9 · <span>Da rescisão</span></h2>
    <p>9.1. Qualquer parte pode rescindir este contrato mediante aviso por escrito.</p>
    <p>9.2. Se a rescisão partir do CONTRATANTE após o início dos trabalhos, a entrada <b>não será devolvida</b>, servindo como remuneração pelo trabalho já realizado; caso o trabalho executado ultrapasse o valor da entrada, será cobrado proporcionalmente.</p>
    <p>9.3. Se a rescisão partir do CONTRATADO sem justa causa, este devolverá os valores recebidos referentes a etapas não entregues.</p>
    <h2>Cláusula 10 · <span>Da limitação de responsabilidade</span></h2>
    <p>10.1. O CONTRATADO não garante resultados comerciais específicos (número de vendas, posição no Google, seguidores), uma vez que dependem de fatores externos.</p>
    <p>10.2. A responsabilidade do CONTRATADO, em qualquer hipótese, fica limitada ao valor efetivamente pago por este contrato, exceto em caso de dolo.</p>
    <h2>Cláusula 11 · <span>Disposições gerais</span></h2>
    <p>11.1. Comunicações por WhatsApp e e-mail entre as partes são válidas para fins deste contrato.</p>
    <p>11.2. Este contrato não gera vínculo empregatício entre as partes.</p>
    <p>11.3. Fica eleito o foro da Comarca de <b>${h.v(x.cfg.cidadeRecibo, 'cidade – UF')}</b> para dirimir quaisquer dúvidas.</p>
    <p>E por estarem de acordo, assinam eletronicamente.</p>
    ${h.localData()}${h.assinaturas()}
    ${x.orc ? `<div style="break-before:page"></div><h2>Anexo I · <span>Proposta comercial nº ${h.esc(x.orc.numero)} / escopo detalhado</span></h2>${h.anexo()}` : ''}`);

  add('contrato_mensal', 'Contrato de Manutenção / Assinatura Mensal', 'Contratos', 'CONTRATO', ['cliente'],
    'Modelo Contrato Manutenção Mensal. Usa o plano recorrente do cliente (ou o item mensal do orçamento).', (x, h) => `
    <div class="kicker">// contrato de serviços recorrentes</div><h1>Contrato de serviços recorrentes · <em>${h.v(x.plano, 'plano')}</em></h1>
    ${h.partes()}
    <h2>1 · <span>Objeto</span></h2>
    <p>1.1. Prestação mensal dos serviços do plano <b>${h.v(x.plano, 'nome do plano')}</b>, referente ao site/sistema <b>${h.v(x.url, 'URL do site')}</b>, conforme descrição abaixo:</p>
    <ul>${(x.planoInclui && x.planoInclui.length ? x.planoInclui : ['Hospedagem gerenciada e certificado SSL', 'Monitoramento de disponibilidade e backups mensais', 'Até [X] alterações de conteúdo por mês, não cumulativas', 'Atendimento em até [48] horas úteis']).map(i => `<li>${h.esc(i)}</li>`).join('')}
      <li>Atendimento via WhatsApp/e-mail, de segunda a sexta, das 9h às 18h; alterações não são cumulativas</li></ul>
    <p>1.2. <b>Não estão incluídos:</b> criação de novas páginas, novas funcionalidades, redesign, produção de conteúdo além do previsto, custos de terceiros.</p>
    <h2>2 · <span>Valor e pagamento</span></h2>
    <p>2.1. Mensalidade de <b>${h.v(x.mensal && h.money(x.mensal), 'R$')} (${h.v(x.mensal && h.extenso(x.mensal), 'por extenso')})</b>, paga <b>antecipadamente</b> até o dia <b>${h.v(x.dia, '10')}</b> de cada mês, via Pix${x.cfg.pixChave ? ' (chave ' + h.esc(x.cfg.pixChave) + ')' : ''} ou assinatura.</p>
    <p>2.2. Atraso: multa de 2% + juros de 1% ao mês. Após <b>10 dias</b> de atraso, os serviços poderão ser <b>suspensos</b>; após <b>30 dias</b>, o contrato poderá ser rescindido, e o site retirado do ar se hospedado na conta do CONTRATADO, mediante aviso prévio de 5 dias.</p>
    <p>2.3. O valor será reajustado anualmente pelo IPCA ou mediante aviso prévio de 30 dias.</p>
    <h2>3 · <span>Vigência e fidelidade</span></h2>
    <p>3.1. Vigência mínima de <b>${h.v(x.fidelidade, '3/6/12')} meses</b> a partir de ${h.v(x.inicio && h.fdate(x.inicio), 'data')}, renovando-se automaticamente por prazo indeterminado.</p>
    <p>3.2. Cancelamento após o período mínimo: aviso prévio de <b>30 dias</b>, sem multa.</p>
    <p>3.3. Cancelamento antes do período mínimo: multa de <b>50%</b> das mensalidades restantes.</p>
    ${x.assinatura ? `<p>3.4. O site foi desenvolvido sem cobrança de valor inicial, sendo o custo diluído nas mensalidades. Em caso de cancelamento antes de 12 meses, o CONTRATANTE poderá: (a) pagar a multa do item 3.3; ou (b) adquirir a cessão de uso definitiva do site pelo valor de ${h.v('', 'R$')}, descontado ${h.v('', 'X')}% do que já foi pago. Sem uma das opções, o site deixará de ser mantido e publicado pelo CONTRATADO.</p>` : ''}
    <h2>4 · <span>Término</span></h2>
    <p>4.1. Ao término, o CONTRATADO entregará ao CONTRATANTE, em até 10 dias úteis, os arquivos do site (quando quitado o projeto) e auxiliará na transferência para outra hospedagem, desde que não haja pendências financeiras.</p>
    <p>4.2. O domínio permanece em nome do CONTRATANTE em qualquer situação.</p>
    <h2>5 · <span>Geral</span></h2>
    <p>Aplicam-se, no que couber, as cláusulas de responsabilidades, LGPD, limitação de responsabilidade e foro (comarca de ${h.v(x.cfg.cidadeRecibo, 'cidade – UF')}) do contrato de desenvolvimento.</p>
    ${h.localData()}${h.assinaturas()}`);

  add('contrato_videos', 'Termo de Contratação de Vídeos com IA', 'Contratos', 'CONTRATO', ['cliente', 'orcamento'],
    'Modelo Contrato Vídeos (1 página). Quantidade, duração e valor vêm do orçamento.', (x, h) => `
    <div class="kicker">// termo de contratação</div><h1>Termo de contratação · <em>produção de vídeos</em></h1>
    ${h.partes()}
    <ol>
      <li><b>Objeto:</b> produção de <b>${h.v(x.qtdVideos, 'quantidade')} vídeo(s)</b> de até <b>${h.v(x.duracao, '15/30/60')} segundos</b>, formato 9:16, com uso de ferramentas de inteligência artificial, conforme briefing aprovado.${x.pack ? ' Pacote: utilização em até 90 dias.' : ''}</li>
      <li><b>Valor:</b> ${h.v(x.total && h.money(x.total), 'R$')} (${h.v(x.total && h.extenso(x.total), 'por extenso')}) — ${h.v(x.condicaoTxt, '100% antecipado / 50% + 50%')}. Vídeos finais (sem marca d'água) liberados após quitação.</li>
      <li><b>Prazo:</b> 2 dias úteis por vídeo após aprovação do roteiro e recebimento dos materiais.</li>
      <li><b>Ajustes:</b> 1 rodada de ajustes por vídeo (textos, cores, música, cortes). Mudança de conceito = novo vídeo.</li>
      <li><b>Natureza do conteúdo:</b> o CONTRATANTE está ciente de que os vídeos são criados com IA generativa, podendo haver variações próprias da tecnologia, e de que algumas plataformas exigem a identificação de conteúdo gerado por IA.</li>
      <li><b>Direitos e materiais:</b> o CONTRATANTE garante ter direito sobre fotos, logos e textos enviados. O CONTRATADO não utilizará imagem ou voz de pessoas reais sem autorização escrita, nem marcas/personagens de terceiros. Trilhas sonoras de bibliotecas com licença de uso comercial.</li>
      <li><b>Uso:</b> após a quitação, o CONTRATANTE pode usar os vídeos livremente em seus canais e anúncios. O CONTRATADO pode exibi-los em seu portfólio ☐ sim ☐ não.</li>
      <li><b>Foro:</b> comarca de ${h.v(x.cfg.cidadeRecibo, 'cidade – UF')}.</li>
    </ol>
    ${x.orc ? `<h2>Itens contratados · <span>${h.esc(x.orc.numero)}</span></h2>${h.anexo()}` : ''}
    ${h.localData()}${h.assinaturas()}`);

  add('termo_entrega', 'Termo de Entrega e Aceite', 'Entrega', 'TERMO DE ACEITE', ['cliente', 'projeto'],
    'Modelo Termo de Entrega e Aceite. Usa o serviço (links, proposta).', (x, h) => `
    <div class="kicker">// termo de entrega e aceite</div><h1>Termo de entrega e <em>aceite</em></h1>
    <table class="dados"><tr><td class="k">Cliente</td><td>${h.v(x.cliNome, 'nome / empresa')}</td></tr><tr><td class="k">Projeto</td><td>${h.v(x.proj && x.proj.titulo, 'descrição')}</td></tr><tr><td class="k">Proposta nº</td><td>${h.v(x.orc && x.orc.numero, 'nº')}</td></tr></table>
    <p style="margin-top:4mm">Declaro que recebi da PROCTYPE, nesta data, os seguintes itens:</p>
    <ul style="list-style:none;padding-left:0">
      <li>☐ ${x.proj && x.proj.links && x.proj.links.producao ? 'Site publicado no endereço: <b>' + h.esc(x.proj.links.producao) + '</b>' : 'Site publicado no endereço: ' + h.v('', 'https://')}</li>
      <li>☐ Acesso de administrador ao painel / plataforma</li><li>☐ Vídeo(s) final(is) em alta resolução — link</li>
      <li>☐ Manual / vídeo de uso</li><li>☐ Arquivos / credenciais entregues via canal seguro</li></ul>
    <p>Declaro que o serviço foi executado conforme o escopo contratado, <b>aprovo a entrega</b> e estou ciente de que:</p>
    <ol><li>Novas alterações após esta data serão atendidas pelo plano de manutenção (se contratado) ou orçadas à parte;</li>
      <li>O suporte para correção de erros técnicos do escopo é válido até <b>${h.fdate(h.addDays(h.today(), 30))}</b>;</li>
      <li>O domínio ${h.v('', 'dominio.com.br')} está registrado em meu nome e vence em ${h.v('', 'data')}.</li></ol>
    ${h.localData()}
    <div class="sign"><div>${h.v(x.cli && x.cli.nome, 'Cliente')}<small>CLIENTE</small></div><div>${h.esc(x.cfg.responsavelRecibo || x.cfg.socioB)}<small>PROCTYPE</small></div></div>
    <p class="sub" style="margin-top:8mm">💡 O aceite também vale por WhatsApp: "Confirmo o recebimento e aprovo a entrega do projeto ${h.esc(x.proj ? x.proj.titulo : '')}."</p>`);

  add('recibo', 'Recibo (pessoa física)', 'Financeiro', 'RECIBO', ['cliente'],
    'Modelo Recibo. Valor por extenso automático. Melhor gerar pelo Financeiro (botão Recibo).', (x, h) => `
    <div class="kicker">// recibo nº ${h.v(x.lanc && x.lanc.recibo, '001/2026')}</div><h1>Recibo · <em>${h.v(x.lanc && h.money(x.lanc.valor), 'R$')}</em></h1>
    <div class="box" style="font-size:11pt;line-height:1.8;margin-top:6mm">Recebi de <b>${h.v(x.cliNome, 'nome do cliente / empresa')}</b>, CPF/CNPJ nº ${h.v(x.cli && x.cli.documento, 'documento')}, a importância de <b>${h.v(x.lanc && h.money(x.lanc.valor), 'R$')}</b> (<i>${h.v(x.lanc && h.extenso(x.lanc.valor), 'valor por extenso')}</i>), referente a <b>${h.v(x.lanc && x.lanc.desc, 'descrição do serviço')}</b>${x.orc ? ', conforme proposta nº ' + h.esc(x.orc.numero) : ''}.</div>
    <p>Forma de pagamento: <b>${h.v(x.lanc && x.lanc.forma, 'Pix')}</b> em ${h.v(x.lanc && h.fdate(x.lanc.data), 'data')}.</p>
    <p>Para clareza, firmo o presente.</p>
    ${h.localData(x.lanc && x.lanc.data)}
    <div class="sign" style="max-width:95mm"><div>${h.v(x.cfg.responsavelRecibo, 'nome completo do sócio')}<small>CPF: ${h.v(x.cfg.cpfRecibo, 'CPF')} · NOME COMERCIAL: PROCTYPE</small></div></div>
    <p class="sub" style="margin-top:10mm">Sem CNPJ não há nota fiscal de empresa. Este recibo comprova o pagamento e ajuda na declaração do Imposto de Renda.</p>`);

  add('acordo_socios', 'Acordo entre Sócios', 'Interno', 'ACORDO', [],
    'Memorando de entendimento entre os sócios (dados das Configurações).', (x, h) => `
    <div class="kicker">// memorando de entendimento</div><h1>Acordo de parceria · <em>PROCTYPE</em></h1>
    <table class="dados"><tr><td class="k">Sócio 1</td><td>${h.v(x.cfg.socioA, 'nome')}, CPF ${h.v('', 'CPF')}</td></tr><tr><td class="k">Sócio 2</td><td>${h.v(x.cfg.socioB, 'nome')}, CPF ${h.v('', 'CPF')}</td></tr></table>
    <ol style="margin-top:4mm">
      <li><b>Objetivo:</b> atuar em conjunto sob o nome comercial <b>PROCTYPE</b>, prestando serviços de sites, sistemas, vídeos e serviços digitais.</li>
      <li><b>Participação:</b> ${h.esc(x.cfg.socioA)} com <b>${x.cfg.splitA}%</b> e ${h.esc(x.cfg.socioB)} com <b>${100 - x.cfg.splitA}%</b> de participação nos resultados; decisões em conjunto.</li>
      <li><b>Funções:</b> Sócio 1 é responsável por ${h.v('', 'tecnologia/produção')}; Sócio 2 por ${h.v('', 'comercial/marketing/financeiro')}. Revisão a cada 3 meses.</li>
      <li><b>Dedicação:</b> cada sócio se compromete com aproximadamente ${h.v('', 'X')} horas por semana. Se um deles ficar 2 meses abaixo de metade disso, as partes revisarão a divisão de resultados.</li>
      <li><b>Dinheiro:</b> a) todo valor recebido vai para a conta/caixa da PROCTYPE, nunca para gastos pessoais direto; b) de cada real que entra: ${x.cfg.impostos}% reserva de impostos, ${x.cfg.caixa}% caixa, ${x.cfg.reinvest}% reinvestimento e ${x.cfg.socios}% divididos entre os sócios, mensalmente, no dia ${h.v('', '5')}; c) comissão de captação (opcional): quem trouxer o cliente recebe ${h.v('', '10')}% do valor do projeto antes da divisão; d) freelancers/terceiros são pagos antes da divisão; e) gastos acima de ${h.v('', 'R$ 100')} exigem acordo dos dois.</li>
      <li><b>Clientes e marca:</b> clientes, portfólio, marca PROCTYPE, domínio, redes sociais, códigos-base e o sistema de agendamento pertencem à PROCTYPE (aos dois). Contas da marca com acesso dos dois sócios.</li>
      <li><b>Projetos paralelos:</b> é permitido trabalho individual, desde que não seja para clientes da PROCTYPE nem concorra diretamente no mesmo nicho sem avisar.</li>
      <li><b>Saída de um sócio:</b> aviso de 30 dias; projetos em andamento são concluídos; o que sai recebe sua parte dos valores a receber de projetos já executados; a marca e os clientes ficam com quem permanece; o que sai não pode usar o nome PROCTYPE.</li>
      <li><b>Decisões e conflitos:</b> decisões importantes por consenso; em impasse, conversar com um mentor/professor neutro escolhido pelos dois.</li>
      <li><b>Confidencialidade:</b> dados de clientes e informações internas não são compartilhados com terceiros.</li></ol>
    ${h.localData()}
    <div class="sign"><div>${h.esc(x.cfg.socioA)}<small>SÓCIO 1</small></div><div>${h.esc(x.cfg.socioB)}<small>SÓCIO 2</small></div></div>`);

  add('lista_materiais', 'Lista de Materiais do Cliente', 'Entrega', 'CHECKLIST', ['cliente'],
    'O que pedir ao cliente depois de fechar (logo, fotos, textos, acessos).', (x, h) => `
    <div class="kicker">// kickoff</div><h1>Materiais para o seu <em>projeto</em></h1>
    <p>Olá, ${h.v(x.cli && x.cli.nome, 'nome')}! Para começarmos ${x.proj ? 'o projeto <b>' + h.esc(x.proj.titulo) + '</b>' : 'o seu projeto'}, precisamos dos itens abaixo. <b>O prazo começa a contar quando tudo chegar.</b></p>
    <h2>Identidade · <span>marca</span></h2><ul style="list-style:none;padding-left:0"><li>☐ Logo em PNG (fundo transparente) ou SVG</li><li>☐ Cores da marca (se tiver)</li><li>☐ Manual de marca (se tiver)</li></ul>
    <h2>Fotos · <span>imagens</span></h2><ul style="list-style:none;padding-left:0"><li>☐ Fotos do espaço / fachada / equipe (mínimo 1200 px)</li><li>☐ Fotos dos produtos / serviços</li><li>☐ Mande como <b>documento</b> ou pelo Google Drive (não perde qualidade)</li></ul>
    <h2>Textos · <span>informações</span></h2><ul style="list-style:none;padding-left:0"><li>☐ Formulário de briefing respondido</li><li>☐ Lista de produtos/serviços com preços</li><li>☐ Depoimentos de clientes (com autorização)</li><li>☐ Horário, endereço, WhatsApp e redes sociais</li></ul>
    <h2>Acessos · <span>sem enviar senha por aqui</span></h2><ul style="list-style:none;padding-left:0"><li>☐ Domínio (Registro.br) no seu CPF/CNPJ — nos adicione como contato técnico</li><li>☐ Google Meu Negócio: convite de administrador</li><li>☐ Instagram / outras plataformas, se necessário</li></ul>
    <p class="sub">Dúvidas? Chame no WhatsApp ${h.esc(x.cfg.whatsapp)}.</p>`);
  return D;
})();

REF.mensagens = [
  ['boasvindas', '🎉 Boas-vindas (após fechar)', '🎉 {nome}, seja muito bem-vindo(a) à PROCTYPE! Obrigado pela confiança.\nPróximos passos:\n1️⃣ Contrato (te mando agora para assinar digitalmente)\n2️⃣ Entrada via Pix (chave abaixo)\n3️⃣ Formulário de briefing + materiais\nAssim que tudo chegar, o prazo começa a contar ⏱️'],
  ['briefing', '📋 Envio do briefing', 'Aqui está o formulário, leva uns 10 minutinhos 👉 {link}\n📸 Dica: mande as fotos como *documento* ou pelo Google Drive, assim não perdem qualidade.'],
  ['pix', '💰 Dados do Pix', '💰 *Dados para pagamento*\nPix ({pixtipo}): {pix}\nNome: {titular}\nValor: {valor} — {referente}\nAssim que pagar, me manda o comprovante que te envio o recibo 😉'],
  ['previa', '👀 Prévia pronta', 'Ficou pronta a primeira prévia! 👀 {link}\nDá uma olhada com calma (no celular também) e me manda *tudo* que quiser ajustar numa mensagem só, tá? Isso conta como a 1ª rodada de ajustes.'],
  ['entrega', '🚀 Entrega', '🚀 Está no ar! {link}\nTe mandei também o termo de entrega e o recibo. Qualquer erro técnico nos próximos 30 dias é por nossa conta.\nE para seu site continuar sempre atualizado e seguro, temos o plano de manutenção a partir de R$ 99/mês — quer que eu te explique?'],
  ['followup1', '📞 Follow-up D+2', 'Oi, {nome}! Conseguiu ver a proposta? Ficou alguma dúvida que eu possa esclarecer? 😊'],
  ['followup2', '📞 Follow-up D+5', '{nome}, lembrei de você: olha esse trabalho que acabamos de entregar para um(a) {segmento} 👉 {link}. Dá pra fazer algo nessa linha pra você também!'],
  ['followup3', '📞 Follow-up D+10', 'Oi, {nome}! Estou fechando a agenda de projetos deste mês. Ainda faz sentido pra você começar agora ou prefere deixar para depois? Sem problema nenhum, só pra eu me organizar 🙏'],
  ['lembrete', '🔔 Lembrete de mensalidade', 'Oi, {nome}! Passando para lembrar que a mensalidade do plano {plano} ({valor}) vence dia {dia}. Pix: {pix}. Obrigado! 💜'],
  ['vencido', '⚠️ Mensalidade vencida', 'Oi, {nome}, tudo bem? Não identificamos ainda o pagamento da mensalidade de {mes} ({valor}). Consegue verificar pra mim? Se já pagou, me manda o comprovante, por favor 🙏'],
  ['relatorio', '📊 Relatório mensal', '📊 *Resumo de {mes} — {site}*\n👀 Visitas: [ ] · 💬 Cliques no WhatsApp: [ ] · ✏️ Alterações feitas: [ ]\n💡 Sugestão do mês: [ex.: um vídeo para a promoção de Natal]'],
  ['obrigado', '🙏 Pós-reunião', '{nome}, obrigado pela conversa de hoje! Resumindo: [dor] → [objetivo]. Te envio a proposta até [dia]. 🚀'],
  ['saudacao', '👋 Saudação automática', 'Olá! 👋 Aqui é a PROCTYPE: sites, sistemas e vídeos 3D para a sua empresa. Me conta: o que você precisa? Respondemos em até 2 horas no horário comercial. 🚀'],
  ['ausencia', '🌙 Ausência', 'Oi! No momento estamos fora do horário (seg–sex, 9h–19h · sáb 9h–13h). Deixe sua mensagem que amanhã cedo te respondemos! 💜']
];
