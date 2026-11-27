/* =====================================================================
   CONTEÚDO EDITÁVEL DO SITE — HIPER CONTÁBIL
   Vídeos e blog agora são editados no painel (/admin). A lista de vídeos
   abaixo é só uma reserva, usada se o painel estiver fora do ar.
   Os modelos de documentos continuam sendo editados neste arquivo.

   VÍDEOS — cada item aceita:
     titulo     : texto do card
     categoria  : usada nos filtros (ex.: "Isenção de IR", "Saúde")
     tipo       : "instagram" | "youtube" | "arquivo"
     url        : instagram  -> link do post/reel, ex. https://www.instagram.com/reel/ABC123/
                  youtube    -> link do vídeo, ex. https://www.youtube.com/watch?v=XXXXXXXXXXX
                  arquivo    -> caminho do .mp4 na pasta /videos, ex. videos/apresentacao.mp4
     capa       : (opcional) imagem de capa em assets/img/, ex. assets/img/capa-ir.jpg
     data       : (opcional) "2026-10"

   MODELOS — cada item aceita:
     titulo, descricao, categoria, formato ("DOCX" | "XLSX" | "PDF"),
     arquivo : caminho dentro da pasta /modelos, ex. modelos/recibo.docx
   ===================================================================== */

/* FORMULÁRIOS — e-mail que recebe os contatos do simulador de IR e os currículos.
   Serviço usado: FormSubmit (gratuito). No primeiro envio, o FormSubmit manda um
   e-mail de ativação para este endereço: basta clicar em "Activate". */
window.HIPER_FORMS = { email: "contato@hipercontabil.com.br" };

/* CONTEÚDO DO PAINEL — vídeos e publicações cadastrados em /admin. */
window.HIPER_API = "/api/conteudo";

window.HIPER_CONTEUDO = {
  videos: [
    { titulo: "Palestra sobre Reforma Tributária para clientes da Hiper", tipo: "instagram", url: "https://www.instagram.com/reel/Ddogr88xvN2/", data: "2026-09-23" },
    { titulo: "Reforma Tributária para médicos pessoa física", tipo: "instagram", url: "https://www.instagram.com/reel/DdjRZNgBVkW/", data: "2026-09-21" },
    { titulo: "Holding e planejamento patrimonial", tipo: "instagram", url: "https://www.instagram.com/reel/DdTtLEihJvM/", data: "2026-09-15" },
    { titulo: "Reforma Tributária: preparação das empresas", tipo: "instagram", url: "https://www.instagram.com/reel/DdEipA5RQPH/", data: "2026-09-09" },
    { titulo: "Receita Saúde: cinco pontos para profissionais da saúde", tipo: "instagram", url: "https://www.instagram.com/reel/DchLHkvxZR2/", data: "2026-08-26" },
    { titulo: "Pró-labore para médicos e psicólogos com clínica", tipo: "instagram", url: "https://www.instagram.com/reel/DcRUzADRm2a/", data: "2026-08-20" }
  ],

  modelos: [
    { titulo: "Requerimento de isenção de IR por moléstia grave", descricao: "Modelo de pedido à fonte pagadora (INSS, regime próprio ou previdência privada).", categoria: "Isenção de IR", formato: "DOCX", arquivo: "modelos/requerimento-isencao-ir-molestia-grave.docx" },
    { titulo: "Checklist de documentos para a declaração de IRPF", descricao: "Tudo o que separar antes de enviar seus dados para a declaração.", categoria: "Pessoa física", formato: "DOCX", arquivo: "modelos/checklist-documentos-irpf.docx" },
    { titulo: "Checklist para abertura de empresa", descricao: "Informações e documentos dos sócios e do negócio para iniciar a legalização.", categoria: "Legalização", formato: "DOCX", arquivo: "modelos/checklist-abertura-de-empresa.docx" },
    { titulo: "Recibo de Pagamento a Autônomo (RPA)", descricao: "Recibo para pagamento de serviços prestados por pessoa física.", categoria: "Departamento pessoal", formato: "DOCX", arquivo: "modelos/recibo-pagamento-autonomo-rpa.docx" },
    { titulo: "Ficha cadastral de admissão", descricao: "Dados e documentos do novo funcionário para o registro e o eSocial.", categoria: "Departamento pessoal", formato: "DOCX", arquivo: "modelos/ficha-admissao-funcionario.docx" },
    { titulo: "Declaração de faturamento (12 meses)", descricao: "Modelo usado em pedidos de crédito, financiamentos e cadastros.", categoria: "Empresas", formato: "DOCX", arquivo: "modelos/declaracao-de-faturamento.docx" },
    { titulo: "Contrato de prestação de serviços", descricao: "Modelo-base para ajustar com as condições do seu negócio.", categoria: "Empresas", formato: "DOCX", arquivo: "modelos/contrato-prestacao-de-servicos.docx" },
    { titulo: "Planilha de fluxo de caixa mensal", descricao: "Entradas, saídas e saldo do mês, com fórmulas prontas.", categoria: "Financeiro", formato: "XLSX", arquivo: "modelos/fluxo-de-caixa-mensal.xlsx" }
  ]
};
