# Portal Interno · OZZ Energia

Portal de uso interno da OZZ Energia / Energia Certa Consórcio.

**Acesse:** https://ozzenergia.github.io/GeradorOzzEnergia/

## O que tem

- **Gerador de Propostas** — usa o modelo padrão de Energia por Assinatura (não precisa carregar), lê a fatura em PDF ou **foto** (RGE/CPFL e CELESC; a foto é lida no próprio navegador com Tesseract.js), calcula média de consumo, plano de desconto, custo e economia, e gera a proposta preenchida. Outro modelo pode ser importado pelo ícone ⇪ ao lado de "Modelo: Padrão OZZ".
- **Custo de disponibilidade na proposta:** campo **Tipo de fornecimento** (lido da fatura: "Tipo de Fornecimento: Trifásico"; editável). A economia mensal e anual é calculada sobre a **energia compensável** = consumo − 30 (mono), 50 (bi) ou 100 kWh (tri), que a distribuidora sempre cobra. O consumo médio e a escolha do plano não mudam. Novas tags para modelos: `fornecimento`, `custo_disponibilidade`, `energia_compensavel`.
- **Administrativo com Cobranças e Leitor de faturas** (script 64): a Administrativo passa a ter **Clientes → Cobranças** (com o Asaas) e **Análise → Leitor de faturas**, sem o resto da Análise (Fluxo de caixa, Contas a pagar, Controle do mês) e sem o Rateio. O script libera para ela só as ações das cobranças e do leitor.
- **Administrativo sem pós-venda e sem rateio** (script 63): além de não ter os menus Rateio/Leitor e Pós-venda, a Administrativo não vê o bloco de **Pós-venda** na ficha do cliente e no Consultar UC, nem os campos **Entrada no rateio (Anexo G)** e **Usina (investidor)** no cadastro e na ficha. O script também não deixa ela mudar a usina e a entrada no rateio (o que já estava gravado continua) e recusa a busca de visitas do pós-venda.
- **Vendedor sem Clientes** (script 62): o perfil Vendedor não vê a área **Clientes** (Consultar UC, Tabela de clientes, Registrar cliente, Importar contas) nem o "começar por um cliente cadastrado" da proposta. Fica com Geradores (Propostas e Propostas salvas, com o pedido de termo) e Pós-venda. O script também recusa os pedidos da área Clientes vindos do Vendedor.
- **Cadastro sem plano:** o campo Plano saiu do Registrar cliente e da ficha; na Tabela de clientes a coluna virou **Desconto** (% e sobre o quê). O plano que já estava gravado continua na planilha e não é apagado ao editar o cliente. O plano é escolhido na hora da proposta.
- **Estado padrão RS:** no Registrar cliente e na proposta o campo UF já vem com **RS**. Se a fatura lida for de outro estado, vale a UF da fatura.
- **Nome travado e termos de cada vendedor** (script 61): o nome de quem usa o portal vem sempre do login (aba Usuários) e não pode ser trocado: Consultor da proposta e do termo, Funcionário da visita do pós-venda (e o nome nos Ajustes do tablet). No Registrar cliente o **Vendedor** é escolhido numa lista das pessoas ativas na aba Usuários (o script recusa nome fora da lista; o nome antigo de um cliente já gravado continua). Na ficha do cliente, o **Vendedor vê só os termos dele**: os que ele gerou e os das propostas que ele fez; Administrativo, TI e Admin veem todos.
- **Não desconecta mais a cada hora** (script 60): o login do Google vale só 1 hora e a renovação automática falha em muitos navegadores. Agora o Google confirma o e-mail só no 1º login; depois o script da planilha entrega um **passe assinado de 30 dias**, renovado toda vez que o portal abre (quem usa todo mês não precisa entrar de novo). A cada pedido o script continua conferindo a aba **Usuários**: quem for desativado perde o acesso na hora. **Sair** apaga o passe do aparelho. Para desconectar todos os aparelhos de uma vez (ex.: celular perdido), rode a função `desconectarTodos` no editor do Apps Script. O pós-venda aberto fora do portal também usa o passe.
- **Nome do titular da fatura:** a fatura da RGE/CPFL tem dois blocos de nome. O 1º (no topo) é o **endereço de entrega** da conta; o 2º (junto do CPF/CNPJ e do Número da UC) é o **titular da UC**. A proposta, o termo e o Leitor de faturas usam sempre o **2º bloco**, o mesmo do CPF/CNPJ (no PDF e na foto). Se não der para achar o 2º bloco, usa o 1º. Quando os dois nomes são diferentes, a proposta mostra o aviso "A conta é entregue para …, mas o titular da UC é …".
- **Fatura da CELESC (Santa Catarina):** o portal lê a conta da CELESC nos mesmos lugares em que lê a da RGE/CPFL: proposta, termo, cadastro, Leitor, pastas da equipe e Tabela de faturas. Na aba do mês entram **VENCIMENTO RGE** e **SALDO** (o "Saldo de créditos atualizados" do mês da conta, na página 2); o **RATEIO fica em branco**, porque a conta da CELESC não informa a participação na geração. Devolução, anulação de compensação, penalidade e crédito para a próxima fatura aparecem como "Acerto da distribuidora" e **não vão para o cliente** no cálculo da cobrança. Se a soma das linhas não bate com o TOTAL da conta, o cálculo não usa as linhas. Em foto ou PDF escaneado, os 12 meses e o saldo ficam para a pessoa conferir.
- **Propostas salvas** (Geradores → Propostas salvas): todas as propostas geradas no site, lidas da aba Propostas da planilha do portal, com o dia em que foram feitas e a **validade** (Válida / Vence hoje / Vencida, e quantos dias faltam). Busca por cliente, UC, CPF/CNPJ, nº ou consultor e filtro Válidas/Vencidas. Clicando numa proposta aparece **tudo o que ficou na planilha** (dados do cliente, consumo, histórico, plano, valores) e o botão **Solicitar Termo de Adesão**. A proposta vale **20 dias**, o mesmo prazo escrito na última folha do modelo padrão. Lá o texto é fixo: para mudar, troque no Word, no PDF de base, em `PROP_VALIDADE` (`index.html`) e em `PROP_VALIDADE_DIAS` (`Codigo.gs`). Cada proposta grava na planilha os dias de validade e a data **Válida até**. As feitas até 12/2026 têm 10 dias gravados, mas aparecem com os 20 da folha; modelo importado e data mudada à mão na planilha valem como estão. O Vendedor vê só as propostas dele.
- **Desconto especial** (script 85): o vendedor negocia e avisa a Katelyn; com a liberação da diretoria, quem tem perfil **Admin** ou **Administrativo** (ou TI) faz a proposta no próprio login escolhendo o cartão **✨ Especial** em Plano de desconto e digitando o % (no máximo **22%**). Em **Proposta no nome de (recebe a venda)** dá para escolher qualquer pessoa da aba Usuários (vendedores primeiro, inativos no fim; script 86): a proposta fica no nome dela e aparece nas Propostas salvas dela. O vendedor não vê o cartão Especial e o script recusa plano Especial vindo de outro perfil. A coluna **Origem** da aba Propostas registra quem fez. Toda proposta salva também ganhou o botão **📄 Baixar PDF** (refeito pelo modelo padrão OZZ com o que ficou na planilha).
  - Filtros **Mês** e **Ano** (começam no mês e no ano de hoje; "mês atual" volta para eles) e **Status** (Todas, Válidas, Vencidas). A pesquisa procura em todos os meses. Colunas: Proposta, Emitida, Validade, Cliente (com a UC e o consultor embaixo), Cidade, Consumo (com o plano embaixo) e Termo; clique no título de uma coluna para ordenar (de novo inverte).
