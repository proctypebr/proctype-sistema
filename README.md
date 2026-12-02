# Sistema PROCTYPE

Sistema de gestão da agência em HTML/CSS/JS puro: não precisa instalar nada.

## Como abrir
- **Recomendado:** `powershell -ExecutionPolicy Bypass -File serve.ps1` → http://localhost:5600
- Também abre com dois cliques em `index.html`.

> ⚠️ Os dados ficam salvos **no navegador** onde você abriu (abrir pelo arquivo e pelo `localhost` são "lugares" diferentes, escolha um). Faça **backup toda sexta** em *Configurações → Baixar backup* e guarde o `.json` no Drive.

## Módulos
| Módulo | O que faz |
|---|---|
| **Painel** | Faturamento x meta, lucro, MRR, a receber/atrasado, próximos 14 dias |
| **Clientes** | Funil, classificação 🟢🟡🔴, retorno, histórico, CPF/CNPJ e endereço (para contratos) |
| **Calculadora de preços** | Projeto, Serviços, Planos mensais, Meta do mês |
| **Orçamentos** | Monta com o catálogo. **PDF no papel timbrado oficial** (cabeçalho/rodapé de `_assets`). **WhatsApp:** mensagem curta e profissional **+ o arquivo PDF** (no celular/Windows abre o compartilhar; senão baixa o PDF e abre a conversa). Botão **Contrato** e **Aprovar** (gera serviço, cobranças, mensalidade e agenda) |
| **Formulários** | 13 formulários (qualificação, prévia, site, loja, agendamento, sistema, vídeo, manutenção, pesquisas, **pedido de vídeo** e **ajuste de vídeo** com um bloco por vídeo). Anexo de **fotos** direto para o Drive. **📨 Enviar ao cliente:** um link com **vários formulários juntos**, que o cliente preenche no celular (estilo Google Forms). As respostas viram **formulários já respondidos** no sistema |
| **Contratos e documentos** | Modelos do vault preenchidos com os dados: Contrato de Site/Loja/Sistema, Manutenção/Assinatura, Vídeos, Termo de Entrega, Recibo, Acordo entre Sócios, Lista de Materiais. Editáveis antes de imprimir; campos faltando ficam em amarelo. **Mensagens prontas** com os dados do cliente |
| **Catálogo de serviços** | Criar, editar, duplicar, desativar e apagar serviços, combos e planos (preço, horas, custos, prazo, o que inclui) |
| **Serviços em andamento** | Quadro do Fluxo de Projeto, checklist, cobranças, pedidos de alteração, termo de entrega |
| **Agenda** | Compromissos + prazos automáticos (cobranças, entregas, retornos, propostas, fidelidade, respostas de formulário) |
| **Financeiro** | Fechamento 10/15/10/65, livro caixa (CSV), a receber/pagar, recorrentes, assinaturas, recibo |
| **Configurações** | Empresa, **dados do contratado e Pix** (para contratos), preços, divisão, **formulários online**, backup |

## Formulários online (o cliente preenche pelo link)
1. **Publicar a página:** rode `publicar-formulario.ps1` → copia `formulario-cliente/` para `site-proctype/formulario/`. Publique o site normalmente. Em *Configurações → Formulários online*, coloque o endereço (ex.: `https://proctype.com.br/formulario/`).
2. **Como as respostas voltam:**
   - **Sem configurar nada:** no fim, o cliente toca em *Enviar pelo WhatsApp*. Você copia a mensagem e usa *Formulários → Colar resposta*.
   - **Automático (recomendado):** uma planilha Google com Apps Script (5 min, passo a passo em *Configurações → Como configurar a planilha*). As respostas caem na planilha **e** aparecem sozinhas no sistema.

## PDF no WhatsApp
O PDF é gerado no navegador (bibliotecas html2canvas/jsPDF baixadas da internet na primeira vez). Sem internet, o sistema abre *Imprimir → Salvar como PDF* com o nome `Orcamento_ORC-2026-001_Cliente.pdf`.