- **Sino de notificações:** quem faz o termo (TI, Admin, Administrativo) tem um **🔔 no topo do portal** com o número de pedidos de termo **esperando** (situação Aberto). Clicando, aparece a lista (quem pediu, cliente, nº da proposta, data); clicar num pedido abre Pedidos de termo. O portal confere a cada 2 minutos enquanto está aberto; pedido novo faz o sino balançar e o número aparece também no título da aba. Opcional: "Avisar também no computador" liga a notificação do navegador. O número baixa sozinho quando a administradora clica em Fazer o termo.
- **Assinatura da OZZ no Termo de Adesão e na proposta:** o modelo padrão do termo já sai com a assinatura do Maurício (OZZ Energia) em cima da linha **OZZ ENERGIA LTDA – Gestora Energia Certa Consórcio** e no Anexo I, em **Outorgada – Gestora do Consórcio**. A **proposta** também (12/2026): na última folha (Termo de Aceite), em cima da linha **OZZ ENERGIA LTDA**, no PDF e no Word, com uma ou várias UCs. A mesma imagem está em `modelos/TERMO_DE_ADESAO_MODELO.docx` (e embutida no site), `modelos/PROPOSTA_OZZ_ENERGIA_MODELO.docx` e `modelos/PROPOSTA_OZZ_ENERGIA_BASE.pdf`: para trocar a assinatura, troque nos três e no modelo do termo embutido. Um modelo de termo ou de proposta importado continua como foi enviado.
- **Termo de Adesão: fatura, SERASA e representante** (script 65):
  - A fatura usada na proposta fica **guardada no Drive sem prazo** (pasta *Faturas das propostas (portal OZZ)*, uma subpasta por UC, "UC 2229830001"; script 71), junto com o **dia da leitura** e o **dia do vencimento** (colunas novas na aba Propostas). As faturas que já estavam soltas na pasta principal vão sozinhas para a pasta da UC (na atualização automática).
  - Sempre que o termo acha a proposta na planilha (pela busca da UC **ou** enviando o arquivo da proposta), o portal **puxa a fatura do Drive sozinho**, preenche o que falta e mostra o botão **📄 Ver a fatura**.
  - **Modalidade de cobrança** vem sempre **Única** (dá para trocar para Dupla).
  - O termo **não tem mais e-mail** (saiu da tela, do pedido de termo e do modelo Word). Se um modelo importado ainda tiver a linha "E-mail: {email}", ela sai inteira do termo gerado (não fica linha em branco).
  - Representante legal: só **nome** e **CPF** (saíram cargo/qualificação e RG, inclusive do modelo Word).
  - **CPF ou CNPJ no mesmo modelo:** pelo documento do cliente, o termo escreve a procuração da **empresa** ("inscrita no CNPJ…, com sede em…, neste ato representada por seu(sua) sócio(a) … CPF …") ou da **pessoa física** ("inscrito(a) no CPF…, residente e domiciliado(a) em…"), e o rótulo da assinatura sai "CNPJ:" ou "CPF:". Pessoa física sem representante preenchido: a procuração sai no nome e CPF do próprio titular.
  - Caixa obrigatória **"Realizei a consulta no SERASA"** antes de gerar o termo; fica registrado na coluna *Consulta SERASA* da aba Termos (quem e quando).
- **Vendedor acompanha os pedidos de termo:** em **Geradores → Pedidos de termo** (ou **📨 Acompanhar minhas solicitações** em Propostas salvas) o vendedor vê as solicitações dele e a situação. **Recusar exige o motivo** (pelo menos 10 letras, escrito na própria linha); o vendedor recebe o aviso no **🔔 sino** com o motivo, e também quando o **termo fica pronto**. Na recusa, "Abrir a proposta e pedir de novo" leva à proposta para corrigir e pedir outra vez.
- **Fechamento é pela fatura:** o cálculo sai todo da fatura lida (mais o plano do cliente); a planilha só serve para comparar. Fatura lida de uma UC que não está no cadastro nem na planilha também aparece, pedindo para cadastrar o cliente com o plano.
- **Fechamento financeiro mostra também quem está sem fatura lida:** os clientes da planilha naquele mês (coluna REF*) sem a fatura da RGE lida no Leitor aparecem com o aviso "fatura não lida", o valor da planilha e o botão 📄 Ler no Leitor; filtro **Fatura não lida** e o cartão "calculados X de Y". A tela abre em **Todos**.
- **Fechamento financeiro** (Clientes → Fechamento financeiro): escolhe o mês da fatura da RGE (abre no mais novo que já tem fatura lida) e aparece o fechamento de todos os clientes com fatura lida: conta da RGE, fatura sem desconto, desconto, cobrança (fatura com desconto), investidor, lucro e %; totais do mês nos cartões e no rodapé; comparação com o valor da planilha (✓ ou a diferença); filtros por investidor, busca e "Sem plano"/"Diferente da planilha"; 🧮 Cálculo abre o bloco completo de cada cliente; **Baixar o mês (Excel)** traz todas as colunas da ASSINATURA. Para TI, Admin e Administrativo (área Cobranças).
- **Cálculo no formato da ASSINATURA:** na ficha de Cobranças, cada fatura lida tem o botão **🧮 Cálculo**, que monta o mesmo bloco da aba ASSINATURA: *Valores da fatura*, *Com energia por assinatura* (conta da RGE), *Sem energia por assinatura* e *Fechamento financeiro* (fatura sem desconto, desconto, investidor, lucro, percentual e fatura com desconto). Tudo vem da fatura lida; o plano vem do cadastro ou da ASSINATURA. **📋 Copiar no formato da ASSINATURA** copia o bloco para colar na planilha (coluna B da linha do Cliente) e **🖨️ Imprimir** imprime só o cálculo.
- **Endereço formatado nos documentos:** na proposta e no termo, o endereço da fatura ("R RIO DE JANEIRO 192, CENTRO") sai como "Rua Rio de Janeiro, 192, Centro" (tipo do logradouro por extenso, maiúscula só no começo das palavras, vírgula antes do número e do complemento) e a cidade com acento ("município de Três de Maio – RS"). Só muda o documento: a tela e a planilha continuam com o texto da fatura.
- **Nome dos arquivos:** a proposta e o termo saem como `701865-PROPOSTA. UC 20202020420.docx` e `701865-TERMO DE ADESAO. UC 20202020420.docx` (nº da proposta, documento e UC só com números; sem ":" porque o Windows não aceita esse caractere em nome de arquivo).
- **Pedidos de termo:** o Vendedor não faz o Termo. Em **Propostas salvas** ele abre uma proposta dele e clica em **📨 Pedir Termo de Adesão** (com uma observação opcional). A administradora (TI, Admin, Administrativo) vê em **Geradores → Pedidos de termo**: **Fazer o termo →** marca "Em andamento" e abre o Termo já buscando a proposta; ao registrar o termo, o pedido vira **Termo feito** sozinho. Também dá para **Recusar** (com motivo, que o vendedor vê) e **Reabrir**. Não deixa pedir duas vezes a mesma proposta, nem proposta de outro vendedor. Na lista de Propostas salvas a coluna **Termo** mostra a situação. Tudo fica na aba **Pedidos de Termo** da planilha do portal (script 58). **Obrigatório para pedir (script 59):** WhatsApp do cliente e documento de identificação (upload); se o cliente é **CNPJ**, também o **contrato social** (upload), o **nome do representante legal** e o **CPF do representante** (conferido). Os arquivos (PDF, JPG ou PNG, até 8 MB) vão para a pasta **Pedidos de Termo (portal OZZ)** no Drive de quem publicou o script, uma subpasta por pedido; a administradora abre pelos botões 📄 da tela Pedidos de termo, e o WhatsApp e o representante já entram no termo ao fazer. **Selfie do cliente (opcional, script 71):** foto JPG/PNG no mesmo formulário (no celular abre a câmera da frente); vai para a mesma pasta e a administradora vê pelo botão 📷 Selfie.
- **Tabela de faturas** (Análise → 🗂️ Tabela de faturas; TI, Admin e Administrativo; script 75): arrasta os PDFs das faturas da RGE/CPFL ou da CELESC e o portal monta a tabela com **cliente, UC, ref. (mês/ano), vencimento, total a pagar, CNPJ/CPF, consumo dos 12 meses** (uma coluna por mês, JAN a DEZ, do histórico da fatura: para a ref. 11/2026, DEZ é dez/2025) com a média, e a **energia injetada**. Fica salva na aba **Tabela de Faturas** da planilha do portal (uma linha por UC e mês; ler de novo atualiza), com filtro por ref., busca, "Baixar planilha (Excel)" e excluir linha. Desde 12/2026 é o mesmo caminho do Leitor: a fatura que entra por um aparece no outro e já vale para as Cobranças, o Rateio e o cadastro.
- **Assinatura pela ZapSign (12/2026):** com o termo pronto (pedido **Aguardando assinatura**), o botão **✍️ Enviar para assinar** manda ao cliente **um link só com dois documentos, o Termo de Adesão e a proposta**, cada um no seu PDF. Ele abre no celular ou no computador, lê e assina os dois de uma vez, na linha certa de cada PDF (o portal acha as linhas quando gera o PDF). Na janela de envio: nome, e-mail e celular de quem assina; como o link chega (a ZapSign manda por e-mail ou pelo WhatsApp dela, ou o botão **📲 WhatsApp** do portal abre a conversa com a mensagem pronta); prazo e lembrete; e, em *Mais opções*, a mensagem e quem mais é avisado. Quem faz o termo também pode pedir código, CPF, foto do documento ou selfie, e a assinatura eletrônica da OZZ depois da do cliente (os dois PDFs do portal já saem com a imagem da assinatura da OZZ; a eletrônica sai na página de assinaturas, no fim do PDF); as escolhas dele ficam como padrão para o próximo envio.
  **Quando o cliente assina**, os dois PDFs assinados vão para a pasta do pedido no Drive e o pedido fica **Assinado** sozinho (a ZapSign avisa o portal na hora; sem o aviso, o portal confere de hora em hora, e **↻ Conferir** olha na hora).
  **Depois de enviar:** **🔔 Reenviar** corrige nome, e-mail ou celular e manda o mesmo link (não gasta outro documento do plano); **⏰ Dar mais prazo** quando venceu; **✖️ Cancelar envio** faz o link parar de valer. Trocar o termo com o link na mão do cliente pergunta antes e cancela aquele envio.
  **Sem a ZapSign:** quem prefere assinar no papel ou no gov.br baixa **📄 Termo para assinar** e **📄 Proposta para assinar**, e o vendedor devolve em **🖊️ Assinado manualmente**. Pedido com **várias UCs** é sempre assim.
  **Para ligar:** o token fica só nas Propriedades do script (`ZAPSIGN_TOKEN`, ou `ZAPSIGN_TOKEN_TESTE` para a conta de testes, que não tem validade jurídica); passo a passo em [`planilha/COMO_CONFIGURAR.md`](planilha/COMO_CONFIGURAR.md) e em **Clientes → ZapSign** (só TI), com o botão **🔌 Testar conexão**. Cada PDF conta como um documento do plano: termo + proposta = 2. Os envios ficam na aba **ZapSign Envios** da planilha do portal; a aba **Asten Envelopes**, de quando a assinatura era pela Asten, fica só como histórico.
  **Devolver ao vendedor:** o PDF não vai mais sozinho ao pedido. Quem fez o termo baixa o PDF, confere e escolhe: **✅ Está certo — devolver ao vendedor** (manda o PDF gerado) ou **📤 Corrigi — enviar PDF e devolver** (baixa o Word, corrige, salva em PDF e envia esse arquivo). Só então o pedido fica **Aguardando assinatura**. Se a página foi fechada antes, em Pedidos de termo (filtro Termo feito) o botão **📤 Devolver termo em PDF** faz o mesmo; o vendedor vê "Termo feito, em conferência" até lá. A proposta em PDF vai junto, sozinha.
  **Aba Assinaturas** (Geradores → ✍️ Assinaturas; TI, Admin e Administrativo): reúne os termos **Aguardando assinatura** e os **Assinados**, com os mesmos botões, e **🔗 Links de assinatura** (todos os links ainda abertos, para copiar ou mandar pelo WhatsApp). Embaixo, os **termos avulsos**: gerados sem pedido do vendedor (**✍️ Enviar para assinar** ou **➕ Juntar para enviar junto** na tela do termo) ou feitos fora do portal (PDF, Word, .zip ou .rar). A proposta de cada termo entra sozinha pelo número dela; vai tudo num link só ou um link para cada termo.
- **Termo pela UC:** na 1ª tela do Termo de Adesão, "Buscar a proposta salva pela UC" (ou pelo nº da proposta). O portal procura na aba Propostas da planilha do portal, mostra se a proposta está salva (nº, data, consultor, plano e desconto), avisa se a UC tem mais de uma proposta e se **já existe termo** gerado para ela, e "Usar esta proposta no termo" abre o termo preenchido, sem enviar arquivo. A fatura pode ser adicionada depois para o dia da leitura e do vencimento.
- **Municípios com acento:** a RGE/CPFL escreve a cidade sem acento ("SAO GABRIEL"). Ao ler a fatura (proposta, termo e cadastro) o portal troca pela grafia oficial do IBGE ("São Gabriel", "Ijuí", "Não-Me-Toque"), com a lista dos municípios do RS, SC, PR e SP. Cidade digitada sem acento na proposta também sai certa.
- **Gerador de Termo de Adesão** — lê a proposta aprovada e gera o Termo no modelo oficial. Campos não preenchidos saem destacados em amarelo no Word. Só os perfis TI, Admin e Administrativo veem o Termo; o Vendedor não tem acesso.

- **Cadastro único de clientes** (Clientes → Registrar / Tabela) — além dos dados de contato, guarda o contrato: UC antiga,
  status, entrada no rateio (Anexo G), usina, responsável, % de desconto (vem do plano escolhido e pode ser mudado), base do
  desconto, R$/kWh do investidor (só TI e Admin veem), consumo médio e tipo de fornecimento. As Cobranças, o cálculo da
  cobrança e o Rateio usam o cadastro primeiro e só depois a planilha de controle. Cliente com usina entra no
  Rateio ao salvar; mudou a usina ou cancelou, o Rateio acompanha. O botão **Completar pela planilha de controle** (TI e Admin) mostra uma prévia e cadastra os clientes que
  faltam e completa os campos vazios, sem trocar nada que já está preenchido. O que a equipe muda depois na planilha de
  controle chega ao cadastro sozinho (ver "O que liga o quê").

- **Cobranças** (Clientes → Cobranças, TI e Admin) — copia as abas dos meses da planilha de controle para duas abas da
  planilha do portal: **Cobranças** (uma linha por cliente e mês, pronta para tabela dinâmica) e **Cobranças Clientes**
  (uma linha por UC). A cópia roda em segundo plano (de hora em hora, das 7h às 20h, e no botão Atualizar) e **não grava nada** na planilha
  de controle. A tela mostra o que falta emitir, enviar e receber, com o motivo. Cliente novo (sem nenhuma fatura) fica em
  "Aguardando 1ª fatura" até 90 dias depois da entrada no rateio (Anexo G). Na ficha do cliente dá para corrigir a data
  de entrada no rateio e escrever uma anotação: essas duas colunas da aba Cobranças Clientes nunca são apagadas na cópia.
  A visão **Faturas da RGE** é o checklist do mês: para cada cliente ativo, mostra se a fatura da RGE daquele mês de
  referência já foi lida no Leitor, se chegou no e-mail (PROGRAMAÇÃO) e falta ler, ou se ainda não chegou. As faturas lidas
  também entram no motivo da cobrança ("a fatura de 10/2026 já foi lida: dá para emitir") e na ficha do cliente.
  Cada cliente que "chegou no e-mail" tem o link **Abrir conta ↗** (o link da CPFL que está na PROGRAMAÇÃO): baixar o PDF e
  arrastar no Leitor.
  Conta com SITUAÇÃO **SUBSTITUÍDA** na PROGRAMAÇÃO (a RGE corrigiu e mandou outra) não entra em nenhuma tela: vale só a nova.
  **Fluxo da cobrança no portal:** botões *Marcar emitida* (com o valor), *Marcar enviada* (com o vencimento) e *Marcar paga*
  (com o dia), e *Desfazer* na ficha do cliente. Fica na aba **Cobranças Andamento** da planilha do portal, que a cópia nunca
  apaga, e vale quando está mais adiantado que o STATUS da planilha de controle.
  **Cálculo da cobrança:** o Leitor extrai as linhas da conta (TUSD, TE, bandeira, iluminação pública, injetado e outros
  débitos/créditos) e o portal faz a mesma conta da aba ASSINATURA: fatura sem a OZZ − desconto (% do plano sobre o total
  ou sobre o injetado). Parcelamento da distribuidora (Art. 321/323) e "Ajuste Saldo" não são repassados (o parcelamento
  vai na cobrança quando o cadastro diz "pago pelo cliente"; dá para marcar também na ficha do cliente em Cobranças,
  no Plano do cliente, que grava no cadastro; script 70). Cliente que também tem placa própria: a fatura traz a energia
  da OZZ como "Energ Atv Inj. oUC" (outra UC) e a da placa dele sem "oUC". O Leitor separa as duas: o crédito da placa entra
  na fatura sem desconto (ele teria mesmo sem a OZZ) e o desconto "sobre o injetado" e o investidor usam só o kWh da OZZ,
  como na ASSINATURA (Energia Inj. OZZ × Energia Inj. CLIENTE; script 69). Fatura lida antes disso: ler de novo.
  **Geração própria externa (script 72):** quando o cliente também recebe energia de **outra UC dele**, ela chega como "oUC",
  igual à da OZZ, e a fatura não diz de quem é. Marque "Geração própria externa: sim" no cadastro (ou na ficha da Cobrança) e
  informe, em cada fatura, os **kWh da OZZ** (ficha do cliente → Faturas da RGE lidas). O resto da energia "oUC" é do cliente: o
  crédito dele entra na fatura sem desconto (proporcional ao valor das linhas "oUC") e o desconto e o investidor usam só os kWh
  da OZZ (conferido com o Celio, out/2026). Sem os kWh informados, a cobrança fica "Conferir". Ler a fatura de novo não apaga o
  número informado (aba Faturas Lidas, colunas "kWh da OZZ (informado)" e "informado por").
  **Desconto padrão (script 72):** sobre o injetado. "Sobre o valor total" = TUSD + TE + bandeira (sem o custeio). O plano de cada
  cliente (% de desconto, base e R$/kWh do investidor) vem do último bloco dele na ASSINATURA e pode ser ajustado na ficha.
  A ficha mostra a conta passo a passo e compara com o valor da planilha de controle; "Marcar emitida" já vem preenchido.
  **PDFs das faturas:** ao guardar no Leitor, o PDF vai para a pasta **Faturas RGE (portal OZZ)** no Google Drive de quem
  implantou o script (uma subpasta por mês de referência; ler de novo substitui o arquivo). Só quem tem uma pasta da equipe
  (abaixo) pode ver essa pasta, sem editar; no portal, o botão **Ver PDF** (ficha do cliente e checklist de faturas) abre o
  arquivo pelo próprio script.
  **Importar de uma pasta do Google Drive:** no Leitor, cole o link de uma pasta (precisa estar no Drive, ou compartilhada
  com, a conta que implantou o script). O portal lista os PDFs (com subpastas), lê um por um e, ao guardar, copia cada PDF
  para "Faturas RGE (portal OZZ)". Os arquivos importados ficam na aba **Faturas Importadas** e são pulados da próxima vez.
  Também dá para **arrastar uma pasta inteira** (com subpastas) ou o **.zip** baixado do Drive direto no Leitor (o .zip é
  aberto no próprio navegador), ou usar "escolher uma pasta". Só os PDFs entram.
  **Pastas da equipe (12/2026):** cada pessoa escolhida, entre as que usam o Leitor (TI, Admin e Administrativo, na aba Usuários), tem uma pasta no
  Google Drive da conta que implantou o script, dentro de **Entrada de faturas (portal OZZ)**, compartilhada com o e-mail com que
  ela entra no portal. TI ou Admin marca no Leitor quem vai ter pasta e clica em "Criar e compartilhar"; depois dá
  para mudar em "Escolher quem tem pasta". Quem é desmarcado perde o acesso, mas a pasta continua no Drive. A pessoa baixa as faturas da RGE na pasta dela. Com o portal aberto num computador, o
  navegador confere as pastas (10 segundos depois de abrir e a cada 10 minutos, ou em "Verificar agora"), lê os PDFs com o mesmo
  Leitor e o script decide: fatura que o portal não tinha (UC + mês de referência) é guardada como no Leitor, e o PDF vai para
  "Faturas RGE (portal OZZ)"; repetida é descartada; a que não deu para ler, ou que já estava com outro valor ou vencimento,
  vai para **Não lidas**, dentro da pasta da pessoa, com o motivo na aba Faturas não lidas. Pasta vazia = tudo entrou. O que
  aconteceu com cada arquivo, e quem trouxe, fica na aba **Faturas Importadas**; as pastas ficam na aba **Pastas de Faturas**.
  Se a página fechar no meio, nada se perde: o que sobrou na pasta é lido na próxima vez, e repetir não duplica.
  **Aba do mês na planilha do portal (12/2026):** cada fatura guardada preenche **SALDO**, **RATEIO** e **VENCIMENTO RGE** na
  linha da UC com o REF* do mês da conta. Só célula vazia é preenchida; valor diferente fica como está e aparece no Histórico de
  faturas; fatura de usina e escaneada não gravam sozinhas. Por enquanto isso acontece numa **cópia da aba do mês dentro da
  planilha do portal** (Leitor → "Copiar a aba do mês"; a planilha de controle só é lida). Na cópia, as fórmulas da própria aba
  continuam fórmulas, e as que buscam outras abas (CLIENTES, ASSINATURA) ficam com o valor daquele momento.
  **Teste na planilha principal (só JANEIRO.27):** no mesmo quadro, TI ou Admin clica em "Preencher a planilha principal", vê a prévia e confirma. Só a
  aba JANEIRO.27 recebe dados (`ABA_PRINCIPAL_` no Codigo.gs), só em célula vazia e sem fórmula. "Desfazer o que foi preenchido" limpa o que o portal
  pôs e ninguém mudou depois (a aba **Preenchidas na Principal** guarda o que entrou); "Voltar a preencher só a cópia" para sem limpar.
  **Faturas não lidas:** o que o Leitor não consegue ler vai para a aba **Faturas não lidas** (arquivo, origem, motivo,
  tentativas), aparece no botão "Faturas não lidas guardadas" e não se perde quando a página fecha. As que vieram do Drive
  podem ser lidas de novo com um clique; quando uma é lida e guardada, sai da lista.
  **PDF escaneado:** é lido como imagem (o mesmo leitor de fotos, no navegador) e fica marcado **CONFERIR**: só é guardado
  depois de clicar em "Conferi" e confirmar a UC. As linhas da conta só valem para o cálculo da cobrança se os números
  baterem (kWh × tarifa = valor).
  **Usina x unidade consumidora:** o site reconhece se a UC é **USINA** (Rateio Usinas ou abas INVESTIDORES, FATURAS GERADOR
  e GERADORES - CONSÓRCIO da planilha de controle) ou **BENEFICIÁRIA** (cadastro, CLIENTES ou Rateio Beneficiárias) e mostra
  a etiqueta no Leitor, nas Contas a pagar e na ficha do cliente. Fatura de usina fica marcada na aba Faturas Lidas
  (coluna "Tipo da UC"), fora das Cobranças, e o PDF vai para **Faturas RGE (portal OZZ)/Usinas geradoras/AAAA-MM**; as das
  unidades consumidoras vão para **.../Unidades consumidoras/AAAA-MM**. O botão "Organizar os PDFs do Drive" separa os PDFs
  já guardados (os links não mudam). Propostas e Termo avisam quando a UC é uma usina.
- **Rateio enviado à RGE:** em Rateio de créditos → "Rateios salvos desta usina", o botão **Marcar enviado à RGE** pede a
  data do envio do Anexo G, marca o rateio como "ENVIADO À RGE" e grava essa data como **entrada no rateio** no cadastro das
  UCs novas (as que nunca estiveram num rateio enviado e ainda não têm data). Quem já tinha data não muda; UC fora do cadastro
  é cadastrada com a usina. As Cobranças passam a mostrar esses clientes como "Aguardando 1ª fatura".
- **Cadastro → proposta:** ao salvar um cliente novo em Registrar cliente, o portal pergunta "Gerar a proposta agora?".
  Sim abre Geradores → Propostas já preenchida com o cadastro (nome, documento, endereço, UC e distribuidora; o plano é escolhido na proposta)
  e com a mesma fatura usada no cadastro, se houver (consumo e histórico). Sem fatura, é só anexar na proposta.
- **Controle do mês** (Clientes → Controle do mês): a aba do mês da planilha dentro do site. Escolhe o mês e aparece uma
  linha por cliente: fatura, conta da RGE, investidor (R$), lucro, cobrança, vencimento da RGE, situação (com os botões
  emitida → enviada → paga), **RGE paga**, **PGTO**, **Conferido** e **observação**. Os quatro últimos são marcados ali
  mesmo (o PGTO também é preenchido pelo relatório do investidor marcado como Pago) e ficam na aba Cobranças Andamento do portal; marcar "RGE paga" também marca PAGO na PROGRAMAÇÃO (mesma UC e
  vencimento). O que já está marcado na planilha aparece como "planilha". Totais do mês (faturado, recebido, contas da RGE
  pagas, lucro estimado), filtros e "Baixar o mês (Excel)". Sem fatura lida no portal, usa LUCRO e INVESTIDOR da aba.
- **Enviar cobrança → Aguardando pagamento:** a situação "Enviar" das Cobranças agora se chama **Enviar cobrança** (a fatura da RGE já chegou ou o portal já calculou). O botão **Cobrança enviada ✓** marca a cobrança como enviada ao cliente (com o valor e o vencimento da linha, num clique) e ela passa para **Aguardando pagamento**. Sem valor ou vencimento na linha, abre a janela para preencher.
- **Asaas: o portal sabe quando o cliente paga** (Cobranças → vista **Asaas**). Na atualização automática (e no botão
  "Consultar o Asaas agora") o script da planilha do portal **lê** os pagamentos recebidos no Asaas (boleto, PIX, dinheiro e
  cartão confirmado) e liga cada um à cobrança do portal: cliente pelo **CPF/CNPJ** (cadastro, Rateio Beneficiárias ou fatura
  lida), ou pelo nome igual; cobrança pelo **valor** (até 0,5%) e **vencimento** (até 7 dias ou o mesmo mês). Bateu uma só →
  a cobrança fica **Paga** ("pagamento recebido no Asaas"). Se não der para ter certeza (cliente não achado, valor diferente,
  duas cobranças iguais, pagamento em duplicidade) vai para **Para conferir**: escolhe a cobrança e clica em **Ligar**, ou
  Como acha o cliente (script 74): referência externa (UC) → CPF/CNPJ do cadastro → **pagamento anterior do mesmo cliente** do Asaas (mesmo CPF/CNPJ ou nome já ligado antes, inclusive à mão: resolve o cliente cadastrado no Asaas com o CPF do sócio) → nome, também por partes ("CASA DAS LINGUICAS LTDA / LAIR DA SILVA RIBAS") ou com o nome do portal dentro do nome do Asaas. Só pelo nome, exige valor e vencimento exatos.
  **UC no nome do cliente** (script 79): se o nome do cliente no GDASH/Asaas tiver a UC (ex.: "CASA DAS LINGUICAS - UC 3082102653"), o pagamento liga por ela, logo depois da referência externa e da UC na descrição. Serve o número novo (10 dígitos) ou o antigo com "UC" na frente; o "- UC …" é ignorado na comparação de nomes. Também vale a UC escrita nos campos **Empresa** ou **Observações** do cliente no Asaas (ex.: "UC 3082102653"). Os pagamentos em Conferir releem o cadastro do cliente no Asaas a cada consulta (nome, CPF/CNPJ, Empresa/Observações), então corrigir o cadastro lá resolve até os já lidos (o Asaas guarda o cliente em cache por até 6 h). Coluna nova na aba Asaas Pagamentos: **Cliente ID (Asaas)**.
- **Avisos de leitura** (Clientes → Avisos de leitura, **só o TI por enquanto**, script 81): lê a aba **LEITURA** da planilha de controle (uma coluna por mês: data quando o investidor lê, "RGE" quando a RGE lê) e mostra os avisos do dia — **2 dias antes** e **no dia** da leitura — com a mensagem padrão pronta (editável em "Mensagens padrão", com `{investidor}`, `{data}`, `{diasemana}` e `{uc}`). Botões: **Copiar**, **WhatsApp** (abre a conversa com o CONTATO e a mensagem), **Abrir grupo** (link do grupo guardado por usina) e **Avisei / Leitura feita / Não encontrei**, que pintam a célula na aba LEITURA com as cores da legenda (laranja, verde, vermelho) e deixam uma nota de quem marcou. Lista também as próximas leituras (30 dias, avisando quando o aviso cai no fim de semana) e o que corrigir na aba (sem telefone, data incompleta).
- **Avisos dos pedidos de termo no WhatsApp** (script 87): termo solicitado avisa quem faz o termo; termo devolvido (PDF para assinar) e termo recusado avisam o vendedor. Recebe quem tiver o celular na coluna **WhatsApp** da aba Usuários. Usa o mesmo WhatsApp dos avisos de leitura; na API oficial precisa dos modelos `termo_solicitado`, `termo_devolvido` e `termo_recusado` (textos em `whatsapp/API-OFICIAL.md`, passo 5).
- **Avisos de leitura pelo WhatsApp** (script 82): tabela única ordenável (por data, aviso, usina, situação) e, com a **Evolution API** ligada (ver `whatsapp/LEIA-ME.md`; propriedades `EVO_URL`, `EVO_KEY`, `EVO_INSTANCIA`), botões **📤 Enviar no grupo / no privado**, escolha do grupo de cada usina pela lista de grupos do WhatsApp e **envio automático** nos dias úteis (aviso de fim de semana vai na sexta; sem PC ligado, tenta de hora em hora até 18h). Cada envio fica na aba **Avisos WhatsApp** e não repete o mesmo aviso.
- **WhatsApp oficial (API da Meta)** (script 83): com `WA_TOKEN` e `WA_PHONE_ID` nas propriedades do script, os avisos vão pela API oficial, no privado do CONTATO, usando os modelos aprovados `lembrete_leitura_antes` e `lembrete_leitura_dia` (ver `whatsapp/API-OFICIAL.md`). Com `WA_WABA_ID`, a tela mostra se os modelos estão aprovados e o texto que vai. O automático não manda com modelo pendente e para de tentar um aviso que falhou 2 vezes no dia. A Evolution continua como opção (`WA_PROVEDOR=evolution`).
- **Asaas ligado pelo GDASH:** com `GDASH_API_KEY` nas propriedades do script, cada consulta do Asaas lê as cobranças do GDASH (o `transaction_id` delas é o id do pagamento no Asaas) e usa a UC da cobrança como **primeira** forma de achar o cliente, antes da referência externa, do CPF/CNPJ e do nome. Vale para os pagamentos novos e para os que estão em Conferir; usina geradora fica de fora. O motivo aparece como "pelo GDASH (mesmo pagamento)". Para marcar Paga exige o mesmo valor; pelo GDASH o vencimento pode ser outro (cobrança atrasada/adiantada): vale a única cobrança em aberto com o mesmo valor até 3 meses antes ou depois (com mais de uma, a de vencimento mais perto), e o motivo mostra os dois vencimentos. Sem a chave, ou com o GDASH fora do ar, tudo segue como antes.
- **GDASH pela API (teste, só leitura):** com a propriedade do script `GDASH_API_KEY` (GDASH → Configurações → API Keys; vai no cabeçalho `x-api-key`, nunca na URL), rode a função **gdashTestar** no editor. Ela lê as cobranças pagas do GDASH dos últimos 60 dias (`/solar/payments/charges`), acha a UC de cada uma e compara, pelo ID do pagamento no Asaas (`providerData.provider_object_id`), com o que o portal ligou na aba Asaas Pagamentos: mesma UC, UC diferente e os de Conferir que o GDASH resolveria. Mostra tudo no registro e não grava nada.
- **Asaas · UC dos clientes** (Clientes → Asaas · UC dos clientes, **só o TI**, script 80): grava a UC no campo **Referência externa** (externalReference) do cliente no Asaas, pela API. **Montar prévia** lê todos os clientes do Asaas e sugere a UC de cada um, mostrando de onde veio: GDASH importado (mesmo CPF/CNPJ ou nome), pagamento já ligado, valores pagos iguais às cobranças da UC, cadastro do portal, UC escrita no nome/Empresa/Observações e (só como dica) nome igual. Vem **marcado** só quando há uma UC e pelo menos 2 fontes fortes; com mais de uma UC possível ou uma fonte só, fica amarelo para o TI escolher. **Gravar no Asaas** confere de novo cada cliente e **só preenche campo vazio** (o que já tem valor, inclusive do GDASH, é pulado). Tudo fica na aba **Asaas UC gravadas** (quando, quem, cliente, antes, gravado, fontes) e **Desfazer** apaga a UC no Asaas se ela ainda for a gravada. A chave de API precisa ter permissão de alterar clientes. No **Ligar**, a lista também mostra as cobranças já **PAGO na planilha** que ainda não têm pagamento do Asaas ligado (as de mesmo valor vão para "Com o mesmo valor", no topo).
  **UC na descrição (script 76):** se a descrição da cobrança no Asaas tiver a UC (ex.: "… - UC 1.582.204.001-75" ou "UC 3090667471"), o portal liga por ela logo depois da referência externa. No GDASH, basta pôr a UC no texto da cobrança.
  **Clientes do GDASH (script 76):** em Cobranças → Asaas, "📥 Importar clientes do GDASH (.xlsx)" com a exportação de *Unidades consumidoras* do GDASH. O nome do cliente lá é o mesmo do Asaas (o GDASH cria o cliente), com o CPF/CNPJ e as UCs: o portal guarda na aba **GDASH Clientes** (cada importação troca tudo), liga os pagamentos por esse nome ou CPF e já reconfere os que estavam em "Conferir". A exportação corta alguns CNPJs; esses ficam só pelo nome.
  **Ignorar**. "Desfazer" tira o Paga que o Asaas pôs. Os pendentes também aparecem no "O que fazer hoje". Tudo que foi lido
  fica na aba **Asaas Pagamentos** da planilha do portal. O portal só consulta: nunca cria, altera ou cancela nada no Asaas.
  **Para ligar:** no Asaas, Integrações → Chave de API → Gerar chave (nome "Portal OZZ", **sem** marcar "operações de saque").
  No Apps Script da planilha do portal: ⚙️ Configurações do projeto → Propriedades do script → Adicionar propriedade
  `ASAAS_API_KEY` com a chave. Para testar sem gravar nada, rode a função `asaasTestar` no editor (mostra no registro quantos
  pagamentos acharia e quantos marcaria). A chave fica só no script: não vai para o site nem para o GitHub.
- **PROGRAMAÇÃO acompanha as abas dos meses:** na atualização automática (de hora em hora), a conta da RGE marcada **PAGO** na coluna RGE da aba do
  mês também fica **PAGO** na aba PROGRAMAÇÃO da planilha de controle (mesma UC, nova ou antiga, e mesma data de vencimento),
  com uma nota na célula dizendo de qual aba veio. Só marca PAGO: nunca desfaz nem muda outra situação. Para desligar,
  escreva NÃO em Config!B9 da planilha do portal.
- **Cobranças abrem na hora:** o navegador guarda uma cópia da última leitura das Cobranças (IndexedDB, por usuário; é
  apagada ao sair). A tela e o painel "O que fazer hoje" abrem com essa cópia ("Mostrando o que foi lido em dd/mm às hh:mm ·
  atualizando…") e a leitura nova entra sozinha quando chega. Se uma ficha ou a janela de marcar estiver aberta, a leitura
  nova espera ela fechar, para não perder o que está sendo digitado.
- **O que fazer hoje** (tela inicial do portal — abre ao entrar e ao clicar no logo OZZ; TI e Admin): um painel com o que está pendente, cada item abre a ficha:
  cobranças vencidas, para emitir no Asaas, para enviar, que vencem em até 3 dias; faturas da RGE que chegaram no e-mail
  e falta ler no Leitor; clientes novos sem Anexo G enviado (e se já estão num rateio salvo); 1ª fatura atrasada (mais de
  90 dias da entrada no rateio); cobranças do portal para conferir; contas da RGE vencidas ou vencendo em até 3 dias; contas
  lidas no Leitor que não estão na PROGRAMAÇÃO.
- **Consultar UC** (Clientes → Consultar UC): digite a UC (nova ou antiga) ou o nome e veja tudo numa tela: cadastro,
  cobranças, faturas lidas (com Ver PDF), rateio (usina e % no último rateio), contas da RGE e pós-venda. Para usina:
  geração estimada × real, último rateio e titular. Acha também a UC que só tem fatura lida, com o botão para cadastrar o
  cliente com os dados dela. Cada perfil só vê as partes a que tem acesso.
- **Termo de adesão → cadastro:** ao registrar o termo, o cliente entra (ou é completado) no cadastro com o **% de desconto
  da proposta** (pelo número dela ou, sem número, a proposta mais nova da mesma UC), desconto "sobre o injetado", o consumo
  médio e o status **EM ASSINATURA**; quando o termo volta assinado (pela ZapSign ou à mão), o status vira **CONTRATO ASSINADO**.
  Só preenche o que estiver vazio, e o status só anda para a frente (ANDAMENTO, CONECTADO e cancelado ficam).
- **Anexo G (formulários da RGE) gerado pelo portal:** no Rateio de créditos, cada rateio salvo tem o botão **📄 Anexo G**.
  A janela confere a soma (100%), avisa UCs sem CPF/CNPJ válido ou com o CPF/CNPJ diferente do cadastro e pede os dados do titular da usina (nome, CPF/CNPJ, e-mail,
  responsável quando PJ, UC âncora), que ficam guardados na aba Rateio Usinas para a próxima vez. Gera:
  **Anexo G.2 (Word)**, o formulário de alteração de percentuais e beneficiárias, com a tabela de até 30 UCs (acima disso
  sai "conforme lista anexa"); e a **Lista de rateio G.3 (Excel)** da geração compartilhada (UC, %, CPF/CNPJ sem pontos,
  nome), sem limite de linhas. Os modelos ficam em `modelos/ANEXO_G2_MODELO.docx` e `modelos/ANEXO_G3_MODELO.xlsx`.
  Depois de assinar e enviar para microgeracaorge@cpfl.com.br, use **Marcar enviado à RGE**.
- **Cobrança do mês criada pelo portal (período em paralelo):** cada fatura da RGE lida no Leitor (de cliente, não de usina)
  vira uma cobrança na aba **Cobranças Portal**: valor sem a OZZ, desconto do plano (cadastro do cliente; senão a ASSINATURA),
  cobrança, investidor e lucro, com vencimento **2 dias antes** do vencimento da conta da RGE (Config!B8 muda os dias).
  O mês da cobrança segue o padrão de cada cliente na planilha de controle (aba do mês da referência ou do seguinte);
  cliente novo usa o mês do vencimento da RGE. Nas Cobranças a cobrança aparece como "Não emitida" com o valor pronto para
  emitir no Asaas; a ficha tem "Ajustar valor" (pede o motivo e guarda quem mudou). Cobrança já emitida não muda se a fatura
  for relida: só aparece um aviso. A vista **Planilha × portal** mostra iguais, diferentes, só no portal e só na planilha,
  e o botão "Recalcular cobranças do portal" (use uma vez depois de atualizar o script, para as faturas já lidas).
  Quando os números baterem por 1 ou 2 meses, a planilha de controle pode deixar de ser a fonte.
- **Pós-venda na ficha do cliente:** a ficha (nas Cobranças e no Cadastro de clientes) mostra as visitas do app de pós-venda
  daquele cliente: data, funcionário, nota e perfil (promotor/neutro/detrator), tratativa (aberta/em contato/resolvida),
  motivo, problema, próximo passo, anotações, indicações, brinde e o link da assinatura. O portal só **lê** a aba Visitas da
  planilha central "OZZ Visitas": cole o ID ou link dela em **Config!B7** da planilha do portal (a conta que implantou o
  Apps Script precisa ter acesso a ela). Acha as visitas pela UC (nova ou antiga) e, se a visita não tiver UC, pelo nome.
- **Usinas e investidores** (Análise → ☀️ Usinas e investidores; TI e Admin) — o cadastro de cada usina e do dono dela, que o Rateio, o
  Anexo G e os contatos do WhatsApp usam:
  - **Ficha da usina:** UC nova e antiga, situação, concessionária, cidade, modalidade e quem faz a leitura; CPF/CNPJ, telefone, e-mail, R$/kWh e
    adesão do investidor; inversor, módulos, potência instalada e aplicativo; o titular na RGE (que assina o Anexo G) e observações. Login e
    senha dos aplicativos e da RGE e a CNH **não** ficam aqui.
  - **Geração estimada:** 12 valores por ano, que podem ser digitados, colados do Excel ou preenchidos por botão: igual nos 12 meses, **pela
    estação do ano** (mais no verão, menos no inverno, com a mesma média), pela potência (kWp × a geração por kWp dos Ajustes), pelas faturas da
    usina que já foram lidas ou copiando outro ano. Ano novo em branco: o Rateio usa o do último ano preenchido e avisa. A curva da estação é a
    média de 7 cidades do RS e do oeste de SC, placas a 20°, de 2001 a 2020 (dados do [NASA POWER](https://power.larc.nasa.gov/), CC BY 4.0).
  - **Acumulado:** os créditos guardados do investidor (na planilha de controle, as linhas ACUMULADO e "(AC)"). O saldo vai para os clientes uma
    vez, então quem recebe dele **não entra no rateio do mês**: aparece numa lista à parte no Rateio, com o saldo e para quantos meses dá. Em ✏️ na
    linha do cliente, **Recebe de** troca entre a geração do mês e o acumulado.
  - **A lista** mostra a geração por mês, quantos recebem, quanto já está comprometido, quanto ainda está **livre para clientes** e o que falta
    preencher, com busca (também pelo nome de quem recebe), filtros e ordem por coluna. Geração fora de 70 a 150 kWh por kWp no mês fica marcada.
  - **Completar pela planilha de controle:** lê a aba INVESTIDORES e mostra antes de gravar: as usinas novas, os campos em branco que vai
    preencher, os acumulados e as diferenças. O que já está preenchido no portal só muda se for marcado. Já vêm marcadas as correções seguras:
    a UC nova que a RGE deu, a usina cadastrada duas vezes (com a UC antiga e com a nova) e o saldo do acumulado que tinha entrado como geração.
    Avisa também quando o investidor de um cliente da CLIENTES (conectado ou a caminho) não é o nome de nenhuma usina: falta cadastrar a usina ou
    acertar o nome, senão o cliente não entra no Rateio.
  - Trocou o número ou o nome da usina: as beneficiárias, o cadastro dos clientes e os rateios salvos acompanham. Usina **Inativa** ou
    **Cancelada** sai do Rateio. Só dá para excluir usina sem beneficiária e sem rateio salvo.
- **Geração real das usinas:** o Leitor lê na tabela do medidor a "Energia Injetada" (na fatura da usina, é a geração do
  mês) e grava em Faturas Lidas. No Rateio de créditos aparece "Fatura da usina de MM/AAAA: X kWh injetados (±% da estimada)",
  e o quadro "Geração estimada × real". **A fatura é o número oficial:** quando há fatura lida da usina no mês, o Rateio já
  usa essa geração; a estimada (aba Rateio Geração) só entra quando a fatura ainda não chegou. Nas **Contas a pagar**, cada conta é conferida com a
  fatura lida da mesma UC e mês ("✓ confere" ou o valor da fatura) e tem o botão **Ver PDF**.

- **Pós-venda** (`posvenda/`) — cópia do app de visitas de pós-venda (repositório `visita_P-s_Vendas`, que segue
  instalado nos iPads e não foi alterado). Usa a mesma planilha central de visitas, mas guarda os dados do aparelho
  em separado para não misturar com o app original.

Tudo roda no navegador: nenhum arquivo ou dado de cliente é enviado para servidor.

## O que liga o quê (12/2026)

A mesma informação aparece em várias telas. Mudou em uma, as outras acompanham: a última mudança feita por alguém é a que vale, e
nada é apagado sozinho. A planilha de controle continua só sendo **lida**.

| Mudou aqui | Acompanha |
|---|---|
| **Cadastro do cliente** (Registrar cliente ou ficha) | **Rateio:** usina, nome, CPF/CNPJ, UC nova, fornecimento, consumo e início. Trocou de usina: sai de uma (Término no mês anterior) e entra na outra. Cancelou: sai do Rateio. **Cobranças:** a entrada no rateio e o plano, com as cobranças recalculadas. **Contatos do WhatsApp:** o telefone e o status |
| **Rateio** (incluir, ✏️, trocar de usina, encerrar, reabrir, nome da usina) | **Cadastro:** a usina e o que estava em branco; quem ainda não era cliente entra na tabela |
| **Cadastro da usina** (Usinas e investidores) | **Rateio:** nome, geração, acumulado e situação. **Anexo G:** o titular. **Contatos do WhatsApp:** o telefone do investidor. Número ou nome novo: as beneficiárias, o **Cadastro** dos clientes e os rateios salvos |
| **Fatura da RGE** (Leitor, pasta do Drive, Tabela de faturas ou a usada para cadastrar um cliente) | Cobranças do portal, Fechamento, Tabela de faturas, aba do mês na planilha do portal, geração real da usina, saldo e % que vale na RGE no Rateio e, no cadastro, só o que está em branco (CPF/CNPJ válido, fornecimento e consumo médio). A **primeira conta com crédito** passa o status para **CONECTADO** |
| **Planilha de controle** (status, investidor, nome, telefone, responsável, cidade, vendedor, Anexo G, plano, NOVA UC e cliente novo na CLIENTES) | **Cadastro** e, por ele, o Rateio e as Cobranças, na atualização de hora em hora |
| **Termo** gerado ou assinado | Status do cadastro: EM ASSINATURA e depois CONTRATO ASSINADO |
| **Cliente assinou na ZapSign** | O pedido fica **Assinado**, com o termo e a proposta assinados na pasta do pedido, e o status **CONTRATO ASSINADO** no cadastro e na planilha de controle |
| **Anexo G** marcado como enviado | Entrada no rateio no cadastro e nas Cobranças, o Início no Rateio e o status **ANDAMENTO** (quem já está adiante ou cancelou não muda) |
| **Pago, valor e vencimento** marcados nas Cobranças ou no Controle do mês | Fluxo de caixa, Contas a pagar, Relatórios dos investidores e O que fazer hoje |
| **Relatório do investidor** marcado como **Concluído** ou **Pago** | **Fluxo de caixa:** o A PAGAR do relatório no lugar da estimativa. Se for **Pago**, também o **PGTO** no Controle do mês e nas Cobranças |

- **Histórico do cadastro** (aba nova da planilha do portal, e a ficha do cliente): tudo o que mudou, quando, quem, de, para e por causa de quê.
- **O que vem da planilha de controle:** só o que a equipe **mudou** desde a última leitura, e só quando o cadastro estava vazio ou igual ao
  valor antigo. O que alguém mudou no portal não é desfeito. A usina e os dados vêm da aba do mês mais nova. Se mais de 12 clientes (ou 20%)
  mudarem de uma vez, nada é levado sozinho: aparece um aviso e a lista para conferir.
- **Cadastro × planilha de controle** (Tabela de clientes): o que está diferente nos dois, com um botão para usar o da planilha ou manter o do portal.
- **UC antiga e UC nova são a mesma UC** em todo o portal, mesmo quando só a planilha de controle liga um número ao outro.
- **A UC trocou de dono:** a UC de um cliente cancelado aceita um cliente novo (Registrar cliente, Rateio, termo ou uma linha da CLIENTES com outro
  nome). O portal pergunta antes. Quem cancelou continua na tabela, com as cobranças, as faturas e o plano do tempo dele; o novo passa a valer para as
  cobranças novas, as faturas e o Rateio. Na aba do mês, o nome que está na linha diz de quem é a cobrança: enquanto ela estiver no nome antigo, o
  portal avisa e não deixa marcar no nome do novo.
- **Conta da RGE × cadastro:** se o CPF/CNPJ ou o tipo de fornecimento da última conta lida não for o do cadastro, a diferença aparece em *Ver
  problemas* (Rateio) e na ficha do cliente, com **Usar o da conta** e **Manter o do cadastro**. Mantido, o aviso só volta se um dos dois mudar.
  CPF que vem escondido na conta (`***`) é comparado pelos números que aparecem, mas não dá para copiar.
- **Rateio de créditos:** a tabela *Todas as usinas* (com busca), *➕ Incluir beneficiária* e ✏️ em cada linha, *➕ Nova usina* e *✏️ Editar usina* (abrem a
  ficha em Usinas e investidores e voltam para o Rateio); ao lado do % do último rateio,
  o % que veio na última conta da RGE. **⚠️ Ver problemas** junta o que precisa de atenção (cancelado que ainda recebe, usina diferente,
  CPF/CNPJ ou fornecimento diferente, cliente com usina que não está no Rateio, beneficiária fora do cadastro, conectado sem usina, a RGE com
  outro %, rateio salvo e não enviado…), quase tudo com um botão que resolve na hora. Alguém entrou ou saiu da usina depois do último rateio: o
  Quadro da equipe abre a tarefa **Refazer o rateio**.
- **Saldo de sobra no Rateio:** o % sai do consumo do último mês de cada UC. Quem tem saldo para **2 meses ou mais** (pela média de 3 meses) ganha uma
  sugestão de % menor, que guarda 1 mês de saldo e usa o resto em 6 meses: *fator = 1 − (saldo − 1 mês) ÷ 6 ÷ disponível*, de 0,05 em 0,05 e no mínimo
  0,1. Só vale depois de **Aceitar**, vai só para o rateio daquele mês e o total continua fechando 100%. Fator ou % digitado à mão vale mais.
- **Saída da usina:** o Término no Rateio é o mês **anterior** ao da mudança. Saiu em dezembro: novembro foi o último mês, e o cliente já não entra no
  rateio de dezembro.
- **PGTO pelo relatório do investidor:** quando o relatório é marcado como **Pago**, quem foi pago fica **REGULAR** no Controle do mês e os outros ficam
  **INADIMPLENTE** ou **ATRASO RGE**, como está no relatório. O mês é o da aba de cada linha: a conta de novembro que entrou no relatório de dezembro
  muda o PGTO de novembro. **Só no portal:** a planilha de controle não muda. Embaixo do PGTO aparece o relatório de onde ele veio (clicar abre). O que
  estava marcado à mão com outro valor muda, e o aviso diz de quem; o que alguém muda à mão **depois** fica. Se o relatório deixa de ser Pago ou é
  refeito, o PGTO volta ao que era antes. Linha digitada à mão no relatório não diz de que aba é e não muda nada. O relatório que já estava Pago antes
  desta ligação preenche sozinho na atualização de hora em hora, só onde ninguém marcou à mão. O PGTO que veio de um relatório não decide o que entra
  nos próximos: quem decide continua sendo o histórico dos relatórios e o que foi marcado à mão.
  As marcas ficam na coluna **PGTO (de onde veio)** da aba *Cobranças Andamento*; a última é a que vale.
- **Repasses no Fluxo de caixa:** enquanto a aba PGTO INVEST. do mês está vazia, vale o A PAGAR dos relatórios feitos: **a pagar** quando Concluído, **pago**
  quando Pago. Investidor sem relatório feito continua estimado pela aba do mês ("parte estimada"), e a linha que já está num relatório não é contada de
  novo. Quando a PGTO INVEST. do mês é preenchida, vale só ela.
- **Contatos do WhatsApp:** os clientes da aba CLIENTES e os do cadastro do portal, juntos. Quem está nos dois lugares (mesma UC, ou mesmo nome quando falta
  a UC) aparece uma vez só, com o telefone e o status do portal; o que estiver diferente na planilha aparece embaixo do nome. Um telefone fixo no
  portal não tira o celular da planilha. Sem a planilha de controle, a lista sai só com o portal. Os investidores vêm do cadastro das usinas
  e das abas INVESTIDORES e LEITURA.
- **De uma tela para a outra:** nome, UC, tarefa do Quadro, lançamento do Fluxo e conta a pagar abrem a ficha, a cobrança ou a usina certa. Mudou
  algo numa tela, as outras leem de novo quando forem abertas (Propostas salvas também). Quando a fatura entra sozinha pela pasta do Drive, a tela que
  está aberta não muda no meio do uso: o aviso do canto traz **Atualizar esta tela**.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | O portal (página única) |
| `img/` | Logo da OZZ: `logo.png` (azul, fundo claro), `logo-branco.png` (cabeçalho roxo), `favicon.png` e `apple-touch-icon.png` (ícone da aba e do celular) |
| `modelos/PROPOSTA_OZZ_ENERGIA_MODELO.docx` | Modelo padrão da proposta — Energia por Assinatura (campos `{…}`), carregado automaticamente. O Word (.docx) sai deste modelo; o PDF não |
| `modelos/PROPOSTA_OZZ_ENERGIA_BASE.pdf` | Base do **PDF da proposta**: uma proposta exportada pelo Word (layout certo), sem os dados do cliente. O portal escreve número, cliente, município, data, plano, valores do estudo, UC, endereço e assinatura nos mesmos lugares (pdf-lib, no navegador; nada passa pelo Google). Posições em `PROP_PDF_POS` no `index.html`. Se o modelo .docx mudar, exporte uma proposta pelo Word e gere a base e as posições de novo. Modelo importado pelo TI continua com o PDF convertido pelo Google Drive |
| `modelos/fontes/` | OZZ Texto (Carlito, mesmas medidas da Calibri, licença OFL) para o PDF da proposta |
| `modelos/PROPOSTA_SOLAR_MODELO.docx` | Modelo da proposta de sistema fotovoltaico — pode ser importado pelo ícone ⇪ |
| `modelos/TERMO_DE_ADESAO_MODELO.docx` | Template do Termo — é o modelo padrão, já embutido no portal (não precisa carregar). Outro modelo pode ser importado pelo ícone ⇪ ao lado de "Modelo: Padrão OZZ" |

## Planilha de registro (Google Sheets)

Cada proposta e cada Termo gerados podem ser registrados numa planilha do Google, que também
controla a numeração (sem números repetidos entre consultores). Veja [`planilha/COMO_CONFIGURAR.md`](planilha/COMO_CONFIGURAR.md).
Sem a planilha configurada, o portal funciona normalmente com a numeração de cada navegador.

## Campos do template da proposta

Marque no Word os pontos a preencher com chaves, por exemplo `{titular}`, `{consumo}`, `{plano}`, `{desconto}`, `{custo_mensal}`, `{economia_mensal}`, `{economia_anual}`, `{numero_proposta}`, `{data}`.
Campos que o portal não reconhece aparecem em "Outros campos do template" para preencher à mão.
