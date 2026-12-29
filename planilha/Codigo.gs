/**
 * OZZ Energia – registro de propostas e termos (Google Apps Script)
 *
 * Cole este código em Extensões → Apps Script da planilha, salve, recarregue a
 * planilha e use o menu OZZ Gerador → Configurar planilha. Implante como App da Web
 * (Executar como: Eu · Quem pode acessar: Qualquer pessoa).
 *
 * Acesso:
 *  - Com o login com Google ligado (Client ID na aba Config, célula B3), só grava quem
 *    entrou com Google e está ativo na aba Usuários. O Google confirma a identidade.
 *  - Antes disso, vale o código de sincronização (OZZ-XXXX-XXXX-XXXX), colado em
 *    "configurar numeração" no portal.
 *
 * Segurança: o script só GRAVA linhas e devolve o próximo número.
 * Ele nunca devolve CPF, endereço ou outros dados de clientes.
 */

// O código de sincronização NÃO fica no código: ele é gerado pela planilha
// (menu OZZ Gerador) e guardado nas propriedades do script.

const ABA_PROPOSTAS = 'Propostas';
const ABA_TERMOS = 'Termos';
const ABA_CONFIG = 'Config';
const ABA_USUARIOS = 'Usuários';
const COLS_USUARIOS = ['E-mail', 'Nome', 'Perfil', 'Ativo', 'WhatsApp'];   // WhatsApp (versão 87): recebe os avisos dos pedidos de termo

/* Perfis (coluna Perfil da aba Usuários) e as áreas do portal que cada um usa.
   ger = Geradores (propostas) · ter = Termo de Adesão (o vendedor não faz) · cad = registrar/alterar clientes e importar contas (o vendedor não faz) · pos = Pós-venda. O TI ainda pode "ver como" outro perfil no portal. */
const PERFIS_ = {
  ti:             { nome: 'TI',             areas: ['ger', 'ter', 'pos', 'ana', 'cli', 'cad', 'cob', 'lei', 'rat', 'tix'] },   // tix = só o TI (gravar a UC no Asaas)   // rat = Rateio e Leitor de faturas (TI e Admin)
  admin:          { nome: 'Admin',          areas: ['ger', 'ter', 'pos', 'ana', 'cli', 'cad', 'cob', 'lei', 'rat'] },
  administrativo: { nome: 'Administrativo', areas: ['ger', 'ter', 'cli', 'cad', 'cob', 'lei'] },   // cob = Cobranças · lei = Leitor de faturas (versão 64)
  vendedor:       { nome: 'Vendedor',       areas: ['ger', 'pos'] }   // sem Clientes (versão 62)
};
function temRat_(u) { const p = PERFIS_[u && u.perfil]; return !!(p && p.areas.indexOf('rat') >= 0); }
function temLei_(u) { const p = PERFIS_[u && u.perfil]; return !!(p && p.areas.indexOf('lei') >= 0); }   // Leitor de faturas
const AREA_DA_ACAO_ = { proposta: 'ger', docx_pdf: ['ger', 'ter'], termo: 'ter', buscar: 'ger', clientes: 'pos', programacao: 'ana', fluxo: 'ana',
  cli_listar: 'cli', contatos_wa: 'cli', cli_salvar: 'cad', cli_excluir: 'cad', cli_ficha: 'cli', cli_completar: 'ana', importar_contas: 'cad', importar_status: 'cad', prog_situacao: 'ana', cobrancas: ['ana', 'cob'], cob_cliente: ['ana', 'cob'], cob_marcar: ['ana', 'cob'], ctl_marcar: 'ana', cob_portal_gerar: ['ana', 'cob'], cob_portal_ajustar: ['ana', 'cob'], rat_dados: 'rat', rat_salvar: 'rat', rat_enviado: 'rat', rat_importar: 'rat', fat_salvar: 'lei', fat_hist: 'lei', fat_conferir: 'lei', fat_ctl: 'lei', sec_salvar: 'lei', sec_listar: 'lei', sec_excluir: 'lei', fat_pdf: 'lei', fat_pdf_organizar: 'lei', fat_pasta_listar: 'lei', fat_nl: 'lei', uc_tipos: 'cli', fat_pasta_baixar: 'lei', fat_pdf_ler: ['ana', 'cob', 'lei'], fat_ozz: ['ana', 'cob'], rat_usina: 'rat', rat_titular: 'rat', uc_ozz: 'ger', prop_listar: 'ger', prop_apagar: 'ger', prop_fatura: 'ger', prop_fatura_ler: ['ger', 'ter'], usuarios_nomes: 'cli', ped_abrir: 'ger', ped_listar: 'ger', esp_pedir: 'ger', esp_resolver: 'ger', esp_dados: 'ger', ped_atualizar: 'ter', ped_corrigir: 'ger', ped_alteracao: 'ter', ped_arquivo: 'ger', ped_termo_pdf: 'ter', ped_termo_gerado: 'ter', ped_assinado: 'ger', ped_selfie: 'ger', asaas_agora: ['ana', 'cob'], asaas_diag: ['ana', 'cob'], gdash_importar: ['ana', 'cob'], asaas_resolver: ['ana', 'cob'], rge_pix_resolver: 'ana', asaas_uc_previa: 'tix', asaas_uc_gravar: 'tix', asaas_uc_hist: 'tix', asaas_uc_desfazer: 'tix', leit_avisos: 'tix', leit_marcar: 'tix', leit_config: 'tix', leit_wa_status: 'tix', leit_wa_grupos: 'tix', leit_enviar: 'tix', leit_auto: 'tix', zap_testar: 'tix', zap_previa: 'ger', zap_enviar: 'ger', zap_listar: 'ger', zap_atualizar: 'ger', zap_reenviar: 'ger', zap_cancelar: 'ger', zap_arquivo: 'ter', tarefas_painel: 'ger', tarefas_mover: 'ger', tarefas_salvar: 'ger', tarefas_excluir: 'ger',
  rel_inv_dados: ['ana', 'cob'], rel_inv_salvar: ['ana', 'cob'], rel_inv_excluir: ['ana', 'cob'], rel_inv_ajuste: ['ana', 'cob'] };
const NOME_AREA_ = { ger: 'Geradores', ter: 'Termo de Adesão', cob: 'Cobranças', lei: 'Leitor de faturas', cad: 'Registrar cliente e Importar contas', pos: 'Pós-venda', ana: 'Análise', cli: 'Clientes', rat: 'Rateio', tix: 'Asaas · UC dos clientes (só TI)' };
AREA_DA_ACAO_.rat_benef = 'rat';   // beneficiárias pela tela do Rateio
AREA_DA_ACAO_.cli_ligado = 'cli'; AREA_DA_ACAO_.cli_dif = AREA_DA_ACAO_.cli_conta = 'cad';
AREA_DA_ACAO_.fat_pastas = AREA_DA_ACAO_.aba_mes = 'lei';   // pastas da equipe no Google Drive e aba do mês na planilha do portal

/* Cadastro de clientes do portal (aba "Clientes" desta planilha; não é a aba CLIENTES da planilha de controle) */
const ABA_CADASTRO = 'Clientes';
const COLS_CADASTRO = ['ID', 'Cadastrado em', 'Cadastrado por', 'Nome', 'CPF/CNPJ', 'Telefone', 'E-mail', 'Endereço', 'Cidade', 'UF', 'CEP',
  'UC', 'Distribuidora', 'Plano', 'Vendedor', 'Atualizado em', 'Atualizado por'];
const CAMPOS_CADASTRO = ['nome', 'doc', 'telefone', 'email', 'endereco', 'cidade', 'uf', 'cep', 'uc', 'distribuidora', 'plano', 'vendedor'];   // colunas D a O
/* A partir da versão 36 o cadastro do portal é o cadastro único do cliente: as Cobranças, o cálculo da cobrança e o Rateio
   usam estes dados primeiro (e só depois a planilha de controle). Colunas R em diante. */
const COLS_CADASTRO_EXTRA = ['UC antiga', 'UC geradora (usina)', 'Usina / investidor', 'Status', 'Entrada no rateio', 'Responsável',
  'Consumo médio (kWh)', 'Tipo de fornecimento', 'Desconto %', 'Desconto sobre', 'R$/kWh investidor', 'Origem',
  'Parcelamento RGE pago por',   // a partir da versão 68: 'cliente' = o parcelamento (Art. 321/323) vai na cobrança; vazio = a OZZ paga
  'Geração própria externa'];   // versão 72: 'sim' = o cliente também recebe energia de outra UC dele (chega como "oUC", igual à da OZZ)
const CAMPOS_CADASTRO_EXTRA = ['ucAntiga', 'ug', 'usina', 'status', 'entrada', 'responsavel', 'consumo', 'fornecimento', 'descPct', 'descSobre', 'vlKwh', 'origem', 'parcela', 'gerExt'];
COLS_CADASTRO.push.apply(COLS_CADASTRO, COLS_CADASTRO_EXTRA);
const CAD_X_ = 17;   // índice (base 0) da primeira coluna extra
const ABA_PROGRAMACAO_EXT = 'PROGRAMAÇÃO';   // aba de contas a pagar da planilha de controle (a mesma de Config!B4)

/** "Administrador", "T.I.", "Vendedores", "consultor"… → ti | admin | administrativo | vendedor. Vazio ou desconhecido = vendedor. */
function perfil_(p) {
  const t = String(p || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z ]/g, '').trim();
  if (/^ti$|^ti |^tecnologia/.test(t)) return 'ti';
  if (/^administrativ/.test(t)) return 'administrativo';
  if (/^admin/.test(t)) return 'admin';
  return 'vendedor';
}

const COLS_PROPOSTAS = ['Data/hora', 'Nº proposta', 'Consultor', 'Cliente', 'CPF', 'CNPJ', 'UC', 'Distribuidora',
  'Endereço', 'CEP', 'Cidade', 'UF', 'Tensão', 'Consumo médio (kWh)', 'Plano', 'Desconto (%)',
  'Custo mensal', 'Custo anual', 'Economia mensal', 'Economia anual', 'Modelo',
  // a partir da versão 16: o que mais a fatura trouxe (o histórico também vai para a aba Rateio Consumo)
  'Classe', 'Bairro', 'E-mail', 'Celular', 'Tarifa (R$/kWh)', 'Mês da fatura', 'Consumo TE do mês (kWh)', 'Injeção TE (kWh)', 'Histórico 12 meses (kWh)',
  // a partir da versão 57: validade da proposta
  'Validade (dias)', 'Válida até',
  // a partir da versão 65: o que o termo precisa da fatura e a própria fatura (guardada no Drive até a proposta vencer)
  'Dia da leitura', 'Dia do vencimento', 'Fatura (Drive)', 'Fatura guardada até',
  // a partir da versão 85: proposta com desconto especial (feita pelo Admin) diz quem fez
  'Origem',
  // a partir da versão 86: os números que o vendedor usou no cálculo (JSON), para o Admin conferir sem refazer a conta
  'Cálculo (valores usados)',
  // versão 87: nome da loja/empresa (o site busca pelo CNPJ na Receita; o vendedor pode digitar)
  'Fantasia',
  // 12/2026: proposta com várias UCs do mesmo cliente (uma linha por UC, todas com o mesmo número): "3 UCs: 1.569…, 2.262…, …"
  'UCs da proposta'];
/* Desconto especial (versão 85): o vendedor negocia e avisa; com a liberação da diretoria, o Admin (ou o TI) faz a proposta
   no login dele com o plano "Especial" e um % maior (até DESC_ESPECIAL_MAX), podendo deixá-la no nome do vendedor. */
const PLANO_ESPECIAL = 'Especial';
const DESC_ESPECIAL_MAX = 22;       // o vendedor pede até 22%
const DESC_ESPECIAL_MAX_LIB = 99;   // Admin, Administrativo e TI dão (e liberam) sem limite (12/2026)
const podeDescEspecial_ = u => !!u && (['admin', 'administrativo', 'ti'].indexOf(u.perfil) >= 0);
const COLS_TERMOS = ['Data/hora', 'Nº proposta', 'Consultor', 'Titular', 'CPF/CNPJ', 'UC', 'Distribuidora',
  'Classe', 'Endereço', 'Cidade/UF', 'Consumo médio (kWh)', 'Modalidade', 'Data de assinatura', 'Representante',
  'Celular', 'E-mail', 'Consulta SERASA'];

function onOpen() {
  SpreadsheetApp.getUi().createMenu('OZZ Gerador')
    .addItem('Configurar planilha', 'configurar')
    .addItem('Testar planilha de clientes (pós-venda)', 'testarClientes')
    .addItem('Mostrar código de sincronização', 'mostrarCodigo')
    .addItem('Gerar novo código (bloqueia o antigo)', 'novoCodigo')
    .addItem('Juntar as faturas nas pastas dos pedidos de termo', 'pedidosJuntarFaturas')
    .addItem('Testar as faturas do GDASH (não grava nada)', 'gdashFaturasTestarMenu')
    .addItem('Testar o link da Conta Digital da RGE (não grava nada)', 'contaDigitalTestarMenu')
    .addItem('Corrigir datas trocadas da aba Faturas Lidas', 'corrigirDatasFaturas')
    .addItem('Importar faturas do GDASH (mostra a prévia antes)', 'gdashImportarMenu')
    .addItem('Refazer do zero as ligações automáticas do Asaas (mostra a prévia antes)', 'asaasRefazerMenu')
    .addItem('Copiar a aba do mês para esta planilha (as faturas preenchem aqui)', 'abaMesCopiarMenu')
    .addItem('Faturas: escolher onde preencher (esta planilha ou a de controle)', 'fatDestinoMenu')
    .addToUi();
}

/** Mostra quantos clientes o portal consegue ler da planilha de controle, ou o erro. */
function testarClientes() {
  let msg;
  try {
    const l = lerClientesExternos_(true);
    msg = l.length ? '✅ Li ' + l.length + ' clientes da aba ' + ABA_CLIENTES_EXT + '.\n\nExemplo: ' + l[0].titular + ' — UC ' + l[0].uc + ' — ' + (l[0].celular || 'sem telefone')
      : '⚠️ Nenhum cliente lido. Confira a célula B4 da aba Config (ID ou link da planilha com a aba ' + ABA_CLIENTES_EXT + ').';
  } catch (e) { msg = '❌ Não consegui ler a planilha de clientes:\n' + e.message + '\n\nConfira se a sua conta tem acesso a ela e se o link em Config!B4 está certo.'; }
  try { SpreadsheetApp.getUi().alert('Planilha de clientes', msg, SpreadsheetApp.getUi().ButtonSet.OK); } catch (e) { Logger.log(msg); }
}

/** Cria as abas, os cabeçalhos e o código de sincronização (pode rodar de novo sem perder nada). */
/** Pede de novo TODAS as autorizações do script (Drive, acionadores, e-mail…). Use quando aparecer
 * "You do not have permission to call …": o Google deixa desmarcar permissões na tela de autorização. */
function autorizar() {
  ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL);   // sem try: o erro é o que faz o editor abrir a tela de autorização
  const ok = [];
  try { DriveApp.getRootFolder().getName(); ok.push('Drive ✓'); } catch (e) { ok.push('Drive ✗ ' + e.message); }
  try { ScriptApp.getProjectTriggers(); ok.push('Acionadores ✓'); } catch (e) { ok.push('Acionadores ✗ ' + e.message); }
  Logger.log(ok.join('\n'));
}

function configurar() {
  try { ScriptApp.requireAllScopes(ScriptApp.AuthMode.FULL); } catch (e) { Logger.log('Faltam autorizações: rode a função "autorizar" no editor. (' + e.message + ')'); }
  const ss = SpreadsheetApp.getActive();
  const cria = (nome, cols) => {
    const sh = ss.getSheetByName(nome) || ss.insertSheet(nome);
    if (sh.getLastRow() === 0) {
      sh.appendRow(cols);
      sh.getRange(1, 1, 1, cols.length).setFontWeight('bold').setBackground('#3a0a8c').setFontColor('#ffffff');
      sh.setFrozenRows(1);
    }
    return sh;
  };
  cria(ABA_PROPOSTAS, COLS_PROPOSTAS);
  abaCadastro_();
  completaCabecalho_(cria(ABA_TERMOS, COLS_TERMOS), COLS_TERMOS);
  const us = cria(ABA_USUARIOS, COLS_USUARIOS);
  completaCabecalho_(us, COLS_USUARIOS);
  us.getRange(2, 3, Math.max(us.getMaxRows() - 1, 1), 1).setDataValidation(SpreadsheetApp.newDataValidation()
    .requireValueInList(Object.keys(PERFIS_), true).setAllowInvalid(true)
    .setHelpText('ti = tudo + ver como outro perfil · admin = tudo · administrativo = só geradores · vendedor = geradores e pós-venda').build());
  if (us.getLastRow() === 1) {
    let dono = '';
    try { dono = Session.getEffectiveUser().getEmail(); } catch (e) {}
    if (dono) us.appendRow([dono, 'Administrador', 'admin', 'SIM']);
  }
  const cfg = ss.getSheetByName(ABA_CONFIG) || ss.insertSheet(ABA_CONFIG);
  if (cfg.getLastRow() === 0) {
    cfg.getRange('A1:B2').setValues([['Próximo número', 700001], ['Prefixo', '']]);
    cfg.getRange('A1:A2').setFontWeight('bold');
    cfg.getRange('C1').setValue('← altere aqui o próximo número da proposta');
  }
  if (!String(cfg.getRange('A3').getValue())) {
    cfg.getRange('A3').setValue('Google Client ID').setFontWeight('bold');
    cfg.getRange('C3').setValue('← cole aqui o Client ID para ligar o login com Google');
  }
  if (!String(cfg.getRange('A4').getValue())) {
    cfg.getRange('A4').setValue('Planilha de clientes').setFontWeight('bold');
    cfg.getRange('B4').setValue(PLANILHA_CLIENTES_PADRAO);
    cfg.getRange('C4').setValue('← ID ou link da planilha com a aba CLIENTES (busca do pós-venda). Vazio = não usa');
  }
  if (!String(cfg.getRange('A5').getValue())) {
    cfg.getRange('A5:A6').setValues([['Importador: endereço'], ['Importador: chave']]).setFontWeight('bold');
    cfg.getRange('C5').setValue('← URL do App da Web da planilha de controle (arquivo PortalImportar)');
    cfg.getRange('C6').setValue('← chave que a função configurarPortal mostrou na planilha de controle');
  }
  configVisitas_(cfg);
  try { lerClientesExternos_(true); } catch (e) { Logger.log('Planilha de clientes: ' + e.message); } // pede a autorização de leitura já agora
  // deixa a Análise rápida: lê a PROGRAMAÇÃO agora e de 10 em 10 minutos
  try {
    ligarAtualizacaoAutomatica_();
    atualizarCacheProgramacao();
  } catch (e) { Logger.log('Acionador da programação: ' + e.message); }
  if (!codigo_()) gerarCodigo_();
  // aviso que não trava: uma janela (alert) fica esperando o OK e, se ninguém clica, a execução estoura os 6 minutos
  Logger.log('Planilha configurada. Código de sincronização: ' + codigo_());
  try { ss.toast('Código de sincronização: ' + codigo_() + ' (cole no portal, em "configurar numeração").', 'Planilha configurada', 20); } catch (e) {}
}

function mostrarCodigo() {
  SpreadsheetApp.getUi().alert('Código de sincronização', codigo_() || "Ainda não gerado. Use 'Configurar planilha'.", SpreadsheetApp.getUi().ButtonSet.OK);
}

function novoCodigo() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.alert('Gerar novo código?', 'Os computadores com o código antigo deixam de registrar até receberem o novo código.', ui.ButtonSet.OK_CANCEL);
  if (r !== ui.Button.OK) return;
  gerarCodigo_();
  ui.alert('Novo código de sincronização', codigo_(), ui.ButtonSet.OK);
}

function codigo_() { return PropertiesService.getScriptProperties().getProperty('CODIGO') || ''; }

function gerarCodigo_() {
  const letras = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', partes = [];
  for (let p = 0; p < 3; p++) { let s = ''; for (let i = 0; i < 4; i++) s += letras.charAt(Math.floor(Math.random() * letras.length)); partes.push(s); }
  PropertiesService.getScriptProperties().setProperty('CODIGO', 'OZZ-' + partes.join('-'));
}

const VERSAO_SCRIPT = '87 (Aviso no WhatsApp: termo solicitado vai para quem faz o termo; termo devolvido ou recusado vai para o vendedor)';
// Planilha de controle (PROGRAMAÇÃO / CLIENTES): o pós-venda busca os clientes na aba CLIENTES dela. Pode trocar em Config!B4.
const PLANILHA_CLIENTES_PADRAO = '1aASwKbuJxs09pq3mh6pTDBq-O5usmIv-G3ZqMC5YfUQ';
const ABA_CLIENTES_EXT = 'CLIENTES';

/** Abrir o endereço /exec no navegador mostra a versão publicada — serve para conferir a implantação. */
function doGet() {
  let login = false;
  try { login = !!clientId_(); } catch (e) {}
  return json({ ok: true, app: 'OZZ Energia – registro', versao: VERSAO_SCRIPT, loginGoogleLigado: login });
}

function doPost(e) {
  let req;
  try { req = JSON.parse(e.postData.contents); } catch (err) { return json({ ok: false, erro: 'pedido inválido' }); }
  // aviso da ZapSign (webhook): vem sem login e é só um toque; o que vale é a consulta feita com o nosso token (ver zapWebhook_)
  if (req && req.event_type && req.token && !req.acao) {
    try { zapWebhook_(req); } catch (err) { console.error('Aviso da ZapSign: ' + err.message); }
    return HtmlService.createHtmlOutput('ok');   // resposta direta (o JSON do Apps Script responde com um desvio, que a ZapSign conta como erro)
  }
  let usuario;
  try { usuario = autenticar_(req); } catch (err) { return json({ ok: false, erro: String(err.message || err), auth: true }); }
  try {
    if (req.acao === 'ping') return json({ ok: true, planilha: SpreadsheetApp.getActive().getName() });
    if (req.acao === 'eu') {   // também entrega (ou renova) o passe da sessão do portal
      let ses = null; try { if (usuario.email && clientId_()) ses = sessaoNova_(usuario.email); } catch (e) {}
      return json({ ok: true, email: usuario.email, nome: usuario.nome, perfil: usuario.perfil, sessao: ses });
    }
    const area = AREA_DA_ACAO_[req.acao];
    // a ação pode valer para mais de uma área (ex.: as cobranças servem a Cobranças e ao Controle do mês)
    if (usuario.email && area && ![].concat(area).some(a => PERFIS_[usuario.perfil].areas.indexOf(a) >= 0))
      return json({ ok: false, erro: 'o perfil ' + PERFIS_[usuario.perfil].nome + ' não tem acesso a ' + NOME_AREA_[[].concat(area)[0]], perfil: true });
    if (usuario.nome && req.dados) req.dados.consultor = usuario.nome; // o nome vem do login, não do navegador
    if (req.acao === 'proposta') return json(registrarProposta(req.dados || {}, usuario));
    if (req.acao === 'docx_pdf') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      return json(docxParaPdf_(req.docx, req.nome));
    }
    if (req.acao === 'ped_arquivo') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      return json(pedArquivo(req.pedido || {}, usuario));
    }
    if (req.acao === 'prop_apagar') {
      if (!usuario.email || usuario.perfil !== 'ti') return json({ ok: false, erro: 'só o TI apaga propostas e termos', perfil: true });
      try { return json(propApagar(req.dados || {}, usuario)); } catch (e) { return json({ ok: false, erro: e.message }); }
    }
    if (req.acao === 'ped_termo_gerado') {
      if (!usuario.email || !podeTermo_(usuario)) return json({ ok: false, erro: 'só quem faz o termo guarda o PDF', perfil: true });
      return json(pedTermoGerado(req.pedido || {}, usuario));
    }
    if (req.acao === 'ped_termo_pdf') {
      if (!usuario.email || !podeTermo_(usuario)) return json({ ok: false, erro: 'só quem faz o termo envia o PDF', perfil: true });
      return json(pedTermoPdf(req.pedido || {}, usuario));
    }
    if (req.acao === 'ped_selfie') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      return json(pedSelfie(req.pedido || {}, usuario));
    }
    if (req.acao === 'ped_assinado') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      return json(pedAssinado(req.pedido || {}, usuario));
    }
    if (/^esp_(pedir|resolver|dados)$/.test(req.acao)) {   // desconto especial pedido pelo vendedor
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      if (req.acao === 'esp_pedir') return json(espPedir(req.pedido || {}, usuario));
      if (req.acao === 'esp_resolver') return json(espResolver(req.pedido || {}, usuario));
      return json(espDados(req.pedido || {}, usuario));
    }
    if (req.acao === 'ped_abrir' || req.acao === 'ped_listar' || req.acao === 'ped_atualizar' || req.acao === 'ped_corrigir' || req.acao === 'ped_alteracao') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      if (req.acao === 'ped_abrir') return json(pedAbrir(req.pedido || {}, usuario));
      if (req.acao === 'ped_corrigir') return json(pedCorrigir(req.pedido || {}, usuario));
      if (req.acao === 'ped_alteracao') return json(pedPedirAlteracao(req.pedido || {}, usuario));
      if (req.acao === 'ped_atualizar') return json(pedAtualizar(req.pedido || {}, usuario));
      return json(pedListar(usuario));
    }
    if (/^tarefas_(painel|mover|salvar|excluir)$/.test(req.acao)) {   // Quadro da equipe: tarefas geradas pelo portal e as criadas à mão
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      const f = { tarefas_painel: tarefasPainel, tarefas_mover: tarefasMover, tarefas_salvar: tarefasSalvar, tarefas_excluir: tarefasExcluir }[req.acao];
      return json(f(req.tarefa || {}, usuario));
    }
    if (req.acao === 'usuarios_nomes') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      return json({ ok: true, usuarios: req.todos ? pessoasUsuarios_() : nomesUsuarios_() });
    }
    if (req.acao === 'prop_fatura' || req.acao === 'prop_fatura_ler') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      return json(req.acao === 'prop_fatura' ? propFaturaSalvar(req.fatura || {}, usuario) : propFaturaLer(req.fatura || {}, usuario));
    }
    if (req.acao === 'prop_listar') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google para ver as propostas', auth: true });
      return json(propostasListar(usuario));
    }
    if (req.acao === 'termo') {
      const r = registrarTermo(req.dados || {});
      // o cliente do termo entra sozinho no cadastro (nunca impede o registro do termo)
      try { r.cadastro = cadastroDoTermo_(req.dados || {}, usuario); } catch (e) { console.error('Cadastro pelo termo: ' + e.message); r.cadastro = 'erro'; }
      return json(r);
    }
    // a administradora confere (prévia) e salva o cliente do termo na aba CLIENTES da planilha geral
    if (req.acao === 'ctl_cli_termo') {
      if (!usuario.email || !podeTermo_(usuario)) return json({ ok: false, erro: 'só quem faz o termo salva na planilha geral', perfil: true });
      try {
        let d = req.dados || {};
        // depois (pelo pedido): a página do termo fechou antes de salvar → usa o termo registrado na aba Termos
        if (!d.titular && req.numero) { d = termoRegistrado_(req.numero, req.uc); if (!d) return json({ ok: false, erro: 'não achei o termo da proposta nº ' + String(req.numero) + ' na aba Termos (gere o termo pelo portal primeiro)' }); }
        return json(controleDoTermo_(d, req.modo === 'salvar', req.campos || null));
      }
      catch (e) { return json({ ok: false, erro: e.message }); }
    }
    if (req.acao === 'buscar') return json(buscarPorUC(req.uc, req.numero));
    if (req.acao === 'contatos_wa') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google para baixar os contatos', auth: true });
      return json(contatosWa());
    }
    if (req.acao === 'programacao') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google para ver a análise', auth: true });
      const pr = programacaoComCache_(!!req.forcar);
      // faturas lidas no Leitor: Contas a pagar confere o valor e mostra o PDF
      if (pr && pr.ok) {
        try { pr.faturas = fatResumo_().map(f => ({ uc: f.uc, mes: f.mes, valor: f.valor, pdf: f.pdf })); } catch (e) {}
        try { pr.fora = fatForaDaProg_(pr.contas); } catch (e) {}
      }
      return json(pr);
    }
    if (/^cli_/.test(req.acao)) {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google para usar o cadastro de clientes', auth: true });
      if (req.acao === 'cli_listar') return json(cadastroListar(usuario));
      if (req.acao === 'cli_completar') return json(cadastroCompletar(!!req.aplicar, usuario));
      if (req.acao === 'cli_salvar') return json(cadastroSalvar(req.dados || {}, usuario));
      if (req.acao === 'cli_excluir') return json(cadastroExcluir(req.id, usuario));
      if (req.acao === 'cli_ficha') return json(cadastroFicha(req.id, usuario));
      if (req.acao === 'cli_ligado') return json(cadastroLigado(req.id, usuario));   // o que as outras telas sabem do cliente (faturas, cobranças, Rateio, histórico)
      if (req.acao === 'cli_dif') return json(cadastroDif(req.dados || {}, usuario));   // cadastro × planilha de controle
      if (req.acao === 'cli_conta') return json(cadastroConta(req.dados || {}, usuario));   // cadastro × última conta da RGE (CPF/CNPJ e fornecimento)
    }
    if (req.acao === 'prog_situacao') return json(programacaoSituacao(req, usuario));
    if (req.acao === 'uc_ozz') return json(ucDaOzz(req.uc));
    if (req.acao === 'rat_titular') {
      if (!usuario.email || !temRat_(usuario)) return json({ ok: false, erro: 'o rateio é só para TI e Admin', perfil: true });
      return json(ratTitularSalvar(req.usina || {}, usuario));
    }
    if (req.acao === 'rat_usina') {
      if (!usuario.email || !temRat_(usuario)) return json({ ok: false, erro: 'o rateio é só para TI e Admin', perfil: true });
      return json(ratUsinaSalvar(req.usina || {}, usuario));
    }
    if (req.acao === 'rat_benef') {   // beneficiárias pela tela do Rateio (incluir, mudar, encerrar, mover)
      if (!usuario.email || !temRat_(usuario)) return json({ ok: false, erro: 'o rateio é só para TI e Admin', perfil: true });
      return json(ratBenef(req.dados || {}, usuario));
    }
    if (req.acao === 'pos_visitas') {   // ficha do cliente (Cobranças e Clientes): só quem vê pós-venda ou análise (versão 63: Clientes sozinho não basta)
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      if (!PERFIS_[usuario.perfil].areas.some(a => a === 'pos' || a === 'ana'))
        return json({ ok: false, erro: 'o perfil ' + PERFIS_[usuario.perfil].nome + ' não vê o pós-venda', perfil: true });
      return json(visitasDoCliente(req.ucs || [], req.nome || ''));
    }
    if (req.acao === 'uc_tipos') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      return json({ ok: true, mapa: tiposUc_() });
    }
    if (req.acao === 'fat_nl') {
      if (!usuario.email || !temLei_(usuario)) return json({ ok: false, erro: 'o leitor de faturas é só para TI, Admin e Administrativo', perfil: true });
      return json(fatNaoLidas(req.nl || {}, usuario));
    }
    if (req.acao === 'fat_pasta_listar' || req.acao === 'fat_pasta_baixar') {
      if (!usuario.email || !temLei_(usuario)) return json({ ok: false, erro: 'o leitor de faturas é só para TI, Admin e Administrativo', perfil: true });
      return json(req.acao === 'fat_pasta_listar' ? fatPastaListar(req.dados || {}) : fatPastaBaixar(req.dados || {}));
    }
    if (req.acao === 'fat_pdf_organizar') {
      if (!usuario.email || !temLei_(usuario)) return json({ ok: false, erro: 'só para quem usa o Leitor de faturas', perfil: true });
      return json(fatPdfOrganizar(usuario));
    }
    if (req.acao === 'fat_pdf') {
      if (!usuario.email || !temLei_(usuario)) return json({ ok: false, erro: 'o leitor de faturas é só para TI, Admin e Administrativo', perfil: true });
      return json(faturaPdfSalvar(req.pdf || {}, usuario));
    }
    if (req.acao === 'fat_ozz') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      return json(fatOzzInformar(req.fatura || {}, usuario));
    }
    if (req.acao === 'fat_pdf_ler') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google para ver a fatura', auth: true });
      return json(faturaPdfLer(req.fatura || {}));
    }
    if (req.acao === 'sec_salvar' || req.acao === 'sec_listar' || req.acao === 'sec_excluir') {
      if (!usuario.email || !temLei_(usuario)) return json({ ok: false, erro: 'a tabela de faturas é só para TI, Admin e Administrativo', perfil: true });
      if (req.acao === 'sec_salvar') return json(req.doLeitor ? secTrazer(usuario) : secSalvar(req.faturas, usuario));
      if (req.acao === 'sec_excluir') return json(secExcluir(req.fatura || {}, usuario));
      return json(secListar());
    }
    if (req.acao === 'fat_hist' || req.acao === 'fat_conferir' || req.acao === 'fat_ctl') {
      if (!usuario.email || !temLei_(usuario)) return json({ ok: false, erro: 'o histórico de faturas é só para TI, Admin e Administrativo', perfil: true });
      if (req.acao === 'fat_hist') return json(fatHist(req.dados || {}));
      if (req.acao === 'fat_conferir') return json(fatConferir(req.dados || {}, usuario));
      return json(fatCtlDeNovo(req.dados || {}, usuario));
    }
    if (req.acao === 'fat_pastas') {   // pastas da equipe no Google Drive: as faturas que entram sozinhas
      if (!usuario.email || !temLei_(usuario)) return json({ ok: false, erro: 'o leitor de faturas é só para TI, Admin e Administrativo', perfil: true });
      return json(fatPastas(req.dados || {}, usuario));
    }
    if (req.acao === 'aba_mes') {   // a cópia da aba do mês nesta planilha, que as faturas preenchem
      if (!usuario.email || !temLei_(usuario)) return json({ ok: false, erro: 'o leitor de faturas é só para TI, Admin e Administrativo', perfil: true });
      return json(abaMes(req.dados || {}, usuario));
    }
    if (req.acao === 'fat_salvar') {
      if (!usuario.email || !temLei_(usuario)) return json({ ok: false, erro: 'o leitor de faturas é só para TI, Admin e Administrativo', perfil: true });
      const r = faturasSalvar(req.faturas, usuario);
      if (r && r.ok) r.tabela = secDoLeitor_(req.faturas, usuario);   // a mesma fatura também entra na Tabela de faturas
      return json(r);
    }
    if (req.acao === 'rat_enviado') {
      if (!usuario.email || !temRat_(usuario)) return json({ ok: false, erro: 'o rateio é só para TI e Admin', perfil: true });
      return json(ratEnviado(req.rateio || {}, usuario));
    }
    if (req.acao === 'rat_dados' || req.acao === 'rat_salvar' || req.acao === 'rat_importar') {
      if (!usuario.email || !temRat_(usuario)) return json({ ok: false, erro: 'o rateio é só para TI e Admin', perfil: true });
      if (req.acao === 'rat_importar') return json(ratImportarControle(usuario, req.etapa));
      return json(req.acao === 'rat_dados' ? ratDados() : ratSalvar(req, usuario));
    }
    if (req.acao === 'importar_contas' || req.acao === 'importar_status') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google para importar as contas', auth: true });
      return json(importador_(req.acao === 'importar_contas' ? 'importar' : 'status', usuario));
    }
    if (req.acao === 'fluxo') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google para ver a análise', auth: true });
      return json(fluxoComCache_(!!req.forcar));
    }
    if (req.acao === 'cobrancas') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google para ver as cobranças', auth: true });
      const r = cobrancasComCache_(!!req.forcar);
      if (r && r.ok && r.clientes) rgeAnexar_(r, usuario);   // fluxo "cliente pagou → pagar a RGE"
      return json(r);
    }
    if (req.acao === 'cob_portal_gerar') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      return json(cobPortalGerar(usuario));
    }
    if (req.acao === 'cob_portal_ajustar') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      return json(cobPortalAjustar(req.cobranca || {}, usuario));
    }
    if (req.acao === 'gdash_importar') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      return json(gdashImportar(req.linhas, usuario));
    }
    if (req.acao === 'asaas_diag') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      return json(asaasDiag(String(req.id || '')));
    }
    if (req.acao === 'asaas_agora') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      const r = asaasAgora(usuario);
      if (r && r.ok) rgeAnexar_(r, usuario);
      return json(r);
    }
    if (/^leit_/.test(req.acao)) {   // avisos de leitura das usinas (por enquanto só o TI)
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      if (usuario.perfil !== 'ti') return json({ ok: false, erro: 'só o TI usa esta tela por enquanto', perfil: true });
      if (req.acao === 'leit_avisos') return json(leitAvisos());
      if (req.acao === 'leit_marcar') return json(leitMarcar(req, usuario));
      if (req.acao === 'leit_config') return json(leitConfig(req));
      if (req.acao === 'leit_wa_status') return json(leitWaStatus());
      if (req.acao === 'leit_wa_grupos') return json(leitWaGrupos());
      if (req.acao === 'leit_enviar') return json(leitEnviar(req, usuario));
      if (req.acao === 'leit_auto') return json(leitAuto(req));
    }
    if (/^zap_/.test(req.acao)) {   // ZapSign: o vendedor envia e acompanha os pedidos dele; quem faz o termo, todos os pedidos e os termos avulsos; o teste da ligação é só do TI
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      const d = req.pedido || {};
      if (req.acao === 'zap_testar') return json(usuario.perfil === 'ti' ? zapTestar(d) : { ok: false, erro: 'só o TI usa esta tela', perfil: true });
      if (req.acao === 'zap_listar') return json(zapListar(usuario));
      if (!podeTermo_(usuario)) {
        if (d.avulso || req.acao === 'zap_arquivo') return json({ ok: false, erro: 'só quem faz os termos usa os termos avulsos', perfil: true });
        const e = d.env ? zapLer_().find(x => x.id === String(d.env)) : null, id = /^zap_(previa|enviar)$/.test(req.acao) ? String(d.id || '') : e ? e.pedido : '';
        const o = id ? pedLer_().find(x => x.id === id) : null;
        if (!o || !pedMeu_(o, usuario)) return json({ ok: false, erro: 'você só mexe nas assinaturas dos pedidos que você fez' });
      }
      if (req.acao === 'zap_previa') return json(zapPrevia(d));
      if (req.acao === 'zap_enviar') return json(zapEnviar(d, usuario));
      if (req.acao === 'zap_atualizar') return json(zapAtualizar(d));
      if (req.acao === 'zap_reenviar') return json(zapReenviar(d, usuario));
      if (req.acao === 'zap_cancelar') return json(zapCancelar(d, usuario));
      if (req.acao === 'zap_arquivo') return json(zapArquivo(d));
    }
    if (/^asaas_uc_/.test(req.acao)) {   // só o TI: grava a UC na "Referência externa" do cliente no Asaas
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      if (usuario.perfil !== 'ti') return json({ ok: false, erro: 'só o TI usa esta tela', perfil: true });
      if (req.acao === 'asaas_uc_previa') return json(asaasUcPrevia());
      if (req.acao === 'asaas_uc_gravar') return json(asaasUcGravar(req.itens || [], usuario));
      if (req.acao === 'asaas_uc_hist') return json(asaasUcHist());
      if (req.acao === 'asaas_uc_desfazer') return json(asaasUcDesfazer(Number(req.linha) || 0, usuario));
    }
    if (req.acao === 'asaas_resolver') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      return json(asaasResolver(req.asaas || {}, usuario));
    }
    if (req.acao === 'rge_pix_resolver') {   // Pix para a RGE: ligar à conta, ignorar ou desfazer (área Análise, igual ao Contas a pagar)
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      const r = rgePixResolver(req.rge || {}, usuario);
      if (r && r.ok) rgeAnexar_(r, usuario);
      return json(r);
    }
    if (req.acao === 'ctl_marcar') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      return json(ctlMarcar(req.ctl || {}, usuario));
    }
    if (/^rel_inv_/.test(req.acao)) {   // relatórios dos investidores (quem vê as Cobranças: TI, Admin e Administrativo)
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google', auth: true });
      if (req.acao === 'rel_inv_dados') return json(relInvDados(req));
      if (req.acao === 'rel_inv_salvar') return json(relInvSalvar(req, usuario));
      if (req.acao === 'rel_inv_excluir') return json(relInvExcluir(req, usuario));
      if (req.acao === 'rel_inv_ajuste') return json(relInvAjuste(req, usuario));
    }
    if (req.acao === 'cob_marcar') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google para marcar a cobrança', auth: true });
      return json(cobMarcar(req.cobranca || {}, usuario));
    }
    if (req.acao === 'cob_cliente') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google para salvar', auth: true });
      return json(cobSalvarCliente(req.cliente || {}, usuario));
    }
    if (req.acao === 'clientes') {
      if (!usuario.email) return json({ ok: false, erro: 'faça login com Google para buscar clientes', auth: true });
      return json(buscarClientes(req.q));
    }
    return json({ ok: false, erro: 'ação desconhecida' });
  } catch (err) {
    return json({ ok: false, erro: String(err && err.message || err) });
  }
}

/** Acrescenta no fim do cabeçalho as colunas novas que ainda não existem (não mexe nas antigas). */
function completaCabecalho_(sh, cols) {
  const atual = sh.getLastColumn();
  if (atual < cols.length) {
    sh.getRange(1, atual + 1, 1, cols.length - atual).setValues([cols.slice(atual)])
      .setFontWeight('bold').setBackground('#3a0a8c').setFontColor('#ffffff');
  }
}

/* ---------- Acesso ---------- */
function clientId_() {
  const cfg = SpreadsheetApp.getActive().getSheetByName(ABA_CONFIG);
  return cfg ? String(cfg.getRange('B3').getValue() || '').trim() : '';
}

/** Com o login ligado, exige um login Google válido de alguém ativo na aba Usuários; antes disso, o código de sincronização. */
function autenticar_(req) {
  const cid = clientId_();
  if (cid) {
    // sessão do portal (versão 60): depois do 1º login com o Google, o portal mantém a pessoa conectada por SESSAO_DIAS_
    let email = req.sessao ? sessaoEmail_(req.sessao) : '';
    if (!email) {
      if (!req.idToken) throw new Error(req.sessao ? 'sua sessão expirou, entre novamente' : 'faça login com Google para registrar');
      email = verificarGoogle_(req.idToken, cid);
    }
    const u = buscarUsuario_(email);   // conferido a cada pedido: quem sai da aba Usuários perde o acesso na hora
    if (!u) throw new Error('o e-mail ' + email + ' não tem acesso. Peça ao administrador para incluir na aba Usuários');
    return u;
  }
  const cod = codigo_();
  if (!cod) throw new Error('a planilha ainda não tem código de sincronização (menu OZZ Gerador → Configurar planilha)');
  if (String(req.token || '').trim().toUpperCase() !== cod) throw new Error('código de sincronização inválido');
  return { email: '', nome: '', perfil: '' };
}

/* ---------- Sessão do portal ----------
 * O login do Google (ID token) vale só 1 hora e a renovação automática falha em muitos navegadores, o que desconectava a equipe.
 * Depois que o Google confirma o e-mail uma vez, o script entrega um "passe" assinado (HMAC com um segredo que só o script
 * conhece, nas Propriedades do script) válido por SESSAO_DIAS_ dias e renovado a cada vez que o portal abre.
 * Para desconectar todo mundo de uma vez (ex.: celular perdido), rode a função "desconectarTodos" no editor. */
const SESSAO_DIAS_ = 30;
function sessaoSegredo_() {
  const props = PropertiesService.getScriptProperties();
  let s = props.getProperty('SESSAO_SEGREDO');
  if (!s) { s = Utilities.getUuid() + Utilities.getUuid(); props.setProperty('SESSAO_SEGREDO', s); }
  return s;
}
function sessaoVersao_() { return PropertiesService.getScriptProperties().getProperty('SESSAO_VERSAO') || '1'; }
function sessaoAssinar_(txt) { return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(txt, sessaoSegredo_())).replace(/=+$/, ''); }
/** Novo passe para o e-mail: { t, exp (segundos) }. */
function sessaoNova_(email) {
  const exp = Math.floor(Date.now() / 1000) + SESSAO_DIAS_ * 86400;
  const corpo = Utilities.base64EncodeWebSafe(JSON.stringify({ e: String(email).toLowerCase(), x: exp, v: sessaoVersao_() })).replace(/=+$/, '');
  return { t: corpo + '.' + sessaoAssinar_(corpo), exp: exp };
}
/** E-mail do passe, ou '' se for falso, vencido ou de antes do "desconectarTodos". */
function sessaoEmail_(tok) {
  const p = String(tok || '').split('.');
  if (p.length !== 2 || !p[0] || sessaoAssinar_(p[0]) !== p[1]) return '';
  try {
    const o = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(p[0] + '==='.slice((p[0].length + 3) % 4))).getDataAsString());
    if (!o || !o.e || !(Number(o.x) > Date.now() / 1000) || String(o.v) !== sessaoVersao_()) return '';
    return String(o.e).toLowerCase();
  } catch (e) { return ''; }
}
/** Rode no editor para desconectar todos os aparelhos (cada um precisa entrar com o Google de novo). */
function desconectarTodos() {
  const props = PropertiesService.getScriptProperties();
  props.setProperty('SESSAO_VERSAO', String(Number(sessaoVersao_()) + 1));
  Logger.log('Pronto: todos os aparelhos vão precisar entrar com o Google de novo.');
}

/** Confere com o Google se o login é verdadeiro, recente e feito para este portal. */
function verificarGoogle_(idToken, cid) {
  const chave = 'tk_' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, idToken));
  const cache = CacheService.getScriptCache();
  const emCache = cache.get(chave);
  if (emCache) return emCache;
  const r = UrlFetchApp.fetch('https://oauth2.googleapis.com/tokeninfo?id_token=' + encodeURIComponent(idToken), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('login expirado ou inválido, entre novamente');
  const t = JSON.parse(r.getContentText());
  const agora = Math.floor(Date.now() / 1000);
  if (t.aud !== cid) throw new Error('login feito para outro aplicativo');
  if (t.iss !== 'accounts.google.com' && t.iss !== 'https://accounts.google.com') throw new Error('login inválido');
  if (String(t.email_verified) !== 'true') throw new Error('e-mail do Google não verificado');
  if (Number(t.exp) <= agora) throw new Error('login expirado, entre novamente');
  const email = String(t.email).toLowerCase();
  cache.put(chave, email, Math.max(1, Math.min(3000, Number(t.exp) - agora - 60)));
  return email;
}

/** Nomes de quem está ativo na aba Usuários (para escolher o vendedor do cliente sem digitar). */
function nomesUsuarios_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_USUARIOS);
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues()
    .filter(r => String(r[0]).trim() && /^(sim|s|x|ativo|true)$/i.test(String(r[3]).trim()))
    .map(r => ({ nome: String(r[1] || r[0]).trim(), perfil: perfil_(r[2]) }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

/** Todas as pessoas da aba Usuários, ativas ou não (versão 86: o Admin escolhe quem recebe a venda da proposta). */
function pessoasUsuarios_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_USUARIOS);
  if (!sh || sh.getLastRow() < 2) return [];
  const vistos = {};
  return sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues()
    .filter(r => String(r[0]).trim() || String(r[1]).trim())
    .map(r => ({ nome: String(r[1] || r[0]).trim(), perfil: perfil_(r[2]), ativo: /^(sim|s|x|ativo|true)$/i.test(String(r[3]).trim()) }))
    .filter(u => vistos[normNome_(u.nome)] ? false : (vistos[normNome_(u.nome)] = true))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
}

function buscarUsuario_(email) {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_USUARIOS);
  if (!sh || sh.getLastRow() < 2) return null;
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues();
  for (let i = 0; i < v.length; i++) {
    if (String(v[i][0]).trim().toLowerCase() === email && /^(sim|s|x|ativo|true)$/i.test(String(v[i][3]).trim())) {
      return { email: email, nome: String(v[i][1] || email).trim(), perfil: perfil_(v[i][2]) };
    }
  }
  return null;
}

/** Reserva o próximo número (sem repetir, mesmo com dois consultores ao mesmo tempo) e grava a proposta. */
function registrarProposta(d, usuario) {
  // "tentar registrar de novo" do site (a 1ª vez a planilha demorou): se ela gravou, devolve o mesmo número, sem outra linha
  if (d.tentativa) { const ja = propostaJaRegistrada_(d); if (ja) return ja; }
  // desconto especial: Admin, Administrativo e TI fazem direto; o vendedor, com a liberação deles (no máximo DESC_ESPECIAL_MAX %)
  let origem = '', espLib = null;
  if (String(d.plano || '').trim().toLowerCase() === PLANO_ESPECIAL.toLowerCase()) {
    const pct = Number(String(d.desconto || '').replace(',', '.'));
    // quem libera: sem limite; o vendedor: o % liberado para ele (conferido abaixo); sem login: até 22%
    const max = !usuario || !usuario.email ? DESC_ESPECIAL_MAX : DESC_ESPECIAL_MAX_LIB;
    if (!(pct > 0 && pct <= max)) return { ok: false, erro: 'o desconto especial precisa ser de 0 a ' + max + '%' };
    // o vendedor só gera com a liberação (12/2026): o mesmo vendedor, a mesma UC e o % liberado
    if (usuario && usuario.email && !podeDescEspecial_(usuario)) {
      const c = espConferir_(d, usuario);
      if (c.erro) return { ok: false, erro: c.erro };
      espLib = c.o; d.consultor_para = '';
    }
    const quem = (usuario && (usuario.nome || usuario.email)) || d.consultor || '';
    // no nome do vendedor que negociou (precisa estar ativo na aba Usuários)
    const para = String(d.consultor_para || '').trim();
    if (para && podeDescEspecial_(usuario)) {
      const u = pessoasUsuarios_().find(x => normNome_(x.nome) === normNome_(para));
      if (!u) return { ok: false, erro: '"' + para + '" não está na aba Usuários' };
      d.consultor = u.nome;
    }
    origem = espLib ? 'Desconto especial de ' + String(d.desconto).replace('.', ',') + '% pedido por ' + quem + ' e liberado por ' + (espLib.por || '?') + ' em ' + String(espLib.atual).slice(0, 10) + ' (' + espLib.id + ')'
      : 'Desconto especial de ' + String(d.desconto).replace('.', ',') + '% feito por ' + quem;
  }
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const ss = SpreadsheetApp.getActive();
    const cfg = ss.getSheetByName(ABA_CONFIG);
    const sh = ss.getSheetByName(ABA_PROPOSTAS);
    if (!cfg || !sh) throw new Error('planilha não configurada (rode a função "configurar")');
    const prox = Number(cfg.getRange('B1').getValue()) || 1;
    const prefixo = String(cfg.getRange('B2').getValue() || '');
    const numero = prefixo + String(prox);
    cfg.getRange('B1').setValue(prox + 1);
    completaCabecalho_(sh, COLS_PROPOSTAS);
    // validade: o dia em que a proposta deixa de valer (data de hoje + dias de validade da tela da proposta)
    const validadeDias = Math.max(1, Math.min(365, parseInt(d.validade_dias, 10) || 10));
    const hj = new Date(), validaAte = new Date(hj.getFullYear(), hj.getMonth(), hj.getDate() + validadeDias, 12);
    // 12/2026: proposta com várias UCs do mesmo cliente: uma linha por UC (com o consumo, o custo, a economia e o histórico
    // dela), todas com o mesmo número; a coluna "UCs da proposta" lista todas. O Termo de Adesão continua sendo um por UC.
    const ucs = Array.isArray(d.ucs) && d.ucs.length > 1 ? d.ucs.slice(0, 40) : null;
    const grupo = ucs ? ucs.length + ' UCs: ' + ucs.map(u => String(u.codigo_uc || '').trim()).join(', ') : '';
    let consumo = null;
    (ucs || [{}]).forEach(u => {
      const x = Object.assign({}, d, u);
      const hist = historicoValido_(x.historico);
      const mesFat = hist.length ? hist[hist.length - 1].mes : '';
      const histTxt = hist.map(h => String(h.mes).slice(4) + '/' + String(h.mes).slice(0, 4) + ': ' + h.kwh).join(' · ');
      sh.appendRow([new Date(), numero, x.consultor, x.titular, x.cpf, x.cnpj, x.codigo_uc, x.distribuidora,
        x.endereco, x.cep, x.cidade, x.uf, x.tensao, kwhGravar_(x.consumo), x.plano, x.desconto,
        x.custo_mensal, x.custo_anual, x.economia_mensal, x.economia_anual, x.modelo,
        x.classe_uc, x.bairro, x.email, x.celular, x.tarifa, mesFat ? String(mesFat).slice(4) + '/' + String(mesFat).slice(0, 4) : '',
        kwhGravar_(x.consumo_te), kwhGravar_(x.inj_te), histTxt, validadeDias, validaAte, String(x.dia_leitura || '').replace(/\D/g, '').slice(0, 2), String(x.dia_vencimento || '').replace(/\D/g, '').slice(0, 2), '', '', origem, calculoValido_(x.calculo), String(x.fantasia || '').replace(/\s+/g, ' ').trim().slice(0, 120), grupo].map(limpa));
      SpreadsheetApp.flush();
      try {
        const c = consumoDaProposta_(x.codigo_uc, hist, numero);
        if (c) { if (!consumo) consumo = c; else if (c.novos) consumo.novos = (consumo.novos || 0) + c.novos; }
      } catch (e) { console.error('Consumo da proposta: ' + e.message); }
    });
    if (espLib) espUsado_(espLib, numero);
    return { ok: true, numero: numero, consumo: consumo, ucs: ucs ? ucs.length : 1, validaAte: Utilities.formatDate(validaAte, 'America/Sao_Paulo', 'dd/MM/yyyy') };
  } finally {
    lock.releaseLock();
  }
}

/** A mesma proposta (UC, plano e desconto) gravada há menos de 20 minutos: { ok, numero, validaAte, jaRegistrado } ou null. */
function propostaJaRegistrada_(d) {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_PROPOSTAS);
  if (!sh || sh.getLastRow() < 2) return null;
  const ucs = Array.isArray(d.ucs) && d.ucs.length > 1 ? d.ucs : null;
  const uc = String((ucs ? ucs[0].codigo_uc : d.codigo_uc) || '').replace(/\D/g, '');
  if (uc.length < 7) return null;
  const pct = x => { const v = Number(String(x == null ? '' : x).replace(/^'/, '').replace('%', '').replace(',', '.').trim()); return isFinite(v) ? Math.round(v * 100) : String(x); };
  const plano = String(d.plano || '').trim().toLowerCase(), desc = pct(d.desconto);
  const n = sh.getLastRow(), ini = Math.max(2, n - 79);
  const L = sh.getRange(ini, 1, n - ini + 1, 32).getValues();
  for (let i = L.length - 1; i >= 0; i--) {
    const r = L[i];
    if (!(r[0] instanceof Date) || Date.now() - r[0].getTime() > 20 * 60000) continue;
    if (String(r[6]).replace(/\D/g, '') !== uc || String(r[14]).trim().toLowerCase() !== plano || pct(r[15]) !== desc) continue;
    const v = r[31] instanceof Date ? Utilities.formatDate(r[31], 'America/Sao_Paulo', 'dd/MM/yyyy') : '';
    return { ok: true, numero: String(r[1]).replace(/^'/, '').trim(), validaAte: v, ucs: ucs ? ucs.length : 1, jaRegistrado: true };
  }
  return null;
}

/** O cálculo que o site mandou (JSON pequeno com os números usados); qualquer outra coisa vira vazio. */
function calculoValido_(c) {
  const t = String(c == null ? '' : c).trim();
  if (!t || t.length > 4000 || t.charAt(0) !== '{') return '';
  try { JSON.parse(t); return t; } catch (e) { return ''; }
}
/** Histórico mandado pelo site: [{mes: AAAAMM, kwh}] — só meses e valores que fazem sentido, em ordem. */
function historicoValido_(h) {
  if (!Array.isArray(h)) return [];
  const vistos = {};
  return h.map(x => ({ mes: Number(x && x.mes) || 0, kwh: Number(x && x.kwh) }))
    .filter(x => x.mes > 200001 && x.mes < 210001 && x.mes % 100 >= 1 && x.mes % 100 <= 12 && isFinite(x.kwh) && x.kwh >= 0 && x.kwh < 10000000)
    .filter(x => vistos[x.mes] ? false : (vistos[x.mes] = true))
    .sort((a, b) => a.mes - b.mes);
}

/**
 * Leva o histórico da fatura usada na proposta para a aba "Rateio Consumo" (uma linha por UC e mês),
 * para o rateio usar depois. Só ACRESCENTA meses que ainda não estão lá: não muda o que já foi lançado.
 */
function consumoDaProposta_(uc, hist, numero) {
  const u = String(uc || '').replace(/\D/g, '');
  if (u.length < 7 || !hist.length) return { novos: 0, existentes: 0 };
  const sh = ratAba_('consumo');
  const ja = {};
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues().forEach(r => {
    if (String(r[0]).replace(/\D/g, '') !== u) return;
    const m = r[1] instanceof Date ? Number(Utilities.formatDate(r[1], 'America/Sao_Paulo', 'yyyyMM')) : Number(String(r[1]).replace(/\D/g, ''));
    ja[m] = true;
  });
  const largura = RAT_ABAS_.consumo.cols.length;
  const novos = hist.filter(h => !ja[h.mes]).map(h => {
    const r = Array(largura).fill('');
    r[0] = String(uc).trim(); r[1] = h.mes; r[2] = h.kwh; r[largura - 1] = 'Proposta ' + numero;
    return r;
  });
  if (novos.length) sh.getRange(sh.getLastRow() + 1, 1, novos.length, largura).setValues(novos);
  return { novos: novos.length, existentes: hist.length - novos.length };
}

function registrarTermo(d) {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_TERMOS);
  if (!sh) throw new Error('planilha não configurada (rode a função "configurar")');
  completaCabecalho_(sh, COLS_TERMOS);
  // o mesmo termo (nº da proposta + UC) registrado há menos de 15 minutos: é o "tentar de novo" de quem não recebeu a resposta
  // (a planilha gravou, mas demorou): não grava outra linha
  const n = sh.getLastRow(), ini = Math.max(2, n - 49), uc = String(d.codigo_uc || '').replace(/\D/g, ''), num = String(d.num_proposta || '').trim();
  if (n >= 2 && num) {
    const ja = sh.getRange(ini, 1, n - ini + 1, 6).getValues().some(r => r[0] instanceof Date && Date.now() - r[0].getTime() < 15 * 60000
      && String(r[1]).replace(/^'/, '').trim() === num && String(r[5]).replace(/\D/g, '') === uc);
    if (ja) { let pedidos = 0; try { pedidos = pedFecharPeloTermo_(d.num_proposta, d.consultor); } catch (e) {} return { ok: true, pedidos: pedidos, jaRegistrado: true }; }
  }
  sh.appendRow([new Date(), d.num_proposta, d.consultor, d.titular, d.documento, d.codigo_uc, d.distribuidora,
    d.classe_uc, d.endereco, d.cidade, d.consumo, d.modalidade, d.data_assinatura, d.rep_nome, d.celular, d.email,
    d.serasa ? 'Sim · ' + (d.consultor || '') + ' · ' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') : ''].map(limpa));
  let pedidos = 0; try { pedidos = pedFecharPeloTermo_(d.num_proposta, d.consultor); } catch (e) { console.error('Pedidos de termo: ' + e.message); }
  return { ok: true, pedidos: pedidos };
}

/* ===================== PEDIDOS DE TERMO (versão 58) =====================
 * O vendedor não faz o Termo de Adesão: na tela Propostas salvas ele escolhe a proposta e abre um pedido.
 * A administradora (perfis com acesso ao Termo) vê os pedidos, faz o termo e o pedido fecha sozinho quando o termo
 * daquela proposta é registrado. Tudo fica na aba "Pedidos de Termo" desta planilha. */
const ABA_PEDIDOS = 'Pedidos de Termo';
const COLS_PEDIDOS = ['ID', 'Aberto em', 'Vendedor', 'E-mail do vendedor', 'Nº proposta', 'Cliente', 'UC', 'Observação do vendedor',
  'Situação', 'Atendido por', 'Atualizado em', 'Resposta',
  // versão 59: o que o vendedor precisa mandar para poder pedir o termo
  'Tipo (CPF/CNPJ)', 'WhatsApp', 'Representante legal', 'CPF do representante', 'Documento de identificação (Drive)', 'Contrato social (Drive)',
  'E-mail do cliente',   // versão 65
  'Selfie (Drive)',   // versão 71: opcional
  // versão 73: assinatura pelo gov.br
  'Termo para assinar (Drive)', 'Termo assinado (Drive)', 'Assinatura conferida', 'Assinado em',
  'Troca de titularidade', 'Energia injetada',   // Sim / Não, o vendedor responde ao pedir o termo
  'Proposta para assinar (Drive)',   // 12/2026: a proposta em PDF, que vai com o termo para o cliente assinar (ver zapEnviar)
  'Termo gerado (Drive)',   // 12/2026: o PDF gerado fica guardado no pedido (para conferir e devolver depois, sem gerar de novo)
  'Empresa no local (CNPJ)',   // 12/2026: conta no CPF, mas no local funciona uma empresa: o contrato social é obrigatório (protesto)
  'Termos das UCs (Drive)',   // 12/2026: pedido de proposta com várias UCs: o termo gerado de cada UC (uma linha "UC link" por UC)
  'Proposta assinada (Drive)'];   // 12/2026: o cliente assina o termo e a proposta, cada um no seu PDF
const PASTA_PEDIDOS_NOME = 'Pedidos de Termo (portal OZZ)';
function pastaPedidos_() {
  const props = PropertiesService.getScriptProperties(), id = props.getProperty('PASTA_PEDIDOS');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  const f = DriveApp.createFolder(PASTA_PEDIDOS_NOME);
  props.setProperty('PASTA_PEDIDOS', f.getId());
  return f;
}
/** CPF com os dígitos verificadores certos. */
function cpfValido_(c) {
  c = String(c || '').replace(/\D/g, '');
  if (c.length !== 11 || /^(\d)\1{10}$/.test(c)) return false;
  const dv = n => { let s = 0; for (let i = 0; i < n; i++) s += Number(c[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
  return dv(9) === Number(c[9]) && dv(10) === Number(c[10]);
}
function cnpjValido_(c) {
  c = String(c || '').replace(/\D/g, '');
  if (c.length !== 14 || /^(\d)\1{13}$/.test(c)) return false;
  const dv = n => { const p = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; let s = 0;
    for (let i = 0; i < n; i++) s += Number(c[i]) * p[i]; const r = s % 11; return r < 2 ? 0 : 11 - r; };
  return dv(12) === Number(c[12]) && dv(13) === Number(c[13]);
}
/** CPF/CNPJ que a planilha guardou como número: volta com o zero da frente que ela tira (1234567890 → 012.345.678-90) e com os pontos, quando os
 *  dígitos verificadores conferem; senão fica como está. */
function docInteiro_(v) {
  const s = String(v == null ? '' : v).replace(/\.0+$/, '').trim(), c = s.padStart(11, '0'), j = s.padStart(14, '0');
  if (!/^\d{8,14}$/.test(s)) return s;
  return c.length === 11 && cpfValido_(c) ? c.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4') : cnpjValido_(j) ? j.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : s;
}
const PED_TIPOS_ARQ_ = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const PED_SIT_ = ['Aberto', 'Em andamento', 'Termo feito', 'Recusado', 'Alteração pedida', 'Aguardando assinatura', 'Assinado'];
const normNome_ = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().trim();
function pedAba_() { return abaCob_(ABA_PEDIDOS, COLS_PEDIDOS); }
function pedLer_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_PEDIDOS), tz = 'America/Sao_Paulo';
  const t = x => x instanceof Date ? Utilities.formatDate(x, tz, 'dd/MM/yyyy HH:mm') : String(x == null ? '' : x).trim();
  return lerAbaCob_(sh).filter(o => t(o['ID'])).map(o => ({ id: t(o['ID']), em: t(o['Aberto em']), vend: t(o['Vendedor']), email: t(o['E-mail do vendedor']),
    numero: t(o['Nº proposta']).replace(/^'/, ''), cliente: t(o['Cliente']), uc: t(o['UC']).replace(/^'/, ''), obs: t(o['Observação do vendedor']), sit: t(o['Situação']) || 'Aberto',
    por: t(o['Atendido por']), atual: t(o['Atualizado em']), resp: t(o['Resposta']), _linha: o._linha,
    tipo: t(o['Tipo (CPF/CNPJ)']), whats: t(o['WhatsApp']), repNome: t(o['Representante legal']), repCpf: t(o['CPF do representante']),
    temDoc: /\/d\//.test(t(o['Documento de identificação (Drive)'])), temContrato: /\/d\//.test(t(o['Contrato social (Drive)'])),
    _doc: t(o['Documento de identificação (Drive)']), _contrato: t(o['Contrato social (Drive)']), emailCli: t(o['E-mail do cliente']),
    temSelfie: /\/d\//.test(t(o['Selfie (Drive)'])), _selfie: t(o['Selfie (Drive)']),
    temTermoPdf: /\/d\//.test(t(o['Termo para assinar (Drive)'])), _termoPdf: t(o['Termo para assinar (Drive)']),
    temAssinado: /\/d\//.test(t(o['Termo assinado (Drive)'])), _assinado: t(o['Termo assinado (Drive)']), assinConf: t(o['Assinatura conferida']), assinEm: t(o['Assinado em']),
    troca: t(o['Troca de titularidade']), injetada: t(o['Energia injetada']),
    temPropPdf: /\/d\//.test(t(o['Proposta para assinar (Drive)'])), _propPdf: t(o['Proposta para assinar (Drive)']),
    temPropAssinada: /\/d\//.test(t(o['Proposta assinada (Drive)'])), _propAssinada: t(o['Proposta assinada (Drive)']),
    temTermoGerado: /\/d\//.test(t(o['Termo gerado (Drive)'])), _termoGerado: t(o['Termo gerado (Drive)']),
    empresa: t(o['Empresa no local (CNPJ)']), _termosUc: pedTermosUcLer_(t(o['Termos das UCs (Drive)'])) })).map(pedUcs_);
}
/* 12/2026: pedido MÚLTIPLO = proposta com várias UCs (a coluna UC tem as UCs separadas por vírgula). Um pedido só; o termo é
 * um por UC (gerado na tela do termo, escolhendo a UC) e os termos voltam ao vendedor juntos, num PDF só. Não vai pela ZapSign:
 * o cliente assina à mão (ou pelo gov.br) e o vendedor devolve em "Assinado manualmente". */
function pedTermosUcLer_(txt) {
  const m = {}; String(txt || '').split(/\n/).forEach(l => { const x = l.trim().match(/^(\d{5,})\s+(\S+)/); if (x && /\/d\//.test(x[2])) m[x[1]] = x[2]; });
  return m;
}
function pedUcs_(o) {
  const ucs = []; String(o.uc || '').split(/[,;]/).forEach(u => { u = u.replace(/\D/g, ''); if (u.length >= 5 && ucs.indexOf(u) < 0) ucs.push(u); });
  o.ucs = ucs; o.multi = ucs.length > 1;
  o.ucsGerado = o.multi ? ucs.filter(u => o._termosUc[u]) : [];
  if (o.multi) o.temTermoGerado = o.ucsGerado.length === ucs.length;   // múltiplo: "termo gerado" = os termos de todas as UCs
  return o;
}
/** UCs (só dígitos) que já têm Termo de Adesão registrado com esse nº de proposta (aba Termos). */
function termosDoNumero_(numero) {
  numero = String(numero || '').trim(); const sh = SpreadsheetApp.getActive().getSheetByName(ABA_TERMOS), l = [];
  if (!numero || !sh || sh.getLastRow() < 2) return l;
  sh.getRange(2, 2, sh.getLastRow() - 1, 5).getValues().forEach(r => { if (String(r[0]).replace(/^'/, '').trim() !== numero) return; const u = String(r[4]).replace(/\D/g, ''); if (u && l.indexOf(u) < 0) l.push(u); });
  return l;
}
const podeTermo_ = u => { const p = PERFIS_[u && u.perfil]; return !!(p && p.areas.indexOf('ter') >= 0); };

/** Vendedor abre o pedido para uma proposta dele. d = { numero, obs } */
function pedAbrir(d, usuario) {
  const numero = String(d && d.numero || '').trim(), obs = limpa(String(d && d.obs || '').trim().slice(0, 500));
  if (!numero) return { ok: false, erro: 'escolha a proposta' };
  const prop = buscarPorUC('', numero);
  if (!prop.encontrada) return { ok: false, erro: 'a proposta nº ' + numero + ' não está na planilha' };
  if (usuario.perfil === 'vendedor' && normNome_(prop.consultor) !== normNome_(usuario.nome)) return { ok: false, erro: 'essa proposta não é sua' };
  const aberto = () => pedLer_().find(x => x.numero === numero && (x.sit === 'Aberto' || x.sit === 'Em andamento' || x.sit === 'Alteração pedida'));
  // conferências e arquivos no Drive SEM a trava da planilha: a trava é de todo o script (Asaas, Leitor…) e subir fotos demora
  let ja = aberto();
  if (ja) return { ok: false, erro: 'já existe um pedido aberto para essa proposta (aberto em ' + ja.em + ' por ' + ja.vend + ')' };
  if (prop.termo) return { ok: false, erro: 'essa proposta já tem termo gerado em ' + prop.termo.data };
  // proposta com várias UCs: um pedido só para todas (pedido múltiplo, sem a assinatura pela ZapSign)
  const ucsProp = (prop.ucs || []).map(u => String(u).replace(/\D/g, '')).filter(u => u.length >= 5);
  if (ucsProp.length > 1) { const ja = termosDoNumero_(numero); if (ja.length) return { ok: false, erro: 'essa proposta já tem termo gerado (UC ' + ja.join(', ') + ')' }; }
  // o que é obrigatório para pedir o termo: WhatsApp e documento de identificação; CNPJ também contrato social e representante legal
  const pj = String((prop.dados || {}).cnpj || '').replace(/\D/g, '').length === 14;
  const whats = String(d.whats || '').replace(/\D/g, ''), repNome = String(d.repNome || '').trim(), repCpf = String(d.repCpf || '').replace(/\D/g, '');
  const arq = d.arquivos || {}, falta = [];
  if (whats.length < 10 || whats.length > 13) falta.push('WhatsApp');
  const emailCli = String(d.email || '').trim().toLowerCase().slice(0, 120);
  if (emailCli && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailCli)) falta.push('e-mail do cliente (completo)');
  if (!arq.doc || !arq.doc.b64) falta.push('documento de identificação');
  const simNao = x => x === 'Sim' || x === 'Não' ? x : '';
  const troca = simNao(d.troca), injetada = simNao(d.injetada);
  if (!troca) falta.push('se tem troca de titularidade (sim ou não)');
  if (!injetada) falta.push('se a UC tem energia injetada (sim ou não)');
  // conta no CPF, mas no local funciona uma empresa: o CNPJ dela e o contrato social são obrigatórios (para poder protestar a empresa)
  const empresa = !pj && d.empresa ? String(d.empresaCnpj || '').replace(/\D/g, '') : '';
  if (!pj && d.empresa) {
    if (!cnpjValido_(empresa)) falta.push('CNPJ da empresa do local (válido)');
    if (!arq.contrato || !arq.contrato.b64) falta.push('contrato social da empresa');
  }
  if (pj) {
    if (!arq.contrato || !arq.contrato.b64) falta.push('contrato social');
    if (repNome.length < 5) falta.push('nome do representante legal');
    if (!cpfValido_(repCpf)) falta.push('CPF do representante (válido)');
  }
  if (falta.length) return { ok: false, erro: 'falta preencher: ' + falta.join(', ') };
  const id = 'PT-' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyMMddHHmmss');
  // arquivos: pasta "Pedidos de Termo (portal OZZ)/<pedido> - <cliente>" no Drive de quem publicou o script
  const urls = {}, prontos = [];
  const NOMES = { doc: ['o documento', 'Documento de identificação'], contrato: ['o contrato social', 'Contrato social'], selfie: ['a selfie', 'Selfie'] };
  for (const k of ['doc', 'contrato', 'selfie']) {   // confere tudo antes de criar a pasta (a selfie é opcional)
    const a = arq[k]; if (!a || !a.b64) continue;
    const tipo = String(a.tipo || '').toLowerCase(), ext = PED_TIPOS_ARQ_[tipo];
    if (!ext || (k === 'selfie' && ext === 'pdf')) return { ok: false, erro: NOMES[k][0] + ' precisa ser ' + (k === 'selfie' ? 'uma foto (JPG ou PNG)' : 'PDF, JPG ou PNG') };
    const bytes = Utilities.base64Decode(a.b64);
    if (bytes.length > 8 * 1024 * 1024) return { ok: false, erro: NOMES[k][0] + ' passa de 8 MB' };
    prontos.push({ k: k, blob: Utilities.newBlob(bytes, tipo, NOMES[k][1] + '.' + ext) });
  }
  let pasta;
  try {
    pasta = pastaPedidos_().createFolder(id + ' - ' + String((prop.dados || {}).titular || numero).slice(0, 60));
    prontos.forEach(x => { urls[x.k] = pasta.createFile(x.blob).getUrl(); });
  } catch (e) { return { ok: false, erro: 'não consegui guardar os arquivos no Drive: ' + e.message }; }
  (ucsProp.length > 1 ? ucsProp : ['']).forEach(u => { try { pedCopiaFatura_(pasta, numero, u); } catch (e) { console.error('Fatura no pedido: ' + e.message); } });   // nunca impede o pedido
  // a trava só para gravar a linha (rápido); espera até 2 minutos se outra tarefa estiver gravando
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(120000)) { try { pasta.setTrashed(true); } catch (e) {} return { ok: false, erro: 'a planilha está ocupada com outra tarefa (ex.: atualização do Asaas); tente de novo em 1 minuto' }; }
  try {
    ja = aberto();   // outro envio do mesmo pedido pode ter chegado enquanto os arquivos subiam
    if (ja) { try { pasta.setTrashed(true); } catch (e) {} return { ok: false, erro: 'já existe um pedido aberto para essa proposta (aberto em ' + ja.em + ' por ' + ja.vend + ')' }; }
    const sh = pedAba_();
    sh.appendRow([id, new Date(), usuario.nome || usuario.email, usuario.email || '', "'" + numero, (prop.dados || {}).titular || '', "'" + (ucsProp.length > 1 ? ucsProp.join(', ') : ((prop.dados || {}).codigo_uc || '')),
      obs, 'Aberto', '', Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'), '',
      pj ? 'CNPJ' : 'CPF', whats, pj ? repNome : '', pj ? repCpf.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4') : '', urls.doc || '', urls.contrato || '', emailCli, urls.selfie || ''].map(limpa));
    sh.getRange(sh.getLastRow(), 2).setNumberFormat('dd/MM/yyyy HH:mm');
    const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim());
    [['Troca de titularidade', troca], ['Energia injetada', injetada],
     ['Empresa no local (CNPJ)', empresa ? "'" + empresa.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : '']].forEach(([n, v]) => { const c = cab.indexOf(n); if (c >= 0) sh.getRange(sh.getLastRow(), c + 1).setValue(v); });
    var novo = { vend: usuario.nome || usuario.email, email: usuario.email || '', cliente: (prop.dados || {}).titular || '', numero: numero };
  } finally { lock.releaseLock(); }
  waAvisoTermo_('pedido', novo);
  return pedListar(usuario);
}

/** Nº da proposta → link da fatura guardada com ela (aba Propostas, coluna "Fatura (Drive)"). */
function propFaturasPorNumero_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_PROPOSTAS), m = {};
  if (!sh || sh.getLastRow() < 2) return m;
  const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), iU = cab.indexOf('Fatura (Drive)');
  if (iU < 0) return m;
  const n = sh.getRange(2, 2, sh.getLastRow() - 1, 1).getValues(), u = sh.getRange(2, iU + 1, sh.getLastRow() - 1, 1).getValues();
  n.forEach((r, i) => { const url = String(u[i][0] || ''); if (/\/d\//.test(url)) m[String(r[0]).trim()] = url; });
  return m;
}
/* ===== Desconto especial pedido pelo vendedor (12/2026) =====
 * O vendedor simula no Gerador com o plano "Especial" e pede a liberação; quem pode dar desconto especial (Admin, Administrativo, TI)
 * confere com a diretoria e libera (podendo mudar o %) ou recusa com o motivo. Liberado, o vendedor gera a proposta no login dele
 * (o script confere a liberação: o mesmo vendedor, a mesma UC e o % liberado) e o pedido fica "Usado" com o nº da proposta.
 * A aba guarda também a simulação (coluna Dados) para o vendedor reabrir no Gerador se fechar a página. */
const ABA_ESP = 'Descontos Especiais';
const COLS_ESP = ['ID', 'Pedido em', 'Vendedor', 'E-mail do vendedor', 'Cliente', 'UC', 'Consumo (kWh)', 'Desconto pedido (%)', 'Economia mensal',
  'Observação do vendedor', 'Situação', 'Desconto liberado (%)', 'Resolvido por', 'Resolvido em', 'Resposta', 'Proposta', 'Dados'];
const ESP_SIT_ = ['Aguardando liberação', 'Liberado', 'Recusado', 'Usado', 'Cancelado'];
function espAba_() { return abaCob_(ABA_ESP, COLS_ESP); }
function espLer_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_ESP), tz = 'America/Sao_Paulo';
  const t = x => x instanceof Date ? Utilities.formatDate(x, tz, 'dd/MM/yyyy HH:mm') : String(x == null ? '' : x).trim();
  const n = x => Number(String(x == null ? '' : x).replace('%', '').replace(',', '.').trim()) || 0;
  return lerAbaCob_(sh).filter(o => t(o['ID'])).map(o => ({ id: t(o['ID']), em: t(o['Pedido em']), vend: t(o['Vendedor']), email: t(o['E-mail do vendedor']),
    cliente: t(o['Cliente']), uc: t(o['UC']).replace(/^'/, ''), consumo: t(o['Consumo (kWh)']), pct: n(o['Desconto pedido (%)']), eco: t(o['Economia mensal']),
    obs: t(o['Observação do vendedor']), sit: t(o['Situação']) || 'Aguardando liberação', pctLib: n(o['Desconto liberado (%)']), por: t(o['Resolvido por']),
    atual: t(o['Resolvido em']), resp: t(o['Resposta']), numero: t(o['Proposta']).replace(/^'/, ''), _dados: t(o['Dados']), _linha: o._linha }));
}
const espMeu_ = (x, usuario) => normNome_(x.vend) === normNome_(usuario.nome) || (!!usuario.email && x.email.toLowerCase() === String(usuario.email).toLowerCase());
const espUcs_ = s => String(s || '').split(/[,;\s]+/).map(u => u.replace(/\D/g, '')).filter(u => u.length >= 7);
const espPct_ = (x, max) => { const n = Number(String(x == null ? '' : x).replace('%', '').replace(',', '.').trim()); return n > 0 && n <= (max || DESC_ESPECIAL_MAX) ? Math.round(n * 100) / 100 : 0; };
/** O vendedor pede a liberação. d = { cliente, uc, consumo, pct, eco, obs, dados } (um pedido aguardando por UC: pedir de novo troca o anterior) */
function espPedir(d, usuario) {
  d = d || {};
  if (!usuario || !usuario.email) return { ok: false, erro: 'faça login com Google', auth: true };
  const pct = espPct_(d.pct), ucs = espUcs_(d.uc), cliente = String(d.cliente || '').trim().slice(0, 150), dados = String(d.dados || '');
  if (!pct) return { ok: false, erro: 'o desconto especial precisa ser de 0 a ' + DESC_ESPECIAL_MAX + '%' };
  if (!ucs.length) return { ok: false, erro: 'falta o nº da UC' };
  if (cliente.length < 3) return { ok: false, erro: 'falta o nome do cliente' };
  if (dados.length > 45000) return { ok: false, erro: 'a simulação ficou grande demais para guardar (' + dados.length + ' letras); tire UCs ou campos extras' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'a planilha está gravando agora; tente de novo em 1 minuto' };
  try {
    const sh = espAba_(), agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
    // o mesmo vendedor pedindo de novo para a mesma UC (ainda aguardando): o pedido antigo vira "Cancelado"
    const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), cS = cab.indexOf('Situação') + 1, cR = cab.indexOf('Resposta') + 1;
    espLer_().filter(x => x.sit === 'Aguardando liberação' && espMeu_(x, usuario) && espUcs_(x.uc).some(u => ucs.indexOf(u) >= 0))
      .forEach(x => { sh.getRange(x._linha, cS).setValue('Cancelado'); if (cR) sh.getRange(x._linha, cR).setValue('trocado por um pedido novo em ' + agora); });
    const id = 'DE-' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyMMddHHmmss') + '-' + Math.floor(Math.random() * 90 + 10);
    sh.appendRow([id, new Date(), usuario.nome || usuario.email, usuario.email, cliente, "'" + ucs.join(', '), String(d.consumo || '').slice(0, 30),
      pct, String(d.eco || '').slice(0, 30), String(d.obs || '').trim().slice(0, 500), 'Aguardando liberação', '', '', '', '', '', dados].map(limpa));
    sh.getRange(sh.getLastRow(), 2).setNumberFormat('dd/MM/yyyy HH:mm');
    var novo = id;
  } finally { lock.releaseLock(); }
  return Object.assign(pedListar(usuario), { espId: novo });
}
/** Quem pode dar desconto especial libera (com o %, que pode mudar) ou recusa (com o motivo). d = { id, acao: 'liberar'|'recusar', pct, resp } */
function espResolver(d, usuario) {
  d = d || {};
  if (!podeDescEspecial_(usuario)) return { ok: false, erro: 'só Admin, Administrativo e TI liberam desconto especial' };
  const acao = String(d.acao || ''), resp = String(d.resp || '').trim().slice(0, 500);
  if (['liberar', 'recusar'].indexOf(acao) < 0) return { ok: false, erro: 'ação inválida' };
  const pct = acao === 'liberar' ? espPct_(d.pct, DESC_ESPECIAL_MAX_LIB) : 0;
  if (acao === 'liberar' && !pct) return { ok: false, erro: 'o desconto liberado precisa ser de 0 a ' + DESC_ESPECIAL_MAX_LIB + '%' };
  if (acao === 'recusar' && resp.length < 10) return { ok: false, erro: 'escreva o motivo da recusa (pelo menos 10 letras): o vendedor vai receber esse retorno' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'a planilha está gravando agora; tente de novo em 1 minuto' };
  try {
    const sh = espAba_(), o = espLer_().find(x => x.id === String(d.id || ''));
    if (!o) return { ok: false, erro: 'pedido de desconto especial não encontrado' };
    if (o.sit !== 'Aguardando liberação') return { ok: false, erro: 'este pedido já foi resolvido (' + o.sit + (o.por ? ' por ' + o.por : '') + ')' };
    const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), put = (n, v) => { const c = cab.indexOf(n); if (c >= 0) sh.getRange(o._linha, c + 1).setValue(v); };
    put('Situação', acao === 'liberar' ? 'Liberado' : 'Recusado'); put('Desconto liberado (%)', acao === 'liberar' ? pct : '');
    put('Resolvido por', limpa(usuario.nome || usuario.email || '')); put('Resolvido em', Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'));
    put('Resposta', limpa(resp));
  } finally { lock.releaseLock(); }
  return pedListar(usuario);
}
/** A simulação guardada no pedido (para reabrir no Gerador). Só o vendedor do pedido ou quem libera. */
function espDados(d, usuario) {
  const o = espLer_().find(x => x.id === String(d && d.id || ''));
  if (!o) return { ok: false, erro: 'pedido de desconto especial não encontrado' };
  if (!espMeu_(o, usuario) && !podeDescEspecial_(usuario)) return { ok: false, erro: 'esse pedido não é seu' };
  let dados = null; try { dados = o._dados ? JSON.parse(o._dados) : null; } catch (e) {}
  const x = Object.assign({}, o); delete x._dados; delete x._linha;
  return { ok: true, pedido: x, dados: dados };
}
/** registrarProposta: confere a liberação do vendedor (devolve o pedido ou o erro). */
function espConferir_(d, usuario) {
  const o = espLer_().find(x => x.id === String(d.liberacao || ''));
  if (!o) return { erro: 'só Admin, Administrativo e TI fazem proposta com desconto especial: peça a liberação do desconto' };
  if (!espMeu_(o, usuario)) return { erro: 'essa liberação de desconto especial é de outro vendedor' };
  if (o.sit !== 'Liberado') return { erro: o.sit === 'Usado' ? 'essa liberação já foi usada na proposta nº ' + o.numero + ': peça outra liberação' : 'o desconto especial ainda não foi liberado (situação: ' + o.sit + ')' };
  if (Math.abs(espPct_(d.desconto, DESC_ESPECIAL_MAX_LIB) - o.pctLib) > 0.001) return { erro: 'o desconto liberado foi de ' + String(o.pctLib).replace('.', ',') + '%, não ' + String(d.desconto).replace('.', ',') + '%' };
  const lib = espUcs_(o.uc), ucs = (Array.isArray(d.ucs) && d.ucs.length > 1 ? d.ucs : [d]).map(u => String(u.codigo_uc || '').replace(/\D/g, ''));
  if (!ucs.every(u => lib.indexOf(u) >= 0)) return { erro: 'a liberação é para a UC ' + o.uc + ': a proposta não pode ter outra UC' };
  return { o: o };
}
function espUsado_(o, numero) {
  try {
    const sh = espAba_(), cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim());
    const put = (n, v) => { const c = cab.indexOf(n); if (c >= 0) sh.getRange(o._linha, c + 1).setValue(v); };
    put('Situação', 'Usado'); put('Proposta', "'" + numero);
  } catch (e) { console.error('Desconto especial usado: ' + e.message); }
}

/** Pedidos: o vendedor vê os dele; quem faz o termo vê todos. */
function pedListar(usuario) {
  const eu = normNome_(usuario.nome), meu = x => normNome_(x.vend) === eu || (usuario.email && x.email.toLowerCase() === String(usuario.email).toLowerCase());
  let fat = {}; try { fat = propFaturasPorNumero_(); } catch (e) {}
  const l = pedLer_().filter(x => podeTermo_(usuario) || meu(x)).reverse().map(x => { x.temFatura = !!fat[x.numero]; delete x._linha; delete x._doc; delete x._contrato; delete x._selfie; delete x._termoPdf; delete x._assinado; delete x._propAssinada; delete x._propPdf; delete x._termoGerado; delete x._termosUc; return x; });
  // desconto especial: quem libera vê todos; o vendedor, os dele (sem a simulação guardada)
  let esp = []; try { esp = espLer_().filter(x => podeDescEspecial_(usuario) || espMeu_(x, usuario)).reverse().slice(0, 200).map(x => { const y = Object.assign({}, x); delete y._dados; delete y._linha; return y; }); } catch (e) {}
  return { ok: true, pedidos: l, todos: podeTermo_(usuario), esp: esp, liberaEsp: podeDescEspecial_(usuario) };
}

/** A administradora muda a situação. d = { id, sit: 'Em andamento' | 'Recusado' | 'Aberto' | 'Termo feito', resp } */
function pedAtualizar(d, usuario) {
  const id = String(d && d.id || '').trim(), sit = String(d && d.sit || '').trim();
  if (!id || PED_SIT_.indexOf(sit) < 0) return { ok: false, erro: 'pedido inválido' };
  // recusar exige o motivo: o vendedor recebe o aviso com ele
  if (sit === 'Recusado' && String(d.resp || '').trim().length < 10) return { ok: false, erro: 'escreva o motivo da recusa (pelo menos 10 letras): o vendedor vai receber esse retorno' };
  if (sit === 'Alteração pedida' && String(d.resp || '').trim().length < 10) return { ok: false, erro: 'escreva o que o vendedor precisa alterar (pelo menos 10 letras)' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'a planilha está gravando agora; tente de novo em 1 minuto' };
  try {
    const sh = pedAba_(), o = pedLer_().find(x => x.id === id);
    if (!o) return { ok: false, erro: 'pedido não encontrado' };
    var alterar = sit === 'Alteração pedida' ? o : null;
    const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), put = (n, v) => sh.getRange(o._linha, cab.indexOf(n) + 1).setValue(v);
    put('Situação', sit); put('Atendido por', usuario.nome || usuario.email || '');
    put('Atualizado em', Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'));
    if (d.resp != null) put('Resposta', limpa(String(d.resp).trim().slice(0, 500)));
    var recusado = sit === 'Recusado' && o.sit !== 'Recusado' ? o : null, saiu = o.sit === 'Aguardando assinatura' && sit !== 'Aguardando assinatura';
  } finally { lock.releaseLock(); }
  const envio = saiu ? zapCancelarDoPedido_(id, 'Pedido: ' + sit.toLowerCase(), usuario).txt : '';   // o termo vai mudar (ou não vale mais): o cliente não pode assinar o antigo
  if (recusado) waAvisoTermo_('recusado', recusado, String(d.resp || '').trim().slice(0, 300));
  if (alterar) waAvisoTermo_('alteracao', alterar, String(d.resp || '').trim().slice(0, 300));
  return Object.assign(pedListar(usuario), { envio: envio });
}

/** Tela do termo gerado: pede uma alteração ao vendedor no pedido daquela proposta (o último que não foi recusado).
 *  O pedido continua o mesmo (dados, documentos e a proposta): o vendedor corrige e reenvia. d = { numero, resp } */
function pedPedirAlteracao(d, usuario) {
  const numero = String(d && d.numero || '').trim();
  const l = pedLer_().filter(x => x.numero === numero && x.sit !== 'Recusado'), o = l[l.length - 1];
  if (!o) return { ok: false, erro: 'esta proposta não tem pedido do vendedor' };
  return pedAtualizar({ id: o.id, sit: 'Alteração pedida', resp: d.resp }, usuario);
}
/** O vendedor corrige o que a administradora pediu e reenvia o MESMO pedido (volta para "Aberto").
 *  Só troca o que veio: arquivo não enviado continua o que já estava. d = { id, whats, email, repNome, repCpf, obs, arquivos } */
function pedCorrigir(d, usuario) {
  const id = String(d && d.id || '').trim();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(120000)) return { ok: false, erro: 'a planilha está ocupada com outra tarefa (ex.: atualização do Asaas); tente de novo em 1 minuto' };
  try {
    const o = pedLer_().find(x => x.id === id);
    if (!o) return { ok: false, erro: 'pedido não encontrado' };
    const meu = normNome_(o.vend) === normNome_(usuario.nome) || (usuario.email && o.email.toLowerCase() === String(usuario.email).toLowerCase());
    if (!meu && !podeTermo_(usuario)) return { ok: false, erro: 'esse pedido não é seu' };
    if (o.sit !== 'Alteração pedida') return { ok: false, erro: 'este pedido não está esperando alteração (situação: ' + o.sit + ')' };
    const pj = o.tipo === 'CNPJ';
    const whats = String(d.whats || '').replace(/\D/g, ''), repNome = String(d.repNome || '').trim(), repCpf = String(d.repCpf || '').replace(/\D/g, '');
    const emailCli = String(d.email || '').trim().toLowerCase().slice(0, 120), falta = [];
    if (whats.length < 10 || whats.length > 13) falta.push('WhatsApp');
    if (emailCli && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(emailCli)) falta.push('e-mail do cliente (completo)');
    if (pj && repNome.length < 5) falta.push('nome do representante legal');
    if (pj && !cpfValido_(repCpf)) falta.push('CPF do representante (válido)');
    if (falta.length) return { ok: false, erro: 'falta preencher: ' + falta.join(', ') };
    const arq = d.arquivos || {}, prontos = [];
    const NOMES = { doc: ['o documento', 'Documento de identificação'], contrato: ['o contrato social', 'Contrato social'], selfie: ['a selfie', 'Selfie'] };
    for (const k of ['doc', 'contrato', 'selfie']) {
      const a = arq[k]; if (!a || !a.b64) continue;
      const tipo = String(a.tipo || '').toLowerCase(), ext = PED_TIPOS_ARQ_[tipo];
      if (!ext || (k === 'selfie' && ext === 'pdf')) return { ok: false, erro: NOMES[k][0] + ' precisa ser ' + (k === 'selfie' ? 'uma foto (JPG ou PNG)' : 'PDF, JPG ou PNG') };
      const bytes = Utilities.base64Decode(a.b64);
      if (bytes.length > 8 * 1024 * 1024) return { ok: false, erro: NOMES[k][0] + ' passa de 8 MB' };
      prontos.push({ k: k, blob: Utilities.newBlob(bytes, tipo, NOMES[k][1] + ' (corrigido).' + ext) });
    }
    const urls = {};
    if (prontos.length) {
      try { const pasta = pastaDoPedido_(o); prontos.forEach(x => { urls[x.k] = pasta.createFile(x.blob).getUrl(); }); }
      catch (e) { return { ok: false, erro: 'não consegui guardar os arquivos no Drive: ' + e.message }; }
    }
    const sh = pedAba_(), cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), put = (n, v) => { const c = cab.indexOf(n); if (c >= 0) sh.getRange(o._linha, c + 1).setValue(v); };
    const agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
    put('WhatsApp', limpa(whats)); put('E-mail do cliente', limpa(emailCli));
    if (pj) { put('Representante legal', limpa(repNome)); put('CPF do representante', repCpf.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')); }
    if (urls.doc) put('Documento de identificação (Drive)', urls.doc);
    if (urls.contrato) put('Contrato social (Drive)', urls.contrato);
    if (urls.selfie) put('Selfie (Drive)', urls.selfie);
    const nota = limpa(String(d.obs || '').trim().slice(0, 300));
    // a observação guarda o histórico: o que foi pedido e o que o vendedor respondeu
    put('Observação do vendedor', limpa(String([o.obs, 'Alteração pedida' + (o.por ? ' por ' + o.por : '') + ': ' + o.resp, 'Corrigido em ' + agora + (nota ? ': ' + nota : '')].filter(Boolean).join(' · ')).slice(0, 1500)));
    put('Situação', 'Aberto'); put('Resposta', ''); put('Atualizado em', agora);
    var corrigido = { vend: o.vend, email: o.email, cliente: o.cliente, numero: o.numero, corrigido: true };
  } finally { lock.releaseLock(); }
  waAvisoTermo_('pedido', corrigido);
  return pedListar(usuario);
}

/** A administradora abre um arquivo do pedido (vem pelo script: a pasta não precisa ser compartilhada). d = { id, qual: 'doc' | 'contrato' | 'selfie' } */
function pedArquivo(d, usuario) {
  const o = pedLer_().find(x => x.id === String(d && d.id || ''));
  // o vendedor só abre o termo (para assinar e o assinado) dos pedidos dele
  if (o && usuario && !podeTermo_(usuario)) {
    const meu = normNome_(o.vend) === normNome_(usuario.nome) || (usuario.email && o.email.toLowerCase() === String(usuario.email).toLowerCase());
    if (!meu || ['termo', 'proposta', 'assinado', 'propassinada', 'fatura'].indexOf(d.qual) < 0) return { ok: false, erro: 'sem acesso a este arquivo' };
    if ((d.qual === 'termo' || d.qual === 'proposta') && !o.temSelfie) return { ok: false, erro: 'envie a selfie do cliente no pedido (botão 📷 Enviar selfie) para liberar o PDF do termo' };
  }
  let url = o ? ({ contrato: o._contrato, selfie: o._selfie, termo: o._termoPdf, proposta: o._propPdf, assinado: o._assinado, propassinada: o._propAssinada, gerado: o._termoGerado }[d.qual] || (d.qual === 'doc' ? o._doc : '')) : '';
  if (o && d.qual === 'fatura') url = propFaturasPorNumero_()[o.numero] || '';   // a fatura de energia usada na proposta
  // pedido múltiplo: o termo gerado e a fatura de uma UC
  const ucArq = String(d && d.uc || '').replace(/\D/g, '');
  if (o && ucArq && o.ucs.indexOf(ucArq) >= 0) {
    if (d.qual === 'gerado') url = o._termosUc[ucArq] || '';
    if (d.qual === 'fatura') { const p = propLinha_(o.numero, ucArq); url = p && String(p.row[6]).replace(/\D/g, '') === ucArq ? String(p.row[p.cab.indexOf('Fatura (Drive)')] || '') : ''; }
  }
  const m = String(url || '').match(/\/d\/([\w-]{20,})/);
  if (!m) return { ok: false, erro: 'arquivo não encontrado neste pedido' };
  try { const b = DriveApp.getFileById(m[1]).getBlob(); return { ok: true, nome: b.getName(), tipo: b.getContentType(), b64: Utilities.base64Encode(b.getBytes()) }; }
  catch (e) { return { ok: false, erro: 'não consegui abrir o arquivo no Drive: ' + e.message }; }
}

/* ===================== ASSINATURA PELO GOV.BR (versão 73) =====================
 * O termo é gerado em PDF e fica no pedido ("Aguardando assinatura"). O cliente assina em assinador.iti.br (conta gov.br prata
 * ou ouro) e o PDF assinado volta pelo portal: o script confere se o PDF tem assinatura digital e se é ICP-Brasil/gov.br. */
/** Pasta do pedido no Drive (criada na abertura); pedido antigo sem pasta: cria uma. */
function pastaDoPedido_(o) {
  const raiz = pastaPedidos_(), it = raiz.getFolders();
  while (it.hasNext()) { const f = it.next(); if (f.getName().indexOf(o.id + ' ') === 0 || f.getName() === o.id) return f; }
  return raiz.createFolder(o.id + ' - ' + String(o.cliente || o.numero).slice(0, 60));
}
/* ===================== APAGAR PROPOSTA / TERMO (só TI) =====================
 * d = { numero, alcance: 'termo' | 'tudo', apagar: false (só mostra o que sai) | true }
 * 'termo': as linhas da aba Termos e os pedidos de termo daquela proposta (com a pasta do pedido no Drive).
 * 'tudo' : isso + a proposta (aba Propostas) e a fatura guardada com ela no Drive.
 * Os arquivos do Drive vão para a LIXEIRA (dá para recuperar por 30 dias); cada exclusão fica anotada na aba "Apagados (TI)".
 * O que ainda esperava a assinatura do cliente na ZapSign é cancelado. Não mexe no cadastro de clientes nem na planilha de controle. */
const ABA_APAGADOS = 'Apagados (TI)';
function propApagar(d, usuario) {
  const numero = String(d.numero || '').trim(), tudo = d.alcance === 'tudo';
  if (!/^\w[\w-]*$/.test(numero)) return { ok: false, erro: 'número da proposta inválido' };
  const ss = SpreadsheetApp.getActive(), id = u => (String(u || '').match(/\/d\/([\w-]{20,})/) || [])[1] || '';
  // linhas de uma aba com esse nº na coluna col (1 = A), de baixo para cima (apagar não desloca as que faltam)
  const linhas = (nome, col) => { const sh = ss.getSheetByName(nome); if (!sh || sh.getLastRow() < 2) return { sh, l: [] };
    const v = sh.getRange(2, col, sh.getLastRow() - 1, 1).getValues(), l = [];
    v.forEach((r, i) => { if (String(r[0]).replace(/^'/, '').trim() === numero) l.push(i + 2); });
    return { sh, l: l.reverse() }; };
  const termos = linhas(ABA_TERMOS, 2), props = tudo ? linhas(ABA_PROPOSTAS, 2) : { l: [] };
  const peds = pedLer_().filter(o => o.numero === numero);
  // pastas dos pedidos (sem criar nenhuma)
  const pastas = [];
  if (peds.length) { const it = pastaPedidos_().getFolders(); while (it.hasNext()) { const f = it.next(); if (peds.some(o => f.getName().indexOf(o.id + ' ') === 0 || f.getName() === o.id)) pastas.push(f); } }
  // fatura guardada com a proposta
  const faturas = [];
  if (tudo && props.l.length) { const cab = props.sh.getRange(1, 1, 1, props.sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), c = cab.indexOf('Fatura (Drive)');
    if (c >= 0) props.l.forEach(n => { const f = id(props.sh.getRange(n, c + 1).getValue()); if (f && faturas.indexOf(f) < 0) faturas.push(f); }); }
  const envios = (() => { try { return zapLer_().filter(x => !x.teste && zapAberto_(x) && peds.some(o => o.id === x.pedido)).length; } catch (e) { return 0; } })();
  const resumo = { numero, alcance: tudo ? 'tudo' : 'termo', propostas: props.l.length, termos: termos.l.length,
    pedidos: peds.map(o => o.id + ' (' + o.sit + ')'), pastas: pastas.map(f => f.getName()), faturas: faturas.length, envios: envios };
  if (!props.l.length && !termos.l.length && !peds.length) return { ok: false, erro: 'nada encontrado com a proposta nº ' + numero + (tudo ? '' : ' (nem termo nem pedido)') };
  if (!d.apagar) return { ok: true, previa: true, resumo };
  const envio = peds.length ? zapCancelarDoPedido_(peds.map(o => o.id), 'Termo apagado no portal', usuario).txt : '';

  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'a planilha está gravando agora; tente de novo em 1 minuto' };
  const lixo = [];
  try {
    pastas.forEach(f => { try { f.setTrashed(true); lixo.push('pasta ' + f.getName()); } catch (e) {} });
    faturas.forEach(f => { try { const a = DriveApp.getFileById(f); a.setTrashed(true); lixo.push('fatura ' + a.getName()); } catch (e) {} });
    const pedSh = ss.getSheetByName(ABA_PEDIDOS);
    peds.map(o => o._linha).sort((a, b) => b - a).forEach(n => pedSh.deleteRow(n));
    termos.l.forEach(n => termos.sh.deleteRow(n));
    props.l.forEach(n => props.sh.deleteRow(n));
    let log = ss.getSheetByName(ABA_APAGADOS);
    if (!log) { log = ss.insertSheet(ABA_APAGADOS); log.appendRow(['Quando', 'Quem', 'Nº proposta', 'O que', 'Drive (na lixeira)']); log.getRange(1, 1, 1, 5).setFontWeight('bold'); }
    log.appendRow([new Date(), usuario.nome || usuario.email, "'" + numero,
      (tudo ? props.l.length + ' proposta(s), ' : '') + termos.l.length + ' termo(s), ' + peds.length + ' pedido(s)' + (peds.length ? ': ' + peds.map(o => o.id).join(', ') : ''), lixo.join(' · ')]);
  } finally { lock.releaseLock(); }
  return { ok: true, resumo, lixeira: lixo.length, envio: envio };
}
/** Copia a fatura de energia guardada com a proposta para a pasta do pedido de termo (uma vez só).
    uc: a fatura daquela UC (pedido múltiplo: uma fatura por UC, com a UC no nome do arquivo). */
function pedCopiaFatura_(pasta, numero, uc) {
  uc = String(uc || '').replace(/\D/g, '');
  const p = propLinha_(numero, uc); if (!p) return false;
  if (uc && String(p.row[6]).replace(/\D/g, '') !== uc) return false;
  const m = String(p.row[p.cab.indexOf('Fatura (Drive)')] || '').match(/\/d\/([\w-]{20,})/); if (!m) return false;
  const ini = uc ? 'Fatura de energia UC ' + uc : 'Fatura de energia', it = pasta.getFiles();
  while (it.hasNext()) { const n = it.next().getName(); if (uc ? n.indexOf(ini) === 0 : /^Fatura de energia/i.test(n)) return false; }
  const f = DriveApp.getFileById(m[1]), ext = (String(f.getName()).match(/\.(\w{3,4})$/) || ['', 'pdf'])[1];
  f.makeCopy(ini + ' (proposta ' + numero + ').' + ext, pasta);
  return true;
}
/** Copia as faturas do pedido (pedido múltiplo: a de cada UC). Devolve quantas copiou. */
function pedCopiaFaturas_(pasta, o) {
  let n = 0; (o.multi ? o.ucs : ['']).forEach(u => { if (pedCopiaFatura_(pasta, o.numero, u)) n++; });
  return n;
}
/** Atualização automática: a fatura que não chegou na abertura do pedido (enviada depois, ou o envio da proposta falhou)
    é copiada para a pasta dos pedidos ainda em andamento. Devolve quantas copiou. */
function pedFaturasPendentes_() {
  const fat = propFaturasPorNumero_(), abertos = pedLer_().filter(o => o.sit !== 'Assinado' && o.sit !== 'Recusado' && fat[o.numero]);
  if (!abertos.length) return 0;
  const raiz = pastaPedidos_(), pastas = {}, it = raiz.getFolders();
  while (it.hasNext()) { const f = it.next(); pastas[f.getName().split(' ')[0]] = f; }
  let n = 0;
  abertos.forEach(o => { const p = pastas[o.id]; if (!p) return; try { n += pedCopiaFaturas_(p, o); } catch (e) { console.error('Fatura no pedido ' + o.id + ': ' + e.message); } });
  return n;
}
/** Menu: copia a fatura da proposta para a pasta de cada pedido de termo que ainda não tem. */
function pedidosJuntarFaturas() {
  const raiz = pastaPedidos_(), pastas = {}, it = raiz.getFolders();
  while (it.hasNext()) { const f = it.next(), id = f.getName().split(' ')[0]; pastas[id] = f; }
  let copiadas = 0, semFatura = 0, semPasta = 0;
  pedLer_().forEach(o => {
    const pasta = pastas[o.id]; if (!pasta) { semPasta++; return; }
    try { copiadas += pedCopiaFaturas_(pasta, o); } catch (e) { semFatura++; }
  });
  const msg = 'Faturas copiadas para as pastas dos pedidos: ' + copiadas + (semPasta ? '\nPedidos sem pasta no Drive: ' + semPasta : '') + (semFatura ? '\nFaturas que não consegui abrir (já apagadas do Drive?): ' + semFatura : '');
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { console.log(msg); }
  return msg;
}
/** O que a assinatura do PDF diz: { assinado, icp, govbr }. Procura o campo de assinatura (/ByteRange) e lê o certificado
    (/Contents, em hexadecimal) atrás dos nomes da cadeia ICP-Brasil e do gov.br. */
function pdfAssinatura_(bytes) {
  const txt = Utilities.newBlob(bytes).getDataAsString('ISO-8859-1');
  if (txt.indexOf('/ByteRange') < 0) return { assinado: false };
  let cert = '';
  const re = /\/Contents\s*<([0-9A-Fa-f\s]{200,})>/g; let m;
  while ((m = re.exec(txt))) {
    const h = m[1].replace(/\s+/g, ''); let t = '';
    for (let i = 0; i + 1 < h.length; i += 2) { const c = parseInt(h.substr(i, 2), 16); t += c >= 32 && c < 127 ? String.fromCharCode(c) : ' '; }
    cert += t;
  }
  return { assinado: true, icp: /ICP-Brasil/i.test(cert), govbr: /gov\.?br|Governo Federal/i.test(cert) };
}
/** O PDF do termo assim que é gerado fica guardado no pedido (a situação não muda: quem fez confere e devolve depois).
    d = { numero, b64, nome } */
function pedTermoGerado(d, usuario) {
  const numero = String(d && d.numero || '').trim();
  if (!numero || !d.b64) return { ok: false, erro: 'faltou o PDF do termo' };
  const bytes = Utilities.base64Decode(d.b64);
  if (Utilities.newBlob(bytes.slice(0, 5)).getDataAsString() !== '%PDF-') return { ok: false, erro: 'o arquivo não é PDF' };
  const l = pedLer_().filter(x => x.numero === numero && x.sit !== 'Recusado'), o = l[l.length - 1];
  if (!o) return { ok: true, semPedido: true };
  const uc = String(d.uc || '').replace(/\D/g, '');
  if (o.multi && o.ucs.indexOf(uc) < 0) return { ok: false, erro: 'a UC ' + (uc || '?') + ' não é deste pedido (UCs ' + o.ucs.join(', ') + ')' };
  const f = pastaDoPedido_(o).createFile(Utilities.newBlob(bytes, 'application/pdf', ('Termo gerado - ' + String(d.nome || numero)).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 120).replace(/\.pdf$/i, '') + '.pdf'));
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'a planilha está gravando agora; tente de novo em 1 minuto' };
  try {
    const sh = pedAba_(), cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), c = cab.indexOf('Termo gerado (Drive)');
    if (c >= 0) sh.getRange(o._linha, c + 1).setValue(f.getUrl());
    if (!o.multi) return { ok: true, id: o.id };
    // pedido múltiplo: guarda o termo desta UC (relê o pedido: outra UC pode ter sido gravada agora)
    const atual = pedLer_().find(x => x.id === o.id) || o, m = atual._termosUc; m[uc] = f.getUrl();
    const cU = cab.indexOf('Termos das UCs (Drive)');
    if (cU < 0) return { ok: false, erro: 'a aba de pedidos não tem a coluna "Termos das UCs (Drive)"' };
    sh.getRange(o._linha, cU + 1).setValue(o.ucs.filter(u => m[u]).map(u => u + ' ' + m[u]).join('\n'));
    const gerados = o.ucs.filter(u => m[u]);
    return { ok: true, id: o.id, multi: true, ucs: o.ucs, gerados: gerados, faltam: o.ucs.filter(u => !m[u]) };
  } finally { lock.releaseLock(); }
}
/** O termo em PDF vai para o pedido daquela proposta (o último que não foi recusado). d = { numero, b64, nome, pos, proposta, posProposta, cancelarEnvio }
 *  pos: onde ficam as linhas de assinatura (ver zapPosLimpa_). Se o termo anterior já está com o cliente para assinar, responde envioAberto e
 *  só troca com cancelarEnvio (aí o link antigo deixa de valer). */
function pedTermoPdf(d, usuario) {
  const numero = String(d && d.numero || '').trim();
  if (!numero || !d.b64) return { ok: false, erro: 'faltou o PDF do termo' };
  const bytes = Utilities.base64Decode(d.b64);
  if (Utilities.newBlob(bytes.slice(0, 5)).getDataAsString() !== '%PDF-') return { ok: false, erro: 'o arquivo não é PDF' };
  const antes = pedLer_().filter(x => x.numero === numero && x.sit !== 'Recusado').pop();
  let envio = { txt: '' };
  if (antes && antes.sit !== 'Assinado') {
    const ab = zapLer_().filter(x => x.pedido === antes.id && !x.teste && zapAberto_(x)).pop();
    if (ab && !d.cancelarEnvio) return { ok: false, envioAberto: { em: ab.em, por: ab.por }, erro: 'o termo deste pedido já está com o cliente para assinar (enviado em ' + ab.em + '): cancele o envio antes de trocar o termo' };
    envio = zapCancelarDoPedido_(antes.id, 'Termo trocado', usuario);
    if (envio.assinado) return { ok: false, erro: 'o cliente já assinou o termo que estava com ele: atualize a tela para ver' };
    if (ab && envio.erro) return { ok: false, erro: envio.erro };
  }
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'a planilha está gravando agora; tente de novo em 1 minuto' };
  try {
    const l = pedLer_().filter(x => x.numero === numero && x.sit !== 'Recusado'), o = l[l.length - 1];
    if (!o) return { ok: true, semPedido: true };   // termo feito sem pedido do vendedor: nada a ligar
    if (o.sit === 'Assinado') return { ok: false, erro: 'o pedido desta proposta já está assinado' };
    if (o.multi && o.ucsGerado.length < o.ucs.length) return { ok: false, erro: 'falta gerar o termo das UCs ' + o.ucs.filter(u => o.ucsGerado.indexOf(u) < 0).join(', ') + ' (o pedido volta com os termos de todas as UCs juntos)' };
    const f = pastaDoPedido_(o).createFile(Utilities.newBlob(bytes, 'application/pdf', String(d.nome || 'Termo de adesão para assinar').replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 120).replace(/\.pdf$/i, '') + '.pdf'));
    const sh = pedAba_(), cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), put = (n, v) => sh.getRange(o._linha, cab.indexOf(n) + 1).setValue(v);
    zapPosGuarda_(f, d.pos);
    put('Termo para assinar (Drive)', f.getUrl()); put('Situação', 'Aguardando assinatura');
    // a proposta em outro PDF: o cliente assina os dois no mesmo link
    if (d.proposta) {
      const pb = Utilities.base64Decode(d.proposta);
      if (Utilities.newBlob(pb.slice(0, 5)).getDataAsString() === '%PDF-' && cab.indexOf('Proposta para assinar (Drive)') >= 0) {
        put('Proposta para assinar (Drive)', pedPropostaArq_(o, pb, d.posProposta));
        var comProposta = true;
      }
    }
    try { pedCopiaFaturas_(pastaDoPedido_(o), o); } catch (e) {}   // se a fatura ainda não estava na pasta
    put('Atendido por', usuario.nome || usuario.email || ''); put('Atualizado em', Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'));
    var devolvido = o;
  } finally { lock.releaseLock(); }
  const wa = waAvisoTermo_('devolvido', devolvido);
  return { ok: true, id: devolvido.id, whats: wa, proposta: !!comProposta, multi: devolvido.multi, ucs: devolvido.multi ? devolvido.ucs.length : 1, envio: envio.txt };
}
/** Selfie do cliente enviada depois do pedido (é opcional ao pedir, mas o vendedor só baixa o termo com ela). d = { id, arquivo: { b64, tipo } } */
function pedSelfie(d, usuario) {
  const id = String(d && d.id || '').trim(), a = (d && d.arquivo) || {};
  const tipo = String(a.tipo || '').toLowerCase(), ext = PED_TIPOS_ARQ_[tipo];
  if (!a.b64) return { ok: false, erro: 'escolha a foto' };
  if (!ext || ext === 'pdf') return { ok: false, erro: 'a selfie precisa ser uma foto (JPG ou PNG)' };
  const bytes = Utilities.base64Decode(a.b64);
  if (bytes.length > 8 * 1024 * 1024) return { ok: false, erro: 'a foto passa de 8 MB' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'a planilha está gravando agora; tente de novo em 1 minuto' };
  try {
    const o = pedLer_().find(x => x.id === id);
    if (!o) return { ok: false, erro: 'pedido não encontrado' };
    const meu = normNome_(o.vend) === normNome_(usuario.nome) || (usuario.email && o.email.toLowerCase() === String(usuario.email).toLowerCase());
    if (!podeTermo_(usuario) && !meu) return { ok: false, erro: 'esse pedido não é seu' };
    if (o.sit === 'Recusado') return { ok: false, erro: 'este pedido foi recusado' };
    if (o.sit === 'Assinado' && o.temSelfie) return { ok: false, erro: 'este pedido já está assinado e com a selfie' };   // assinado em papel: a selfie pode vir depois
    let url; try { url = pastaDoPedido_(o).createFile(Utilities.newBlob(bytes, tipo, 'Selfie.' + ext)).getUrl(); }
    catch (e) { return { ok: false, erro: 'não consegui guardar a foto no Drive: ' + e.message }; }
    const sh = pedAba_(), cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), c = cab.indexOf('Selfie (Drive)');
    if (c < 0) return { ok: false, erro: 'a aba de pedidos não tem a coluna "Selfie (Drive)"' };
    sh.getRange(o._linha, c + 1).setValue(url);
    sh.getRange(o._linha, cab.indexOf('Atualizado em') + 1).setValue(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'));
  } finally { lock.releaseLock(); }
  return pedListar(usuario);
}

/** O termo assinado volta (vendedor do pedido ou quem faz o termo). d = { id, b64, fisico }
 * fisico = true: o cliente assinou o termo impresso, à mão; o site junta o escaneado/as fotos das páginas num PDF
 * (sem assinatura digital para conferir: fica marcado para alguém olhar a assinatura). */
function pedAssinado(d, usuario) {
  const id = String(d && d.id || '').trim(), fisico = !!(d && d.fisico);
  if (!id || !d.b64) return { ok: false, erro: 'faltou o PDF assinado' };
  const bytes = Utilities.base64Decode(d.b64);
  if (bytes.length > 15 * 1024 * 1024) return { ok: false, erro: 'o PDF passa de 15 MB' };
  if (Utilities.newBlob(bytes.slice(0, 5)).getDataAsString() !== '%PDF-') return { ok: false, erro: 'o arquivo não é PDF' };
  const a = fisico ? { assinado: true } : pdfAssinatura_(bytes);
  if (!a.assinado) return { ok: false, erro: 'este PDF não tem assinatura digital. Assine em assinador.iti.br (gov.br) e envie o arquivo que o site devolve' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'a planilha está gravando agora; tente de novo em 1 minuto' };
  try {
    const o = pedLer_().find(x => x.id === id);
    if (!o) return { ok: false, erro: 'pedido não encontrado' };
    const meu = normNome_(o.vend) === normNome_(usuario.nome) || (usuario.email && o.email.toLowerCase() === String(usuario.email).toLowerCase());
    if (!podeTermo_(usuario) && !meu) return { ok: false, erro: 'esse pedido não é seu' };
    if (o.sit === 'Assinado' || o.sit === 'Recusado') return { ok: false, erro: 'este pedido já está ' + o.sit.toLowerCase() };
    if (fisico && o.sit !== 'Aguardando assinatura') return { ok: false, erro: 'o termo deste pedido ainda não foi feito' };
    // a selfie é opcional ao pedir o termo (CPF e CNPJ), mas o termo assinado só volta com todos os documentos
    // no papel a selfie pode vir depois: o pedido fica Assinado e a selfie continua pendente (tarefa do vendedor)
    const faltaDoc = [!o.temDoc && 'o documento de identificação', o.tipo === 'CNPJ' && !o.temContrato && 'o contrato social', !fisico && !o.temSelfie && 'a selfie do cliente'].filter(Boolean);
    if (faltaDoc.length) return { ok: false, faltaSelfie: !o.temSelfie, erro: 'antes de devolver o termo assinado, envie ' + faltaDoc.join(', ') + ' (botão 📷 Enviar selfie no pedido)' };
    const f = pastaDoPedido_(o).createFile(Utilities.newBlob(bytes, 'application/pdf', 'Termo de adesão ASSINADO' + (fisico ? ' MANUALMENTE' : '') + ' - ' + String(o.cliente || o.numero).slice(0, 60) + '.pdf'));
    const conf = fisico ? 'assinado manualmente (confira a assinatura no PDF)' : a.govbr ? 'gov.br (ICP-Brasil)' : a.icp ? 'certificado ICP-Brasil' : 'assinatura digital (não é ICP-Brasil: confira)';
    const sh = pedAba_(), cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), put = (n, v) => sh.getRange(o._linha, cab.indexOf(n) + 1).setValue(v);
    const agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
    put('Termo assinado (Drive)', f.getUrl()); put('Assinatura conferida', conf); put('Assinado em', agora + ' · enviado por ' + (usuario.nome || usuario.email || ''));
    put('Situação', 'Assinado'); put('Atualizado em', agora);
    let controle = ''; try { controle = o.multi ? o.ucs.map(u => 'UC ' + u + ': ' + controleStatus_(u, 'CONTRATO ASSINADO')).join(' · ') : controleStatus_(o.uc, 'CONTRATO ASSINADO'); } catch (e) { console.error('Planilha de controle (assinado): ' + e.message); }
    (o.multi ? o.ucs : [o.uc]).forEach(u => { try { cadastroStatus_(u, 'CONTRATO ASSINADO', usuario, 'termo assinado'); } catch (e) { console.error('Cadastro (assinado): ' + e.message); } });
    var feito = { conf: conf, controle: controle, faltaSelfie: !o.temSelfie };
  } finally { lock.releaseLock(); }
  // o link que estava com o cliente não precisa mais ser assinado: cancela na ZapSign
  feito.envio = zapCancelarDoPedido_(id, 'O termo voltou assinado de outro jeito', usuario).txt;
  return Object.assign(pedListar(usuario), feito);
}

/* ===================== TERMO → ABA CLIENTES DA PLANILHA DE CONTROLE (versão 87) =====================
 * Ao gerar o termo, o cliente entra numa linha nova da aba CLIENTES (embaixo do último cliente), com o status
 * EM ASSINATURA DE CONTRATO. Quando o termo assinado volta pelo portal, o status vira CONTRATO ASSINADO.
 * As colunas são achadas pelo nome do cabeçalho; só as colunas abaixo são escritas (as fórmulas da linha ficam como estão). */
const STATUS_EM_ASSINATURA = 'EM ASSINATURA DE CONTRATO', STATUS_ANDAMENTO = 'ANDAMENTO', STATUS_CONECTADO = 'CONECTADO';
function controleClientes_() {
  const sh = SpreadsheetApp.openById(idPlanilhaControle_()).getSheetByName(ABA_CLIENTES_EXT);
  if (!sh) throw new Error('aba ' + ABA_CLIENTES_EXT + ' não encontrada na planilha de controle');
  const ult = sh.getLastRow(), cols = sh.getLastColumn();
  const v = sh.getRange(1, 1, Math.max(ult, 1), cols).getValues();
  const up = x => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9/ ]/g, ' ').replace(/\s+/g, ' ').trim();
  const NOMES = ['CLIENTE', 'RESPONSAVEL', 'CONTATO', 'FANTASIA', 'CIDADE', 'ENDERECO', 'NOVA UC', 'ANTIGA UC', 'CPF/CNPJ', 'MEDIA', 'VENDEDOR', 'STATUS'];
  let h = -1, melhor = 0;
  for (let i = 0; i < Math.min(30, v.length); i++) {
    const r = v[i].map(up); if (r.indexOf('CLIENTE') < 0 || r.indexOf('NOVA UC') < 0) continue;
    const pts = NOMES.filter(n => r.indexOf(n) >= 0).length; if (pts > melhor) { melhor = pts; h = i; }
  }
  if (h < 0) throw new Error('não achei o cabeçalho (CLIENTE, NOVA UC…) na aba ' + ABA_CLIENTES_EXT);
  const cab = v[h].map(up), C = {};
  NOMES.forEach(n => { C[n] = cab.indexOf(n); });
  ['CLIENTE', 'NOVA UC', 'STATUS'].forEach(n => { if (C[n] < 0) throw new Error('a aba ' + ABA_CLIENTES_EXT + ' não tem a coluna ' + n); });
  return { sh: sh, v: v, h: h, C: C };
}
/** Linha (índice em v) do cliente com essa UC na aba CLIENTES (NOVA UC ou ANTIGA UC), ou -1. */
function controleAchaUc_(t, uc) {
  const d = String(uc || '').replace(/\D/g, ''); if (d.length < 7) return -1;
  const dg = x => typeof x === 'number' ? String(Math.round(x)) : String(x || '').replace(/\D/g, '');
  for (let i = t.v.length - 1; i > t.h; i--) {
    const r = t.v[i];
    if (dg(r[t.C['NOVA UC']]) === d || (t.C['ANTIGA UC'] >= 0 && dg(r[t.C['ANTIGA UC']]) === d)) return i;
  }
  return -1;
}
/** O último termo registrado na aba Termos com este nº de proposta (e esta UC, se vier), no formato dos dados do termo. null = não achou. */
function termoRegistrado_(numero, uc) {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_TERMOS);
  if (!sh || sh.getLastRow() < 2) return null;
  const v = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues(), cab = v[0].map(x => String(x).trim()), c = n => cab.indexOf(n);
  const num = String(numero == null ? '' : numero).replace(/^'/, '').trim(), u = String(uc == null ? '' : uc).replace(/\D/g, '');
  const t = (r, n) => c(n) < 0 ? '' : String(r[c(n)] == null ? '' : r[c(n)]).replace(/^'/, '').trim();
  for (let i = v.length - 1; i >= 1; i--) {
    const r = v[i];
    if (!num || t(r, 'Nº proposta') !== num) continue;
    if (u && t(r, 'UC').replace(/\D/g, '') !== u) continue;
    return { num_proposta: num, consultor: t(r, 'Consultor'), titular: t(r, 'Titular'), documento: t(r, 'CPF/CNPJ'), codigo_uc: t(r, 'UC'),
      endereco: t(r, 'Endereço'), cidade: t(r, 'Cidade/UF'), consumo: t(r, 'Consumo médio (kWh)'), rep_nome: t(r, 'Representante'),
      celular: t(r, 'Celular'), email: t(r, 'E-mail'), bairro: '' };
  }
  return null;
}
/** Campos que o termo preenche na aba CLIENTES (na ordem da tela). */
const CTL_CAMPOS_TERMO = [['CLIENTE', 'Cliente'], ['RESPONSAVEL', 'Responsável'], ['CONTATO', 'Contato'], ['FANTASIA', 'Fantasia'], ['CIDADE', 'Cidade'],
  ['ENDERECO', 'Endereço'], ['NOVA UC', 'Nova UC'], ['CPF/CNPJ', 'CPF/CNPJ'], ['MEDIA', 'Média (kWh)'], ['VENDEDOR', 'Vendedor'], ['STATUS', 'Status']];
/** Prévia (salvar=false) ou gravação do cliente do termo numa linha nova da aba CLIENTES. campos = valores corrigidos na tela. */
function controleDoTermo_(d, salvar, campos) {
  const txt = x => String(x == null ? '' : x).replace(/\s+/g, ' ').trim(), dig = x => String(x == null ? '' : x).replace(/\D/g, '');
  const nome = txt(d.titular).toUpperCase(), uc = dig(d.codigo_uc);
  if (nome.length < 3 || uc.length < 7) return { ok: false, erro: 'o termo não tem o nome do titular e a UC' };
  const lock = LockService.getScriptLock();
  if (salvar && !lock.tryLock(30000)) return { ok: false, erro: 'a planilha está ocupada; tente de novo em 1 minuto' };
  try {
    const t = controleClientes_(), jaI = controleAchaUc_(t, uc);
    const ja = jaI >= 0 ? { linha: jaI + 1, cliente: txt(t.v[jaI][t.C['CLIENTE']]), status: txt(t.v[jaI][t.C['STATUS']]) } : null;
    // máscaras iguais às da planilha
    const ucFmt = uc.slice(0, -2).replace(/\B(?=(\d{3})+(?!\d))/g, '.') + '-' + uc.slice(-2);
    let doc = dig(d.documento);
    doc = /\*/.test(String(d.documento || '')) ? '' : doc.length === 11 ? doc.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')
      : doc.length === 14 ? doc.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5') : '';
    let fone = dig(d.celular); if ((fone.length === 12 || fone.length === 13) && fone.indexOf('55') === 0) fone = fone.slice(2);
    fone = fone.length >= 10 ? fone.slice(0, 2) + ' ' + fone.slice(2, -4) + '-' + fone.slice(-4) : '';
    const contato = [fone, txt(d.email).toLowerCase()].filter(Boolean).join('/');
    const cu = txt(d.cidade).split('/'), cidade = [txt(cu[0]), txt(cu[1])].filter(Boolean).join('-').toUpperCase();
    const endereco = [txt(d.endereco), txt(d.bairro)].filter(Boolean).join(', ').toUpperCase();
    const consumo = Number(String(d.consumo == null ? '' : d.consumo).replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, ''));
    // vendedor: o da proposta (quem faz o termo é a administração)
    let vend = '', fantasia = '';
    try { const p = propLinha_(txt(d.num_proposta)); if (p) { vend = txt(p.row[p.cab.indexOf('Consultor')]); if (p.cab.indexOf('Fantasia') >= 0) fantasia = txt(p.row[p.cab.indexOf('Fantasia')]); } } catch (e) {}
    if (!fantasia && dig(d.documento).length === 14) fantasia = fantasiaDoCnpj_(dig(d.documento));
    if (!vend) vend = txt(d.consultor);
    const vals = { 'CLIENTE': nome, 'RESPONSAVEL': txt(d.rep_nome).toUpperCase(), 'CONTATO': contato, 'FANTASIA': fantasia.toUpperCase(), 'CIDADE': cidade, 'ENDERECO': endereco,
      'NOVA UC': ucFmt, 'CPF/CNPJ': doc, 'MEDIA': consumo > 0 ? Math.round(consumo) : '', 'VENDEDOR': vend.toUpperCase(), 'STATUS': STATUS_EM_ASSINATURA };
    // observações do pedido do termo (do vendedor e a resposta de quem fez o termo): a aba CLIENTES não tem coluna para isso,
    // então vão como nota na célula do cliente (não muda as colunas da planilha)
    let ped = null;
    try { ped = pedLer_().filter(x => x.numero === txt(d.num_proposta) && x.sit !== 'Recusado').pop() || null; } catch (e) {}
    const semObs = x => !txt(x) || /^[—–-]+$/.test(txt(x));
    let obs = ped ? [semObs(ped.obs) ? '' : 'Observação do vendedor: ' + txt(ped.obs), semObs(ped.resp) ? '' : 'Resposta: ' + txt(ped.resp)].filter(Boolean).join('\n') : '';
    if (campos && typeof campos === 'object' && 'OBS' in campos) obs = String(campos.OBS == null ? '' : campos.OBS).trim().slice(0, 2000);
    // o que a administradora corrigiu na tela
    if (campos && typeof campos === 'object') CTL_CAMPOS_TERMO.forEach(([n]) => {
      if (!(n in campos)) return;
      let x = txt(campos[n]).slice(0, 200);
      if (n === 'MEDIA') { const k = Number(x.replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, '')); vals[n] = k > 0 ? Math.round(k) : ''; return; }
      vals[n] = n === 'CONTATO' ? x : x.toUpperCase();
    });
    // linha nova: logo abaixo do último cliente (coluna CLIENTE preenchida)
    let ult = t.h;
    for (let i = t.v.length - 1; i > t.h; i--) if (String(t.v[i][t.C['CLIENTE']] || '').trim()) { ult = i; break; }
    const linha = ult + 2;
    const lista = CTL_CAMPOS_TERMO.map(([n, rot]) => ({ n: n, rot: rot, v: vals[n], tem: t.C[n] >= 0 }))
      .concat([{ n: 'OBS', rot: 'Observações (vão como nota na célula do cliente)', v: obs, tem: true, nota: true }]);
    if (!salvar) return { ok: true, linha: linha, ja: ja, campos: lista };
    if (ja) return { ok: false, erro: 'a UC já está na aba CLIENTES (linha ' + ja.linha + ': ' + ja.cliente + '); não criei outra linha', ja: ja };
    if (!String(vals['CLIENTE'] || '').trim()) return { ok: false, erro: 'preencha o nome do cliente' };
    Object.keys(vals).forEach(n => {
      const c = t.C[n]; if (c < 0 || vals[n] === '') return;
      const cel = t.sh.getRange(linha, c + 1);
      if (typeof vals[n] !== 'number') cel.setNumberFormat('@');
      cel.setValue(vals[n]);
    });
    // energia injetada (o vendedor informa no pedido do termo): vira uma nota na célula de consumo (MEDIA)
    let nota = '';
    if (obs) try { t.sh.getRange(linha, t.C['CLIENTE'] + 1).setNote(obs); } catch (e) { console.error('Nota das observações: ' + e.message); }
    try {
      if (ped && ped.injetada === 'Sim' && t.C['MEDIA'] >= 0) {
        nota = 'Tem energia injetada (informado pelo vendedor no pedido do termo' + (ped.vend ? ', ' + ped.vend : '') + ').';
        t.sh.getRange(linha, t.C['MEDIA'] + 1).setNote(nota);
      }
    } catch (e) { console.error('Nota de energia injetada: ' + e.message); }
    SpreadsheetApp.flush();
    try { CacheService.getScriptCache().remove('cli_ext_' + idPlanilhaControle_()); } catch (e) {}
    return { ok: true, salvo: true, linha: linha, nota: nota, obs: !!obs };
  } finally { if (salvar) lock.releaseLock(); }
}
/** Nome fantasia do CNPJ na Receita Federal (BrasilAPI, pública e sem chave); '' se não tiver ou não responder. Guarda 6 h. */
function fantasiaDoCnpj_(cnpj) {
  const c = String(cnpj || '').replace(/\D/g, ''); if (c.length !== 14) return '';
  const cache = CacheService.getScriptCache(), k = 'fant_' + c, g = cache.get(k); if (g !== null) return g;
  let f = '';
  try {
    const r = UrlFetchApp.fetch('https://brasilapi.com.br/api/cnpj/v1/' + c, { muteHttpExceptions: true });
    if (r.getResponseCode() === 200) f = String(JSON.parse(r.getContentText()).nome_fantasia || '').replace(/\s+/g, ' ').trim();
    else if (r.getResponseCode() !== 404) return '';
  } catch (e) { return ''; }
  cache.put(k, f, 21600);
  return f;
}
/** Muda o STATUS do cliente dessa UC na aba CLIENTES; só sai de "EM ASSINATURA DE CONTRATO" (ou vazio), nunca de CONECTADO etc. */
function controleStatus_(uc, status) {
  const t = controleClientes_(), i = controleAchaUc_(t, uc);
  if (i < 0) return 'nao achei';
  const atual = String(t.v[i][t.C['STATUS']] || '').trim().toUpperCase();
  if (atual && atual !== STATUS_EM_ASSINATURA) return 'mantido (' + atual + ')';
  t.sh.getRange(i + 1, t.C['STATUS'] + 1).setValue(status);
  return 'ok';
}

/** Termo registrado: fecha os pedidos abertos daquela proposta (Termo feito). */
function pedFecharPeloTermo_(numero, quem) {
  numero = String(numero || '').trim(); if (!numero) return 0;
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_PEDIDOS); if (!sh) return 0;
  let feitas = null;   // pedido múltiplo: só fecha quando todas as UCs têm o termo registrado
  const l = pedLer_().filter(x => x.numero === numero && (x.sit === 'Aberto' || x.sit === 'Em andamento'))
    .filter(x => !x.multi || (feitas = feitas || termosDoNumero_(numero), x.ucs.every(u => feitas.indexOf(u) >= 0))); if (!l.length) return 0;
  const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), c = n => cab.indexOf(n) + 1;
  const agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  l.forEach(x => { sh.getRange(x._linha, c('Situação')).setValue('Termo feito'); sh.getRange(x._linha, c('Atendido por')).setValue(quem || '');
    sh.getRange(x._linha, c('Atualizado em')).setValue(agora); });
  return l.length;
}

/* ===================== FATURA DA PROPOSTA (versão 65; versão 71: não expira) =====================
 * A fatura usada para fazer a proposta fica guardada no Drive, pasta "Faturas das propostas (portal OZZ)", numa subpasta
 * com o nome do cliente e o arquivo com a UC no nome ("UC 2229830001 (proposta 700211).pdf"; até 12/2026 era uma pasta por UC), para o Termo de Adesão puxar sozinho (dia da leitura, vencimento, classe…) e a administradora
 * ver o PDF. Não vai mais para a lixeira quando a proposta vence. */
const PASTA_FAT_PROP_NOME = 'Faturas das propostas (portal OZZ)';
function pastaFatProp_() {
  const props = PropertiesService.getScriptProperties(), id = props.getProperty('PASTA_FAT_PROP');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  const f = DriveApp.createFolder(PASTA_FAT_PROP_NOME);
  props.setProperty('PASTA_FAT_PROP', f.getId());
  return f;
}
/** { ate: '' } se esta linha da aba Propostas tem a fatura guardada no Drive; senão null (as faturas não expiram mais). */
function propFaturaInfo_(r, cP) {
  const iU = cP('Fatura (Drive)');
  if (iU < 0 || !/\/d\//.test(String(r[iU] || ''))) return null;
  return { ate: '' };
}
/** Subpasta da UC dentro da pasta das faturas das propostas ("UC 2229830001"); sem UC, a pasta principal.
    (até a versão de 12/2026; hoje as faturas ficam na pasta do cliente, ver pastaFatPropCli_) */
function pastaFatPropUc_(uc) {
  const raiz = pastaFatProp_(), d = String(uc || '').replace(/\D/g, '');
  if (d.length < 7) return raiz;
  const nome = 'UC ' + d, it = raiz.getFoldersByName(nome);
  return it.hasNext() ? it.next() : raiz.createFolder(nome);
}
/** Pasta do cliente dentro da pasta das faturas das propostas (o nome do cliente como está na proposta). cache = {} opcional */
function pastaFatPropCli_(cliente, cache) {
  const nome = String(cliente || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 100) || 'Sem nome do cliente';
  const k = nome.toUpperCase();
  if (cache && cache[k]) return cache[k];
  const raiz = pastaFatProp_(), it = raiz.getFoldersByName(nome), f = it.hasNext() ? it.next() : raiz.createFolder(nome);
  if (cache) cache[k] = f;
  return f;
}
/** Nome do arquivo da fatura: a UC (e o nº da proposta, para o cliente com mais de uma proposta da mesma UC). */
function nomeFatProp_(uc, numero, ext) {
  const d = String(uc || '').replace(/\D/g, '');
  return (d.length >= 7 ? 'UC ' + d : 'UC não informada') + (numero ? ' (proposta ' + numero + ')' : '') + '.' + ext;
}
/** Linha da proposta pelo número (e o cabeçalho), ou null. Proposta com várias UCs (o mesmo número em várias linhas):
    com uc, a linha daquela UC; sem uc, a última. */
function propLinha_(numero, uc) {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_PROPOSTAS);
  if (!sh || sh.getLastRow() < 2) return null;
  completaCabecalho_(sh, COLS_PROPOSTAS);
  const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim());
  const nums = sh.getRange(2, 2, sh.getLastRow() - 1, 1).getValues();
  const u = String(uc || '').replace(/\D/g, ''), ucs = u.length >= 7 ? sh.getRange(2, 7, sh.getLastRow() - 1, 1).getValues() : null;
  let ultima = null;
  for (let i = nums.length - 1; i >= 0; i--) if (String(nums[i][0]).trim() === String(numero).trim()) {
    const p = { sh: sh, cab: cab, linha: i + 2 };
    if (!ucs || String(ucs[i][0]).replace(/\D/g, '') === u) { p.row = sh.getRange(i + 2, 1, 1, cab.length).getValues()[0]; return p; }
    if (!ultima) ultima = p;
  }
  if (ultima) ultima.row = ultima.sh.getRange(ultima.linha, 1, 1, ultima.cab.length).getValues()[0];
  return ultima;
}
const PROP_FAT_TIPOS_ = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
/** O site manda a fatura logo depois de registrar a proposta. d = { numero, tipo, b64 } */
function propFaturaSalvar(d, usuario) {
  const numero = String(d && d.numero || '').trim(), tipo = String(d && d.tipo || '').toLowerCase(), ext = PROP_FAT_TIPOS_[tipo];
  if (!numero || !d.b64) return { ok: false, erro: 'faltou a fatura' };
  if (!ext) return { ok: false, erro: 'a fatura precisa ser PDF, JPG ou PNG' };
  const bytes = Utilities.base64Decode(d.b64);
  if (bytes.length > 10 * 1024 * 1024) return { ok: false, erro: 'a fatura passa de 10 MB' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, erro: 'a planilha está gravando agora; tente de novo' };
  try {
    const p = propLinha_(numero, d.uc);   // várias UCs: a linha da UC desta fatura
    if (!p) return { ok: false, erro: 'proposta nº ' + numero + ' não encontrada' };
    if (usuario.perfil === 'vendedor' && normNome_(p.row[p.cab.indexOf('Consultor')]) !== normNome_(usuario.nome)) return { ok: false, erro: 'essa proposta não é sua' };
    // anexada no termo: só guarda se a proposta ainda não tem fatura no Drive (não troca a que veio com a proposta)
    if (d.seFaltar && propFaturaInfo_(p.row, n => p.cab.indexOf(n))) return { ok: true, ja: true };
    // pasta com o nome do cliente; o arquivo leva a UC no nome (coluna G = UC)
    const f = pastaFatPropCli_(p.row[p.cab.indexOf('Cliente')]).createFile(Utilities.newBlob(bytes, tipo, nomeFatProp_(p.row[6], numero, ext)));
    try { f.setDescription('Fatura da proposta nº ' + numero + ' (portal OZZ).'); } catch (e) {}
    p.sh.getRange(p.linha, p.cab.indexOf('Fatura (Drive)') + 1).setValue(f.getUrl());
    p.sh.getRange(p.linha, p.cab.indexOf('Fatura guardada até') + 1).setValue('sem prazo');
    return { ok: true, ate: '' };
  } catch (e) { return { ok: false, erro: 'não consegui guardar a fatura no Drive: ' + e.message }; }
  finally { lock.releaseLock(); }
}
/** O termo (ou a tela da proposta) abre a fatura guardada. d = { numero } */
function propFaturaLer(d, usuario) {
  const p = propLinha_(String(d && d.numero || ''), d && d.uc);   // várias UCs: a fatura daquela UC
  if (!p) return { ok: false, erro: 'proposta não encontrada' };
  if (usuario.perfil === 'vendedor' && normNome_(p.row[p.cab.indexOf('Consultor')]) !== normNome_(usuario.nome)) return { ok: false, erro: 'essa proposta não é sua' };
  if (!propFaturaInfo_(p.row, n => p.cab.indexOf(n))) return { ok: false, erro: 'esta proposta não tem a fatura guardada no Drive' };
  const m = String(p.row[p.cab.indexOf('Fatura (Drive)')] || '').match(/\/d\/([\w-]{20,})/);
  try { const b = DriveApp.getFileById(m[1]).getBlob(); return { ok: true, nome: b.getName(), tipo: b.getContentType(), b64: Utilities.base64Encode(b.getBytes()) }; }
  catch (e) { return { ok: false, erro: 'não consegui abrir a fatura no Drive: ' + e.message }; }
}
/** Versão 71: as faturas das propostas não expiram. Esta rotina (atualização automática) só arruma: a fatura que ainda está
    solta na pasta principal vai para a pasta do cliente, e a coluna "Fatura guardada até" passa a dizer "sem prazo".
    12/2026: as pastas passaram a ser por cliente (antes, "UC 2229830001"): as faturas antigas mudam de pasta e de nome
    aos poucos (alguns minutos por execução) e as pastas "UC …" vazias vão para a lixeira. Devolve quantas foram movidas. */
function propFaturasLimpar_() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('FAT_PROP_POR_CLIENTE') !== 'ok') {
    const r = propFaturasPorCliente_(150000);
    if (r.fim) props.setProperty('FAT_PROP_POR_CLIENTE', 'ok');
    return r.n;
  }
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_PROPOSTAS);
  if (!sh || sh.getLastRow() < 2) return 0;
  const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim());
  const iU = cab.indexOf('Fatura (Drive)'), iA = cab.indexOf('Fatura guardada até');
  if (iU < 0) return 0;
  const raiz = pastaFatProp_(), soltas = {};
  const it = raiz.getFiles();
  while (it.hasNext()) { const f = it.next(); soltas[f.getId()] = f; }
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, cab.length).getValues();
  let n = 0;
  v.forEach((r, k) => {
    const m = String(r[iU] || '').match(/\/d\/([\w-]{20,})/);
    if (!m) return;
    if (iA >= 0 && r[iA] instanceof Date) sh.getRange(k + 2, iA + 1).setValue('sem prazo');
    const f = soltas[m[1]];
    if (f) { try { f.moveTo(pastaFatPropCli_(r[cab.indexOf('Cliente')])); n++; } catch (e) {} }
  });
  return n;
}
/** Muda as faturas guardadas para a pasta do cliente, com a UC no nome do arquivo; para quando passa de maxMs e continua
    na próxima vez. Pastas "UC …" que ficam vazias vão para a lixeira. Devolve { n: quantas mudaram, fim }. */
function propFaturasPorCliente_(maxMs) {
  const t0 = Date.now(), sh = SpreadsheetApp.getActive().getSheetByName(ABA_PROPOSTAS);
  if (!sh || sh.getLastRow() < 2) return { n: 0, fim: true };
  const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim());
  const iU = cab.indexOf('Fatura (Drive)'), iC = cab.indexOf('Cliente'), iN = cab.indexOf('Nº proposta');
  if (iU < 0) return { n: 0, fim: true };
  const props = PropertiesService.getScriptProperties(), raiz = pastaFatProp_(), raizId = raiz.getId(), cache = {};
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, cab.length).getValues();
  let k = Number(props.getProperty('FAT_PROP_CLI_PROX') || 0), n = 0;
  for (; k < v.length; k++) {
    if (Date.now() - t0 > maxMs) { props.setProperty('FAT_PROP_CLI_PROX', String(k)); return { n: n, fim: false }; }
    const r = v[k], m = String(r[iU] || '').match(/\/d\/([\w-]{20,})/);
    if (!m) continue;
    try {
      const f = DriveApp.getFileById(m[1]); if (f.isTrashed()) continue;
      const pasta = pastaFatPropCli_(r[iC], cache), pais = f.getParents(), ext = (String(f.getName()).match(/\.(\w{3,4})$/) || [, 'pdf'])[1].toLowerCase();
      let ja = false, velha = null;
      while (pais.hasNext()) { const p = pais.next(); if (p.getId() === pasta.getId()) ja = true; else if (/^UC \d{7,}$/.test(p.getName()) || p.getId() === raizId) velha = p; }
      const nome = nomeFatProp_(r[6], String(r[iN] || '').trim(), ext);
      if (!ja) { f.moveTo(pasta); n++; }
      if (f.getName() !== nome) f.setName(nome);
      if (velha && velha.getId() !== raizId && !velha.getFiles().hasNext() && !velha.getFolders().hasNext()) velha.setTrashed(true);
    } catch (e) { console.error('Fatura da proposta (linha ' + (k + 2) + '): ' + e.message); }
  }
  props.deleteProperty('FAT_PROP_CLI_PROX');
  // pastas "UC …" que sobraram vazias (fatura de proposta apagada da aba)
  try { const it = raiz.getFolders(); while (it.hasNext()) { const p = it.next(); if (/^UC \d{7,}$/.test(p.getName()) && !p.getFiles().hasNext() && !p.getFolders().hasNext()) p.setTrashed(true); } } catch (e) {}
  return { n: n, fim: true };
}
/** Para rodar no editor: organiza agora as faturas das propostas por cliente (sem esperar a atualização automática). */
function organizarFaturasDasPropostas() {
  const r = propFaturasPorCliente_(270000);
  if (r.fim) PropertiesService.getScriptProperties().setProperty('FAT_PROP_POR_CLIENTE', 'ok');
  const msg = 'Faturas das propostas: ' + r.n + ' mudada(s) para a pasta do cliente.' + (r.fim ? ' Terminou.' : ' Ainda falta: rode de novo para continuar.');
  try { SpreadsheetApp.getUi().alert(msg); } catch (e) { Logger.log(msg); }
  return msg;
}

/** Devolve só o número, a data e o plano da proposta mais recente dessa UC (nenhum dado pessoal). */
/** Proposta registrada: pelo número (quando vem do PDF) ou pela UC (a mais recente). Devolve também os dados do cliente
    que a proposta guardou, para o Termo completar o que o PDF não traz. */
function buscarPorUC(uc, numero) {
  uc = String(uc || '').replace(/\D/g, '');
  numero = String(numero || '').trim();
  if (uc.length < 5 && !numero) return { ok: true, encontrada: false };
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_PROPOSTAS);
  if (!sh || sh.getLastRow() < 2) return { ok: true, encontrada: false };
  const larg = sh.getLastColumn(), v = sh.getRange(2, 1, sh.getLastRow() - 1, larg).getValues();
  const cabP = sh.getRange(1, 1, 1, larg).getValues()[0].map(x => String(x).trim()), cP = n => cabP.indexOf(n);
  const achar = f => { for (let i = v.length - 1; i >= 0; i--) if (f(v[i])) return v[i]; return null; };
  // número + UC: a linha daquela UC na proposta (proposta com várias UCs); senão pelo número; senão a mais nova da UC
  const r = (numero && uc.length >= 5 && achar(x => String(x[1]).trim() === numero && String(x[6]).replace(/\D/g, '') === uc)) ||
    (numero && achar(x => String(x[1]).trim() === numero)) || (uc.length >= 5 && achar(x => String(x[6]).replace(/\D/g, '') === uc));
  if (!r) return { ok: true, encontrada: false };
  const t = i => i < r.length && r[i] != null ? String(r[i]).trim() : '';
  const dt = r[0] instanceof Date ? Utilities.formatDate(r[0], 'America/Sao_Paulo', 'dd/MM/yyyy') : '';
  const ucR = String(r[6]).replace(/\D/g, '');
  const qtd = ucR.length >= 5 ? v.filter(x => String(x[6]).replace(/\D/g, '') === ucR).length : 1;
  // 12/2026: proposta com várias UCs (o mesmo número em várias linhas): o termo é um por UC; buscando pelo número, o site
  // mostra as UCs para escolher; e o "termo já gerado" só vale para a mesma UC
  const ucsNum = []; v.forEach(x => { if (String(x[1]).trim() === t(1)) { const u = String(x[6]).trim(); if (u && ucsNum.indexOf(u) < 0) ucsNum.push(u); } });
  const varias = ucsNum.length > 1;
  // termo já gerado para esta UC (ou para este número de proposta)?
  let termo = null;
  try {
    const shT = SpreadsheetApp.getActive().getSheetByName(ABA_TERMOS);
    if (shT && shT.getLastRow() > 1) {
      const vt = shT.getRange(2, 1, shT.getLastRow() - 1, 6).getValues();
      for (let i = vt.length - 1; i >= 0; i--) {
        if ((ucR.length >= 5 && String(vt[i][5]).replace(/\D/g, '') === ucR) || (!varias && t(1) && String(vt[i][1]).trim() === t(1))) {
          termo = { data: vt[i][0] instanceof Date ? Utilities.formatDate(vt[i][0], 'America/Sao_Paulo', 'dd/MM/yyyy') : '', numero: String(vt[i][1] || '').trim(), consultor: String(vt[i][2] || '').trim() };
          break;
        }
      }
    }
  } catch (e) {}
  let ucsTermo = null; if (varias) try { ucsTermo = termosDoNumero_(t(1)); } catch (e) {}
  return { ok: true, encontrada: true, numero: t(1), data: dt, plano: t(14), consultor: t(2), desconto: t(15), qtd: qtd, termo: termo, ucs: varias ? ucsNum : null, ucsTermo: ucsTermo,
    fatura: propFaturaInfo_(r, cP),
    dados: { titular: t(3), cpf: t(4), cnpj: t(5), codigo_uc: t(6), distribuidora: t(7), endereco: t(8), cep: t(9), cidade: t(10), uf: t(11),
      consumo: kwhLer_(r[13]), classe_uc: t(21), bairro: t(22), email: t(23), celular: t(24), inj_te: t(28), historico: t(29),   // histórico (versão 88): a média vai no termo
      dia_leitura: cP('Dia da leitura') >= 0 ? t(cP('Dia da leitura')) : '', dia_vencimento: cP('Dia do vencimento') >= 0 ? t(cP('Dia do vencimento')) : '' } };
}

/**
 * Propostas salvas (aba Propostas), da mais nova para a mais antiga, com todas as colunas e a validade.
 * Vendedor vê só as dele (coluna Consultor = nome do usuário); os outros perfis veem todas.
 * Proposta antiga sem "Válida até" usa a data + 10 dias (marcada como estimada).
 */
function propostasListar(usuario) {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_PROPOSTAS);
  if (!sh || sh.getLastRow() < 2) return { ok: true, propostas: [], cols: [] };
  const v = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues(), cab = v[0].map(x => String(x).trim());
  const tz = 'America/Sao_Paulo', norm = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
  const soMinhas = usuario && usuario.perfil === 'vendedor', eu = norm(usuario && usuario.nome);
  const iDt = cab.indexOf('Data/hora'), iCons = cab.indexOf('Consultor'), iVal = cab.indexOf('Válida até'), iDias = cab.indexOf('Validade (dias)');
  const hoje = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  const out = [];
  for (let r = v.length - 1; r >= 1; r--) {
    const row = v[r];
    if (!String(row[1] || '').trim() && !String(row[3] || '').trim()) continue;
    if (soMinhas && norm(row[iCons]) !== eu) continue;
    const o = {};
    cab.forEach((c, j) => {
      if (!c) return; const x = row[j];
      o[c] = x instanceof Date ? Utilities.formatDate(x, tz, c === 'Data/hora' ? 'dd/MM/yyyy HH:mm' : 'dd/MM/yyyy') : (x == null ? '' : String(x).trim());
    });
    const dt = row[iDt] instanceof Date ? row[iDt] : null;
    let ate = iVal >= 0 ? row[iVal] : '', est = false;
    if (!(ate instanceof Date)) {
      const m = String(ate || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/);
      if (m) ate = new Date(+m[3], +m[2] - 1, +m[1], 12);
      else if (dt) { ate = new Date(dt.getFullYear(), dt.getMonth(), dt.getDate() + 10, 12); est = true; }
      else ate = null;
    }
    const ateIso = ate ? Utilities.formatDate(ate, tz, 'yyyy-MM-dd') : '';
    out.push({ linha: r + 1, d: o, criada: dt ? Utilities.formatDate(dt, tz, 'yyyy-MM-dd') : '', ate: ateIso, estimada: est,
      dias: iDias >= 0 ? String(row[iDias] || '') : '', vencida: !!ateIso && ateIso < hoje });
  }
  // pedido de termo e termo já feito de cada proposta
  try { const ped = {}; pedLer_().forEach(x => { ped[x.numero] = x; }); out.forEach(p => { const x = ped[p.d['Nº proposta']]; if (x) p.pedido = { id: x.id, sit: x.sit, em: x.em, resp: x.resp, por: x.por, termo: x.temAssinado ? 'assinado' : x.temTermoPdf ? 'termo' : x.temTermoGerado ? 'gerado' : '' }; }); } catch (e) {}
  // proposta com várias UCs (o mesmo número em várias linhas): o termo é um por UC
  try { const shT = SpreadsheetApp.getActive().getSheetByName(ABA_TERMOS), feitos = {}, qtd = {}, dg = x => String(x || '').replace(/\D/g, '');
    if (shT && shT.getLastRow() > 1) shT.getRange(2, 2, shT.getLastRow() - 1, 5).getValues().forEach(r => { const n = String(r[0]).replace(/^'/, '').trim(); feitos[n] = true; feitos[n + '|' + dg(r[4])] = true; });
    out.forEach(p => { const n = p.d['Nº proposta']; qtd[n] = (qtd[n] || 0) + 1; });
    out.forEach(p => { const n = p.d['Nº proposta']; if (qtd[n] > 1 ? feitos[n + '|' + dg(p.d['UC'])] : feitos[n]) p.termoFeito = true; }); } catch (e) {}
  return { ok: true, propostas: out, cols: cab.filter(Boolean), hoje: hoje, soMinhas: soMinhas };
}

/**
 * Busca clientes já registrados (termos e propostas) por nome ou UC, para preencher a visita de pós-venda.
 * Só responde a quem passou pelo login (com o login ligado) — devolve dados de contato, não CPF/CNPJ.
 */
function buscarClientes(q) {
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
  const termo = norm(q), dig = String(q || '').replace(/\D/g, '');
  if (termo.length < 3 && dig.length < 4) return { ok: true, clientes: [] };
  const ss = SpreadsheetApp.getActive(), porChave = {};
  const bate = (nome, uc) => (termo.length >= 3 && norm(nome).indexOf(termo) >= 0) || (dig.length >= 4 && String(uc).replace(/\D/g, '').indexOf(dig) >= 0);
  const data = v => v instanceof Date ? Utilities.formatDate(v, 'America/Sao_Paulo', 'dd/MM/yyyy') : '';
  const junta = (k, o) => { const a = porChave[k] || (porChave[k] = {}); Object.keys(o).forEach(c => { if (o[c] && !a[c]) a[c] = o[c]; }); };
  // 1º a planilha de controle (aba CLIENTES): é a base oficial de clientes ativos, com telefone e vendedor
  let aviso = '';
  try {
    lerClientesExternos_().forEach(c => {
      if (!bate(c.titular, c.uc) && !bate('', c.uc_antiga) && !(termo.length >= 3 && (norm(c.fantasia).indexOf(termo) >= 0 || norm(c.responsavel).indexOf(termo) >= 0))) return;
      junta(String(c.uc).replace(/\D/g, '') || norm(c.titular), c);
    });
  } catch (e) { aviso = 'não consegui ler a planilha de clientes: ' + e.message; console.error(aviso); }
  // o cadastro de clientes do próprio portal (aba Clientes)
  try {
    const shC = ss.getSheetByName(ABA_CADASTRO);
    if (shC) cadastroLinhas_(shC).forEach(r => {
      if (!String(r[0]).trim() || !(bate(r[3], r[11]) || bate('', r[CAD_X_]))) return;   // pela UC nova ou pela antiga
      junta(String(r[11]).replace(/\D/g, '') || norm(r[3]), { titular: r[3], uc: r[11], cidade: r[8], uf: r[9], distribuidora: r[12],
        consultor: r[14], celular: r[5], email: r[6], plano: r[13], origem: 'Cadastro' });
    });
  } catch (e) { console.error('Cadastro: ' + e.message); }
  // depois os termos (mais recentes no fim): têm telefone e o contrato fechado
  const st = ss.getSheetByName(ABA_TERMOS);
  if (st && st.getLastRow() > 1) {
    const v = st.getRange(2, 1, st.getLastRow() - 1, Math.max(16, st.getLastColumn())).getValues();
    for (let i = v.length - 1; i >= 0; i--) { const r = v[i];
      if (!bate(r[3], r[5])) continue;
      const cu = String(r[9] || '').split('/');
      junta(String(r[5]).replace(/\D/g, '') || norm(r[3]), { titular: r[3], uc: r[5], cidade: cu[0], uf: cu[1], distribuidora: r[6],
        consultor: r[2], celular: r[14], email: r[15], numero: String(r[1] || ''), data: data(r[0]), origem: 'Termo' }); }
  }
  const sp = ss.getSheetByName(ABA_PROPOSTAS);
  if (sp && sp.getLastRow() > 1) {
    const v = sp.getRange(2, 1, sp.getLastRow() - 1, 16).getValues();
    for (let i = v.length - 1; i >= 0; i--) { const r = v[i];
      if (!bate(r[3], r[6])) continue;
      junta(String(r[6]).replace(/\D/g, '') || norm(r[3]), { titular: r[3], uc: r[6], cidade: r[10], uf: r[11], distribuidora: r[7],
        consultor: r[2], plano: r[14], numero: String(r[1] || ''), data: data(r[0]), origem: 'Proposta' }); }
  }
  const lista = Object.keys(porChave).map(k => porChave[k]).slice(0, 8);
  if (aviso) return { ok: true, clientes: lista, aviso: aviso };
  return { ok: true, clientes: lista };
}

/* ---------- Pós-venda (app de visitas) na ficha do cliente ----------
 * As visitas ficam na planilha central "OZZ Visitas" (outro arquivo, com o próprio Apps Script que recebe os iPads).
 * O portal só LÊ a aba Visitas dela: o ID ou link vai em Config!B7. Nada é gravado lá. */
const ABA_VISITAS_EXT = 'Visitas';
function configVisitas_(cfg) {
  if (cfg && !String(cfg.getRange('A7').getValue())) {
    cfg.getRange('A7').setValue('Planilha de visitas (pós-venda)').setFontWeight('bold');
    cfg.getRange('C7').setValue('← ID ou link da planilha "OZZ Visitas" (a que recebe as visitas dos iPads). Vazio = a ficha não mostra o pós-venda');
  }
}

function lerVisitas_() {
  const cfg = SpreadsheetApp.getActive().getSheetByName(ABA_CONFIG);
  configVisitas_(cfg);
  let ref = cfg ? String(cfg.getRange('B7').getValue() || '').trim() : '';
  if (!ref) return { naoConfigurado: true, lista: [] };
  const m = ref.match(/\/d\/([a-zA-Z0-9_-]{20,})/); if (m) ref = m[1];
  const chave = 'visitas_' + ref.slice(-12), c = lerCacheGrande_(chave);
  if (c && c.em && Date.now() - c.em < 5 * 60 * 1000) return c;   // 5 minutos
  const sh = SpreadsheetApp.openById(ref).getSheetByName(ABA_VISITAS_EXT);
  if (!sh) throw new Error('a planilha de visitas não tem a aba ' + ABA_VISITAS_EXT);
  const ult = sh.getLastRow(), larg = sh.getLastColumn();
  if (ult < 2) return { em: Date.now(), lista: [] };
  const v = sh.getRange(1, 1, ult, larg).getValues(), cab = v[0].map(x => String(x || '').trim());
  const ci = n => cab.indexOf(n), cAss = ci('Assinatura');
  const links = cAss >= 0 ? sh.getRange(2, cAss + 1, ult - 1, 1).getRichTextValues().map(r => (r[0] && r[0].getLinkUrl()) || '') : [];
  const dt = x => x instanceof Date ? Utilities.formatDate(x, 'America/Sao_Paulo', 'yyyy-MM-dd HH:mm') : String(x || '');
  const CAMPOS = { data: 'Data e hora', func: 'Funcionário', cliente: 'Cliente', uc: 'UC / código', nota: 'Nota', perfil: 'Perfil',
    motivo: 'Motivo da nota', economia: 'Economia vs. prometido', melhoria: 'Sugestão de melhoria', anot: 'Anotações',
    falta10: 'Falta para nota 10', problema: 'Problema relatado', tratativa: 'Tratativa', proximo: 'Próximo passo',
    indic: 'Nº de indicações', brinde: 'Brinde', brindeSt: 'Brinde status', status: 'Status', id: 'ID' };
  const idx = {}; Object.keys(CAMPOS).forEach(k => idx[k] = ci(CAMPOS[k]));
  const lista = [];
  for (let i = 1; i < v.length; i++) {
    const r = v[i], o = {};
    Object.keys(idx).forEach(k => { const j = idx[k]; o[k] = j < 0 ? '' : (k === 'data' ? dt(r[j]) : r[j] === null ? '' : r[j]); });
    if (!o.cliente && !o.uc) continue;
    o.ucDig = String(o.uc || '').replace(/\D/g, '');
    o.assinatura = links[i - 1] || '';
    lista.push(o);
  }
  const out = { em: Date.now(), lista };
  gravarCacheGrande_(chave, out);
  return out;
}

/** Visitas do pós-venda de um cliente: pela UC (nova ou antiga, só os dígitos) ou, sem UC na visita, pelo nome. Mais recentes primeiro. */
function visitasDoCliente(ucs, nome) {
  let base;
  try { base = lerVisitas_(); } catch (e) { return { ok: false, erro: 'não consegui ler a planilha de visitas: ' + e.message }; }
  if (base.naoConfigurado) return { ok: true, naoConfigurado: true, visitas: [] };
  const norm = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
  const digs = (Array.isArray(ucs) ? ucs : [ucs]).map(u => String(u || '').replace(/\D/g, '')).filter(d => d.length >= 6);
  const nm = norm(nome);
  const visitas = base.lista.filter(o => (o.ucDig && digs.indexOf(o.ucDig) >= 0) || (nm.length >= 5 && norm(o.cliente) === nm))
    .map(o => { const x = Object.assign({}, o); delete x.ucDig; return x; })
    .sort((a, b) => String(b.data).localeCompare(String(a.data)));
  return { ok: true, visitas };
}

/**
 * Lê só as colunas necessárias da aba CLIENTES da planilha de controle (nunca CPF/CNPJ, endereço, logins ou valores).
 * Guarda 5 minutos em cache para a busca ficar rápida.
 */
function lerClientesExternos_(semCache) {
  const cfg = SpreadsheetApp.getActive().getSheetByName(ABA_CONFIG);
  let ref = PLANILHA_CLIENTES_PADRAO;
  if (cfg && String(cfg.getRange('A4').getValue() || '').trim()) ref = String(cfg.getRange('B4').getValue() || '').trim(); // linha criada: vale o que estiver lá
  if (!ref) return [];
  const m = ref.match(/\/d\/([a-zA-Z0-9_-]{20,})/); if (m) ref = m[1];
  const cache = CacheService.getScriptCache(), chave = 'cli_ext_' + ref;
  if (!semCache) { const c = lerCacheGrande_(chave); if (c) return c; }
  const sh = SpreadsheetApp.openById(ref).getSheetByName(ABA_CLIENTES_EXT);
  if (!sh) throw new Error('aba ' + ABA_CLIENTES_EXT + ' não encontrada');
  const ult = sh.getLastRow(), cols = sh.getLastColumn();
  if (ult < 2) return [];
  const v = sh.getRange(1, 1, ult, cols).getValues();
  const up = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9/ ]/g, ' ').replace(/\s+/g, ' ').trim();
  const ehCliente = t => t === 'CLIENTE' || t === 'CLIENTES' || t === 'NOME' || t === 'NOME DO CLIENTE' || t === 'RAZAO SOCIAL';
  const ehUC = t => t === 'UC' || /^(N|NO|NUMERO|COD|CODIGO)( DA| DO)? (UC|INSTALACAO)$/.test(t) || /^UC /.test(t) || /^(NOVA|ANTIGA|NOVO|ANTIGO) UC$/.test(t);
  // acha a linha do cabeçalho (a que tem CLIENTE e UC) e as colunas pelo nome, para não quebrar se mudarem de lugar
  // pode haver mais de uma linha parecida com cabeçalho: fica com a que tem mais colunas conhecidas
  const CONHECIDAS = ['RESPONSAVEL', 'CONTATO', 'FANTASIA', 'CIDADE', 'VENDEDOR', 'ENDERECO'];
  let h = -1, melhor = -1;
  for (let i = 0; i < Math.min(30, v.length); i++) {
    const r = v[i].map(up);
    if (!(r.some(ehCliente) && r.some(ehUC))) continue;
    const pontos = CONHECIDAS.filter(n => r.indexOf(n) >= 0).length;
    if (pontos > melhor) { melhor = pontos; h = i; }
  }
  if (h < 0) {
    const vistos = [];
    for (let i = 0; i < Math.min(4, v.length); i++) {
      const t = v[i].map(x => String(x || '').trim()).filter(x => x && x.length <= 25 && !/\d{3}/.test(x)).slice(0, 8);
      if (t.length) vistos.push('linha ' + (i + 1) + ': ' + t.join(' | '));
    }
    throw new Error('não achei a linha com as colunas CLIENTE e UC na aba ' + ABA_CLIENTES_EXT +
      ' (' + v.length + ' linhas × ' + cols + ' colunas). ' + (vistos.length ? 'Primeiras linhas: ' + vistos.join(' ; ') : 'As primeiras linhas estão vazias.'));
  }
  const cab = v[h].map(up);
  const col = (n, f) => { let i = cab.indexOf(n); if (i < 0 && f) i = cab.findIndex(f); return i; };
  const C = { nome: col('CLIENTE', ehCliente), resp: col('RESPONSAVEL', t => /^RESPONSAVEL|^SOCIO/.test(t)), cont: col('CONTATO', t => /^(CONTATO|TELEFONE|CELULAR|FONE|WHATSAPP)/.test(t)),
    fan: col('FANTASIA', t => /FANTASIA/.test(t)), cid: col('CIDADE', t => /^CIDADE/.test(t)),
    uc: col('NOVA UC', t => /^NOV[AO] UC$/.test(t)), ucAnt: col('ANTIGA UC', t => /^ANTIG[AO] UC$/.test(t)), ucGen: col('UC', ehUC), vend: col('VENDEDOR', t => /^(VENDEDOR|CONSULTOR)/.test(t)) };
  const out = [];
  for (let i = h + 1; i < v.length; i++) {
    const r = v[i], nome = String(r[C.nome] || '').replace(/\s+/g, ' ').trim();
    if (!nome) continue;
    const txt = i => i < 0 ? '' : (typeof r[i] === 'number' ? String(Math.round(r[i])) : String(r[i] || '').trim());
    const ucNova = txt(C.uc), ucAntiga = txt(C.ucAnt);
    const uc = ucNova || ucAntiga || txt(C.ucGen);
    const cont = C.cont >= 0 ? r[C.cont] : '';
    const cidTxt = C.cid >= 0 ? String(r[C.cid] || '').trim() : '';
    const cm = cidTxt.match(/^(.*?)\s*[-–\/]\s*([A-Za-z]{2})$/);
    out.push({
      titular: nome, responsavel: C.resp >= 0 ? String(r[C.resp] || '').trim() : '', fantasia: C.fan >= 0 ? String(r[C.fan] || '').trim() : '',
      uc: uc, uc_antiga: ucAntiga && ucAntiga !== uc ? ucAntiga : '', cidade: cm ? cm[1] : cidTxt, uf: cm ? cm[2].toUpperCase() : '',
      celular: telefone_(cont), email: (String(cont).match(/[\w.+-]+@[\w-]+\.[\w.]+/) || [''])[0],
      distribuidora: [uc, ucAntiga].some(u => /^(30|40)\d{8}$/.test(String(u).replace(/\D/g, ''))) ? 'RGE' : '', consultor: C.vend >= 0 ? String(r[C.vend] || '').trim() : '',
      origem: 'Clientes'
    });
  }
  gravarCacheGrande_(chave, out);
  return out;
}

/* =========================================================
 * FLUXO DE CAIXA — só LÊ a planilha de controle (não escreve nada nela)
 *   Entradas: abas dos meses (JANEIRO…DEZEMBRO): FATURA, na data da COBRANÇA; recebida se STATUS = PAGO
 *   Contas RGE: aba PROGRAMAÇÃO (clientes e usinas), pelo vencimento; paga se SITUAÇÃO = PAGO
 *   Repasses: aba PGTO INVEST. (valor do investidor, mês do REF PGTO); pago se PGTO = PAGO.
 *     Mês em que ela ainda está vazia (12/2026): o A PAGAR dos relatórios dos investidores feitos no portal (Concluído = a pagar; Pago = pago);
 *     investidor sem relatório feito continua estimado. Quando a PGTO INVEST. do mês for preenchida, vale só ela.
 *   Custos fixos: CUSTO OPERAÇÃO (CUSTO MÉDIO MENSAL)
 *   Contas das usinas que o próprio investidor paga ("Ele paga" etc. na FATURAS GERADOR) ficam de fora.
 *
 *   Regras da tela (o portal não mostra estes avisos; ficam registrados aqui):
 *   - "Estimado": nos meses em que a PROGRAMAÇÃO (contas) ou a PGTO INVEST. (repasses) e os relatórios não têm dados,
 *     o valor vem da aba do mês: repasse = coluna INVESTIDOR e conta da RGE = fatura − lucro − investidor
 *     (resultado negativo é ignorado). "sem dados" = nem fonte oficial nem estimativa.
 *   - Contas de usina pagas pelo próprio investidor não entram nas saídas.
 *   - Custos fixos: média mensal da CUSTO OPERAÇÃO (CUSTO MÉDIO MENSAL), lançada em todo mês (estimativa).
 *   - Repasses e custos fixos não têm dia definido: entram no último dia do mês.
 *   - Entradas são por data de caixa: dia da COBRANÇA; sem data válida, dia 15 do mês da aba.
 *   - Repasse sem REF PGTO fica no mês da maioria das linhas do mesmo bloco da PGTO INVEST.
 *   - Num mês em que a fonte oficial já tem algum dado, ele não é estimado (pode ficar incompleto).
 * ========================================================= */
const CACHE_FLUXO_ = 'fluxo_v2';
const MESES_ = ['JANEIRO', 'FEVEREIRO', 'MARCO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'];

/** Contas da RGE que mudaram de situação: o Fluxo de caixa guardado já mostra, sem ler a planilha toda de novo. l = [{ ucs: [], venc: 'AAAA-MM-DD', nome, sit }]. */
function fluxoSituacao_(l) {
  try {
    const f = l.length ? lerCacheGrande_(CACHE_FLUXO_) : null; if (!f || !f.contas) return;
    let n = 0;
    l.forEach(m => {
      const ucs = m.ucs.map(ligDig_).filter(u => u.length >= 7);
      f.contas.filter(x => x.d === m.venc && (ucs.indexOf(ligDig_(x.uc)) >= 0 || (!ligDig_(x.uc) && m.nome && normAba_(x.n) === normAba_(m.nome)))).forEach(x => { x.s = m.sit; x.ok = m.sit === 'PAGO'; n++; });
    });
    if (n) { delete f.doCache; gravarCacheGrande_(CACHE_FLUXO_, f); }
  } catch (e) { console.error('Fluxo de caixa guardado: ' + e.message); }
}
function fluxoComCache_(forcar) {
  if (!forcar) { const c = lerCacheGrande_(CACHE_FLUXO_); if (c) { c.doCache = true; return fluxoPortal_(c); } }
  const r = lerFluxo();
  if (r.ok) gravarCacheGrande_(CACHE_FLUXO_, r);
  return r.ok ? fluxoPortal_(r) : r;
}
/** O Fluxo lê as abas dos meses; o que o portal já sabe entra por cima, com a mesma regra das Cobranças: o valor e o vencimento marcados aqui,
 *  o cliente que pagou (Asaas, GDASH ou à mão) antes de alguém mudar o STATUS na planilha, e a cobrança já feita que a aba do mês ainda não tem. */
function fluxoPortal_(r) {
  try {
    const de = andDaLinha_(), and = de.and, tem = {}, cent = v => Math.round(v * 100) / 100;
    r.entradas.forEach(e => {
      const x = de([e.uc, e.ucA], e.n, e.comp), a = x.a; e.k = x.k; tem[x.k + '|' + e.comp] = true;
      if (!a) return;
      if (a.paga && !e.ok) { e.ok = true; e.s = 'PAGO'; e.portal = a.paga; }
      if (a.venc) { e.d = a.venc; e.est = false; }
      if (a.rgePaga) e.rgeOk = true;
      if (a.valor > 0 && Math.abs(a.valor - e.v) > 0.009) { if (e.lucro != null) e.lucro = cent(e.lucro + a.valor - e.v); e.v = a.valor; }   // a conta da RGE e a parte do investidor não mudam
    });
    const rl = relFluxo_(); r.rels = rl.rels;
    const pc = {}; cobPortalLer_().forEach(p => { pc[p.ch] = p; });
    let cad = null; const doCad = us => { if (!cad) try { cad = cadastroPorUc_(); } catch (e) { cad = {}; } return us.map(u => cad[ligDig_(u)]).filter(Boolean)[0] || {}; };   // nome, vendedor e usina: a mesma regra das Cobranças
    Object.keys(and).concat(Object.keys(pc).filter(ch => !and[ch] && pc[ch].planoDe === 'GDASH')).forEach(ch => {   // GDASH: o boleto já foi para o cliente
      const a = and[ch] || {}, p = pc[ch] || {}, i = ch.lastIndexOf('|'), k = ch.slice(0, i), c = ch.slice(i + 1), feita = a.emitida || a.enviada || a.paga;
      if (tem[ch] || !(feita || p.planoDe === 'GDASH') || (r.mesesAbas || []).indexOf(c) < 0) return;
      const v = a.valor > 0 ? a.valor : p.aj != null ? p.aj : p.calc != null ? p.calc : (p.gdv || []).reduce((t, x) => t + x, 0), o = de.cli[k] || {}, venc = a.venc || p.venc || '';
      if (!(v > 0)) return; const q = doCad([k, o['UC'], o['UC antiga']]);
      r.entradas.push({ d: venc || c + '-15', est: !venc, comp: c, v: cent(v), n: String(o['Cliente'] || q.nome || p.n || k.replace(/^N:/, '')), s: a.paga ? 'PAGO' : 'AGUARDANDO', ok: !!a.paga, vend: String(q.vendedor || o['Vendedor'] || ''),
        inv: p.inv == null ? null : p.inv, lucro: null, rgeOk: !!a.rgePaga, invNome: String(q.usina || o['Investidor'] || ''), uc: String(o['UC'] || q.uc || p.uc || ''), ucA: String(o['UC antiga'] || q.ucAntiga || ''), k: k, portal: a.paga || (feita ? 'cobranca' : 'gdash') });
    });
    r.entradas.forEach(e => { const l = [e.uc, e.ucA].reduce((a, u) => a.concat(rl.em[ligDig_(u) + '|' + e.comp] || []), []).filter((i, k, a) => a.indexOf(i) === k); if (l.length) e.rels = l; });   // os relatórios que têm esta linha
  } catch (e) { console.error('Fluxo de caixa × portal: ' + e.message); }
  return r;
}

/** Os relatórios dos investidores já feitos (Concluído ou Pago): rels = [{ mes, chave, emp, ok: pago, v: A PAGAR, nomes: [como está nas abas] }];
 *  em['UC|AAAA-MM da aba'] = [os relatórios (índice em rels) que têm aquela linha, paga ou pendente]. */
function relFluxo_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_REL_INV), out = { rels: [], em: {} };
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues().forEach(r => {   // sem a coluna do relatório inteiro (JSON), que é grande
    const mes = relMesTxt_(r[0]), chave = String(r[1]).trim(), sit = String(r[3]).trim(); if (!mes || !chave || (sit !== 'pronto' && sit !== 'pago')) return;
    let res = {}; try { res = JSON.parse(String(r[5] || '{}')) || {}; } catch (e) {}
    const i = out.rels.push({ mes: mes, chave: chave, emp: String(r[2] || ''), ok: sit === 'pago', v: Math.round((Number(r[4]) || 0) * 100) / 100, nomes: res.n || [] }) - 1;
    [].concat(res.p || [], res.i || [], res.t || [], res.o || [], Object.keys(res.md || {})).forEach(k => {
      const m = /^(\d{7,})\|a(\d{4}-\d{2})$/.exec(k), c = m && m[1] + '|' + m[2]; if (c && (out.em[c] = out.em[c] || []).indexOf(i) < 0) out.em[c].push(i);
    });
  });
  return out;
}

/** A FATURAS GERADOR ganhou o ano no nome ("FATURAS GERADOR 2026"): abas['FATURAS GERADOR'] passa a ser a mais nova. A "Copia" não entra. */
function abaFatGerador_(abas) {
  const k = Object.keys(abas).filter(n => /^FATURAS GERADOR \d{4}$/.test(n)).sort().pop();
  if (k && !abas['FATURAS GERADOR']) abas['FATURAS GERADOR'] = abas[k];
}

function lerFluxo() {
  const id = idPlanilhaControle_();
  if (!id) return { ok: false, erro: 'a planilha de controle não está configurada (Config!B4)' };
  let ss;
  try { ss = SpreadsheetApp.openById(id); } catch (e) { return { ok: false, erro: 'não consegui abrir a planilha de controle: ' + e.message }; }
  const tz = ss.getSpreadsheetTimeZone(), agora = new Date();
  const N = x => String(x == null ? '' : x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const dig = x => String(x == null ? '' : x).replace(/\.0+$/, '').replace(/\D/g, '');
  const iso = d => Utilities.formatDate(d, tz, 'yyyy-MM-dd');
  const num = x => typeof x === 'number' && isFinite(x) ? Math.round(x * 100) / 100 : null;
  const avisos = [];
  const abas = {}; ss.getSheets().forEach(a => { abas[N(a.getName())] = a; }); abaFatGerador_(abas);
  const anoPara = mes => { const cm = agora.getMonth(), cy = agora.getFullYear(); return mes > cm + 1 ? cy - 1 : cy; };

  // --- usinas cujo investidor paga a própria conta (só leitura da FATURAS GERADOR)
  const ucsUsina = new Set(), ucsInvPaga = new Set();
  const fg = abas['FATURAS GERADOR'];
  if (fg) {
    const v = fg.getDataRange().getValues();
    const h = v.slice(0, 10).findIndex(r => r.map(N).indexOf('NOVA UC') >= 0);
    if (h >= 0) {
      const cab = v[h].map(N), cN = cab.indexOf('NOVA UC'), cU = cab.indexOf('UC');
      for (let i = h + 1; i < v.length; i++) {
        const ucs = [cN, cU].filter(c => c >= 0).map(c => dig(v[i][c])).filter(d => d.length >= 7);
        if (!ucs.length) continue;
        ucs.forEach(d => ucsUsina.add(d));
        const invPaga = v[i].some(x => typeof x === 'string' && (/\bPAGA\b/.test(N(x)) || /PAGO PELO INVEST/.test(N(x))));
        if (invPaga) ucsInvPaga.add(ucs[0]), ucs.forEach(d => ucsInvPaga.add(d));
      }
    }
  } else avisos.push('aba FATURAS GERADOR não encontrada');
  const bateUC = (set, ...us) => us.map(dig).some(d => d.length >= 7 && (set.has(d) || set.has(d.slice(0, -2)) || [...set].some(k => k.length === d.length + 2 && k.indexOf(d) === 0)));

  // --- entradas: abas dos meses
  const entradas = [], meses = [], compsLidos = {};
  abasDosMeses_(ss).forEach(({ sh, mi, anoAba }) => {   // "DEZEMBRO.26" também (o ano do nome vale mais que o das datas)
    const v = sh.getDataRange().getValues();
    const h = v.slice(0, 6).findIndex(r => r.map(N).indexOf('CLIENTE') >= 0);
    if (h < 0) { avisos.push('aba ' + sh.getName() + ': sem cabeçalho CLIENTE'); return; }
    const cab = v[h].map(N), c = n => cab.indexOf(n);
    const C = { cli: c('CLIENTE'), fat: c('FATURA'), cob: c('COBRANCA') >= 0 ? c('COBRANCA') : cab.findIndex(x => /^COBRANCA\b/.test(x)), st: c('STATUS'), uc: c('NOVA UC'), ucA: c('UC'), vend: c('VENDEDOR'),
      lucro: c('LUCRO'), rge: colRgeAba_(cab) };
    // valor do investidor: a coluna INVESTIDOR que vem depois de INJETADO (a primeira INVESTIDOR é o nome)
    const invs = cab.map((x, k) => x === 'INVESTIDOR' ? k : -1).filter(k => k >= 0), inj = c('INJETADO');
    C.inv = inj >= 0 ? (invs.find(k => k > inj) !== undefined ? invs.find(k => k > inj) : -1) : (invs.length > 1 ? invs[1] : -1);
    if (C.fat < 0) { avisos.push('aba ' + sh.getName() + ': sem coluna FATURA'); return; }
    // ano da aba: pelas datas de cobrança (a aba DEZEMBRO pode ser do ano passado)
    const votos = {};
    for (let i = h + 1; i < v.length; i++) { const d = C.cob >= 0 ? v[i][C.cob] : null;
      if (d instanceof Date) { const y = d.getFullYear() + (d.getMonth() - mi > 6 ? 1 : d.getMonth() - mi < -6 ? -1 : 0); votos[y] = (votos[y] || 0) + 1; } }
    const anos = Object.keys(votos).sort((a, b) => votos[b] - votos[a]);
    const ano = anoAba || (anos.length ? Number(anos[0]) : anoPara(mi));
    const ini = new Date(ano, mi, 1, 12), fim = new Date(ano, mi + 1, 0, 12);
    const comp = ano + '-' + String(mi + 1).padStart(2, '0');
    if (compsLidos[comp]) { avisos.push('as abas ' + compsLidos[comp] + ' e ' + sh.getName() + ' parecem ser do mesmo mês: usei a ' + compsLidos[comp]); return; }
    compsLidos[comp] = sh.getName();
    meses.push(comp);
    for (let i = h + 1; i < v.length; i++) {
      const r = v[i], valor = num(r[C.fat]), cli = String(r[C.cli] || '').trim();
      if (!cli || !valor || valor <= 0 || /^(SUB ?)?TOTA/.test(N(cli))) continue;   // linha de total da aba
      let d = C.cob >= 0 ? r[C.cob] : null, estimada = false;
      if (!(d instanceof Date) || d < new Date(ini.getTime() - 20 * 864e5) || d > new Date(fim.getTime() + 45 * 864e5)) { d = new Date(ano, mi, 15, 12); estimada = true; }
      const st = N(C.st >= 0 ? r[C.st] : '');
      const inv = C.inv >= 0 ? num(r[C.inv]) : null, lucro = C.lucro >= 0 ? num(r[C.lucro]) : null;
      entradas.push({ d: iso(d), est: estimada, comp: comp, v: valor, n: cli, s: st || '', ok: st === 'PAGO', vend: C.vend >= 0 ? String(r[C.vend] || '').trim() : '',
        inv: inv, lucro: lucro, rgeOk: C.rge >= 0 && N(r[C.rge]) === 'PAGO', invNome: C.inv >= 0 && invs[0] >= 0 ? limparNome(r[invs[0]]) : '',
        uc: C.uc >= 0 && dig(r[C.uc]).length >= 7 ? dig(r[C.uc]) : '', ucA: C.ucA >= 0 && dig(r[C.ucA]).length >= 7 ? dig(r[C.ucA]) : '' });
    }
  });

  // --- contas RGE: PROGRAMAÇÃO
  const prog = lerProgramacao(ss), contas = [];
  let TIPOS = {}; try { TIPOS = tiposUc_(); } catch (e) {}   // a mesma regra das etiquetas USINA do site (lida uma vez só)
  if (!prog.ok) avisos.push(prog.erro);
  else prog.contas.forEach(c => {
    if (!c.venc || c.valor == null) return;
    const usinaPortal = [c.uc, c.ucAntiga].some(u => { const t = TIPOS[dig(u)]; return !!(t && t[0] === 'usina'); });
    const invPaga = N(c.situacao) === 'PAGO PELO INVESTIDOR' || bateUC(ucsInvPaga, c.uc, c.ucAntiga);
    contas.push({ d: c.venc, v: c.valor, n: c.nome, s: c.situacao, ok: N(c.situacao) === 'PAGO', usina: usinaPortal || bateUC(ucsUsina, c.uc, c.ucAntiga),
      fora: invPaga, uc: c.uc || c.ucAntiga, us: c.usinaNome || '' });
  });

  // --- repasses: PGTO INVEST. (vários blocos, um por mês de pagamento)
  const repasses = [];
  const pg = abas['PGTO INVEST'];
  if (pg) {
    const v = pg.getDataRange().getValues();
    // cada bloco começa num cabeçalho e termina na linha TOTAL; linha sem REF PGTO fica no mês do bloco
    let C = null, bloco = [];
    const fechaBloco = () => {
      const votos = {}; bloco.forEach(b => { if (b.mi >= 0) votos[b.mi] = (votos[b.mi] || 0) + 1; });
      const dom = Object.keys(votos).sort((a, b) => votos[b] - votos[a])[0];
      bloco.forEach(b => {
        const mi = b.mi >= 0 ? b.mi : (dom !== undefined ? Number(dom) : -1);
        if (mi < 0) return;
        const ano = anoPara(mi);
        repasses.push({ d: iso(new Date(ano, mi + 1, 0, 12)), semDia: true, comp: ano + '-' + String(mi + 1).padStart(2, '0'),
          v: b.v, n: b.n, cli: b.cli, s: b.s, ok: b.s === 'PAGO', semRef: b.mi < 0 });
      });
      bloco = [];
    };
    for (let i = 0; i < v.length; i++) {
      const r = v[i], nr = r.map(N);
      if (nr.indexOf('REF PGTO') >= 0 && nr.indexOf('CLIENTE') >= 0) {   // cabeçalho de um bloco
        fechaBloco();
        const invs = nr.map((x, k) => x === 'INVESTIDOR' ? k : -1).filter(k => k >= 0), inj = nr.indexOf('INJETADO');
        C = { nome: invs[0], valor: invs.find(k => k > inj) !== undefined ? invs.find(k => k > inj) : invs[1], pg: nr.indexOf('PGTO'), ref: nr.indexOf('REF PGTO'), cli: nr.indexOf('CLIENTE') };
        continue;
      }
      if (!C) continue;
      if (N(r[C.cli]) === 'TOTAL') { fechaBloco(); C = null; continue; }   // fim do bloco (o resumo embaixo não entra)
      const valor = num(r[C.valor]), nome = String(r[C.nome] || '').trim();
      if (!valor || valor <= 0 || !nome) continue;
      bloco.push({ v: valor, mi: MESES_.indexOf(N(r[C.ref])), n: limparNome(nome) || nome, cli: String(r[C.cli] || '').trim(), s: N(r[C.pg]) });
    }
    fechaBloco();
  } else avisos.push('aba PGTO INVEST. não encontrada');

  // --- custos fixos
  let custo = null;
  const co = abas['CUSTO OPERACAO'];
  if (co) {
    const v = co.getDataRange().getValues();
    for (let i = 0; i < v.length && custo === null; i++) {
      const k = v[i].findIndex(x => /^CUSTO MEDIO MENSAL/.test(N(x)));
      if (k >= 0) { const n = v[i].slice(k + 1).find(x => typeof x === 'number'); if (n) custo = num(n); }
    }
  }

  return { ok: true, hoje: Utilities.formatDate(agora, 'America/Sao_Paulo', 'yyyy-MM-dd'), lidoEm: Utilities.formatDate(agora, 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'),
    entradas: entradas, contas: contas, repasses: repasses, custoMensal: custo, mesesAbas: meses, avisos: avisos };
}

/** Coluna do "PAGO" da conta da RGE numa aba de mês (cabeçalho já normalizado: sem acento e pontuação).
 *  Até NOVEMBRO ela se chama "RGE"; na DEZEMBRO.26 virou "FATURA MÍNIMA (RGE)". Nunca é a VENCIMENTO RGE. */
function colRgeAba_(cab) {
  const i = cab.indexOf('RGE');
  return i >= 0 ? i : cab.findIndex(x => / RGE$/.test(x) && !/VENC/.test(x));
}

/* =========================================================
 * COBRANÇAS — só LÊ a planilha de controle (não escreve nada nela)
 *   Junta numa lista só as cobranças de todas as abas dos meses (JANEIRO…DEZEMBRO): uma linha por
 *   UC e aba, com FATURA, COBRANÇA, VENCIMENTO RGE, STATUS, REF*, RGE, CONF, PGTO e OBSERVAÇÕES.
 *   Cada aba é lida até a linha TOTAL (o resumo que vem embaixo não entra).
 *   Da CLIENTES vêm o investidor, o vendedor, o contato, o STATUS do cliente e a data do ANEXO G
 *   (quando o cliente entrou no rateio). Da PROGRAMAÇÃO vem a última conta da RGE de cada UC,
 *   para saber se a RGE já emitiu a conta que falta cobrar.
 *   Não devolve CPF/CNPJ.
 * ========================================================= */
/* As cobranças ficam guardadas em duas abas DESTA planilha (a do portal), criadas sozinhas:
 *   "Cobranças"          uma linha por UC e aba de mês, copiada da planilha de controle (é reescrita a cada atualização)
 *   "Cobranças Clientes" uma linha por UC: dados do cliente + colunas do portal que NUNCA são apagadas na atualização
 *                        ("Entrada no rateio (ajuste manual)" e "Anotação")
 * Ler as abas dos meses da planilha de controle leva 1–2 min (passa do tempo que o site espera e dá "sem conexão").
 * Por isso a cópia roda em segundo plano: o acionador de 10 em 10 min (atualizarCacheProgramacao) e, quando alguém clica em
 * Atualizar, um acionador de uma vez (cobrancasPreparar). O site lê as abas daqui, que é rápido, e vai perguntando enquanto copia.
 * Cliente novo (nunca teve fatura) com entrada no rateio há até PRAZO_1A_FATURA_DIAS dias fica "Aguardando 1ª fatura",
 * fora das pendências. */
const PRAZO_1A_FATURA_DIAS = 90;
const ABA_COB = 'Cobranças';
const ABA_COB_CLI = 'Cobranças Clientes';
const COLS_COB = ['Chave', 'Mês', 'Aba', 'Linha', 'Mês ref. RGE', 'UC (chave)', 'Cliente', 'UC', 'Investidor', 'Vendedor', 'Fatura (R$)', 'Cobrança',
  'Vencimento RGE', 'STATUS (planilha)', 'Situação', 'Conta RGE', 'CONF', 'PGTO', 'REF PGTO', 'Observações', 'Lucro (planilha)', 'Investidor R$ (planilha)',
  'Saldo kWh (planilha)', 'Rateio na RGE (planilha)', 'Injetado kWh (planilha)'];   // as 3 últimas: 12/2026, para o Rateio
const COLS_COB_CLI = ['UC (chave)', 'Cliente', 'UC', 'UC antiga', 'Investidor', 'Vendedor', 'Responsável', 'Telefone', 'Cidade', 'Status na CLIENTES',
  'Anexo G (planilha de controle)', 'Entrada no rateio (ajuste manual)', 'Anotação', 'Última conta RGE: ref.', 'Última conta RGE: vencimento',
  'Última conta RGE: valor', 'Última conta RGE: situação', 'Fora das abas', 'Não está na CLIENTES', 'Anotado por', 'Anotado em', 'Última conta RGE: link',
  'Desconto % (ASSINATURA)', 'Desconto sobre (ASSINATURA)', 'R$/kWh investidor (ASSINATURA)', 'Plano: mês do bloco da ASSINATURA',
  'Desconto % (ajuste manual)', 'Desconto sobre (ajuste manual)', 'R$/kWh investidor (ajuste manual)'];
const ABA_COB_AND = 'Cobranças Andamento';   // o que o portal marcou em cada cobrança (emitida, enviada, paga): nunca é apagada pela cópia
const COLS_COB_AND = ['Chave', 'UC (chave)', 'Mês', 'Cliente', 'Emitida em', 'Emitida por', 'Valor cobrado (R$)', 'Enviada em', 'Enviada por',
  'Vencimento', 'Paga em', 'Paga por', 'Atualizado em',
  // Controle do mês (versão 50): o que a equipe marcava nas colunas RGE, PGTO, CONF e OBSERVAÇÕES da aba do mês
  'RGE paga em', 'RGE paga por', 'PGTO', 'Conferido em', 'Conferido por', 'Observação do mês',
  'PGTO (de onde veio)'];   // 12/2026: o relatório do investidor marcado como Pago preenche o PGTO (relPgto_)
const ABA_COB_US = 'Cobranças Usinas';   // UCs geradoras da planilha de controle (INVESTIDORES, FATURAS GERADOR, GERADORES - CONSÓRCIO)
const COLS_COB_US = ['UC', 'UC antiga', 'Usina / investidor', 'Origem'];
/* Cobrança criada pelo portal (versão 45): cada fatura da RGE lida de um cliente vira a cobrança do mês (o mesmo padrão
   que a planilha de controle usa para aquele cliente: aba do mês da referência ou do seguinte),
   com o cálculo da ASSINATURA (desconto do plano) e vencimento N dias antes do vencimento da conta da RGE (Config!B8, padrão 2).
   Os ajustes à mão ficam nas colunas "Valor ajustado", "Motivo do ajuste" e "Ajustado por" (o recálculo não apaga). */
const ABA_COB_PORTAL = 'Cobranças Portal';
const COLS_COB_PORTAL = ['Chave', 'UC (chave)', 'Mês', 'Mês ref. RGE', 'Cliente', 'UC da fatura', 'Vencimento RGE', 'Conta RGE (R$)', 'Sem a OZZ (R$)',
  'Desconto %', 'Desconto sobre', 'Desconto (R$)', 'Cobrança calculada (R$)', 'Injetada (kWh)', 'R$/kWh investidor', 'Investidor (R$)', 'Lucro (R$)',
  'Vencimento da cobrança', 'Valor ajustado (R$)', 'Motivo do ajuste', 'Ajustado por', 'Situação', 'Aviso', 'Plano de', 'Calculada em',
  'Valores GDASH (R$)'];   // versão 88: cobrança criada pelo GDASH (cada cobrança do GDASH daquele mês, separadas por +)
const COB_PARCELA_ = /Art\.?\s*32[13]/i;   // parcelamento da distribuidora: vai para o cliente só quando o cadastro diz 'Parcelamento RGE pago por: cliente'
const COB_NAO_REPASSA_ = /Art\.?\s*32[13]|Ajuste Saldo|R\$|^\d{2}\/\d{2}\/\d{2,4}\b/i;   // parcelamento da distribuidora, ajuste de saldo e avisos de débito lidos por engano ("10/11/26 R$ 571,39") não vão para o cliente
const SIT_COB_ = { pago: 'Pago', atrasado: 'Atrasado', vencida: 'Vencida', aguardando: 'Aguardando', enviar: 'Disponível upload da fatura', nao_emitiu: 'Não emitida',
  sem_fatura: 'Sem fatura', sem_status: 'Sem status', outro: 'Outro', aguarda_1a: 'Aguardando 1ª fatura' };

/**
 * Tipo de cada UC, numa regra só para o site inteiro (só lê abas da planilha do portal):
 *   usina       = está no Rateio Usinas ou na lista de usinas da planilha de controle (aba Cobranças Usinas)
 *   beneficiaria = está no cadastro do portal, na aba Cobranças Clientes ou no Rateio Beneficiárias (com a usina de onde recebe)
 * Usina vale mais que beneficiária. Devolve { dígitos da UC: [tipo, nome, usina, ID do cadastro ('' = não está no cadastro)] }. Fica 5 min no cache.
 */
function tiposUc_() {
  const cache = CacheService.getScriptCache();
  try { const c = cache.get('tipos_uc_v2'); if (c) return JSON.parse(c); } catch (e) {}
  const ss = SpreadsheetApp.getActive(), m = {}, dig = v => String(v == null ? '' : v).replace(/\.0+$/, '').replace(/\D/g, '');
  const t = x => String(x == null ? '' : x).trim();
  const usina = (ucs, nome) => ucs.map(dig).filter(u => u.length >= 7).forEach(u => { m[u] = ['usina', t(nome), '', '']; });
  const benef = (ucs, nome, us) => ucs.map(dig).filter(u => u.length >= 7).forEach(u => { if (!m[u]) m[u] = ['beneficiaria', t(nome), t(us), '']; else if (m[u][0] === 'beneficiaria' && !m[u][2] && us) m[u][2] = t(us); });
  lerAbaCob_(ss.getSheetByName(ABA_COB_US)).forEach(o => usina([o['UC'], o['UC antiga']], o['Usina / investidor']));
  try { ratLer_('usinas').forEach(u => usina([u.ug], u.nome)); } catch (e) {}
  try { const cad = cadastroPorUc_(); Object.keys(cad).forEach(u => { benef([u], cad[u].nome, cad[u].usina); m[u][3] = cad[u].id; }); } catch (e) {}
  lerAbaCob_(ss.getSheetByName(ABA_COB_CLI)).forEach(o => benef([o['UC (chave)'], o['UC'], o['UC antiga']], o['Cliente'], o['Investidor']));
  try { ratLer_('benef').forEach(b => benef([b.uc], b.titular || b.favorecido, b.nomeUg)); } catch (e) {}
  try { cache.put('tipos_uc_v2', JSON.stringify(m), 300); } catch (e) {}
  return m;
}
const tipoUc_ = uc => { const d = String(uc == null ? '' : uc).replace(/\.0+$/, '').replace(/\D/g, ''); return d.length >= 7 ? (tiposUc_()[d] || null) : null; };

/** STATUS da aba do mês → código. */
function cobStatus_(st, fat) {
  const s = String(st == null ? '' : st).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (/^PAGO/.test(s)) return 'pago';
  if (/ATRAS|INADIMP/.test(s)) return 'atrasado';
  if (/UPLOAD/.test(s)) return 'nao_emitiu';   // AGUARDANDO UPLOAD (versão 90): a RGE emitiu, a cobrança ainda não
  if (/^AGUARD/.test(s)) return 'aguardando';
  if (/ENVIAR/.test(s)) return 'enviar';
  if (/NAO EMIT|N EMIT/.test(s)) return 'nao_emitiu';
  if (!s) return fat > 0 ? 'sem_status' : 'sem_fatura';
  return 'outro';
}

/** Situação de cada linha de um cliente (as linhas dele, a data de entrada no rateio e hoje, tudo em AAAA-MM-DD). */
function cobSituacoes_(linhas, entrada, hoje) {
  const faturado = linhas.some(x => x.v > 0 && x.s !== 'nao_emitiu' && x.s !== 'sem_fatura');
  const dias = entrada ? Math.round((Date.parse(hoje + 'T12:00:00') - Date.parse(entrada + 'T12:00:00')) / 864e5) : null;
  const novoNoPrazo = !faturado && dias != null && dias >= 0 && dias <= PRAZO_1A_FATURA_DIAS;
  return linhas.map(x => {
    const a = x.and || {}, cob = a.venc || x.cob;
    let e = x.s;
    if (e === 'aguardando' && cob && cob < hoje) e = 'vencida';
    if ((e === 'nao_emitiu' || e === 'sem_fatura') && novoNoPrazo) e = 'aguarda_1a';
    // o que foi marcado no portal (emitida → enviada → paga) vale quando está mais adiantado que a planilha de controle
    if (a.paga) return 'pago';
    if (e === 'pago') return e;
    if (a.enviada) return e === 'atrasado' ? e : (cob && cob < hoje ? 'vencida' : 'aguardando');
    if (a.emitida && ['nao_emitiu', 'sem_fatura', 'aguarda_1a', 'sem_status', 'outro'].indexOf(e) >= 0) return 'enviar';
    return e;
  });
}

/** Andamento marcado no portal, por "UC|mês" (AAAA-MM-DD nas datas). */
function lerAndamento_() {
  const tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : '';
  const t = x => String(x == null ? '' : x).trim(), m = {};
  lerAbaCob_(SpreadsheetApp.getActive().getSheetByName(ABA_COB_AND)).forEach(o => {
    const ch = t(o['Chave']); if (!ch) return;
    m[ch] = { emitida: iso(o['Emitida em']), emitidaPor: t(o['Emitida por']), valor: typeof o['Valor cobrado (R$)'] === 'number' ? o['Valor cobrado (R$)'] : null,
      enviada: iso(o['Enviada em']), enviadaPor: t(o['Enviada por']), venc: iso(o['Vencimento']), paga: iso(o['Paga em']), pagaPor: t(o['Paga por']), _linha: o._linha,
      rgePaga: iso(o['RGE paga em']), rgePor: t(o['RGE paga por']), pgto: t(o['PGTO']), conf: iso(o['Conferido em']), confPor: t(o['Conferido por']), obs: t(o['Observação do mês']) };
    const a = m[ch];
    if (t(o['PGTO (de onde veio)'])) {   // algum relatório pago marcou: pgtoRel = o que está valendo; pgtoMao = o que foi marcado à mão
      const l = pgtoMarcas_(o), u = l[l.length - 1] || {}, mao = l.filter(x => !x.mes)[0];
      if (u.mes) a.pgtoRel = { mes: u.mes, chave: u.chave };
      a.pgtoMao = mao ? mao.v : '';
    }
    if (!a.emitida && !a.enviada && !a.paga && !a.rgePaga && !a.pgto && !a.conf && !a.obs) delete m[ch];
  });
  return m;
}

/**
 * As abas dos meses da planilha de controle × o que já foi marcado aqui no portal (cliente pagou, PGTO…), para as telas que leem direto as abas.
 * Devolve f(UCs da linha, nome do cliente, 'AAAA-MM' da aba) → { k, a } (a = linha do andamento, ou null). A chave é a mesma das Cobranças.
 * f.and = o andamento todo; f.cli = os clientes das Cobranças, pela chave.
 */
function andDaLinha_() {
  const and = lerAndamento_(), chave = {}, cli = {};
  lerAbaCob_(SpreadsheetApp.getActive().getSheetByName(ABA_COB_CLI)).forEach(o => {
    const k = String(o['UC (chave)'] == null ? '' : o['UC (chave)']).trim(); cli[k] = o;
    [k, o['UC'], o['UC antiga']].map(ligDig_).forEach(u => { if (u.length >= 7 && !chave[u]) chave[u] = k; });
  });
  return Object.assign((ucs, nome, comp) => {
    const u = ucs.map(ligDig_).filter(x => x.length >= 7), k = u.length ? u.map(x => chave[x]).filter(Boolean)[0] || u[0] : 'N:' + normAba_(nome);
    return { k: k, a: and[k + '|' + comp] || null };
  }, { and: and, cli: cli });
}

/** Recalcula a coluna Situação das linhas de um cliente na aba Cobranças (depois de mudar a entrada no rateio ou o andamento). */
function cobRecalc_(k, entrada) {
  const ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone(), shL = ss.getSheetByName(ABA_COB);
  if (!shL) return;
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : '';
  const o = lerAbaCob_(ss.getSheetByName(ABA_COB_CLI)).find(x => String(x['UC (chave)']) === k) || {}, cadL = cadLidas_(), dn = donosCob_(cadL, [[k, o['UC'], o['UC antiga']]])[k];
  if (entrada === undefined) {
    const cad = cadastroPorUc_(cadL), d = v => String(v == null ? '' : v).replace(/\.0+$/, '').replace(/\D/g, '');
    const cd = cad[k] || cad[d(o['UC'])] || cad[d(o['UC antiga'])];
    entrada = (cd && cd.entrada) || iso(o['Entrada no rateio (ajuste manual)']) || iso(o['Anexo G (planilha de controle)']);
  }
  const and = lerAndamento_(), hoje = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  const cabL = shL.getRange(1, 1, 1, shL.getLastColumn()).getValues()[0].map(x => String(x).trim()), cSit = cabL.indexOf('Situação') + 1;
  if (cSit < 1) return;
  const minhas = lerAbaCob_(shL).filter(x => String(x['UC (chave)']) === k).map(x => {
    const v = typeof x['Fatura (R$)'] === 'number' ? x['Fatura (R$)'] : null;
    return { _linha: x._linha, v: v, s: x['Aba'] === '(fora das abas)' ? 'sem_fatura' : cobStatus_(x['STATUS (planilha)'], v), cob: iso(x['Cobrança']),
      and: and[k + '|' + mesTxt_(x['Mês'])], n: String(x['Cliente'] || ''), c: x['Aba'] === '(fora das abas)' ? '' : mesTxt_(x['Mês']) };
  });
  porDono_(dn, minhas, x => [x.n, x.c]).forEach(g => {
    const sit = cobSituacoes_(g.l, g.dono ? g.dono.entrada : entrada, hoje);
    g.l.forEach((x, i) => shL.getRange(x._linha, cSit).setValue(SIT_COB_[sit[i]] || sit[i]));
  });
}

/** O site marca uma cobrança: acao = emitida | enviada | paga | desfazer (volta o último passo).
    d = { k: UC (chave), c: mês AAAA-MM, data: AAAA-MM-DD (vencimento na "enviada", dia do pagamento na "paga"), valor } */
function cobMarcar(d, usuario) {
  const k = String(d && d.k || '').trim(), c = String(d && d.c || '').trim(), acao = String(d && d.acao || '');
  if (!k || !/^\d{4}-\d{2}$/.test(c)) return { ok: false, erro: 'cobrança não informada' };
  if (['emitida', 'enviada', 'paga', 'desfazer'].indexOf(acao) < 0) return { ok: false, erro: 'ação inválida' };
  const data = String(d.data || '').trim();
  if (data && !/^\d{4}-\d{2}-\d{2}$/.test(data)) return { ok: false, erro: 'data inválida' };
  const valor = d.valor === '' || d.valor == null ? null : Number(d.valor);
  if (valor != null && !(valor >= 0)) return { ok: false, erro: 'valor inválido' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'a planilha está gravando as cobranças agora; tente de novo em 1 minuto' };
  try {
    const sh = abaCob_(ABA_COB_AND, COLS_COB_AND), tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
    const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), col = n => cab.indexOf(n) + 1;
    const ch = k + '|' + c, quem = usuario.nome || usuario.email || '';
    const hoje = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
    const dt = s2 => s2 ? new Date(Number(s2.slice(0, 4)), Number(s2.slice(5, 7)) - 1, Number(s2.slice(8, 10)), 12) : '';
    let o = lerAbaCob_(sh).find(x => String(x['Chave']).trim() === ch), linha;
    if (o) linha = o._linha;
    else {
      if (acao === 'desfazer') return { ok: false, erro: 'não há nada marcado nesta cobrança' };
      linha = Math.max(sh.getLastRow(), 1) + 1;
      const cli = lerAbaCob_(SpreadsheetApp.getActive().getSheetByName(ABA_COB_CLI)).find(x => String(x['UC (chave)']) === k) || {};
      sh.getRange(linha, col('Chave')).setValue(ch); sh.getRange(linha, col('UC (chave)')).setValue("'" + k);
      sh.getRange(linha, col('Mês')).setValue("'" + c); sh.getRange(linha, col('Cliente')).setValue(cli['Cliente'] || '');
      o = {};
    }
    const put = (n, v, fmt) => { const r = sh.getRange(linha, col(n)); r.setValue(v); if (fmt) r.setNumberFormat(fmt); };
    const tem = n => o[n] !== undefined && o[n] !== '' && o[n] !== null;
    if (acao === 'emitida') { put('Emitida em', dt(hoje), 'dd/MM/yyyy'); put('Emitida por', quem); put('Valor cobrado (R$)', valor == null ? '' : valor, '#,##0.00'); }
    if (acao === 'enviada') {
      if (!tem('Emitida em')) { put('Emitida em', dt(hoje), 'dd/MM/yyyy'); put('Emitida por', quem); }
      if (valor != null) put('Valor cobrado (R$)', valor, '#,##0.00');
      put('Enviada em', dt(hoje), 'dd/MM/yyyy'); put('Enviada por', quem); put('Vencimento', dt(data), 'dd/MM/yyyy');
    }
    if (acao === 'paga') { put('Paga em', dt(data || hoje), 'dd/MM/yyyy'); put('Paga por', quem); }
    if (acao === 'desfazer') {
      if (tem('Paga em')) { put('Paga em', ''); put('Paga por', ''); }
      else if (tem('Enviada em')) { put('Enviada em', ''); put('Enviada por', ''); put('Vencimento', ''); }
      else if (tem('Emitida em')) { put('Emitida em', ''); put('Emitida por', ''); put('Valor cobrado (R$)', ''); }
    }
    put('Atualizado em', Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') + ' · ' + quem);
    cobRecalc_(k);
    const a = lerAndamento_()[ch] || null;
    if (a) delete a._linha;
    console.log('Cobrança ' + ch + ': ' + acao + ' por ' + (usuario.email || '?'));
    return { ok: true, k: k, c: c, and: a };
  } finally { lock.releaseLock(); }
}

/** Controle do mês: marca na linha do cliente e mês (chave UC|AAAA-MM da aba Cobranças Andamento).
    d = { k, c, campo: 'rge' | 'pgto' | 'conf' | 'obs', valor, venc: AAAA-MM-DD da conta da RGE, ucs: [UCs do cliente] }.
    rge = true também marca PAGO na PROGRAMAÇÃO da planilha de controle (mesma UC e vencimento). */
const PGTO_OPCOES_ = ['REGULAR', 'ATRASO RGE', 'INADIMPLENTE', 'AGUARDANDO PGTO'];
function ctlMarcar(d, usuario) {
  const k = String(d && d.k || '').trim(), c = String(d && d.c || '').trim(), campo = String(d && d.campo || '');
  if (!k || !/^\d{4}-\d{2}$/.test(c)) return { ok: false, erro: 'cliente ou mês não informado' };
  if (['rge', 'pgto', 'conf', 'obs'].indexOf(campo) < 0) return { ok: false, erro: 'campo inválido' };
  let valor = d.valor;
  if (campo === 'pgto') { valor = String(valor || '').trim().toUpperCase(); if (valor && PGTO_OPCOES_.indexOf(valor) < 0) return { ok: false, erro: 'PGTO inválido' }; }
  if (campo === 'obs') valor = limpa(String(valor == null ? '' : valor).trim().slice(0, 500));
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'a planilha está gravando agora; tente de novo em 1 minuto' };
  let aviso = '';
  try {
    const sh = abaCob_(ABA_COB_AND, COLS_COB_AND), tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
    const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), col = n => cab.indexOf(n) + 1;
    const ch = k + '|' + c, quem = usuario.nome || usuario.email || '';
    let o = lerAbaCob_(sh).find(x => String(x['Chave']).trim() === ch), linha;
    if (o) linha = o._linha;
    else {
      linha = Math.max(sh.getLastRow(), 1) + 1;
      const cli = lerAbaCob_(SpreadsheetApp.getActive().getSheetByName(ABA_COB_CLI)).find(x => String(x['UC (chave)']) === k) || {};
      sh.getRange(linha, col('Chave')).setValue(ch); sh.getRange(linha, col('UC (chave)')).setValue("'" + k);
      sh.getRange(linha, col('Mês')).setValue("'" + c); sh.getRange(linha, col('Cliente')).setValue(cli['Cliente'] || String(d.nome || ''));
    }
    const put = (n, v, fmt) => { const r = sh.getRange(linha, col(n)); r.setValue(v); if (fmt) r.setNumberFormat(fmt); };
    const hoje = new Date();
    if (campo === 'rge') {
      if (valor) { put('RGE paga em', hoje, 'dd/MM/yyyy'); put('RGE paga por', quem); }
      else { put('RGE paga em', ''); put('RGE paga por', ''); }
    }
    if (campo === 'conf') {
      if (valor) { put('Conferido em', hoje, 'dd/MM/yyyy'); put('Conferido por', quem); }
      else { put('Conferido em', ''); put('Conferido por', ''); }
    }
    if (campo === 'pgto') {   // à mão, por cima do que um relatório pago marcou (se o relatório mudar de situação, a marca à mão fica)
      const l = o ? pgtoMarcas_(o).filter(m => m.mes) : [];
      put('PGTO', valor);
      if (l.length) put('PGTO (de onde veio)', pgtoTexto_(l.concat({ v: valor, mes: '', chave: '' })));
    }
    if (campo === 'obs') put('Observação do mês', valor);
    put('Atualizado em', Utilities.formatDate(hoje, 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') + ' · ' + quem);
  } finally { lock.releaseLock(); }
  // conta da RGE paga: a PROGRAMAÇÃO da planilha de controle também (fora do lock: abre outra planilha)
  if (campo === 'rge' && valor) {
    try {
      const venc = String(d.venc || ''), ucs = (Array.isArray(d.ucs) ? d.ucs : []).concat([k]).map(u => String(u || '').replace(/\D/g, '')).filter(u => u.length >= 7);
      if (/^\d{4}-\d{2}-\d{2}$/.test(venc) && ucs.length) {
        const pagos = {}; ucs.forEach(u => { pagos[u + '|' + venc] = 'Controle do mês, por ' + (usuario.nome || usuario.email || ''); });
        const n = progAplicarPagos_(pagos, 'Marcado PAGO no Controle do mês do portal');
        cobRgeSituacao_(ucs, venc, 'PAGO');
        if (!n) aviso = 'a conta não foi achada na PROGRAMAÇÃO (UC e vencimento ' + venc.split('-').reverse().join('/') + ') ou já estava PAGO';
      } else aviso = 'sem o vencimento da conta da RGE: a PROGRAMAÇÃO não foi alterada';
    } catch (e) { aviso = 'não consegui marcar na PROGRAMAÇÃO: ' + e.message; }
  }
  const a = lerAndamento_()[k + '|' + c] || null;
  if (a) delete a._linha;
  return { ok: true, k: k, c: c, and: a, aviso: aviso };
}

/* ===================== ASAAS (versão 54): o portal fica sabendo quando o cliente paga =====================
 * A chave de API do Asaas fica nas Propriedades do script (ASAAS_API_KEY), nunca no site nem no GitHub.
 * Na atualização automática (e no botão "Consultar o Asaas agora") o script LÊ os pagamentos recebidos no Asaas
 * (só leitura: nunca cria, altera ou cancela nada lá) e liga cada um à cobrança do portal:
 *   1. o cliente: CPF/CNPJ do cliente no Asaas = CPF/CNPJ do cadastro do portal (ou do Rateio / da fatura lida);
 *      sem CPF/CNPJ igual, pelo nome igual (aí só liga se valor e vencimento baterem exatos);
 *   2. a cobrança: valor igual (até 0,5%) e vencimento perto (até 7 dias) ou no mesmo mês.
 * Bateu uma só → marca "Paga" (Paga por = Asaas) na aba Cobranças Andamento. Senão vai para "Conferir" na tela.
 * Tudo que foi lido fica na aba "Asaas Pagamentos" (o ID do Asaas não é lido duas vezes). */
const ABA_ASAAS = 'Asaas Pagamentos';
const COLS_ASAAS = ['ID Asaas', 'Cliente (Asaas)', 'CPF/CNPJ', 'Valor (R$)', 'Valor pago (R$)', 'Vencimento', 'Pago em', 'Forma', 'Situação no Asaas',
  'Descrição', 'Link da cobrança', 'Resultado', 'UC (chave)', 'Mês', 'Cliente (portal)', 'Motivo', 'Lido em', 'Resolvido por', 'Ref. externa', 'Cliente ID (Asaas)',
  'Valor original (R$)', 'Parcelamento (Asaas)', 'Outras cobranças (acordo)'];   // acordo (versão 89): um pagamento ligado à mão a várias cobranças; aqui ficam as outras além da do Mês (UC|mês, separadas por vírgula). parcelamento: id do parcelamento no Asaas (as parcelas somadas pagam UMA cobrança). versão 88: pago com juros/multa (ou desconto), o Asaas troca o valor; o original é o da cobrança do portal
const ASAAS_RES_ = { marcada: 'Marcada', conferir: 'Conferir', ignorada: 'Ignorada', ja: 'Já estava paga', amais: 'Pagou a mais' };
/** Registro que o próprio Asaas cria quando o cliente paga duas vezes a mesma cobrança (ex.: Pix e boleto da mesma fatura):
 *  "Cobrança gerada e recebida automaticamente devido ao pagamento em duplicidade da cobrança Nr. 937430495". Não paga
 *  cobrança nenhuma: é dinheiro a mais do cliente (resultado "Pagou a mais"), para devolver ou abater. */
function asaasAutoDup_(desc) { return /gerada e recebida automaticamente/i.test(String(desc || '')); }
/** O que foi feito com um "Pagou a mais" (devolvido, abatido…) fica no Motivo depois deste marcador. */
const ASAAS_AMAIS_FEITO_ = ' · Resolvido: ';
/** Cobranças (UC|mês) que uma linha da aba Asaas Pagamentos paga: a das colunas UC (chave)/Mês e, num acordo ligado à mão
 *  (versão 89), as da coluna "Outras cobranças (acordo)". */
function asaasCobrePag_(o) {
  const k = String(o['UC (chave)'] || '').replace(/\D/g, ''), c = mesTxt_(o['Mês']), l = k.length >= 7 && /^\d{4}-\d{2}$/.test(c) ? [k + '|' + c] : [];
  String(o['Outras cobranças (acordo)'] || '').split(/[,;\s]+/).forEach(s => { const m = /^(\d{7,})\|(\d{4}-\d{2})$/.exec(s); if (m && l.indexOf(s) < 0) l.push(s); });
  return l;
}

function asaasChave_() { return String(PropertiesService.getScriptProperties().getProperty('ASAAS_API_KEY') || '').trim(); }
/** Chave só para LER os Pix enviados (Pix para a RGE). O Asaas só deixa ler as transferências com uma chave que tem a
 *  permissão de saque; por isso ela fica separada (ASAAS_TRANSF_KEY) e o portal só faz GET com ela (asaasGet_), nunca paga
 *  nada. Sem ela, usa a ASAAS_API_KEY (e, se o Asaas negar, lê pelo extrato). */
function asaasChaveTransf_() { return String(PropertiesService.getScriptProperties().getProperty('ASAAS_TRANSF_KEY') || '').trim() || asaasChave_(); }
function asaasBase_(chave) { return /^\$?aact_hmlg_/.test(chave) ? 'https://api-sandbox.asaas.com/v3' : 'https://api.asaas.com/v3'; }

/** GET na API do Asaas. Erro de chave / acesso vira exceção com texto em português. */
function asaasGet_(caminho, chave) {
  const r = UrlFetchApp.fetch(asaasBase_(chave) + caminho, { method: 'get', muteHttpExceptions: true,
    headers: { access_token: chave, 'Content-Type': 'application/json', 'User-Agent': 'portal-ozz' } });
  const st = r.getResponseCode();
  if (st === 401) throw new Error('o Asaas recusou a chave de API (chave errada, desativada ou expirada)');
  if (st === 403) throw new Error('o Asaas negou o acesso (a chave não tem permissão para consultar cobranças)');
  if (st === 429) throw new Error('o Asaas pediu para esperar (muitas consultas); tenta de novo na próxima atualização');
  if (st >= 300) throw new Error('o Asaas respondeu ' + st + ': ' + r.getContentText().slice(0, 200));
  return JSON.parse(r.getContentText());
}

/** Pagamentos recebidos desde "desde" (AAAA-MM-DD): recebidos (boleto/PIX), recebidos em dinheiro e cartão confirmado. */
function asaasPagamentos_(chave, desde) {
  const out = [], vistos = {};
  const buscas = [
    'status=RECEIVED&paymentDate%5Bge%5D=' + desde,
    'status=RECEIVED_IN_CASH&paymentDate%5Bge%5D=' + desde,
    'status=CONFIRMED&dueDate%5Bge%5D=' + mesesAntes_(desde, 2)
  ];
  buscas.forEach(q => {
    for (let off = 0, voltas = 0; voltas < 50; voltas++) {
      const r = asaasGet_('/payments?' + q + '&limit=100&offset=' + off, chave);
      (r.data || []).forEach(p => { if (p && p.id && !vistos[p.id] && !p.deleted) { vistos[p.id] = true; out.push(p); } });
      if (!r.hasMore || !(r.data || []).length) break;
      off += (r.data || []).length;
    }
  });
  return out;
}
function mesesAntes_(iso, n) { const d = new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1 - n, Number(iso.slice(8, 10)), 12);
  return Utilities.formatDate(d, 'America/Sao_Paulo', 'yyyy-MM-dd'); }

/** Cliente do Asaas (nome e CPF/CNPJ), guardado 6 h no cache. */
function asaasCliente_(id, chave, memo) {
  if (!id) return { nome: '', doc: '', ext: '', obs: '' };
  if (memo[id]) return memo[id];
  const cache = CacheService.getScriptCache(), ck = 'asaas_cli_' + id;   // guarda 6 h: nome/UC trocados no Asaas valem na consulta seguinte a isso
  try { const c = cache.get(ck); if (c) return (memo[id] = JSON.parse(c)); } catch (e) {}
  let o = { nome: '', doc: '', ext: '', obs: '' };
  try { const r = asaasGet_('/customers/' + encodeURIComponent(id), chave); o = { nome: String(r.name || ''), doc: String(r.cpfCnpj || '').replace(/\D/g, ''), ext: String(r.externalReference || ''),
    obs: (String(r.company || '') + ' ' + String(r.observations || '')).trim().slice(0, 500) }; }
  catch (e) { if (/chave|acesso/.test(e.message)) throw e; }
  try { cache.put(ck, JSON.stringify(o), 21600); } catch (e) {}
  return (memo[id] = o);
}

/** Parcelamento do Asaas (cartão em 4x etc.): todas as parcelas, a soma e o 1º vencimento. As parcelas juntas pagam UMA cobrança
 *  do portal (ex.: setembro de R$ 8.690,04 em 4x de R$ 2.172,51). Sem a API, usa "Parcela 1 de 4" da descrição × valor. */
function asaasParcelamento_(instId, chave, memo, p) {
  instId = String(instId || '').trim();
  const m = String(p && p.desc || '').match(/Parcela\s+(\d+)\s+de\s+(\d+)/i);
  if (!instId && !m) return null;
  const ck = 'parc_' + instId;
  if (instId && memo && memo[ck]) return memo[ck];
  let o = null;
  if (instId && chave) {
    const cache = CacheService.getScriptCache();
    try { const c = cache.get('asaas_' + ck); if (c) o = JSON.parse(c); } catch (e) {}
    if (!o) try {
      const r = asaasGet_('/installments/' + encodeURIComponent(instId) + '/payments?limit=100', chave), l = (r.data || []).filter(x => x && !x.deleted);
      if (l.length > 1) {
        const vc = l.map(x => String(x.originalDueDate || x.dueDate || '').slice(0, 10)).filter(Boolean).sort();
        o = { id: instId, n: l.length, total: Math.round(l.reduce((a, x) => a + (Number(x.value) || 0), 0) * 100) / 100,
          totalOrig: Math.round(l.reduce((a, x) => a + (Number(x.originalValue) || Number(x.value) || 0), 0) * 100) / 100, venc1: vc[0] || '' };
        try { cache.put('asaas_' + ck, JSON.stringify(o), 21600); } catch (e) {}
      }
    } catch (e) { if (/chave|acesso/.test(e.message)) throw e; }
  }
  if (!o && m && Number(m[2]) > 1) {   // sem a API: valor da parcela × número de parcelas (a última pode ter centavos de diferença)
    const n = Number(m[2]), i = Number(m[1]), v1 = String(p.venc || '');
    let venc1 = '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(v1)) { const d = new Date(Number(v1.slice(0, 4)), Number(v1.slice(5, 7)) - 1 - (i - 1), Number(v1.slice(8, 10)), 12); venc1 = Utilities.formatDate(d, 'America/Sao_Paulo', 'yyyy-MM-dd'); }
    o = { id: instId, n: n, total: Math.round((Number(p.valorOrig) || Number(p.valor) || 0) * n * 100) / 100, totalOrig: 0, venc1: venc1, estimado: true };
  }
  if (o && instId && memo) memo[ck] = o;
  return o;
}

/** Mês de referência escrito num texto: "setembro 26", "set/2026", "ref 09/2026" → '2026-09' (vazio se não achar). */
function asaasMesDoTexto_(t) {
  t = String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const nomes = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  let m = t.match(/\b(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)[a-z]*\.?\s*(?:de\s*|\/\s*|-\s*)?(20\d{2}|\d{2})\b/);
  if (m) { const a = m[2].length === 2 ? '20' + m[2] : m[2]; return a + '-' + ('0' + (nomes.indexOf(m[1]) + 1)).slice(-2); }
  m = t.match(/\b(0?[1-9]|1[0-2])\s*\/\s*(20\d{2})\b/);
  if (m) return m[2] + '-' + ('0' + m[1]).slice(-2);
  return '';
}

const asaasNome_ = s => String(s || '').replace(/\(?\s*-?\s*\bUC\b\s*[:nº°.-]*\s*[\d.\-\/]{7,20}\s*\)?/gi, ' ').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/\b(LTDA|ME|EPP|EIRELI|S\/?A|MEI)\b/g, ' ').replace(/[^A-Z0-9]+/g, ' ').trim();

/** Tudo que o casamento precisa, lido das abas DESTA planilha: cobranças por cliente, CPF/CNPJ → cliente e nome → cliente. */
function asaasDadosCasamento_() {
  const ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone();
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : '';
  const dig = v => String(v == null ? '' : v).replace(/\.0+$/, '').replace(/\D/g, ''), t = x => String(x == null ? '' : x).trim();
  const num = x => typeof x === 'number' && isFinite(x) ? x : null;
  const ucK = {}, nomeK = {}, docK = {}, nomeDe = {};
  const addNome = (n, k) => { const s = asaasNome_(n); if (s.length >= 5) (nomeK[s] = nomeK[s] || {})[k] = true; };
  lerAbaCob_(ss.getSheetByName(ABA_COB_CLI)).forEach(o => {
    const k = dig(o['UC (chave)']); if (k.length < 7) return;
    [k, dig(o['UC']), dig(o['UC antiga'])].forEach(u => { if (u.length >= 7 && !ucK[u]) ucK[u] = k; });
    nomeDe[k] = t(o['Cliente']); addNome(o['Cliente'], k);
  });
  const kDe = u => ucK[dig(u)] || (dig(u).length >= 7 ? dig(u) : '');
  const addDoc = (doc, uc) => { const d = dig(docInteiro_(doc)), k = kDe(uc); if ((d.length === 11 || d.length === 14) && k) (docK[d] = docK[d] || {})[k] = true; };
  const ucCad = {};   // UCs que só estão no cadastro do portal (cliente novo, ainda fora da planilha de controle): só para a tela "UC dos clientes"
  try { cadastroLinhas_(abaCadastro_()).forEach(r => { if (!t(r[0])) return; const o = cadastroObj_(r);
    const kc = ucK[dig(o.uc)] || (dig(o.uc).length >= 7 ? dig(o.uc) : '');
    [o.uc, o.ucAntiga].forEach(u => { const d = dig(u); if (d.length >= 7 && !ucK[d]) ucCad[d] = kc || d; addDoc(o.doc, u); const k = kDe(u); if (k) { addNome(o.nome, k); if (!nomeDe[k]) nomeDe[k] = o.nome; } }); }); } catch (e) {}
  try { ratLer_('benef').forEach(b => addDoc(b.doc, b.uc)); } catch (e) {}
  try { lerAbaCob_(ss.getSheetByName('Faturas Lidas')).forEach(o => { if (!/\*/.test(t(o['CPF/CNPJ']))) addDoc(o['CPF/CNPJ'], o['UC']); }); } catch (e) {}
  // cobranças: k|mês → valores e vencimentos possíveis (planilha, portal e o que foi marcado)
  const cob = {}, pega = (k, c) => (cob[k + '|' + c] = cob[k + '|' + c] || { k: k, c: c, vals: [], vencs: [], refs: [], fontes: [], paga: '', plan: 0, planPago: 0 });
  lerAbaCob_(ss.getSheetByName(ABA_COB)).forEach(o => {
    const k = dig(o['UC (chave)']), c = mesTxt_(o['Mês']); if (k.length < 7 || !/^\d{4}-\d{2}$/.test(c) || t(o['Aba']) === '(fora das abas)') return;
    const x = pega(k, c), v = num(o['Fatura (R$)']), vc = iso(o['Cobrança']), rf = mesTxt_(o['Mês ref. RGE']);
    if (v > 0) { x.vals.push(v); x.fontes.push('aba Cobranças (planilha de controle, coluna Fatura (R$), aba ' + (t(o['Aba']) || '?') + '): R$ ' + v.toFixed(2)); }
    if (vc) x.vencs.push(vc); if (/^\d{4}-\d{2}$/.test(rf) && x.refs.indexOf(rf) < 0) x.refs.push(rf);
    x.plan++; if (cobStatus_(o['STATUS (planilha)'], v) === 'pago') x.planPago++;   // só para mostrar no "Por quê?": a conferência não usa
  });
  try { cobPortalLer_().forEach(p => { if (!p.k || !p.c) return; const x = pega(ucK[p.k] || p.k, p.c), v = p.aj != null ? p.aj : p.calc;
    if (v > 0) { x.vals.push(v); x.fontes.push('aba Cobranças Portal (' + (p.aj != null ? 'ajuste manual; o cálculo pela fatura da RGE dava R$ ' + (Number(p.calc) || 0).toFixed(2) : 'calculado pela fatura da RGE lida') + '): R$ ' + v.toFixed(2)); } if (p.venc) x.vencs.push(p.venc); if (/^\d{4}-\d{2}$/.test(p.ref) && x.refs.indexOf(p.ref) < 0) x.refs.push(p.ref); if (p.aj == null && p.gdv && p.gdv.length > 1) p.gdv.forEach(g => { x.vals.push(g); x.fontes.push('cobrança do GDASH: R$ ' + Number(g).toFixed(2)); }); }); } catch (e) {}
  const and = lerAndamento_();
  Object.keys(and).forEach(ch => { const a = and[ch], i = ch.lastIndexOf('|'), x = pega(ch.slice(0, i), ch.slice(i + 1));
    if (a.valor > 0) { x.vals.unshift(a.valor); x.fontes.unshift('aba Cobranças Andamento (valor gravado ao marcar Emitida): R$ ' + a.valor.toFixed(2)); } if (a.venc) x.vencs.unshift(a.venc); x.paga = a.paga || ''; x.pagaPor = a.pagaPor || ''; });
  const porK = {}; Object.keys(cob).forEach(ch => { const x = cob[ch]; (porK[x.k] = porK[x.k] || []).push(x); });
  // pagamentos do Asaas já ligados (automático ou à mão): o mesmo cliente do Asaas (CPF/CNPJ ou nome) é o mesmo cliente do portal.
  // Resolve o caso do cliente cadastrado no Asaas com o CPF do sócio e no portal com o CNPJ da empresa.
  const vincDoc = {}, vincNome = {};
  // todos os pagamentos já lidos do Asaas (para ver se entrou dinheiro do cliente quando uma cobrança foi baixada à mão no GDASH)
  const pagsAs = []; let asDesde = '';
  const isoT = x => iso(x) || (/^\d{4}-\d{2}-\d{2}/.test(t(x)) ? t(x).slice(0, 10) : /^\d{2}\/\d{2}\/\d{4}/.test(t(x)) ? t(x).replace(/^(\d{2})\/(\d{2})\/(\d{4}).*$/, '$3-$2-$1') : '');
  try { lerAbaCob_(ss.getSheetByName(ABA_ASAAS)).forEach(o => {
    const pg = isoT(o['Pago em']);
    if (pg) { pagsAs.push({ id: t(o['ID Asaas']), k: dig(o['UC (chave)']), c: mesTxt_(o['Mês']) || '', cs: asaasCobrePag_(o), res: t(o['Resultado']), doc: dig(o['CPF/CNPJ']),
        cid: t(o['Cliente ID (Asaas)']), pago: pg, v: Number(o['Valor (R$)']) || 0, nome: t(o['Cliente (Asaas)']) });
      if (!asDesde || pg < asDesde) asDesde = pg; }
    if (String(o['Resultado']).trim() !== ASAAS_RES_.marcada) return;
    const k = dig(o['UC (chave)']); if (k.length < 7) return;
    const d = dig(o['CPF/CNPJ']), n = asaasNome_(o['Cliente (Asaas)']);
    if (d.length === 11 || d.length === 14) (vincDoc[d] = vincDoc[d] || {})[k] = true;
    if (n.length >= 5) (vincNome[n] = vincNome[n] || {})[k] = true;
  }); } catch (e) {}
  // clientes do GDASH: o nome é o mesmo do Asaas; o CPF só quando está inteiro (a exportação corta o CNPJ)
  const docCad = JSON.parse(JSON.stringify(docK)), gdDoc = {};   // separados por fonte, para a tela "UC dos clientes" do TI
  const gdNome = {};
  try { lerAbaCob_(ss.getSheetByName(ABA_GDASH)).forEach(o => {
    const k = kDe(o['Nova UC']) || kDe(o['UC']); if (!k) return;
    const n = asaasNome_(o['Nome do cliente']); if (n.length >= 5) (gdNome[n] = gdNome[n] || {})[k] = true;
    const d = t(o['CPF/CNPJ']);
    if (/^\d{3}\.\d{3}\.\d{3}-\d{2}$|^\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2}$/.test(d)) { (docK[dig(d)] = docK[dig(d)] || {})[k] = true; (gdDoc[dig(d)] = gdDoc[dig(d)] || {})[k] = true; }
    if (!nomeDe[k]) nomeDe[k] = t(o['Nome do cliente']);
  }); } catch (e) {}
  // cobranças do GDASH pagas sem boleto do Asaas (baixa à mão no GDASH), por cliente
  const gdMao = {};
  try { gdashLer_().forEach(g => { if (g.pay || !/^\d{4}-\d{2}-\d{2}$/.test(g.pago) || /cancel|refund|estorn|delet|expir|fail/i.test(g.st)) return;
    const k = g.ucs.map(kDe).filter(Boolean)[0]; if (k) (gdMao[k] = gdMao[k] || []).push({ pago: g.pago, v: g.v, ref: g.ref, venc: g.venc }); }); } catch (e) {}
  return { porK: porK, docK: docK, nomeK: nomeK, ucK: ucK, nomeDe: nomeDe, vincDoc: vincDoc, vincNome: vincNome, gdNome: gdNome, docCad: docCad, gdDoc: gdDoc, ucCad: ucCad,
    pagsAs: pagsAs, asDesde: asDesde, gdMao: gdMao };
}
/** A cobrança x do portal (k, c, paga, pagaPor, vals) foi paga por uma baixa à mão no GDASH (sem boleto) e agora chegou o
 *  pagamento p do Asaas para a mesma referência. Só diz que NÃO é duplicidade quando tudo isto vale:
 *   1. o GDASH tem a cobrança baixada à mão nessa data, da MESMA referência da RGE e do MESMO valor (±5%) que a cobrança do
 *      boleto que p pagou (o GDASH tinha duas cobranças iguais: uma sem boleto, baixada à mão, e a do boleto);
 *   2. não entrou dinheiro do cliente no Asaas de 30 dias antes a 10 dias depois da baixa (pela UC, CPF/CNPJ ou cliente do
 *      Asaas, de pelo menos metade do valor), fora o que já está ligado a OUTRA cobrança; nem Pix de outra pessoa, ainda sem
 *      cliente, com o valor desta cobrança;
 *   3. os pagamentos do Asaas guardados pelo portal cobrem esse período.
 *  Não vê dinheiro que entrou fora do Asaas (transferência para o banco). null quando a cobrança não foi baixada à mão no GDASH. */
function asaasBaixaMao_(p, x, B) {
  if (!x || !/^GDASH \(paga à mão/.test(x.pagaPor || '') || !/^\d{4}-\d{2}-\d{2}$/.test(x.paga || '')) return null;
  const ms = s => Date.parse(s + 'T12:00:00'), DIA = 864e5, ANTES = 30, DEPOIS = 10, h = ms(x.paga);
  const dentro = q => ms(q.pago) >= h - ANTES * DIA && ms(q.pago) <= h + DEPOIS * DIA;
  const base = p.gdV > 0 ? p.gdV : (p.valorOrig > 0 ? p.valorOrig : p.valor);
  const vals = [base].concat((x.vals || []).filter(v => v > 0));
  const perto = (v, a, f) => Math.abs(v - a) <= Math.max(1, a * f);
  const mao = ((B.gdMao || {})[x.k] || []).filter(g => g.pago === x.paga);
  const maoIgual = mao.filter(g => !!p.gdRef && g.ref === p.gdRef && perto(g.v, base, 0.05));
  const doCli = q => (!!q.k && q.k === x.k) || (!!p.doc && q.doc === p.doc) || (!!p.cid && q.cid === p.cid);
  // ligado a OUTRA cobrança (outro mês ou outro cliente): esse dinheiro já está explicado
  const cobreX = q => (q.cs && q.cs.length ? q.cs : [q.k + '|' + q.c]).indexOf(x.k + '|' + x.c) >= 0;   // acordo: um pagamento paga várias
  const outra = q => (q.res === ASAAS_RES_.marcada || q.res === ASAAS_RES_.ja) && !!q.k && !!q.c && !cobreX(q);
  const L = (B.pagsAs || []).filter(q => q.id !== p.id && /^\d{4}-\d{2}-\d{2}$/.test(q.pago || '') && dentro(q));
  const din = L.filter(q => !outra(q) && doCli(q) && q.v >= base * 0.5)
    .concat(L.filter(q => !doCli(q) && !q.k && vals.some(a => perto(q.v, a, 0.02))).map(q => Object.assign({ outraPessoa: true }, q)));
  const semCobertura = !B.asDesde || ms(B.asDesde) > h - ANTES * DIA, cobre = !semCobertura && L.length > 0;
  // a baixa à mão daquele dia é de OUTRA referência da RGE (cobrança antiga reemitida que caiu neste mês): a marca de paga
  // desta cobrança veio de outra cobrança. Só vale com a referência desta cobrança conhecida e a de p entre elas, e com valor
  // diferente (mesmo valor pode ser a mesma cobrança com a referência errada no GDASH: aí fica para conferir).
  const refsX = (x.refs || []).filter(r => /^\d{4}-\d{2}$/.test(r));
  const maoOutraRef = mao.filter(g => /^\d{4}-\d{2}$/.test(g.ref) && refsX.indexOf(g.ref) < 0 && !vals.some(a => perto(g.v, a, 0.05)));
  // e nenhuma cobrança do GDASH desta mesma referência foi baixada à mão (em qualquer dia): aí a cobrança pode estar paga mesmo
  const maoMesmaRef = ((B.gdMao || {})[x.k] || []).filter(g => refsX.indexOf(g.ref) >= 0);
  const marcaErrada = mao.length > 0 && maoOutraRef.length === mao.length && !maoMesmaRef.length && !!p.gdRef && refsX.indexOf(p.gdRef) >= 0;
  // algum outro pagamento do Asaas já ligado a esta mesma cobrança (em qualquer data)?
  const ligadosX = (B.pagsAs || []).filter(q => q.id !== p.id && !!q.k && cobreX(q) && (q.res === ASAAS_RES_.marcada || q.res === ASAAS_RES_.ja));
  return { mao: mao, maoIgual: maoIgual, maoOutraRef: maoOutraRef, maoMesmaRef: maoMesmaRef, din: din, ligadosX: ligadosX, cobre: cobre, semCobertura: semCobertura, antes: ANTES, depois: DEPOIS,
    semDinheiro: maoIgual.length > 0 && !din.length && !ligadosX.length && cobre,
    marcaErrada: marcaErrada && !din.length && !ligadosX.length && cobre };
}

/* ===================== CLIENTES DO GDASH (versão 76) =====================
 * A exportação "Unidades consumidoras" do GDASH traz o nome do cliente como está no Asaas (o GDASH cria o cliente lá), o CPF/CNPJ
 * e a UC antiga e a nova. Fica na aba "GDASH Clientes" (cada importação troca tudo) e o casamento do Asaas usa para achar a UC. */
const ABA_GDASH = 'GDASH Clientes';
const COLS_GDASH = ['Nome do cliente', 'CPF/CNPJ', 'UC', 'Nova UC', 'Usina', 'Percentual do rateio', 'Percentual de desconto', 'Importado em', 'Importado por'];
function gdashImportar(linhas, usuario) {
  if (!Array.isArray(linhas) || !linhas.length) return { ok: false, erro: 'a planilha não tem linhas' };
  const ok = linhas.filter(l => l && String(l.nome || '').trim() && (String(l.uc || '').replace(/\D/g, '').length >= 7 || String(l.ucNova || '').replace(/\D/g, '').length >= 7));
  if (!ok.length) return { ok: false, erro: 'não achei as colunas "Nome do cliente" e "Número UC" / "Novo Número UC"' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, erro: 'a planilha está gravando agora; tente de novo em 1 minuto' };
  try {
    const sh = abaCob_(ABA_GDASH, COLS_GDASH), agora = new Date(), quem = usuario.nome || usuario.email || '';
    if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, COLS_GDASH.length).clearContent();
    const v = ok.slice(0, 5000).map(l => [limpa(String(l.nome).trim()), "'" + String(l.doc || '').trim(), "'" + String(l.uc || '').trim(), "'" + String(l.ucNova || '').trim(),
      limpa(String(l.usina || '').trim()), l.rateio === '' || l.rateio == null ? '' : Number(l.rateio) || 0, l.desconto === '' || l.desconto == null ? '' : Number(l.desconto) || 0, agora, quem]);
    sh.getRange(2, 1, v.length, COLS_GDASH.length).setValues(v);
    sh.getRange(2, COLS_GDASH.indexOf('Importado em') + 1, v.length, 1).setNumberFormat('dd/MM/yyyy HH:mm');
  } finally { lock.releaseLock(); }
  // os pagamentos em "Conferir" são tentados de novo com os clientes do GDASH
  let asaas = null;
  try { if (asaasChave_()) { asaas = asaasAgora(usuario); if (asaas && asaas.ok) rgeAnexar_(asaas, usuario); } } catch (e) {}   // os Pix para a RGE só para a área Análise
  return { ok: true, importadas: Math.min(ok.length, 5000), asaas: asaas };
}

/** Por que este pagamento do Asaas não foi ligado: o que o script procurou, passo a passo (só leitura). */
function asaasDiag(id) {
  const o = lerAbaCob_(SpreadsheetApp.getActive().getSheetByName(ABA_ASAAS)).find(x => String(x['ID Asaas']).trim() === id);
  if (!o) return { ok: false, erro: 'pagamento não encontrado na aba ' + ABA_ASAAS };
  const tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone(), iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : String(x || '').trim();
  const dig = v => String(v == null ? '' : v).replace(/\.0+$/, '').replace(/\D/g, '');
  const B = asaasDadosCasamento_(), passos = [];
  const p = { id: id, cid: String(o['Cliente ID (Asaas)'] || '').trim(), valor: Number(o['Valor (R$)']) || 0, valorOrig: Number(o['Valor original (R$)']) || 0, venc: iso(o['Vencimento']), pago: iso(o['Pago em']), doc: dig(o['CPF/CNPJ']), nome: String(o['Cliente (Asaas)'] || ''),
    ext: String(o['Ref. externa'] || ''), desc: String(o['Descrição'] || '') };
  const shG = SpreadsheetApp.getActive().getSheetByName(ABA_GDASH), nG = shG ? Math.max(0, shG.getLastRow() - 1) : 0;
  passos.push('Script ' + VERSAO_SCRIPT.split(' ')[0] + ' · aba GDASH Clientes: ' + (shG ? nG + ' linhas' : 'NÃO EXISTE (importe a exportação do GDASH)'));
  passos.push('CPF/CNPJ do Asaas guardado: ' + (p.doc ? p.doc.replace(/^(\d{3})\d{3}(\d{3})/, '$1***$2') + ' (' + p.doc.length + ' dígitos)' : 'vazio'));
  const ks = (m, x) => m && m[x] ? Object.keys(m[x]) : [];
  const ondeUc = u => B.ucK[u] || (B.ucCad[u] ? B.ucCad[u] + ' (só no cadastro do portal)' : '');
  passos.push('Referência externa: ' + (p.ext ? p.ext + ' → ' + (ondeUc(dig(p.ext)) || 'UC não está nas Cobranças') : 'vazia'));
  const uDesc = asaasUcsDoTexto_(p.desc); passos.push('UC na descrição: ' + (uDesc.length ? uDesc.map(u => u + ' → ' + (ondeUc(u) || 'não está nas Cobranças')).join(', ') : 'nenhuma'));
  try {   // cadastro atual do cliente no Asaas (pode ter mudado depois que o pagamento foi lido)
    const ch = asaasChave_(); let cid = String(o['Cliente ID (Asaas)'] || '').trim();
    if (ch && (!cid || !p.valorOrig)) { const pg = asaasGet_('/payments/' + encodeURIComponent(id), ch); if (!cid) cid = String(pg.customer || '');
      if (!p.valorOrig) p.valorOrig = Number(pg.originalValue) || 0; }
    if (cid) p.cid = cid;
    if (ch && cid) { const cl = asaasCliente_(cid, ch, {}); p.obs = cl.obs || '';
      if (cl.nome && cl.nome !== p.nome) { passos.push('Nome no Asaas agora: "' + cl.nome + '" (era "' + p.nome + '")'); p.nome = cl.nome; }
      if (cl.doc && cl.doc !== p.doc) { passos.push('CPF/CNPJ no Asaas agora: ' + cl.doc.length + ' dígitos (mudou)'); p.doc = cl.doc; }
      const uObs = asaasUcsDoTexto_(p.obs); passos.push('UC em Empresa/Observações do Asaas: ' + (uObs.length ? uObs.map(u => u + ' → ' + (ondeUc(u) || 'não está nas Cobranças')).join(', ') : (p.obs ? 'nenhuma (texto: "' + p.obs.slice(0, 60) + '")' : 'campos vazios')));
    }
  } catch (e) { passos.push('Não consegui ler o cliente no Asaas agora: ' + e.message); }
  const brl = v => 'R$ ' + Number(v).toFixed(2).replace('.', ',');
  passos.push('Valor: pago ' + brl(p.valor) + (p.valorOrig > 0 && Math.abs(p.valorOrig - p.valor) > 0.009
    ? ' · original ' + brl(p.valorOrig) + (p.valor > p.valorOrig ? ' (juros/multa ' : ' (desconto ') + brl(Math.abs(p.valor - p.valorOrig)) + ')' : ' (sem juros nem desconto)')
    + ' · vencimento ' + p.venc.split('-').reverse().join('/'));
  try {   // a cobrança do GDASH com esse mesmo pagamento (só a última leitura guardada, sem chamar a API)
    const g = gdashLer_().find(x => x.pay === id);
    if (g) { p.gd = g.ucs; p.gdRef = g.ref; p.gdV = g.v; passos.push('GDASH: cobrança ' + brl(g.v) + ' · venc. ' + g.venc.split('-').reverse().join('/') + ' · ref. ' + (g.ref || '?') + ' · UC ' + g.ucs.join(' / ') + ' → ' + (g.ucs.map(u => ondeUc(dig(u))).filter(Boolean)[0] || 'UC não está nas Cobranças nem no cadastro do portal')); }
    else passos.push('GDASH: nenhuma cobrança com esse pagamento (aba GDASH Cobranças)');
  } catch (e) {}
  try {   // parcelamento (cartão em 4x…): a soma das parcelas é que paga a cobrança
    const ch = asaasChave_(); let inst = String(o['Parcelamento (Asaas)'] || '').trim();
    if (!inst && ch && /Parcela\s+\d+\s+de\s+\d+/i.test(p.desc)) inst = String(asaasGet_('/payments/' + encodeURIComponent(id), ch).installment || '');
    if (inst || /Parcela\s+\d+\s+de\s+\d+/i.test(p.desc)) { p.parc = asaasParcelamento_(inst, ch, {}, p);
      if (p.parc) passos.push('Parcelamento: ' + p.parc.n + ' parcelas, soma ' + brl(p.parc.total) + (p.parc.estimado ? ' (estimada: valor × parcelas da descrição)' : '') + (p.parc.venc1 ? ' · 1º vencimento ' + p.parc.venc1.split('-').reverse().join('/') : '')); }
  } catch (e) { passos.push('Não consegui ler o parcelamento no Asaas: ' + e.message); }
  const uNome = asaasUcsDoTexto_(p.nome); passos.push('UC no nome do cliente: ' + (uNome.length ? uNome.map(u => u + ' → ' + (ondeUc(u) || 'não está nas Cobranças')).join(', ') : 'nenhuma'));
  passos.push('CPF/CNPJ no cadastro/GDASH/faturas: ' + (ks(B.docK, p.doc).join(', ') || 'não achado'));
  passos.push('Pagamento anterior do mesmo cliente: ' + ((ks(B.vincDoc, p.doc).concat(ks(B.vincNome, asaasNome_(p.nome)))).join(', ') || 'nenhum'));
  const nn = asaasNome_(p.nome);
  passos.push('Nome no GDASH ("' + nn + '"): ' + (ks(B.gdNome, nn).join(', ') || 'não achado'));
  passos.push('Nome nas Cobranças/cadastro: ' + (ks(B.nomeK, nn).join(', ') || 'não achado'));
  if (shG && nG) {   // quem do GDASH tem nome parecido (para ver se é diferença de escrita)
    const g = lerAbaCob_(shG).filter(x => { const a = asaasNome_(x['Nome do cliente']); return a && (a.indexOf(nn.slice(0, 12)) >= 0 || nn.indexOf(a.slice(0, 12)) >= 0); }).slice(0, 4);
    g.forEach(x => passos.push('  GDASH parecido: "' + x['Nome do cliente'] + '" · CPF/CNPJ ' + x['CPF/CNPJ'] + ' · UC ' + x['UC'] + ' / ' + x['Nova UC'] + ' → chave nas Cobranças: ' + (ondeUc(dig(x['Nova UC'])) || ondeUc(dig(x['UC'])) || 'UC NÃO ESTÁ nas Cobranças nem no cadastro do portal')));
  }
  const jaD = {}; lerAbaCob_(SpreadsheetApp.getActive().getSheetByName(ABA_ASAAS)).forEach(x => { const i = String(x['ID Asaas'] || '').trim(); if (i) jaD[i] = x; });
  const r0 = asaasCasar_(p, B), r = asaasEhEste_(id, p, r0, jaD);
  const vezes = lerAbaCob_(SpreadsheetApp.getActive().getSheetByName(ABA_ASAAS)).filter(x => String(x['ID Asaas'] || '').trim() === id).length;
  if (vezes > 1) passos.push('⚠️ Este pagamento aparece ' + vezes + ' vezes na aba ' + ABA_ASAAS + ' (a próxima consulta ao Asaas apaga a linha repetida)');
  if (r0.cPaga) {
    const outros = Object.keys(jaD).filter(i => i !== id && String(jaD[i]['Resultado']).trim() === ASAAS_RES_.marcada &&
      asaasCobrePag_(jaD[i]).indexOf(r0.k + '|' + r0.cPaga) >= 0);
    passos.push('A cobrança de ' + r0.cPaga + ' foi marcada paga em ' + String(r0.pagaEm || '?').split('-').reverse().join('/') + ' por "' + (r0.pagaPor || '?') + '"' +
      ' · este pagamento foi pago em ' + p.pago.split('-').reverse().join('/') + (r0.pagaEm === p.pago ? ' (mesmo dia)' : ' (outro dia)'));
    // cada pagamento lado a lado (vencimento, data, forma, situação, quem ligou, cobrança do GDASH) para ver qual dos dois sobrou
    let G = []; try { G = gdashLer_(); } catch (e) {}
    const tt = x => String(x == null ? '' : x).trim(), dBRo = s => s ? String(s).slice(0, 10).split('-').reverse().join('/') : '?';
    const ST_AS = { RECEIVED: 'recebida', CONFIRMED: 'confirmada (o dinheiro ainda não caiu)', RECEIVED_IN_CASH: 'recebida em dinheiro (marcada à mão no Asaas)',
      REFUNDED: 'estornada', REFUND_REQUESTED: 'estorno pedido', REFUND_IN_PROGRESS: 'estorno em andamento', CHARGEBACK_REQUESTED: 'chargeback pedido',
      CHARGEBACK_DISPUTE: 'chargeback em disputa', DUNNING_RECEIVED: 'recebida pela negativação' };
    const FORMA_AS = { BOLETO: 'boleto', PIX: 'Pix', CREDIT_CARD: 'cartão', UNDEFINED: 'boleto ou Pix' };
    const gDe = i => G.find(y => y.pay === i);
    const descPag = (i, x) => { const g = gDe(i), st = tt(x['Situação no Asaas']), fm = tt(x['Forma']), ds = tt(x['Descrição']);
      return i + ' · ' + tt(x['Cliente (Asaas)']) + ' · ' + brl(Number(x['Valor (R$)']) || 0) + ' · venc. ' + dBRo(iso(x['Vencimento'])) + ' · pago em ' + dBRo(iso(x['Pago em'])) +
        (fm ? ' · ' + (FORMA_AS[fm] || fm) : '') + (st ? ' · ' + (ST_AS[st] || st) + ' (quando o portal leu)' : '') + (ds ? ' · descrição "' + ds + '"' : '') +
        (tt(x['Resolvido por']) ? ' · ligado por ' + tt(x['Resolvido por']) : '') +
        ' · GDASH: ' + (g ? 'cobrança ' + brl(g.v) + ' ref. ' + (g.ref || '?') + ' venc. ' + dBRo(g.venc) + ' UC ' + g.ucs.join(' / ') : 'nenhuma cobrança com esse pagamento'); };
    passos.push('Outros pagamentos do Asaas ligados nessa cobrança: ' + (outros.length ? outros.map(i => descPag(i, jaD[i])).join(' | ') : 'nenhum'));
    if (outros.length) {
      passos.push('Este pagamento: ' + descPag(id, o));
      const gE = gDe(id), emDin = x => tt(x['Situação no Asaas']) === 'RECEIVED_IN_CASH';
      const autoDup = x => /gerada e recebida automaticamente/i.test(tt(x['Descrição']));
      outros.forEach(i => {
        const x = jaD[i], gO = gDe(i), mesmoV = Math.abs((Number(x['Valor (R$)']) || 0) - p.valor) <= 0.05, mesmoDia = iso(x['Pago em']) === p.pago;
        const c = gE && !gO ? 'este pagamento é o boleto do GDASH e o ' + i + ' não tem cobrança no GDASH' + (autoDup(x) ? '' : ' (criado à mão no Asaas?)')
          : !gE && gO ? 'o ' + i + ' é o boleto do GDASH e este pagamento não tem cobrança no GDASH' + (autoDup(o) ? '' : ' (criado à mão no Asaas?)')
          : gE && gO ? (gE.ref === gO.ref ? 'os dois são boletos do GDASH da mesma referência (' + (gE.ref || '?') + '): o GDASH tinha duas cobranças iguais'
            : 'os dois são boletos do GDASH, de referências diferentes (este ' + (gE.ref || '?') + ', o outro ' + (gO.ref || '?') + '): um deles pode ser de outro mês')
          : 'nenhum dos dois tem cobrança no GDASH';
        const din = [emDin(o) ? 'este pagamento' : '', emDin(x) ? 'o ' + i : ''].filter(Boolean);
        passos.push('Comparação com ' + i + ': ' + (mesmoV ? 'mesmo valor' : 'valores diferentes') + (mesmoDia ? ', pagos no mesmo dia' : ', pagos em dias diferentes') + '; ' + c + '.' +
          (din.length ? ' ⚠️ ' + din.join(' e ') + (din.length > 1 ? ' foram marcados' : ' foi marcado') + ' "recebido em dinheiro" à mão no Asaas: confira se entrou dinheiro de verdade.'
            : mesmoV ? ' Se os dois estão como recebidos no Asaas, com o dinheiro na conta, o cliente pagou duas vezes.' : '') +
          (autoDup(x) || autoDup(o) ? ' 👉 ' + (autoDup(x) ? 'O ' + i : 'Este pagamento') + ' não é uma cobrança feita por nós: é um registro que o próprio Asaas cria'
            + ' sozinho quando entra um segundo pagamento de uma cobrança que já estava paga (ex.: o cliente pagou o Pix e também o boleto da mesma fatura).'
            + ' Ou seja, o cliente pagou a mesma fatura duas vezes e ' + (autoDup(x) ? 'este pagamento' : 'o ' + i) + ' é o original.'
            + ' O que fazer: confira no extrato do Asaas se entraram os dois valores; depois devolva o valor a mais (estorno) ou abata na próxima cobrança,'
            + ' e use "Ignorar" no pagamento a mais, escrevendo o motivo.' : ''));
      });
    }
    const xC = (B.porK[r0.k] || []).find(y => y.c === r0.cPaga) || {};
    const bm = asaasBaixaMao_(p, { k: r0.k, c: r0.cPaga, vals: xC.vals || [], refs: xC.refs || [], paga: r0.pagaEm, pagaPor: r0.pagaPor }, B), dBR = s => String(s || '?').split('-').reverse().join('/');
    if (bm) {
      passos.push('Baixa à mão no GDASH em ' + dBR(r0.pagaEm) + ': ' + (bm.mao.length ? bm.mao.map(g => brl(g.v) + ' · ref. ' + (g.ref || '?') + ' · venc. ' + dBR(g.venc) + ' · sem boleto do Asaas' +
        (bm.maoIgual.indexOf(g) >= 0 ? ' (mesma referência e valor da cobrança do boleto)' : bm.maoOutraRef.indexOf(g) >= 0 ? ' (OUTRA referência: não é a cobrança de ' + r0.cPaga + ')' : ' (outro valor)')).join(' | ') : 'não achei na aba GDASH Cobranças'));
      if (bm.ligadosX.length) passos.push('Outros pagamentos do Asaas ligados a ' + r0.cPaga + ': ' + bm.ligadosX.map(q => brl(q.v) + ' em ' + dBR(q.pago) + ' (' + q.id + ')').join(' | '));
      passos.push('Dinheiro no Asaas de ' + bm.antes + ' dias antes a ' + bm.depois + ' dias depois da baixa (do cliente, fora o já ligado a outra cobrança; ou Pix de outra pessoa com o mesmo valor): ' +
        (bm.din.length ? bm.din.map(q => brl(q.v) + ' em ' + dBR(q.pago) + (q.outraPessoa ? ' de ' + (q.nome || 'outra pessoa') : '') + ' (' + q.id + ')').join(' | ') : 'nenhum') +
        (bm.cobre ? '' : bm.semCobertura ? ' · ⚠️ o portal só tem os pagamentos do Asaas de ' + dBR(B.asDesde) + ' em diante: não dá para confirmar'
          : ' · ⚠️ nenhum pagamento do Asaas (de ninguém) nesse período: pode faltar leitura, não dá para confirmar'));
      passos.push('Conferência automática: ' + (bm.semDinheiro ? 'não é duplicidade (este pagamento é o da cobrança)' : bm.marcaErrada ? 'a marca de paga de ' + r0.cPaga + ' veio da baixa de outra cobrança: este pagamento é o dela (troca a marca do GDASH por este pagamento)' : 'não dá para confirmar sozinho (veja acima)') + '. Dinheiro que entrou fora do Asaas (transferência para o banco) o portal não vê.');
    }
  }
  if (r.k) {
    // "em aberto" = o portal não marcou paga (Asaas, GDASH ou à mão). A planilha de controle pode já dizer PAGO (pago antes de o
    // portal ler o Asaas, ou fora dele): mostra para não confundir. A conferência não usa o STATUS da planilha.
    const stP = x => !x.planPago ? '' : x.planPago === x.plan ? ' (planilha: PAGO)' : ' (planilha: PAGO em ' + x.planPago + ' de ' + x.plan + ' linhas)';
    const ab = (B.porK[r.k] || []).filter(x => !x.paga), nPP = ab.filter(x => x.planPago && x.planPago === x.plan).length;
    const cs = ab.map(x => x.c + ': ' + (x.vals.length ? x.vals.map(v => 'R$ ' + v.toFixed(2)).join(' / ') : 'sem valor') + (x.vencs.length ? ' · venc. ' + x.vencs.join(' / ') : '') + (x.refs && x.refs.length ? ' · ref. RGE ' + x.refs.join(' / ') : '') + stP(x));
    passos.push('Cobranças em aberto desse cliente (sem marca de paga no portal): ' + (cs.join(' | ') || 'nenhuma') +
      (nPP ? ' · ' + nPP + (nPP === 1 ? ' delas já está PAGO' : ' delas já estão PAGO') + ' na planilha de controle (pago antes de o portal ler o Asaas, ou fora dele)' : ''));
  }
  // de onde vem o valor de cada cobrança: o mês ligado, o mês escrito na descrição e os em aberto
  const kO = r.k || (ks(B.docK, p.doc)[0] || ''), mD = asaasMesDoTexto_(p.desc);
  if (kO) (B.porK[kO] || []).filter(x => x.c === r.c || x.c === mD || !x.paga).sort((a, b) => a.c < b.c ? -1 : 1).forEach(x => {
    passos.push('De onde vem o valor de ' + x.c + (x.c === mD ? ' (mês da descrição)' : '') + ': ' + ((x.fontes || []).join(' · ') || 'nenhuma aba tem valor'));
  });
  passos.push('Resultado agora: ' + (r.res === 'amais' ? ASAAS_RES_.amais : r.res) + ' · ' + r.motivo + (r.k ? ' (UC ' + r.k + (r.c ? ', ' + r.c : '') + ')' : ''));
  return { ok: true, passos: passos, r: r };
}

/** UCs escritas num texto: a nova (1.582.204.001-75 ou 1582204001-75), a antiga de 10 dígitos (3090667471) ou depois de "UC". */
/** UC no formato da RGE/CPFL: antiga (10 dígitos, começa com 30 ou 40) ou nova (1.234.567.001-23). */
function asaasUcFormatoOk_(u) { const d = String(u || '').replace(/\D/g, ''); return /^(30|40)\d{8}$/.test(d) || /^\d{4,7}00\d\d{2}$/.test(d); }
/** Palavras que identificam um nome (sem LTDA, DA, DE…), para comparar o nome do Asaas com o do portal. */
function asaasPalavras_(n) { return asaasNome_(n).split(' ').filter(w => w.length >= 3 && !/^(DAS|DOS|COM|PARA|SOLAR|ENERGIA|USINA)$/.test(w) && !/^\d+$/.test(w)); }
function asaasUcsDoTexto_(t) {
  t = String(t || ''); const out = {};
  (t.match(/\d{1,3}(?:\.?\d{3}){2}\.?00\d-?\d{2}/g) || []).forEach(x => { out[x.replace(/\D/g, '')] = true; });
  (t.match(/\b(?:30|40)\d{8}\b/g) || []).forEach(x => { out[x] = true; });
  (t.match(/\bUC\s*[:nº°.-]*\s*([\d.\-\/]{7,20})/gi) || []).forEach(x => { const d = x.replace(/^\D+/, '').replace(/\D/g, ''); if (d.length >= 7) out[d] = true; });
  return Object.keys(out);
}
/** Liga um pagamento (p = { valor, venc, pago, doc, nome, ext, desc }) a uma cobrança. Devolve { res, k, c, motivo }. */
function asaasCasar_(p, B) {
  if (asaasAutoDup_(p.desc)) {   // registro automático de duplicidade do Asaas: nunca liga em cobrança; só acha o cliente
    const r0 = asaasCasar0_(p, B), nr = (/\bNr\.?\s*(\d+)/i.exec(String(p.desc || '')) || [])[1];
    return { res: 'amais', k: r0.k || '', motivo: 'registro automático do Asaas: o cliente pagou duas vezes a mesma cobrança' + (nr ? ' (Nr. ' + nr + ' no Asaas)' : '') +
      ', por exemplo o Pix e o boleto. Esse dinheiro é do cliente: devolva ou abata numa próxima cobrança e marque aqui o que foi feito' };
  }
  const r = asaasCasar0_(p, B);
  if (r.res === 'marcada' && p.valorOrig > 0 && Math.abs(p.valorOrig - p.valor) > 0.009)
    r.motivo += ' · pago R$ ' + p.valor.toFixed(2).replace('.', ',') + (p.valor > p.valorOrig ? ' com juros/multa' : ' com desconto') + ' sobre R$ ' + p.valorOrig.toFixed(2).replace('.', ',');
  return r;
}
function asaasCasar0_(p, B) {
  const ucK = u => B.ucK[u] || (B.ucCad || {})[u] || '';   // UC das Cobranças ou só do cadastro do portal (cliente que não está na planilha de controle)
  const dias = (a, b) => Math.abs(Date.parse(a + 'T12:00:00') - Date.parse(b + 'T12:00:00')) / 864e5;
  let ks = [], via = '';
  // 1º: a cobrança do GDASH com o mesmo id de pagamento do Asaas diz a UC (só as UCs que o portal conhece)
  if (p.gd && p.gd.length) { const g = {}; p.gd.forEach(u => { const k = ucK(String(u).replace(/\D/g, '')); if (k) g[k] = true; });
    if (Object.keys(g).length) { ks = Object.keys(g); via = 'GDASH (mesmo pagamento)'; } }
  const extUc = String(p.ext || '').replace(/\D/g, '');
  if (!ks.length && extUc.length >= 7 && ucK(extUc)) { ks = [ucK(extUc)]; via = 'referência externa'; }
  // UC escrita na descrição da cobrança, no nome do cliente ou nos campos Empresa/Observações do cliente no Asaas (ex.: "UC 3082102653")
  [['desc', 'número da UC na descrição'], ['nome', 'número da UC no nome do cliente'], ['obs', 'número da UC no cadastro do Asaas (Empresa/Observações)']].forEach(([campo, rotulo]) => {
    if (ks.length || !p[campo]) return;
    const achadas = asaasUcsDoTexto_(p[campo]).filter(u => ucK(u));
    if (achadas.length) { ks = Object.keys(achadas.reduce((a, u) => { a[ucK(u)] = true; return a; }, {})); via = rotulo; }
  });
  if (!ks.length && p.doc && B.docK[p.doc]) { ks = Object.keys(B.docK[p.doc]); via = 'CPF/CNPJ'; }
  if (!ks.length && p.doc && B.vincDoc && B.vincDoc[p.doc]) { ks = Object.keys(B.vincDoc[p.doc]); via = 'pagamento anterior do mesmo cliente'; }
  if (!ks.length && B.vincNome && B.vincNome[asaasNome_(p.nome)]) { ks = Object.keys(B.vincNome[asaasNome_(p.nome)]); via = 'pagamento anterior do mesmo cliente'; }
  if (!ks.length && B.gdNome && B.gdNome[asaasNome_(p.nome)]) { ks = Object.keys(B.gdNome[asaasNome_(p.nome)]); via = 'cadastro do GDASH'; }
  if (!ks.length && B.nomeK[asaasNome_(p.nome)]) { ks = Object.keys(B.nomeK[asaasNome_(p.nome)]); via = 'nome'; }
  if (!ks.length) {   // nome com duas partes ("CASA DAS LINGUICAS LTDA / LAIR DA SILVA RIBAS"): cada parte, e o nome do portal dentro do nome do Asaas
    const partes = String(p.nome || '').split(/\s*\/\s*|\s+[-–]\s+/).map(asaasNome_).filter(x => x.length >= 5);
    partes.forEach(x => { if (!ks.length && B.nomeK[x]) ks = Object.keys(B.nomeK[x]); });
    if (!ks.length) {
      const tudo = ' ' + asaasNome_(p.nome) + ' ', ach = {};
      Object.keys(B.nomeK).forEach(n => { if (n.length >= 10 && tudo.indexOf(' ' + n + ' ') >= 0) Object.keys(B.nomeK[n]).forEach(k => { ach[k] = true; }); });
      if (Object.keys(ach).length === 1) ks = Object.keys(ach);
    }
    if (ks.length) via = 'nome';
  }
  if (!ks.length) return { res: 'conferir', motivo: 'cliente do Asaas não encontrado no portal' + (p.doc ? ' (o CPF/CNPJ não está no cadastro)' : '') };
  // parcelamento (cartão em 4x…): a SOMA das parcelas paga uma cobrança. Procura a cobrança do cliente com o valor total,
  // de até 4 meses antes a 1 mês depois do 1º vencimento; as outras parcelas ligam na mesma cobrança (não é duplicidade).
  if (p.parc && p.parc.n > 1 && p.parc.total > 0) {
    const P = p.parc, v1 = P.venc1 || p.venc, alvP = [P.total], brlP = v => 'R$ ' + Number(v).toFixed(2).replace('.', ',');
    if (P.totalOrig > 0 && Math.abs(P.totalOrig - P.total) > 0.009) alvP.push(P.totalOrig);
    const miP = s => Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7)), dm = x => miP(x.c) - miP(v1.slice(0, 7));
    const bateP = x => x.vals.some(v => alvP.some(a => Math.abs(v - a) <= Math.max(0.05, a * 0.005)));
    const dist = x => x.vencs.length ? Math.min.apply(null, x.vencs.map(v => dias(v, v1))) : Math.abs(dm(x)) * 30 + 15;
    const todasP = [].concat.apply([], ks.map(k => B.porK[k] || [])).filter(x => bateP(x) && dm(x) >= -4 && dm(x) <= 1);
    const ab = todasP.filter(x => !x.paga).sort((a, b) => dist(a) - dist(b));
    const lig = todasP.filter(x => x.paga && /^Asaas/.test(x.pagaPor || '')).sort((a, b) => dist(a) - dist(b));
    const txt = 'parcelado em ' + P.n + 'x (soma ' + brlP(P.total) + (P.estimado ? ', estimada pela descrição' : '') + ')';
    if (ab.length === 1 || (ab.length > 1 && dist(ab[0]) < dist(ab[1]))) return { res: 'marcada', k: ab[0].k, c: ab[0].c, parc: P.id || 'x', motivo: 'pelo ' + via + ', ' + txt + ' = cobrança de ' + ab[0].c };
    if (!ab.length && lig.length) return { res: 'marcada', k: lig[0].k, c: lig[0].c, parc: P.id || 'x', motivo: 'pelo ' + via + ', ' + txt + ' = cobrança de ' + lig[0].c + ' (já ligada por outra parcela)' };
    // cliente com várias UCs: o parcelamento pode pagar a SOMA das cobranças do mesmo mês (uma por UC)
    if (!ab.length && !lig.length && ks.length > 1) {
      const meses = {};
      [].concat.apply([], ks.map(k => B.porK[k] || [])).filter(x => x.vals.length && dm(x) >= -4 && dm(x) <= 1).forEach(x => { (meses[x.c] = meses[x.c] || []).push(x); });
      const bateS = l => [0, 1].some(j => { const s = l.reduce((a, x) => a + x.vals[j ? x.vals.length - 1 : 0], 0); return alvP.some(a => Math.abs(s - a) <= Math.max(0.05, a * 0.005)); });
      const okM = Object.keys(meses).filter(c => meses[c].length > 1 && bateS(meses[c]));
      if (okM.length === 1) {
        const l = meses[okM[0]], abL = l.filter(x => !x.paga), asL = l.filter(x => x.paga && /^Asaas/.test(x.pagaPor || ''));
        const ucsT = l.length + ' UCs (' + l.map(x => x.k).join(', ') + ')';
        if (abL.length === l.length) return { res: 'marcada', k: l[0].k, c: l[0].c, mais: l.slice(1).map(x => ({ k: x.k, c: x.c })), parc: P.id || 'x',
          motivo: 'pelo ' + via + ', ' + txt + ' = soma das cobranças de ' + okM[0] + ' das ' + ucsT };
        if (asL.length === l.length) return { res: 'marcada', k: l[0].k, c: l[0].c, parc: P.id || 'x', motivo: 'pelo ' + via + ', ' + txt + ' = soma das cobranças de ' + okM[0] + ' das ' + ucsT + ' (já ligadas por outra parcela)' };
        if (!abL.length) return { res: 'ja', k: l[0].k, c: l[0].c, motivo: 'pelo ' + via + ', ' + txt + ' = soma das cobranças de ' + okM[0] + ' das ' + ucsT + ', que já estavam marcadas pagas' };
      }
    }
    // o mês escrito na descrição ("Parcela 1 de 4. setembro 26", "ref 09/2026"): a cobrança desse mês, mesmo com o valor do Asaas
    // diferente do portal (até 20% para mais ou para menos: cobrança emitida com outro cálculo, ajuste…). O motivo mostra a diferença.
    const mesDesc = asaasMesDoTexto_(p.desc);
    if (mesDesc) {
      // primeiro a cobrança DESSE mês; só sem ela vale a que tem a referência da RGE desse mês (dezembro pode cobrar a conta de setembro)
      const todasM = [].concat.apply([], ks.map(k => B.porK[k] || [])), doMesC = todasM.filter(x => x.c === mesDesc);
      const doMes = doMesC.length ? doMesC : todasM.filter(x => (x.refs || []).indexOf(mesDesc) >= 0);
      const cabe = x => x.vals.some(v => v > 0 && P.total >= v * 0.8 && P.total <= v * 1.2);
      const cM = doMes.filter(cabe);
      if (cM.length === 1) {
        const x = cM[0], v = x.vals.filter(v => v > 0 && P.total >= v * 0.8 && P.total <= v * 1.2)[0], dif = P.total - v;
        const tM = 'pelo ' + via + ', ' + txt + ' = cobrança de ' + x.c + ' (mês na descrição)' + (Math.abs(dif) > 0.05 ? '; valor diferente: portal ' + brlP(v) + ', Asaas ' + brlP(P.total) + ' (diferença ' + brlP(Math.abs(dif)) + (dif > 0 ? ' a mais no Asaas)' : ' a menos no Asaas)') : '');
        if (!x.paga) return { res: 'marcada', k: x.k, c: x.c, parc: P.id || 'x', motivo: tM };
        if (/^Asaas/.test(x.pagaPor || '')) return { res: 'marcada', k: x.k, c: x.c, parc: P.id || 'x', motivo: tM + ' (já ligada por outra parcela)' };
        return { res: 'ja', k: x.k, c: x.c, motivo: tM + ', que já estava marcada paga em ' + x.paga.split('-').reverse().join('/') + (x.pagaPor ? ' (' + x.pagaPor + ')' : '') };
      }
    }
    const outraP = todasP.filter(x => x.paga && !/^Asaas/.test(x.pagaPor || '')).sort((a, b) => dist(a) - dist(b));
    if (!ab.length && outraP.length) return { res: 'ja', k: outraP[0].k, c: outraP[0].c, motivo: 'pelo ' + via + ', ' + txt + ' = cobrança de ' + outraP[0].c + ', que já estava marcada paga em ' + outraP[0].paga.split('-').reverse().join('/') + (outraP[0].pagaPor ? ' (' + outraP[0].pagaPor + ')' : '') };
    const k1p = ks.length === 1 ? ks[0] : '';
    // para a equipe ver o porquê: as cobranças do cliente perto do 1º vencimento, com valor e situação
    const vizP = [].concat.apply([], ks.map(k => B.porK[k] || [])).filter(x => dm(x) >= -5 && dm(x) <= 2).sort((a, b) => a.c < b.c ? -1 : 1)
      .map(x => x.c + ' ' + (x.vals.length ? x.vals.map(brlP).join('/') : 'sem valor') + (x.paga ? ' (paga ' + x.paga.split('-').reverse().join('/') + ')' : ''));
    const vizT = vizP.length ? '. Cobranças do cliente: ' + vizP.join('; ') : '. O cliente não tem cobrança no portal de ' + v1.slice(0, 7);
    if (ab.length > 1) return { res: 'conferir', k: k1p, motivo: 'cliente achado pelo ' + via + ', ' + txt + ': mais de uma cobrança em aberto com esse valor total (' + ab.map(x => x.c).join(', ') + ')' };
    return { res: 'conferir', k: k1p, motivo: 'cliente achado pelo ' + via + ', ' + txt + ': nenhuma cobrança com esse valor total perto do 1º vencimento (' + v1.split('-').reverse().join('/') + ')' + vizT };
  }
  const mesV = p.venc.slice(0, 7), alvos = [p.valor];
  if (p.valorOrig > 0 && Math.abs(p.valorOrig - p.valor) > 0.009) alvos.push(p.valorOrig);   // pago com juros/multa ou desconto
  const bate = (v, a) => Math.abs(v - a) <= Math.max(0.05, a * 0.005);
  const ok = x => x.vals.some(v => alvos.some(a => bate(v, a)));
  const mi = s => Number(s.slice(0, 4)) * 12 + Number(s.slice(5, 7));
  const perto = x => x.vencs.some(v => dias(v, p.venc) <= 7) || x.c === mesV || (!x.vencs.length && Math.abs(mi(x.c) - mi(mesV)) <= 1);
  const exato = x => x.vencs.some(v => v === p.venc);
  const todas = [].concat.apply([], ks.map(k => B.porK[k] || []));
  const abertas = todas.filter(x => !x.paga), cand = abertas.filter(x => ok(x) && perto(x));
  let esc = null;
  if (cand.length === 1) esc = cand[0];
  else if (cand.length > 1) { const ex = cand.filter(exato); if (ex.length === 1) esc = ex[0]; }
  if (esc && via === 'nome' && !(ok(esc) && exato(esc))) esc = null;   // só pelo nome: exige valor e vencimento exatos
  if (esc) return { res: 'marcada', k: esc.k, c: esc.c, motivo: 'pelo ' + via + ', valor e vencimento' };
  // pelo GDASH o cliente é certo (mesmo pagamento): o vencimento do Asaas pode ser outro (cobrança atrasada ou adiantada).
  // Vale a cobrança em aberto com o MESMO valor até 3 meses antes ou depois; com mais de uma, a de vencimento mais perto.
  if (/^GDASH/.test(via)) {
    const c2 = abertas.filter(x => ok(x) && Math.abs(mi(x.c) - mi(mesV)) <= 3);
    const dist = x => x.vencs.length ? Math.min.apply(null, x.vencs.map(v => dias(v, p.venc))) : Math.abs(mi(x.c) - mi(mesV)) * 30 + 15;
    c2.sort((a, b) => dist(a) - dist(b));
    if (c2.length === 1 || (c2.length > 1 && dist(c2[0]) < dist(c2[1]))) {
      const x = c2[0], vc = x.vencs[0] ? x.vencs[0].split('-').reverse().join('/') : x.c.split('-').reverse().join('/');
      return { res: 'marcada', k: x.k, c: x.c, motivo: 'pelo GDASH (mesmo pagamento) e mesmo valor; vencimento diferente (Asaas ' + p.venc.split('-').reverse().join('/') + ', portal ' + vc + ')' };
    }
  }
  // versão 88: o GDASH diz o mesmo pagamento e a referência da conta da RGE que ele cobrou (ex.: 08/2026). Se o valor original
  // do Asaas é o que o GDASH cobrou, liga na cobrança em aberto do cliente com essa mesma referência, mesmo com o valor do portal
  // diferente (o GDASH calcula a cobrança e o portal/planilha às vezes dão outro valor: refaturamento, ajuste…).
  const brl = v => 'R$ ' + Number(v).toFixed(2).replace('.', ',');
  const gdRefBR = /^\d{4}-\d{2}$/.test(p.gdRef || '') ? p.gdRef.slice(5) + '/' + p.gdRef.slice(0, 4) : '';
  let semRef = '';
  if (/^GDASH/.test(via) && gdRefBR && p.gdV > 0 && ![p.valor, p.valorOrig].some(a => a > 0 && bate(a, p.gdV))) semRef = ' (o GDASH cobrou ' + brl(p.gdV) + ', diferente do valor do Asaas)';
  else if (/^GDASH/.test(via) && gdRefBR && p.gdV > 0) {
    const temRef = x => (x.refs || []).indexOf(p.gdRef) >= 0, c3 = abertas.filter(temRef), pg3 = todas.filter(x => x.paga && temRef(x));
    if (c3.length === 1) {
      const x = c3[0];
      return { res: 'marcada', k: x.k, c: x.c, motivo: 'pelo GDASH (mesmo pagamento) e mesma referência da RGE (' + gdRefBR + ')' +
        (x.vals.length && !ok(x) ? '; valor diferente: GDASH cobrou ' + brl(p.gdV) + ', portal ' + brl(x.vals[0]) : '') };
    }
    if (!c3.length && pg3.length) {
      const bm = asaasBaixaMao_(p, pg3[0], B), dBR = s => s.split('-').reverse().join('/');
      if (bm && bm.semDinheiro) return { res: 'ja', k: pg3[0].k, c: pg3[0].c, cPaga: pg3[0].c, pagaEm: pg3[0].paga, pagaPor: pg3[0].pagaPor || '',
        motivo: 'pelo GDASH é a referência ' + gdRefBR + '; o GDASH tinha duas cobranças dela de ' + brl(bm.maoIgual[0].v) + ': uma sem boleto, baixada à mão em ' +
          dBR(pg3[0].paga) + ', e a do boleto, que este pagamento pagou. Não entrou dinheiro do cliente no Asaas de ' + bm.antes + ' dias antes a ' + bm.depois +
          ' dias depois da baixa: este é o pagamento da cobrança de ' + pg3[0].c + ', não é duplicidade' };
      // a marca de paga veio da baixa à mão de OUTRA cobrança do GDASH (outra referência): este é o pagamento desta. Troca a
      // marca do GDASH pela deste pagamento (data e origem certas); só troca marca "GDASH (paga à mão…)", nunca a de uma pessoa.
      if (bm && bm.marcaErrada) return { res: 'marcada', k: pg3[0].k, c: pg3[0].c, trocaGdash: true, cPaga: pg3[0].c, pagaEm: pg3[0].paga, pagaPor: pg3[0].pagaPor || '',
        motivo: 'pelo GDASH (mesmo pagamento) e mesma referência da RGE (' + gdRefBR + '). A cobrança de ' + pg3[0].c + ' estava marcada paga por engano: a baixa à mão no GDASH em ' +
          dBR(pg3[0].paga) + ' foi de outra cobrança (' + bm.maoOutraRef.map(g => brl(g.v) + ' ref. ' + g.ref.slice(5) + '/' + g.ref.slice(0, 4)).join(', ') +
          '). Nenhum outro pagamento do cliente no Asaas para esta cobrança: este é o pagamento dela' };
      const r = { res: 'conferir', k: pg3[0].k, cPaga: pg3[0].c, pagaEm: pg3[0].paga, pagaPor: pg3[0].pagaPor || '', motivo: 'pelo GDASH é a referência ' + gdRefBR + ', mas essa cobrança já está paga (' + pg3[0].c + ' em ' + pg3[0].paga.split('-').reverse().join('/') + '): possível pagamento em duplicidade' };
      if (bm) r.motivo += bm.ligadosX.length ? ' · outro pagamento do Asaas já está ligado a ela: ' + bm.ligadosX.map(q => brl(q.v) + ' em ' + dBR(q.pago)).join(', ')
        : bm.din.length ? ' · no Asaas entrou dinheiro perto da baixa à mão: ' + bm.din.map(q => brl(q.v) + ' em ' + dBR(q.pago) + (q.outraPessoa ? ' (Pix de ' + (q.nome || 'outra pessoa') + ', mesmo valor)' : '')).join(', ')
        : !bm.mao.length ? ' · não achei na aba GDASH Cobranças a cobrança baixada à mão em ' + dBR(pg3[0].paga)
        : bm.maoOutraRef.length === bm.mao.length && bm.maoMesmaRef.length ? ' · a baixa à mão no GDASH em ' + dBR(pg3[0].paga) + ' foi de outra cobrança (' + bm.mao.map(g => brl(g.v) + ' ref. ' + (g.ref || '?')).join(', ') +
          '), mas há cobrança da referência ' + gdRefBR + ' baixada à mão no GDASH em ' + bm.maoMesmaRef.map(g => dBR(g.pago)).join(', ')
        : !bm.maoIgual.length && bm.maoOutraRef.length < bm.mao.length ? ' · a cobrança baixada à mão no GDASH em ' + dBR(pg3[0].paga) + ' é de outra referência ou outro valor (' + bm.mao.map(g => brl(g.v) + ' ref. ' + (g.ref || '?')).join(', ') + ')'
        : bm.semCobertura ? ' · o portal só tem os pagamentos do Asaas de ' + dBR(B.asDesde || '?') + ' em diante: confira no Asaas se entrou dinheiro perto de ' + dBR(pg3[0].paga)
        : ' · o portal não tem nenhum pagamento do Asaas (de ninguém) perto de ' + dBR(pg3[0].paga) + ', pode faltar leitura: confira no Asaas';
      return r;
    }
    if (c3.length > 1) {   // mais de uma com essa referência: vale a de valor bem perto do que o GDASH cobrou, se só uma chega perto
      const dif = x => x.vals.length ? Math.min.apply(null, x.vals.map(v => Math.abs(v - p.gdV) / p.gdV)) : 9;
      const ord = c3.slice().sort((a, b) => dif(a) - dif(b));
      if (dif(ord[0]) <= 0.05 && dif(ord[1]) > 0.15) {
        const x = ord[0], vx = x.vals.slice().sort((a, b) => Math.abs(a - p.gdV) - Math.abs(b - p.gdV))[0];
        return { res: 'marcada', k: x.k, c: x.c, motivo: 'pelo GDASH (mesmo pagamento) e mesma referência da RGE (' + gdRefBR + '); das ' + c3.length +
          ' cobranças com essa referência (' + c3.map(y => y.c).join(', ') + '), só a de ' + x.c + ' tem o valor perto do que o GDASH cobrou (' + brl(p.gdV) + ' × ' + brl(vx) + ')' };
      }
    }
    if (c3.length > 1) return { res: 'conferir', k: c3[0].k, motivo: 'pelo GDASH é a referência ' + gdRefBR + ', mas há ' + c3.length + ' cobranças em aberto com essa referência (' + c3.map(x => x.c).join(', ') + ')' };
    semRef = ' (nenhuma cobrança em aberto com a referência ' + gdRefBR + ' do GDASH)';
  }
  const jaPaga = todas.filter(x => x.paga && ok(x) && perto(x));
  if (jaPaga.length === 1 && /^Asaas/.test(jaPaga[0].pagaPor || '')) return { res: 'conferir', k: jaPaga[0].k, cPaga: jaPaga[0].c, pagaEm: jaPaga[0].paga, pagaPor: jaPaga[0].pagaPor || '', motivo: 'essa cobrança já foi paga por outro pagamento do Asaas: possível pagamento em duplicidade' };
  if (jaPaga.length === 1) return { res: 'ja', k: jaPaga[0].k, c: jaPaga[0].c, motivo: 'a cobrança já estava marcada paga em ' + jaPaga[0].paga.split('-').reverse().join('/') };
  const k1 = ks.length === 1 ? ks[0] : '';
  if (cand.length > 1) return { res: 'conferir', k: k1, motivo: 'mais de uma cobrança do cliente com esse valor e vencimento' };
  if (abertas.some(perto)) return { res: 'conferir', k: k1, motivo: 'cliente achado pelo ' + via + ', mas o valor não bate com a cobrança do mês' + semRef };
  return { res: 'conferir', k: k1, motivo: 'cliente achado pelo ' + via + ', mas não há cobrança em aberto perto desse vencimento' };
}

/** Grava "Paga" em várias cobranças de uma vez (aba Cobranças Andamento). lista = [{ k, c, pago, nome }]. Chamar com o lock. */
function asaasMarcarPagas_(lista, quem) {
  if (!lista.length) return;
  const sh = abaCob_(ABA_COB_AND, COLS_COB_AND);
  const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), col = n => cab.indexOf(n) + 1;
  const linhas = {}; lerAbaCob_(sh).forEach(o => { const ch = String(o['Chave']).trim(); if (ch) linhas[ch] = o; });
  const dt = s => new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)), 12);
  const agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') + ' · ' + quem;
  let prox = Math.max(sh.getLastRow(), 1) + 1;
  lista.forEach(x => {
    const ch = x.k + '|' + x.c; let o = linhas[ch], ln;
    if (o) {
      const jaPaga = o['Paga em'] instanceof Date || String(o['Paga em'] || '').trim();
      // x.troca: a marca era de uma baixa à mão no GDASH de OUTRA cobrança; troca por este pagamento. A de uma pessoa nunca muda.
      if (jaPaga && !(x.troca && /^GDASH \(paga à mão/.test(String(o['Paga por'] || '').trim()))) return;
      ln = o._linha;
    }
    else {
      ln = prox++;
      sh.getRange(ln, col('Chave')).setValue(ch); sh.getRange(ln, col('UC (chave)')).setValue("'" + x.k);
      sh.getRange(ln, col('Mês')).setValue("'" + x.c); sh.getRange(ln, col('Cliente')).setValue(x.nome || '');
      linhas[ch] = { _linha: ln };
    }
    sh.getRange(ln, col('Paga em')).setValue(dt(x.pago)).setNumberFormat('dd/MM/yyyy');
    sh.getRange(ln, col('Paga por')).setValue(quem);
    sh.getRange(ln, col('Atualizado em')).setValue(agora);
  });
}

/** Tira a marca de paga posta pelo GDASH (baixa à mão de outra cobrança). Confere de novo na linha que a marca ainda é do
 *  GDASH; a de uma pessoa ou do Asaas não muda. Chamar com o lock. Devolve as chaves das que tirou. */
function cobDesmarcarGdash_(lista) {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_COB_AND); if (!sh || !lista.length) return 0;
  const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), col = n => cab.indexOf(n) + 1;
  if (!col('Chave') || !col('Paga em') || !col('Paga por')) return 0;
  const agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  const feitas = [];
  lista.forEach(x => {
    if (!(x.linha > 1)) return;
    if (String(sh.getRange(x.linha, col('Chave')).getValue()).trim() !== x.ch) return;
    if (!/^GDASH \(paga à mão/.test(String(sh.getRange(x.linha, col('Paga por')).getValue()).trim())) return;
    sh.getRange(x.linha, col('Paga em')).setValue(''); sh.getRange(x.linha, col('Paga por')).setValue('');
    if (col('Atualizado em')) sh.getRange(x.linha, col('Atualizado em')).setValue(agora + ' · ' + x.nota);
    console.log('Cobrança ' + x.ch + ': ' + x.nota);
    feitas.push(x.ch);
  });
  return feitas;
}

/** O mesmo pagamento (mesmo ID Asaas) em mais de uma linha (duas consultas ao mesmo tempo, antes da versão que relê a aba):
 *  fica a linha resolvida (Marcada / Já estava paga / Ignorada, ou resolvida por uma pessoa); as outras em "Conferir"
 *  automáticas são apagadas. Chamar com o lock. Devolve quantas linhas apagou. */
function asaasTirarRepetidas_(sh) {
  const t = x => String(x == null ? '' : x).trim(), grupos = {};
  lerAbaCob_(sh).forEach(o => { const id = t(o['ID Asaas']); if (id) (grupos[id] = grupos[id] || []).push(o); });
  const auto = o => t(o['Resultado']) === ASAAS_RES_.conferir && (!t(o['Resolvido por']) || t(o['Resolvido por']) === 'Asaas (automático)');
  const apagar = [];
  Object.keys(grupos).forEach(id => {
    const l = grupos[id]; if (l.length < 2) return;
    const fica = l.find(o => !auto(o)) || l[0];
    const igual = o => t(o['Resolvido por']) === 'Asaas (automático)' && t(o['Resultado']) === t(fica['Resultado']) &&
      t(o['UC (chave)']).replace(/\D/g, '') === t(fica['UC (chave)']).replace(/\D/g, '') && mesTxt_(o['Mês']) === mesTxt_(fica['Mês']);
    l.forEach(o => { if (o !== fica && (auto(o) || igual(o))) apagar.push(o._linha); });
  });
  apagar.sort((a, b) => b - a).forEach(n => sh.deleteRow(n));
  return apagar.length;
}

/** "Já paga" numa cobrança paga no MESMO dia deste pagamento:
 *  - paga pelo Asaas automático e nenhum OUTRO pagamento da aba ligado nela: foi este mesmo (duas consultas ao mesmo tempo,
 *    ou a linha refeita) → liga;
 *  - paga por uma pessoa (Marcar paga no site) ou pelo GDASH: este é o pagamento que ela viu → "Já estava paga", sem duplicidade.
 *  ja = { id: linha da aba Asaas Pagamentos }. */
function asaasEhEste_(id, d, r, ja) {
  if (r.res !== 'conferir' || !r.cPaga || !r.pagaEm || r.pagaEm !== d.pago) return r;
  const quem = String(r.pagaPor || ''), dia = d.pago.split('-').reverse().join('/');
  const outro = Object.keys(ja || {}).some(i => i !== id && String(ja[i]['Resultado']).trim() === ASAAS_RES_.marcada && !asaasAutoDup_(ja[i]['Descrição']) &&
    asaasCobrePag_(ja[i]).indexOf(r.k + '|' + r.cPaga) >= 0);
  if (outro) return r;
  if (/^Asaas/.test(quem)) return { res: 'marcada', k: r.k, c: r.cPaga, motivo: 'a cobrança de ' + r.cPaga + ' já estava marcada paga por este mesmo pagamento (' + dia + ')' };
  return { res: 'ja', k: r.k, c: r.cPaga, motivo: 'a cobrança de ' + r.cPaga + ' já estava marcada paga no mesmo dia (' + dia + (quem ? ', por ' + quem : '') + ')' };
}

/** Consulta o Asaas e liga os pagamentos novos. Também tenta de novo os que ficaram em "Conferir".
 * simular = true: não grava nada (para testar a chave e ver quantos seriam ligados).
 */
function asaasSincronizar_(simular) {
  const chave = asaasChave_();
  if (!chave) return { ok: false, semChave: true, erro: 'falta a chave de API do Asaas (Propriedades do script: ASAAS_API_KEY)' };
  const props = PropertiesService.getScriptProperties(), tz = 'America/Sao_Paulo';
  const hoje = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  let desde = props.getProperty('ASAAS_DESDE') || '';
  desde = desde ? mesesAntes_(desde, 0) : Utilities.formatDate(new Date(new Date().getFullYear(), new Date().getMonth() - 1, 1, 12), tz, 'yyyy-MM-dd');
  const desdeBusca = Utilities.formatDate(new Date(Date.parse(desde + 'T12:00:00') - 5 * 864e5), tz, 'yyyy-MM-dd');   // 5 dias de folga
  let pags;
  try { pags = asaasPagamentos_(chave, desdeBusca); }
  catch (e) { if (!simular) props.setProperty('ASAAS_ERRO', JSON.stringify({ em: Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy HH:mm'), erro: e.message })); return { ok: false, erro: e.message }; }
  const sh = simular ? SpreadsheetApp.getActive().getSheetByName(ABA_ASAAS) : abaCob_(ABA_ASAAS, COLS_ASAAS);
  const ja = {}; lerAbaCob_(sh).forEach(o => { const id = String(o['ID Asaas'] || '').trim(); if (id) ja[id] = o; });
  const G = {}, GI = {};   // pagamento do Asaas → UCs (e a cobrança do GDASH) pela cobrança do GDASH (vazio sem GDASH_API_KEY)
  (gdashAtualizar_() || []).forEach(g => { if (g.pay) { G[g.pay] = g.ucs; GI[g.pay] = g; } });
  if (!simular && Object.keys(G).length) cobPortalComLock_();   // cria a cobrança do mês que só o GDASH tem, antes de casar
  // lido DEPOIS de criar as cobranças do GDASH: senão a cobrança nova só entraria no casamento na consulta seguinte
  const B = asaasDadosCasamento_(), memo = {};
  {   // os pagamentos lidos agora e ainda fora da aba também contam como dinheiro do cliente (baixa à mão no GDASH × duplicidade)
    B.pagsAs = B.pagsAs || []; const naAba = {}; B.pagsAs.forEach(q => { naAba[q.id] = true; });
    pags.forEach(p => { const pg = String(p.clientPaymentDate || p.paymentDate || p.confirmedDate || '').slice(0, 10);
      if (!naAba[p.id] && /^\d{4}-\d{2}-\d{2}$/.test(pg)) B.pagsAs.push({ id: p.id, k: '', c: '', res: '', doc: '', cid: String(p.customer || ''), pago: pg, v: Number(p.value) || 0, nome: '' }); });
  }
  let novas = [];
  const marcar = [], res = { marcada: 0, conferir: 0, ja: 0, amais: 0, novos: 0, revistos: 0 };
  const sTz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, sTz, 'yyyy-MM-dd') : String(x || '').trim();
  const dt = s => s ? new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)), 12) : '';
  const lerEm = Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy HH:mm');
  const reservadas = {};   // duas cobranças do Asaas não ligam na mesma cobrança do portal na mesma rodada
  const ehEste = (id, d, r) => asaasEhEste_(id, d, r, ja);
  const casar = p => { const r = asaasCasar_(p, B); if (r.res === 'marcada') { const ch = r.k + '|' + r.c; if (r.parc && reservadas[ch] === 'parc:' + r.parc) return r; if (reservadas[ch]) return { res: 'conferir', k: r.k, motivo: 'essa cobrança já foi paga por outro pagamento do Asaas: possível pagamento em duplicidade' }; reservadas[ch] = r.parc ? 'parc:' + r.parc : true; (r.mais || []).forEach(x => { reservadas[x.k + '|' + x.c] = 'parc:' + r.parc; }); } return r; };
  pags.forEach(p => {
    if (ja[p.id]) return;
    const cl = asaasCliente_(p.customer, chave, memo);
    const pago = String(p.clientPaymentDate || p.paymentDate || p.confirmedDate || '').slice(0, 10) || hoje;
    const d = { id: p.id, cid: String(p.customer || ''), valor: Number(p.value) || 0, valorOrig: Number(p.originalValue) || 0, venc: String(p.originalDueDate || p.dueDate || '').slice(0, 10), pago: pago, doc: cl.doc, nome: cl.nome, ext: String(p.externalReference || cl.ext || ''), desc: String(p.description || ''), obs: cl.obs, gd: G[p.id], gdRef: (GI[p.id] || {}).ref, gdV: (GI[p.id] || {}).v };
    if (!d.venc) d.venc = pago;
    if (p.installment || /Parcela\s+\d+\s+de\s+\d+/i.test(d.desc)) d.parc = asaasParcelamento_(p.installment, chave, memo, d);
    const r = ehEste(p.id, d, casar(d));
    res.novos++; res[r.res]++;
    if (r.res === 'marcada') marcar.push({ id: p.id, k: r.k, c: r.c, pago: pago, nome: B.nomeDe[r.k] || cl.nome, troca: !!r.trocaGdash });
    if (r.res === 'marcada' && r.mais) r.mais.forEach(x => marcar.push({ id: p.id, k: x.k, c: x.c, pago: pago, nome: B.nomeDe[x.k] || cl.nome }));
    novas.push([p.id, cl.nome, cl.doc, d.valor, Number(p.netValue) || '', dt(d.venc), dt(pago), String(p.billingType || ''), String(p.status || ''),
      String(p.description || '').slice(0, 300), String(p.invoiceUrl || ''), ASAAS_RES_[r.res], r.k ? "'" + r.k : '', r.c ? "'" + r.c : '',
      r.k ? (B.nomeDe[r.k] || '') : '', r.motivo || '', lerEm, r.res === 'marcada' ? 'Asaas (automático)' : '', d.ext, String(p.customer || ''), d.valorOrig || d.valor, String(p.installment || ''), '']);
  });
  // os que estavam em "Conferir": a cobrança pode ter aparecido depois (fatura lida, cálculo novo) ou o cadastro no Asaas foi corrigido
  let atualizarCli = [];
  let revisar = []; const pagCli = {};   // pagamento → cliente do Asaas (linhas antigas não guardavam o cliente)
  const pagOrig = {}, pagParc = {};   // pagamento → valor original e parcelamento (linhas antigas não guardavam)
  pags.forEach(p => { pagCli[p.id] = p.customer; pagOrig[p.id] = Number(p.originalValue) || Number(p.value) || 0; if (p.installment) pagParc[p.id] = p.installment; });
  Object.keys(ja).forEach(id => {
    const o = ja[id], rp = String(o['Resolvido por'] || '').trim(), resO = String(o['Resultado']).trim();
    if (rp && rp !== 'Asaas (automático)') return;   // o que uma pessoa resolveu não mexe
    if (asaasAutoDup_(o['Descrição']) && resO === ASAAS_RES_.marcada) {   // ligado sozinho antes desta versão: vira "Pagou a mais" (a cobrança continua paga, pelo pagamento original)
      const r = asaasCasar_({ desc: String(o['Descrição'] || ''), id: id, valor: Number(o['Valor (R$)']) || 0, venc: iso(o['Vencimento']) || iso(o['Pago em']) || hoje, pago: iso(o['Pago em']) || hoje,
        doc: String(o['CPF/CNPJ'] || '').replace(/\D/g, ''), nome: String(o['Cliente (Asaas)'] || ''), ext: String(o['Ref. externa'] || ''), obs: '', gd: G[id] }, B);
      if (!r.k) r.k = String(o['UC (chave)'] || '').replace(/\D/g, '');
      res.revistos++; res.amais++; revisar.push({ id: id, linha: o._linha, r: r, era: resO }); return;
    }
    if (resO !== ASAAS_RES_.conferir) return;
    const d = { id: id, valor: Number(o['Valor (R$)']) || 0, valorOrig: Number(o['Valor original (R$)']) || pagOrig[id] || 0, venc: iso(o['Vencimento']), pago: iso(o['Pago em']) || hoje, doc: String(o['CPF/CNPJ'] || '').replace(/\D/g, ''),
      nome: String(o['Cliente (Asaas)'] || ''), ext: String(o['Ref. externa'] || ''), desc: String(o['Descrição'] || ''), obs: '', gd: G[id], gdRef: (GI[id] || {}).ref, gdV: (GI[id] || {}).v };
    const novo = {};
    // o cadastro do cliente no Asaas pode ter mudado (nome com a UC, UC em Empresa/Observações, CNPJ certo): lê de novo
    let cid = String(o['Cliente ID (Asaas)'] || '').trim() || pagCli[id] || '';
    if (!cid || !d.valorOrig) { try { const pg = asaasGet_('/payments/' + encodeURIComponent(id), chave); if (!cid) cid = String(pg.customer || '');
      if (!d.valorOrig) d.valorOrig = Number(pg.originalValue) || Number(pg.value) || 0; } catch (e) { if (/chave|acesso/.test(e.message)) throw e; } }
    if (d.valorOrig && !(Number(o['Valor original (R$)']) > 0)) novo.orig = d.valorOrig;
    // parcela de um parcelamento: o id vem da coluna, da consulta de agora ou do próprio pagamento no Asaas
    let inst = String(o['Parcelamento (Asaas)'] || '').trim() || pagParc[id] || '';
    if (!inst && /Parcela\s+\d+\s+de\s+\d+/i.test(d.desc)) { try { inst = String(asaasGet_('/payments/' + encodeURIComponent(id), chave).installment || ''); } catch (e) { if (/chave|acesso/.test(e.message)) throw e; } }
    if (inst || /Parcela\s+\d+\s+de\s+\d+/i.test(d.desc)) d.parc = asaasParcelamento_(inst, chave, memo, d);
    if (inst && !String(o['Parcelamento (Asaas)'] || '').trim()) novo.inst = inst;
    if (cid) {
      d.cid = cid;
      const cl = asaasCliente_(cid, chave, memo);
      if (cl.nome && cl.nome !== d.nome) { d.nome = novo.nome = cl.nome; }
      if (cl.doc && cl.doc !== d.doc) { d.doc = novo.doc = cl.doc; }
      if (cl.ext && !d.ext) { d.ext = novo.ext = cl.ext; }
      d.obs = cl.obs || '';
      if (!String(o['Cliente ID (Asaas)'] || '').trim()) novo.cid = cid;
    }
    const r = ehEste(id, d, casar(d));
    if (Object.keys(novo).length) atualizarCli.push({ linha: o._linha, novo: novo });
    if (r.res === 'conferir') {   // continua para conferir: atualiza o motivo e o cliente achado (com o GDASH, ele pode ter aparecido)
      const kAntes = String(o['UC (chave)'] || '').replace(/\D/g, ''), mAntes = String(o['Motivo'] || '').replace(/ \(revisto em .*\)$/, '');
      if ((r.k || '') !== kAntes || r.motivo !== mAntes) revisar.push({ id: id, linha: o._linha, r: r });
      return;
    }
    res.revistos++; res[r.res]++;
    if (r.res === 'marcada') marcar.push({ id: id, k: r.k, c: r.c, pago: d.pago, nome: B.nomeDe[r.k] || d.nome, troca: !!r.trocaGdash });
    if (r.res === 'marcada' && r.mais) r.mais.forEach(x => marcar.push({ id: id, k: x.k, c: x.c, pago: d.pago, nome: B.nomeDe[x.k] || d.nome }));
    revisar.push({ id: id, linha: o._linha, r: r });
  });
  if (simular) return { ok: true, simulado: true, desde: desdeBusca, lidos: pags.length, res: res };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, erro: 'a planilha está gravando agora; tenta de novo em 1 minuto' };
  try {
    // outra consulta pode ter rodado ao mesmo tempo (acionador + botão): relê a aba e não grava por cima do que ela fez
    const agoraJa = {}; lerAbaCob_(sh).forEach(o => { const i = String(o['ID Asaas'] || '').trim(); if (i) agoraJa[i] = o; });
    novas = novas.filter(L => !agoraJa[L[0]]);
    revisar = revisar.filter(x => { const o = agoraJa[x.id], rp = o ? String(o['Resolvido por'] || '').trim() : '';
      return o && o._linha === x.linha && String(o['Resultado']).trim() === (x.era || ASAAS_RES_.conferir) && (!rp || rp === 'Asaas (automático)'); });
    atualizarCli = atualizarCli.filter(x => Object.keys(agoraJa).some(i => agoraJa[i]._linha === x.linha));
    const vale = {}; novas.forEach(L => { vale[L[0]] = true; }); revisar.forEach(x => { vale[x.id] = true; });
    asaasMarcarPagas_(marcar.filter(m => vale[m.id]), 'Asaas');
    if (novas.length) sh.getRange(sh.getLastRow() + 1, 1, novas.length, COLS_ASAAS.length).setValues(novas);
    if (novas.length) sh.getRange(sh.getLastRow() - novas.length + 1, 6, novas.length, 2).setNumberFormat('dd/MM/yyyy');
    const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), col = n => cab.indexOf(n) + 1;
    atualizarCli.forEach(x => {
      if (x.novo.nome) sh.getRange(x.linha, col('Cliente (Asaas)')).setValue(x.novo.nome);
      if (x.novo.doc) sh.getRange(x.linha, col('CPF/CNPJ')).setValue("'" + x.novo.doc);
      if (x.novo.ext && col('Ref. externa')) sh.getRange(x.linha, col('Ref. externa')).setValue(x.novo.ext);
      if (x.novo.cid && col('Cliente ID (Asaas)')) sh.getRange(x.linha, col('Cliente ID (Asaas)')).setValue(x.novo.cid);
      if (x.novo.orig && col('Valor original (R$)')) sh.getRange(x.linha, col('Valor original (R$)')).setValue(x.novo.orig);
      if (x.novo.inst && col('Parcelamento (Asaas)')) sh.getRange(x.linha, col('Parcelamento (Asaas)')).setValue(x.novo.inst);
    });
    revisar.forEach(x => {
      sh.getRange(x.linha, col('Resultado')).setValue(ASAAS_RES_[x.r.res]);
      sh.getRange(x.linha, col('UC (chave)')).setValue(x.r.k ? "'" + x.r.k : ''); sh.getRange(x.linha, col('Mês')).setValue(x.r.c ? "'" + x.r.c : '');
      sh.getRange(x.linha, col('Cliente (portal)')).setValue(B.nomeDe[x.r.k] || ''); sh.getRange(x.linha, col('Motivo')).setValue(x.r.motivo + ' (revisto em ' + lerEm + ')');
      sh.getRange(x.linha, col('Resolvido por')).setValue(x.r.res === 'marcada' ? 'Asaas (automático)' : '');
    });
    res.repetidas = asaasTirarRepetidas_(sh);
  } finally { lock.releaseLock(); }
  props.setProperty('ASAAS_DESDE', hoje);
  props.setProperty('ASAAS_ULTIMA', JSON.stringify({ em: lerEm, lidos: pags.length, res: res }));
  props.deleteProperty('ASAAS_ERRO');
  return { ok: true, desde: desdeBusca, lidos: pags.length, res: res };
}

/* ===================== ASAAS: REFAZER DO ZERO =====================
 * Apaga o que o portal ligou SOZINHO e liga tudo de novo com as regras de agora:
 *  - Cobranças Andamento: tira o "Paga" posto pelo Asaas automático ("Asaas") e pelo GDASH ("GDASH …");
 *    o que uma pessoa marcou (no site ou "Asaas (ligado por …)") fica.
 *  - Asaas Pagamentos: apaga as linhas automáticas (e as desfeitas), que voltam na próxima consulta; as ligadas ou
 *    ignoradas por uma pessoa ficam.
 *  - Antes, copia as duas abas para "Backup …" (para voltar, é só copiar de volta). Depois recalcula as Cobranças Portal
 *    e consulta o Asaas de novo desde o pagamento mais antigo apagado. */
function asaasRefazerPrevia_() {
  const ss = SpreadsheetApp.getActive(), shA = ss.getSheetByName(ABA_COB_AND), shP = ss.getSheetByName(ABA_ASAAS), tz = ss.getSpreadsheetTimeZone();
  const t = x => String(x == null ? '' : x).trim();
  const auto = o => /^(Asaas|GDASH.*)$/.test(t(o['Paga por'])) && (o['Paga em'] instanceof Date || t(o['Paga em']));
  const and = shA ? lerAbaCob_(shA).filter(auto) : [];
  const pagAuto = o => { const r = t(o['Resolvido por']), m = t(o['Motivo']); return !r || r === 'Asaas (automático)' || /^desfeito por/.test(m); };
  const pags = shP ? lerAbaCob_(shP).filter(o => t(o['ID Asaas']) && pagAuto(o)) : [];
  const fica = shP ? lerAbaCob_(shP).filter(o => t(o['ID Asaas']) && !pagAuto(o)).length : 0;
  let desde = '';
  pags.forEach(o => { const d = o['Pago em'] instanceof Date ? Utilities.formatDate(o['Pago em'], tz, 'yyyy-MM-dd') : ''; if (d && (!desde || d < desde)) desde = d; });
  const futuras = and.filter(o => mesTxt_(o['Mês']) > Utilities.formatDate(new Date(), tz, 'yyyy-MM')).map(o => t(o['Cliente']) + ' ' + mesTxt_(o['Mês']));
  return { and: and, pags: pags, fica: fica, desde: desde, futuras: futuras,
    texto: 'Cobranças marcadas pagas sozinhas (Asaas/GDASH) que vou desmarcar: ' + and.length +
      (futuras.length ? '\n   (' + futuras.length + ' num mês do futuro: ' + futuras.slice(0, 5).join(' · ') + (futuras.length > 5 ? ' …' : '') + ')' : '') +
      '\nPagamentos do Asaas que vou ler e ligar de novo: ' + pags.length + (desde ? ' (consulta desde ' + desde.split('-').reverse().join('/') + ')' : '') +
      '\nFicam como estão (uma pessoa ligou ou ignorou, ou marcou paga no site): ' + fica + ' pagamento(s) do Asaas e as cobranças marcadas à mão.' +
      '\n\nAntes de mexer, copio as abas "' + ABA_COB_AND + '" e "' + ABA_ASAAS + '" para abas de Backup.' };
}
function asaasRefazerMenu() {
  const ui = SpreadsheetApp.getUi(), ss = SpreadsheetApp.getActive();
  if (!asaasChave_()) { ui.alert('Refazer o Asaas', 'Falta a chave do Asaas (ASAAS_API_KEY).', ui.ButtonSet.OK); return; }
  const p = asaasRefazerPrevia_();
  if (!p.and.length && !p.pags.length) { ui.alert('Refazer o Asaas', 'Não há nada ligado automaticamente para refazer.', ui.ButtonSet.OK); return; }
  if (ui.alert('Refazer do zero (prévia)', p.texto + '\n\nPode levar alguns minutos. Continuar?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  let r;
  try { ss.toast('Refazendo as ligações do Asaas… pode levar alguns minutos.', 'Refazer o Asaas', 300); r = asaasRefazer_(p); }
  catch (e) { ui.alert('Refazer o Asaas', 'Erro: ' + e.message + '\n\nOs backups ficaram nas abas "Backup …".', ui.ButtonSet.OK); return; }
  ui.alert('Refazer o Asaas', r, ui.ButtonSet.OK);
}
function asaasRefazer_(p) {
  const ss = SpreadsheetApp.getActive(), carimbo = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd-MM HHmm'), quem = Session.getActiveUser().getEmail() || 'menu';
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(60000)) throw new Error('a planilha está gravando agora; tente de novo em 1 minuto');
  try {
    [ABA_COB_AND, ABA_ASAAS].forEach(n => { const sh = ss.getSheetByName(n); if (sh) sh.copyTo(ss).setName(('Backup ' + n + ' ' + carimbo).slice(0, 99)); });
    const shA = ss.getSheetByName(ABA_COB_AND);
    if (shA && p.and.length) {
      const cab = shA.getRange(1, 1, 1, shA.getLastColumn()).getValues()[0].map(x => String(x).trim()), col = n => cab.indexOf(n) + 1;
      const agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') + ' · refeito do zero (' + quem + ')';
      p.and.forEach(o => { shA.getRange(o._linha, col('Paga em')).setValue(''); shA.getRange(o._linha, col('Paga por')).setValue(''); shA.getRange(o._linha, col('Atualizado em')).setValue(agora); });
    }
    const shP = ss.getSheetByName(ABA_ASAAS);
    if (shP && p.pags.length) p.pags.map(o => o._linha).sort((a, b) => b - a).forEach(l => shP.deleteRow(l));   // de baixo para cima
  } finally { lock.releaseLock(); }
  const props = PropertiesService.getScriptProperties();
  if (p.desde) { const atual = props.getProperty('ASAAS_DESDE') || ''; if (!atual || p.desde < atual) props.setProperty('ASAAS_DESDE', p.desde); }
  try { cobPortalComLock_(); } catch (e) {}
  const r = asaasSincronizar_(false);
  if (!r.ok) return 'As ligações antigas foram apagadas, mas a consulta ao Asaas falhou: ' + r.erro + '\nRode "Consultar o Asaas agora" no site para terminar.';
  const x = r.res || {};
  return 'Pronto. Li ' + r.lidos + ' pagamento(s) do Asaas: ' + (x.marcada || 0) + ' ligado(s), ' + (x.ja || 0) + ' já estava(m) paga(s), ' + (x.conferir || 0) + ' para conferir no site (Cobranças → Asaas).' +
    '\nBackup nas abas "Backup … ' + carimbo + '" (pode apagar quando conferir).';
}

/* ===================== ASAAS: UC NA "REFERÊNCIA EXTERNA" DO CLIENTE (versão 80, só o TI) =====================
 * O portal sugere a UC de cada cliente do Asaas a partir do que já tem (GDASH importado, pagamentos já ligados, valores pagos ×
 * cobranças, cadastro do portal, UC escrita no nome/Empresa/Observações) e, depois que o TI confere e confirma, grava a UC no
 * campo externalReference do cliente no Asaas. Só preenche campo VAZIO, nunca troca o que já existe. Cada gravação fica na aba
 * "Asaas UC gravadas" e pode ser desfeita. Depois disso o pagamento liga direto pela UC (é o primeiro passo do casamento). */
const ABA_ASAAS_UC = 'Asaas UC gravadas';
const COLS_ASAAS_UC = ['Quando', 'Quem', 'Cliente ID (Asaas)', 'Cliente (Asaas)', 'CPF/CNPJ', 'Antes', 'Gravado', 'UC (chave)', 'Cliente (portal)', 'Fontes', 'Resultado', 'Desfeito em', 'Desfeito por'];
const ASAAS_UC_FONTE_ = { gdash: 'GDASH', lig: 'Pagamento já ligado', val: 'Valores pagos = cobranças', cad: 'Cadastro do portal', txt: 'UC escrita no Asaas', nome: 'Nome igual' };

/** Grava no Asaas (PUT; se o Asaas não aceitar o método, tenta POST, que é o jeito antigo de atualizar). */
function asaasEnviar_(caminho, corpo, chave) {
  const vai = metodo => UrlFetchApp.fetch(asaasBase_(chave) + caminho, { method: metodo, muteHttpExceptions: true, payload: JSON.stringify(corpo),
    headers: { access_token: chave, 'Content-Type': 'application/json', 'User-Agent': 'portal-ozz' } });
  let r = vai('put');
  if (r.getResponseCode() === 405 || r.getResponseCode() === 404) r = vai('post');
  const st = r.getResponseCode();
  if (st === 401) throw new Error('o Asaas recusou a chave de API');
  if (st === 403) throw new Error('a chave de API não tem permissão para alterar clientes (libere a permissão de escrita de clientes na chave, no Asaas)');
  if (st === 429) throw new Error('o Asaas pediu para esperar (muitas alterações seguidas); tente de novo em alguns minutos');
  if (st >= 300) throw new Error('o Asaas respondeu ' + st + ': ' + r.getContentText().slice(0, 200));
  return JSON.parse(r.getContentText());
}
function asaasClientesTodos_(chave) {
  const out = [];
  for (let off = 0, voltas = 0; voltas < 60; voltas++) {
    const r = asaasGet_('/customers?limit=100&offset=' + off, chave);
    (r.data || []).forEach(c => { if (c && c.id && !c.deleted) out.push(c); });
    if (!r.hasMore || !(r.data || []).length) break;
    off += (r.data || []).length;
  }
  return out;
}

/** Prévia: para cada cliente do Asaas, a UC sugerida e de onde veio. Não grava nada. */
function asaasUcPrevia() {
  // usina geradora (Rateio Usinas ou lista de usinas da planilha de controle) fica de fora: só as unidades consumidoras pagam boleto
  const TIPOS = tiposUc_(), ehUsina = (k, i) => [k, i && i.uc, i && i.ucA].some(u => { const t = TIPOS[String(u || '').replace(/\D/g, '')]; return !!(t && t[0] === 'usina'); });
  const chave = asaasChave_();
  if (!chave) return { ok: false, erro: 'falta a chave de API do Asaas (Propriedades do script: ASAAS_API_KEY)' };
  let clientes;
  try { clientes = asaasClientesTodos_(chave); } catch (e) { return { ok: false, erro: e.message }; }
  const ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone(), B = asaasDadosCasamento_();
  const dig = v => String(v == null ? '' : v).replace(/\.0+$/, '').replace(/\D/g, ''), t = x => String(x == null ? '' : x).trim();
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : t(x);
  // dados de cada UC do portal para mostrar na prévia
  const info = {};
  lerAbaCob_(ss.getSheetByName(ABA_COB_CLI)).forEach(o => { const k = dig(o['UC (chave)']); if (k.length >= 7) info[k] = { nome: t(o['Cliente']), uc: t(o['UC']) || k, ucA: t(o['UC antiga']), cidade: t(o['Cidade']), usina: t(o['Investidor']) }; });
  const inf = k => info[k] || { nome: B.nomeDe[k] || '', uc: k, ucA: '', cidade: '', usina: '' };
  // pagamentos do Asaas já lidos, por cliente
  const pags = lerAbaCob_(ss.getSheetByName(ABA_ASAAS)).filter(o => t(o['Resultado']) !== ASAAS_RES_.ignorada);
  const porCid = {}, porDoc = {}, porNome = {};
  pags.forEach(o => { const cid = t(o['Cliente ID (Asaas)']), d = dig(o['CPF/CNPJ']), n = asaasNome_(o['Cliente (Asaas)']);
    if (cid) (porCid[cid] = porCid[cid] || []).push(o); else { if (d) (porDoc[d] = porDoc[d] || []).push(o); if (n) (porNome[n] = porNome[n] || []).push(o); } });
  const dias = (a, b) => Math.abs(Date.parse(a + 'T12:00:00') - Date.parse(b + 'T12:00:00')) / 864e5;
  const linhas = [], resumo = { total: 0, tem: 0, marcados: 0, duvida: 0, sem: 0 };
  clientes.forEach(c => {
    resumo.total++;
    const cid = String(c.id), nome = t(c.name), doc = dig(c.cpfCnpj), nn = asaasNome_(nome), atual = t(c.externalReference);
    const obs = (t(c.company) + ' ' + t(c.observations)).trim(), pA = asaasPalavras_(nome);
    const L = { cid: cid, nome: nome, doc: doc, atual: atual, cands: [], marcado: false, aviso: '' };
    if (atual) {   // já tem: não mexe; só mostra a quem pertence
      const k = B.ucK[dig(atual)];
      L.situacao = 'tem'; L.aviso = k ? 'já tem a UC de ' + inf(k).nome : 'já tem um valor que não é UC do portal (pode ser do GDASH): não mexo';
      resumo.tem++; linhas.push(L); return;
    }
    const meus = (porCid[cid] || []).concat(doc ? (porDoc[doc] || []) : [], nn ? (porNome[nn] || []).filter(o => !doc || !dig(o['CPF/CNPJ']) || dig(o['CPF/CNPJ']) === doc) : []);
    const F = {};   // k → { fonte: texto }
    const add = (k, f, txt) => { if (!k) return; (F[k] = F[k] || {})[f] = F[k][f] || txt; };
    Object.keys((doc && B.gdDoc[doc]) || {}).forEach(k => add(k, 'gdash', 'mesmo CPF/CNPJ no GDASH'));
    Object.keys(B.gdNome[nn] || {}).forEach(k => add(k, 'gdash', 'mesmo nome no GDASH'));
    Object.keys((doc && B.docCad[doc]) || {}).forEach(k => add(k, 'cad', 'mesmo CPF/CNPJ no cadastro/rateio/faturas'));
    meus.forEach(o => { if (t(o['Resultado']) === ASAAS_RES_.marcada || t(o['Resultado']) === ASAAS_RES_.ja) { const k = dig(o['UC (chave)']);
      if (k.length >= 7) add(k, 'lig', 'pagamento de ' + (iso(o['Pago em']) || '?') + ' ligado ' + (/automático/.test(t(o['Resolvido por'])) ? 'automaticamente' : 'por ' + (t(o['Resolvido por']) || 'alguém'))); } });
    [nome, obs].forEach(x => asaasUcsDoTexto_(x).forEach(u => { const kk = B.ucK[u] || B.ucCad[u]; if (kk) add(kk, 'txt', 'UC ' + u + ' escrita no ' + (x === nome ? 'nome' : 'campo Empresa/Observações')); }));
    Object.keys(B.nomeK[nn] || {}).forEach(k => add(k, 'nome', 'nome igual ao do portal'));
    // valores pagos × cobranças de cada candidata
    Object.keys(F).forEach(k => {
      const bate = meus.filter(o => { const v = Number(o['Valor (R$)']) || 0, vc = iso(o['Vencimento']);
        return v > 0 && (B.porK[k] || []).some(x => x.vals.some(y => Math.abs(y - v) < 0.02) && (!vc || !x.vencs.length || x.vencs.some(z => dias(z, vc) <= 10))); });
      if (bate.length) add(k, 'val', bate.slice(0, 3).map(o => 'R$ ' + (Number(o['Valor (R$)']) || 0).toFixed(2).replace('.', ',') + ' venc. ' + iso(o['Vencimento'])).join(' · ') + ' = cobrança da UC');
    });
    const fortes = ['gdash', 'lig', 'val', 'cad', 'txt'], invalidas = [], usinas = [];
    L.cands = Object.keys(F).map(k => { const i = inf(k), fs = Object.keys(F[k]);
      if (!asaasUcFormatoOk_(i.uc || k)) { invalidas.push((i.uc || k) + ' (' + (i.nome || '?') + ')'); return null; }   // número que não tem formato de UC (cadastro de teste, digitação errada)
      if (ehUsina(k, i)) { usinas.push((i.uc || k) + (i.nome ? ' (' + i.nome + ')' : '')); return null; }   // usina geradora não paga boleto: nunca vai no cliente do Asaas
      // nome do cliente no Asaas × nome no portal: sem nenhuma palavra em comum, avisa (pode ser outra pessoa com o mesmo CPF digitado errado)
      const pN = asaasPalavras_(i.nome), nomeDif = !!(pA.length && pN.length && !pN.some(w => pA.indexOf(w) >= 0));
      return { k: k, nome: i.nome, uc: i.uc, ucA: i.ucA, cidade: i.cidade, usina: i.usina, gravar: i.uc || k, nomeDif: nomeDif,
        fontes: fs.map(f => ({ f: f, nome: ASAAS_UC_FONTE_[f], txt: F[k][f] })), fortes: fs.filter(f => fortes.indexOf(f) >= 0).length }; })
      .filter(Boolean).sort((a, b) => (a.nomeDif ? 1 : 0) - (b.nomeDif ? 1 : 0) || b.fortes - a.fortes || b.fontes.length - a.fontes.length);
    if (!L.cands.length) { L.situacao = 'sem'; L.aviso = invalidas.length ? 'só achei número que não é UC válida: ' + invalidas.join(', ') + ' (corrija esse cadastro no portal)' : usinas.length ? 'só achei UC de usina geradora (' + usinas.join(', ') + '): usina não vai no Asaas' : 'não achei a UC deste cliente'; resumo.sem++; }
    else if (L.cands.length === 1 && L.cands[0].nomeDif && L.cands[0].fortes < 3) { L.situacao = 'duvida'; L.aviso = 'o nome no portal é outro (' + L.cands[0].nome + '): pode ser o CPF/CNPJ digitado errado em algum cadastro. Confira antes de gravar'; resumo.duvida++; }
    else if (L.cands.length > 1) { L.situacao = 'duvida'; L.aviso = L.cands.length + ' UCs possíveis: escolha'; resumo.duvida++; }
    else if (L.cands[0].fortes >= 2) { L.situacao = 'ok'; L.marcado = true; resumo.marcados++; if (L.cands[0].nomeDif) L.aviso = 'o nome no portal é outro (' + L.cands[0].nome + '), mas ' + L.cands[0].fortes + ' fontes confirmam (ex.: quem paga é outra pessoa)'; }
    else { L.situacao = 'duvida'; L.aviso = L.cands[0].fortes ? 'só uma fonte confirma: confira' : 'só pelo nome: confira'; resumo.duvida++; }
    linhas.push(L);
  });
  const ordem = { ok: 0, duvida: 1, sem: 2, tem: 3 };
  linhas.sort((a, b) => ordem[a.situacao] - ordem[b.situacao] || a.nome.localeCompare(b.nome, 'pt-BR'));
  return { ok: true, linhas: linhas, resumo: resumo, gdash: !!ss.getSheetByName(ABA_GDASH) };
}

/** Grava a UC nos clientes escolhidos. itens = [{ cid, uc, k, fontes }]. Confere de novo no Asaas antes de gravar. */
function asaasUcGravar(itens, usuario) {
  const chave = asaasChave_();
  if (!chave) return { ok: false, erro: 'falta a chave de API do Asaas' };
  if (!Array.isArray(itens) || !itens.length) return { ok: false, erro: 'nenhum cliente marcado' };
  if (itens.length > 60) return { ok: false, erro: 'no máximo 60 por vez' };
  const B = asaasDadosCasamento_(), dig = v => String(v == null ? '' : v).replace(/\D/g, '');
  const quem = usuario.nome || usuario.email || '', res = [], log = [];
  let parou = '';
  itens.forEach(it => {
    const cid = String(it.cid || '').trim(), uc = String(it.uc || '').trim(), k = B.ucK[dig(uc)] || B.ucCad[dig(uc)];
    const r = { cid: cid, uc: uc };
    if (parou) { r.res = 'não enviado'; r.erro = parou; res.push(r); return; }
    if (!/^cus_\w+$/.test(cid) || !k) { r.res = 'erro'; r.erro = !k ? 'UC não é do portal' : 'cliente inválido'; res.push(r); return; }
    { const tp = tipoUc_(uc) || tipoUc_(k); if (tp && tp[0] === 'usina') { r.res = 'erro'; r.erro = 'essa UC é de usina geradora (' + (tp[1] || '') + '): não vai no Asaas'; res.push(r); return; } }
    let c;
    try { c = asaasGet_('/customers/' + encodeURIComponent(cid), chave); } catch (e) { r.res = 'erro'; r.erro = e.message; res.push(r); if (/chave|esperar/.test(e.message)) parou = e.message; return; }
    const antes = String(c.externalReference || '').trim();
    const linha = [new Date(), quem, cid, String(c.name || ''), "'" + dig(c.cpfCnpj), antes ? "'" + antes : '', "'" + uc, "'" + k, B.nomeDe[k] || '', String(it.fontes || '').slice(0, 300)];
    if (antes) { r.res = dig(antes) === dig(uc) ? 'já estava' : 'pulado'; r.erro = r.res === 'pulado' ? 'o cliente já tem "' + antes + '" na Referência externa' : ''; res.push(r); return; }
    try {
      const novo = asaasEnviar_('/customers/' + encodeURIComponent(cid), { externalReference: uc }, chave);
      if (String(novo.externalReference || '') !== uc) throw new Error('o Asaas não guardou a UC');
      r.res = 'gravado'; log.push(linha.concat(['Gravado', '', '']));
      try { CacheService.getScriptCache().remove('asaas_cli_' + cid); } catch (e) {}
    } catch (e) { r.res = 'erro'; r.erro = e.message; log.push(linha.concat(['Erro: ' + e.message.slice(0, 150), '', ''])); if (/chave|permissão|esperar/.test(e.message)) parou = e.message; }
    res.push(r);
  });
  if (log.length) {
    const lock = LockService.getScriptLock(); lock.waitLock(20000);
    try { const sh = abaCob_(ABA_ASAAS_UC, COLS_ASAAS_UC); sh.getRange(sh.getLastRow() + 1, 1, log.length, COLS_ASAAS_UC.length).setValues(log);
      sh.getRange(sh.getLastRow() - log.length + 1, 1, log.length, 1).setNumberFormat('dd/MM/yyyy HH:mm'); } finally { lock.releaseLock(); }
  }
  const n = res.filter(x => x.res === 'gravado').length;
  return { ok: true, res: res, gravados: n, parou: parou };
}

function asaasUcHist() {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_ASAAS_UC);
  if (!sh) return { ok: true, linhas: [] };
  const tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone(), f = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'dd/MM/yyyy HH:mm') : String(x || '');
  const l = lerAbaCob_(sh).map(o => ({ linha: o._linha, quando: f(o['Quando']), quem: String(o['Quem'] || ''), cid: String(o['Cliente ID (Asaas)'] || ''), nome: String(o['Cliente (Asaas)'] || ''),
    gravado: String(o['Gravado'] || ''), cliente: String(o['Cliente (portal)'] || ''), fontes: String(o['Fontes'] || ''), res: String(o['Resultado'] || ''), desfeito: f(o['Desfeito em']), desfeitoPor: String(o['Desfeito por'] || '') }));
  return { ok: true, linhas: l.reverse().slice(0, 500) };
}

/** Desfaz uma gravação: apaga a UC do cliente no Asaas, se ela ainda for a que o portal gravou. */
function asaasUcDesfazer(linha, usuario) {
  const chave = asaasChave_(); if (!chave) return { ok: false, erro: 'falta a chave de API do Asaas' };
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_ASAAS_UC);
  if (!sh || linha < 2 || linha > sh.getLastRow()) return { ok: false, erro: 'registro não encontrado' };
  const o = lerAbaCob_(sh).find(x => x._linha === linha);
  if (!o || String(o['Resultado']) !== 'Gravado' || String(o['Desfeito em'] || '').trim()) return { ok: false, erro: 'esse registro não pode ser desfeito' };
  const cid = String(o['Cliente ID (Asaas)']).trim(), gravado = String(o['Gravado']).trim();
  try {
    const c = asaasGet_('/customers/' + encodeURIComponent(cid), chave), agora = String(c.externalReference || '').trim();
    if (agora && agora !== gravado) return { ok: false, erro: 'no Asaas a Referência externa agora é "' + agora + '" (mudou depois): não mexi' };
    if (agora) asaasEnviar_('/customers/' + encodeURIComponent(cid), { externalReference: '' }, chave);
    try { CacheService.getScriptCache().remove('asaas_cli_' + cid); } catch (e) {}
  } catch (e) { return { ok: false, erro: e.message }; }
  const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim());
  sh.getRange(linha, cab.indexOf('Desfeito em') + 1).setValue(new Date()).setNumberFormat('dd/MM/yyyy HH:mm');
  sh.getRange(linha, cab.indexOf('Desfeito por') + 1).setValue(usuario.nome || usuario.email || '');
  return { ok: true };
}

/** Rode no editor do Apps Script para testar a chave: mostra quantos pagamentos acharia e quantos ligaria, sem gravar nada. */
function asaasTestar() {
  const r = asaasSincronizar_(true);
  Logger.log(r.ok ? 'Asaas OK. Desde ' + r.desde + ': ' + r.lidos + ' pagamento(s) lido(s); ' + r.res.marcada + ' seriam marcados pagos, '
    + r.res.ja + ' já estavam pagos, ' + r.res.conferir + ' iriam para Conferir. (Nada foi gravado.)' : 'Asaas: ' + r.erro);
  return r;
}

/* ===================== ZAPSIGN: O CLIENTE ASSINA O TERMO E A PROPOSTA =====================
 * O cliente recebe UM link e assina de uma vez os dois documentos: o Termo de Adesão (documento principal) e a proposta
 * (documento extra). Cada um é um PDF e volta assinado no seu PDF. Manual da API: https://docs.zapsign.com.br
 * Chaves: só em Configurações do projeto → Propriedades do script (nunca no site, no GitHub ou no chat):
 *   ZAPSIGN_TOKEN        a conta de verdade (app.zapsign.com.br → Configurações → Integrações → API ZAPSIGN)
 *   ZAPSIGN_TOKEN_TESTE  a conta de testes, grátis e SEM validade jurídica (sandbox.app.zapsign.com.br): só vale enquanto não houver a de verdade
 * O token vai no cabeçalho Authorization, nunca na URL. Cada PDF enviado conta como 1 documento do plano (termo + proposta = 2).
 * Tudo fica na aba "ZapSign Envios". Quando alguém abre o link ou assina, a ZapSign avisa este script (webhook); de hora em hora o
 * script também confere os que faltam. Os PDFs assinados vão para a pasta do pedido no Drive e o pedido vira "Assinado". */
const ZAP_API = 'https://api.zapsign.com.br/api/v1/', ZAP_API_TESTE = 'https://sandbox.api.zapsign.com.br/api/v1/';
const ABA_ZAP = 'ZapSign Envios';
const COLS_ZAP = ['Envio', 'Pedido', 'Cliente', 'Enviado em', 'Enviado por', 'Situação', 'Quem assina', 'Prazo', 'Enviado por onde', 'Link do cliente', 'Link da OZZ',
  'PDFs', 'PDFs assinados (Drive)', 'Atualizado em', 'Observação', 'Teste', 'Código na ZapSign', 'Dados'];
const ZAP_PASTA_AVULSOS = 'OZZ · ZapSign · Termos avulsos assinados', ZAP_PASTA_TESTES = 'OZZ · ZapSign · Testes (sem validade)';
const ZAP_SEM_TOKEN = 'a ZapSign ainda não está ligada: falta a propriedade do script ZAPSIGN_TOKEN (Apps Script → Configurações do projeto → Propriedades do script)';
const zapHoje_ = dias => Utilities.formatDate(new Date(Date.now() + (dias || 0) * 864e5), 'America/Sao_Paulo', 'yyyy-MM-dd');
const zapAgora_ = () => Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
/** O prazo quando a API só aceita a data: ela vale até a meia-noite em que o dia começa, então vai o dia seguinte (o cliente assina no último dia). */
const zapPrazoApi_ = iso => new Date(Date.parse(iso + 'T12:00:00Z') + 864e5).toISOString().slice(0, 10);
const zapDiaBR_ = iso => String(iso || '').replace(/^(\d{4})-(\d{2})-(\d{2}).*$/, '$3/$2/$1');
const zapEmail_ = x => { const e = String(x || '').trim().toLowerCase(); return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) ? e : ''; };
const zapCel_ = x => { let n = String(x || '').replace(/\D/g, ''); if (n.length > 11 && n.slice(0, 2) === '55') n = n.slice(2); return n.length === 10 || n.length === 11 ? n : ''; };
const pedMeu_ = (o, usuario) => normNome_(o.vend) === normNome_(usuario.nome) || !!(usuario.email && String(o.email).toLowerCase() === String(usuario.email).toLowerCase());

/** A conta da ZapSign em uso. teste: true/false = a daquele envio; vazio = a que vale agora (a de testes só enquanto não houver a de verdade). */
function zapConta_(teste) {
  const p = PropertiesService.getScriptProperties();
  const le = k => String(p.getProperty(k) || '').replace(/[\s"']+/g, '').replace(/^Bearer:?/i, '');   // aceita colado com aspas, espaço ou "Bearer " na frente
  const real = le('ZAPSIGN_TOKEN'), prova = le('ZAPSIGN_TOKEN_TESTE');
  if (teste == null) teste = !real && !!prova;
  return { teste: !!teste, token: teste ? prova : real, api: teste ? ZAP_API_TESTE : ZAP_API };
}

/** Chama a API. Só repete sozinho (erro da ZapSign ou da rede) o que não cria nada: consulta ou repete = true.
 *  O erro leva cod (HTTP) e bruto (a resposta), sem o token. */
function zapApi_(metodo, caminho, corpo, conta, repete) {
  conta = conta || zapConta_();
  if (!conta.token) throw new Error(conta.teste ? 'falta a propriedade do script ZAPSIGN_TOKEN_TESTE' : ZAP_SEM_TOKEN);
  const tira = x => String(x || '').split(conta.token).join('***'), vezes = metodo === 'get' || repete ? 3 : 1;
  const op = { method: metodo, muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + conta.token, Accept: 'application/json' } };
  if (corpo !== undefined && corpo !== null) { op.contentType = 'application/json'; op.payload = JSON.stringify(corpo); }
  let r = null;
  for (let i = 0; i < vezes; i++) {
    if (i) Utilities.sleep(1000 * Math.pow(2, i - 1));
    try { r = UrlFetchApp.fetch(conta.api + caminho, op); }
    catch (e) { r = null; if (i < vezes - 1) continue; const x = new Error('não consegui falar com a ZapSign: ' + tira(e.message)); x.cod = 0; x.bruto = ''; throw x; }
    if ((r.getResponseCode() >= 500 || r.getResponseCode() === 429) && i < vezes - 1) continue;
    break;
  }
  const cod = r.getResponseCode(), txt = tira(r.getContentText()); let j = null; try { j = JSON.parse(txt); } catch (e) {}
  if (cod >= 200 && cod < 300) return j || {};
  const x = new Error(zapErro_(cod, txt, j, conta)); x.cod = cod; x.bruto = txt.slice(0, 1000); throw x;
}
/** O erro da ZapSign em português claro (a resposta vem como { detail }, { code, message } ou { campo: [motivos] }). */
function zapErro_(cod, txt, j, conta) {
  if (/document_already_signed/.test(txt)) return 'o cliente já assinou';
  if (/document_already_refused/.test(txt)) return 'este documento já foi cancelado na ZapSign';
  if (cod === 401 || (cod === 403 && /credential|authenticat|token inv|invalid token/i.test(txt))) return 'a ZapSign não aceitou o token (confira a propriedade do script ' + (conta.teste ? 'ZAPSIGN_TOKEN_TESTE' : 'ZAPSIGN_TOKEN') + ')';
  const p = [];
  (function anda(x, nome) {
    if (x == null || p.length > 5) return;
    if (typeof x === 'object') { Object.keys(x).forEach(k => anda(x[k], /^\d+$/.test(k) ? nome : k)); return; }
    const t = String(x).trim(); if (t) p.push((nome && !/^(detail|message|mensagem|errors?|code|non_field_errors)$/.test(nome) ? nome + ': ' : '') + t);
  })(j, '');
  const msg = p.filter((x, i, a) => a.indexOf(x) === i).join(' · ') || String(txt || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (cod === 429 || /cooldown|30 min/i.test(txt)) return 'a ZapSign só deixa lembrar o cliente uma vez a cada 30 minutos' + (msg ? ' (' + msg.slice(0, 150) + ')' : '');
  return 'a ZapSign respondeu: ' + (msg.slice(0, 300) || 'erro') + ' (HTTP ' + cod + ')';
}

function zapAba_() { return abaCob_(ABA_ZAP, COLS_ZAP); }
/** Os envios da aba, do mais antigo para o mais novo. "Prazo vencido" sai da data: na ZapSign o documento vencido continua "em curso". */
function zapLer_() {
  const t = x => x instanceof Date ? Utilities.formatDate(x, 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') : String(x == null ? '' : x).trim(), hoje = zapHoje_();
  return lerAbaCob_(SpreadsheetApp.getActive().getSheetByName(ABA_ZAP)).filter(o => t(o['Envio'])).map(o => {
    let d = {}; try { d = JSON.parse(t(o['Dados']) || '{}') || {}; } catch (e) {}
    if (!Array.isArray(d.docs)) d.docs = [];
    const x = { id: t(o['Envio']), pedido: t(o['Pedido']), cliente: t(o['Cliente']), em: t(o['Enviado em']), por: t(o['Enviado por']), sit: t(o['Situação']), quem: t(o['Quem assina']),
      canal: t(o['Enviado por onde']), linkCli: t(o['Link do cliente']), linkOzz: t(o['Link da OZZ']), atual: t(o['Atualizado em']), obs: t(o['Observação']),
      teste: /^sim/i.test(t(o['Teste'])), token: t(o['Código na ZapSign']), dados: d, prazo: String(d.prazo || '') };
    if (/^(Aguardando|Prazo)/.test(x.sit)) x.sit = x.prazo && x.prazo < hoje ? 'Prazo vencido' : 'Aguardando assinatura';
    x.faltaPdf = x.sit === 'Assinado' && d.docs.some(k => !k.u);
    return x;
  });
}
const zapAberto_ = x => /^(Preparando|Aguardando)/.test(x.sit);
/** O que vai na célula: data e hora como texto (a planilha não pode trocar o dia pelo mês). */
const zapCelula_ = (col, v) => /^(Enviado em|Atualizado em|Prazo)$/.test(col) ? "'" + v : limpa(v);
/** Escreve nas colunas do envio (acha a linha pelo código na hora de gravar). */
function zapPut_(id, campos) {
  const sh = zapAba_(), cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), cE = cab.indexOf('Envio'), n = sh.getLastRow() - 1;
  if (cE < 0 || n < 1) return false;
  const v = sh.getRange(2, cE + 1, n, 1).getValues(); let linha = 0;
  for (let i = n - 1; i >= 0 && !linha; i--) if (String(v[i][0]).trim() === id) linha = i + 2;
  if (!linha) return false;
  Object.keys(campos).forEach(k => { const c = cab.indexOf(k); if (c >= 0) sh.getRange(linha, c + 1).setValue(zapCelula_(k, campos[k])); });
  return true;
}
/** As opções da janela de envio da última vez (só quem faz o termo muda). */
function zapPadrao_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('ZAPSIGN_PADRAO') || '{}') || {}; } catch (e) { return {}; } }

/* Onde a assinatura entra no PDF: página (a 1ª é 0) e retângulo em % da folha a partir do canto de baixo à esquerda. O navegador de quem devolve
 * o termo acha as linhas de assinatura e o script guarda na descrição do arquivo no Drive: quem envia não precisa abrir o PDF (o vendedor só
 * baixa o termo depois da selfie). q: 'cliente' ou 'ozz'. */
function zapPosLimpa_(l) {
  if (!Array.isArray(l)) return [];
  return l.slice(0, 40).map(p => { const n = k => Math.round(Number(p && p[k]) * 100) / 100; return { q: p && p.q === 'ozz' ? 'ozz' : 'cliente', p: Math.round(Number(p && p.p)), l: n('l'), b: n('b'), w: n('w'), h: n('h') }; })
    .filter(p => p.p >= 0 && p.p < 500 && p.w >= 2 && p.h >= 1 && p.l >= 0 && p.b >= 0 && p.l + p.w <= 100 && p.b + p.h <= 100);
}
function zapPosGuarda_(arq, l) {
  const p = zapPosLimpa_(l); if (!p.length) return;
  try { arq.setDescription('Linhas de assinatura (uso do portal): ' + JSON.stringify(p)); } catch (e) { console.error('Linhas de assinatura: ' + e.message); }
}
function zapPosLe_(arq) {
  try { const m = String(arq.getDescription() || '').match(/Linhas de assinatura[^:]*:\s*(\[.*\])/); return m ? zapPosLimpa_(JSON.parse(m[1])) : []; } catch (e) { return []; }
}

/** Por que este pedido não pode ir para a assinatura eletrônica ('' = pode). */
function zapPedidoErro_(o) {
  if (!o) return 'pedido não encontrado';
  if (o.multi) return 'pedido com várias UCs não vai pela ZapSign: o cliente assina o PDF dos termos (à mão ou pelo gov.br) e o vendedor devolve em 🖊️ Assinado manualmente';
  if (!o.temTermoPdf) return 'o pedido ainda não tem o termo para assinar em PDF (devolva o termo em PDF primeiro)';
  if (o.sit !== 'Aguardando assinatura') return 'o pedido não está esperando assinatura (situação: ' + o.sit + ')';
  return '';
}
/** Dados para a janela de envio: o pedido, quem assina pelo cliente e as opções da última vez. */
function zapPrevia(d) {
  const conta = zapConta_(), base = { ok: true, modo: conta.token ? (conta.teste ? 'teste' : 'real') : '', padrao: zapPadrao_() };
  if (d && d.avulso) return Object.assign(base, { pedido: {}, cli: {}, vend: {} });
  const o = pedLer_().find(x => x.id === String(d && d.id || '')), erro = zapPedidoErro_(o);
  if (erro) return { ok: false, erro: erro };
  const cnpj = /cnpj/i.test(o.tipo), ja = zapLer_().filter(x => x.pedido === o.id && !x.teste && zapAberto_(x)).pop();
  const medido = url => { try { return zapPosLe_(DriveApp.getFileById(String(url).match(/\/d\/([\w-]{20,})/)[1])).length > 0; } catch (e) { return false; } };   // já se sabe onde a assinatura entra neste PDF?
  return Object.assign(base, { pedido: { id: o.id, numero: o.numero, cliente: o.cliente, uc: o.uc, temPropPdf: o.temPropPdf, temPos: medido(o._termoPdf), temPosProp: !!o.temPropPdf && medido(o._propPdf) },
    cli: { nome: cnpj ? (o.repNome || o.cliente) : o.cliente, email: o.emailCli, cel: zapCel_(o.whats), cnpj: cnpj }, vend: { nome: o.vend, email: o.email },
    aberto: ja ? { em: ja.em, por: ja.por } : null, antigo: assinAntigos_().filter(x => x.pedido === o.id)[0] || null });
}

/** A proposta em PDF, guardada na pasta do pedido. Devolve o link do arquivo. */
function pedPropostaArq_(o, bytes, pos) {
  const f = pastaDoPedido_(o).createFile(Utilities.newBlob(bytes, 'application/pdf', ('Proposta ' + o.numero + ' para assinar - ' + String(o.cliente || '')).replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 120) + '.pdf'));
  zapPosGuarda_(f, pos);
  return f.getUrl();
}

/** Manda para assinar: um link só, com o termo e a proposta (dois PDFs).
 * Pedido: d = { id, comProposta, proposta: { b64, pos } (se o pedido ainda não tem uma pronta para assinar), pos }.
 * Termo avulso (sem pedido do vendedor): d = { avulso, titulo, doPortal, docs: [{ t: 'termo'|'proposta', nome, b64, pos }], chave }.
 * Nos dois: cli { nome, email, cel }, porEmail, porWhats, copiaWhats, dias, lembrete, msg, obsVendedor, obsEmails, ozzAssina, ozz { nome, email, cel };
 * só quem faz o termo: codigo ('email' | 'sms' | 'whats'), cpf, foto, selfie.
 * O cliente só é avisado no fim, com os dois PDFs já no envio: se algo falhar antes, o envio é cancelado e ele não recebe nada. */
function zapEnviar(d, usuario) {
  d = d || {};
  const conta = zapConta_(), avulso = !!d.avulso, quemFaz = podeTermo_(usuario);
  if (!conta.token) return { ok: false, semToken: true, erro: ZAP_SEM_TOKEN };
  let o;
  if (avulso) {
    if (String(d.titulo || '').trim().length < 3) return { ok: false, erro: 'informe o nome do cliente (ou uma descrição) do termo' };
    o = { id: 'AVULSO-' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyyMMdd-HHmmss'), cliente: String(d.titulo).trim().slice(0, 120), email: '' };
  } else {
    o = pedLer_().find(x => x.id === String(d.id || ''));
    const erro = zapPedidoErro_(o); if (erro) return { ok: false, erro: erro };
  }
  // quem assina
  const c0 = d.cli || {}, z0 = d.ozz || {}, cli = { nome: String(c0.nome || '').replace(/\s+/g, ' ').trim().slice(0, 120), email: zapEmail_(c0.email), cel: zapCel_(c0.cel) };
  if (cli.nome.length < 3) return { ok: false, erro: 'informe o nome de quem assina pelo cliente' };
  if (String(c0.email || '').trim() && !cli.email) return { ok: false, erro: 'o e-mail do cliente não está completo' };
  if (String(c0.cel || '').replace(/\D/g, '') && !cli.cel) return { ok: false, erro: 'o celular do cliente precisa do DDD e do número completo' };
  if (!cli.email && !cli.cel) return { ok: false, erro: 'informe o e-mail ou o celular (WhatsApp) de quem assina pelo cliente' };
  // o termo do portal já sai com a assinatura da OZZ (imagem): a OZZ assinar também é opcional; no termo feito fora do portal é obrigatório
  const ozzAssina = (avulso && !d.doPortal) || !!d.ozzAssina, pad = zapPadrao_();
  const ozz = { nome: String(z0.nome || (quemFaz ? '' : pad.nome) || '').replace(/\s+/g, ' ').trim().slice(0, 120), email: zapEmail_(z0.email || (quemFaz ? '' : pad.email)), cel: zapCel_(z0.cel || (quemFaz ? '' : pad.cel)) };
  if (ozzAssina && (ozz.nome.length < 3 || !ozz.email)) return { ok: false, erro: 'informe o nome e um e-mail válido de quem assina pela OZZ' };
  if (ozzAssina && cli.email && cli.email === ozz.email) return { ok: false, erro: 'o cliente e a OZZ não podem ter o mesmo e-mail' };
  const porEmail = d.porEmail !== false && !!cli.email, porWhats = !!d.porWhats;
  if (porWhats && !cli.cel) return { ok: false, erro: 'para a ZapSign mandar o link pelo WhatsApp, informe o celular do cliente com DDD' };
  // confirmações extras de quem é o cliente: só quem faz o termo pede (o vendedor manda o padrão: o cliente abre o link, lê e assina)
  const cod = quemFaz ? String(d.codigo || '') : '', AUT = { '': 'assinaturaTela', email: 'assinaturaTela-tokenEmail', sms: 'assinaturaTela-tokenSms', whats: 'assinaturaTela-tokenWhatsapp' };
  if (!AUT[cod]) return { ok: false, erro: 'tipo de código inválido' };
  if (cod === 'email' && !cli.email) return { ok: false, erro: 'para o código por e-mail, informe o e-mail do cliente' };
  if ((cod === 'sms' || cod === 'whats') && !cli.cel) return { ok: false, erro: 'para o código por ' + (cod === 'sms' ? 'SMS' : 'WhatsApp') + ', informe o celular do cliente com DDD' };
  const dias = Math.min(30, Math.max(1, Math.round(Number(d.dias)) || 7)), prazo = zapHoje_(dias), lembrete = Math.min(15, Math.max(0, Math.round(Number(d.lembrete)) || 0));

  // os PDFs: o termo primeiro (documento principal), a proposta depois (documento extra)
  const docs = [], avisos = [], pdfOk = b => /^JVBER/.test(String(b || '')), idArq = u => (String(u || '').match(/\/d\/([\w-]{20,})/) || [])[1] || '';
  const doDrive = url => { const f = DriveApp.getFileById(idArq(url)); return { b64: Utilities.base64Encode(f.getBlob().getBytes()), pos: zapPosLe_(f) }; };
  let propNova = null;
  if (avulso) {
    const L = [].concat(d.docs || []);
    if (!L.length || !L.every(x => x && pdfOk(x.b64))) return { ok: false, erro: 'escolha o termo em PDF' };
    if (L.length > 15) return { ok: false, erro: 'cabem até 15 PDFs num link só: separe em dois envios' };
    L.forEach((x, i) => docs.push({ t: x.t === 'proposta' ? 'proposta' : 'termo', nome: String(x.nome || '').replace(/\.pdf$/i, '').replace(/\s+/g, ' ').trim().slice(0, 150) || 'Documento ' + (i + 1), b64: String(x.b64), pos: zapPosLimpa_(x.pos) }));
  } else {
    try { const t = doDrive(o._termoPdf); docs.push({ t: 'termo', nome: 'Termo de Adesão - ' + o.cliente, b64: t.b64, pos: t.pos.length ? t.pos : zapPosLimpa_(d.pos) }); }
    catch (e) { return { ok: false, erro: 'não consegui abrir o termo no Drive: ' + e.message }; }
    if (d.comProposta !== false) {
      const p = d.proposta || {}; let x = null;
      if (pdfOk(p.b64)) { x = { b64: String(p.b64), pos: zapPosLimpa_(p.pos) }; propNova = x; }   // o navegador gerou agora: o pedido não tinha (ou tinha uma antiga, sem a linha medida)
      else if (o.temPropPdf) try { x = doDrive(o._propPdf); } catch (e) { x = null; }
      if (!x) return { ok: false, faltaProposta: true, erro: 'a proposta em PDF não está no pedido: abra a janela de envio de novo para o portal gerar, ou mande só o termo' };
      docs.push({ t: 'proposta', nome: 'Proposta nº ' + o.numero + ' - ' + o.cliente, b64: x.b64, pos: x.pos });
    }
  }
  const grande = docs.filter(x => x.b64.length * 0.75 > 10 * 1024 * 1024)[0];
  if (grande) return { ok: false, erro: 'o PDF "' + grande.nome + '" passa de 10 MB, o limite da ZapSign' };

  // um envio de cada vez por pedido (clique dobrado, duas pessoas ao mesmo tempo); o avulso repetido devolve o que já foi feito
  const cache = CacheService.getScriptCache(), chave = avulso ? (d.chave ? 'zap_a_' + String(d.chave).replace(/[^\w-]/g, '').slice(0, 40) : '') : 'zap_p_' + o.id;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'a planilha está gravando agora; tente de novo em 1 minuto' };
  try {
    const ant = chave ? cache.get(chave) : '';
    if (ant === 'enviando') return { ok: false, erro: 'este envio já está em andamento: espere um minuto e clique em Atualizar' };
    if (ant) try { return JSON.parse(ant); } catch (e) {}
    const ja = avulso || conta.teste ? null : zapLer_().filter(x => x.pedido === o.id && !x.teste && zapAberto_(x)).pop();
    if (ja) return { ok: false, jaEnviado: true, erro: 'este pedido já foi enviado para assinar em ' + ja.em + (ja.por ? ' por ' + ja.por : '') + ': use 🔔 Reenviar, ou ✖️ Cancelar envio para mandar de novo' };
    if (chave) cache.put(chave, 'enviando', 300);
  } finally { lock.releaseLock(); }
  const solta = r => { if (chave) cache.remove(chave); return r; };

  const obs = (d.obsVendedor !== false ? [zapEmail_(o.email)] : []).concat(String(d.obsEmails || '').split(/[;,\s]+/).map(zapEmail_)).filter((e, i, a) => e && a.indexOf(e) === i && e !== cli.email).slice(0, 20);
  const props = docs.filter(x => x.t === 'proposta').length, comProp = props > 0, termos = docs.length - props;
  const oque = [termos && (termos > 1 ? 'os Termos de Adesão' : 'o Termo de Adesão'), props && (props > 1 ? 'as propostas' : 'a proposta')].filter(Boolean).join(' e ');
  let msg = String(d.msg || '').trim().slice(0, 900) || 'Olá! Segue o link para assinar ' + oque + ' da OZZ Energia. Qualquer dúvida, é só chamar.';
  if (porWhats) msg = msg.replace(/\s+/g, ' ');   // o WhatsApp da ZapSign não aceita quebra de linha
  const sCli = { name: cli.nome, email: cli.email, phone_country: cli.cel ? '55' : '', phone_number: cli.cel, auth_mode: AUT[cod], lock_name: true, external_id: 'cliente',
    send_automatic_email: false, send_automatic_whatsapp: false, custom_message: msg };
  if (d.copiaWhats && cli.cel) sCli.send_automatic_whatsapp_signed_file = true;
  if (quemFaz && d.cpf) sCli.require_cpf = true;
  if (quemFaz && d.foto) sCli.require_document_photo = true;
  if (quemFaz && d.selfie) sCli.require_selfie_photo = true;
  if (!docs[0].pos.length) sCli.signature_placement = '{{cliente#1}}';   // termo antigo, sem as linhas medidas: a ZapSign procura as marcas do portal
  const corpo = { name: docs[0].nome.slice(0, 255), base64_pdf: docs[0].b64, lang: 'pt-br', external_id: o.id, folder_path: '/OZZ Energia/Termos de Adesão/', brand_name: 'OZZ Energia',
    date_limit_to_sign: zapHoje_(dias + 1) + 'T02:59:59.000000Z',   // 23h59 do último dia, no horário de Brasília
    signature_order_active: ozzAssina, signers: [sCli] };
  if (obs.length) corpo.observers = obs;   // recebem um e-mail da ZapSign quando todos assinarem
  if (lembrete) corpo.reminder_every_n_days = lembrete;
  if (ozzAssina) {   // assina depois do cliente: a ZapSign avisa por e-mail quando chegar a vez dela
    sCli.order_group = 1;
    corpo.signers.push({ name: ozz.nome, email: ozz.email, phone_country: ozz.cel ? '55' : '', phone_number: ozz.cel, auth_mode: 'assinaturaTela', lock_name: true, order_group: 2, external_id: 'ozz', send_automatic_email: true });
  }
  let r;
  try {
    try { r = zapApi_('post', 'docs/', corpo, conta); }
    catch (e) {   // campo opcional recusado (pasta, marca, prazo com hora…): tenta uma vez sem eles
      if (e.cod !== 400 || !/brand|folder|date_limit|placement|reminder|observer/i.test(e.bruto)) throw e;
      delete corpo.brand_name; delete corpo.folder_path; delete corpo.reminder_every_n_days; delete sCli.signature_placement; corpo.date_limit_to_sign = zapPrazoApi_(prazo);
      if (/observer/i.test(e.bruto)) delete corpo.observers;
      r = zapApi_('post', 'docs/', corpo, conta);
    }
  } catch (e) { return solta({ ok: false, erro: e.message }); }
  const S = Array.isArray(r.signers) ? r.signers : [], tCli = S.filter(s => s.external_id === 'cliente')[0] || S[0] || {}, tOzz = ozzAssina ? S.filter(s => s.external_id === 'ozz')[0] || S[1] || {} : {};
  if (!r.token || !tCli.token) return solta({ ok: false, erro: 'a ZapSign não devolveu o link de assinatura: ' + JSON.stringify(r).slice(0, 200) });
  const link = s => String(s.sign_url || '') || (s.token ? 'https://' + (conta.teste ? 'sandbox.' : '') + 'app.zapsign.com.br/verificar/' + s.token : '');
  const id = 'ZS-' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyMMddHHmmss') + '-' + Math.floor(Math.random() * 90 + 10);
  const dados = { docs: docs.map((x, i) => ({ t: x.t, n: x.nome, k: i ? '' : r.token })), cli: Object.assign({ k: tCli.token }, cli), ozz: ozzAssina ? Object.assign({ k: tOzz.token || '' }, ozz) : null, prazo: prazo };
  const canal = [porEmail && 'e-mail', porWhats && 'WhatsApp'].filter(Boolean).join(' e ') || 'só o link', quem = '1. ' + cli.nome + ' (pendente)' + (ozzAssina ? ' · 2. ' + ozz.nome + ' (pendente)' : '');
  const linha = { 'Envio': id, 'Pedido': o.id, 'Cliente': o.cliente, 'Enviado em': zapAgora_(), 'Enviado por': usuario.nome || usuario.email || '', 'Situação': 'Preparando', 'Quem assina': quem, 'Prazo': zapDiaBR_(prazo),
    'Enviado por onde': canal, 'Link do cliente': link(tCli), 'Link da OZZ': ozzAssina ? link(tOzz) : '', 'PDFs': docs.map(x => x.nome).join('\n'), 'Atualizado em': zapAgora_(), 'Teste': conta.teste ? 'Sim' : '', 'Código na ZapSign': r.token, 'Dados': JSON.stringify(dados) };
  const sh = zapAba_(), cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim());
  sh.appendRow(cab.map(c => linha[c] == null || linha[c] === '' ? '' : zapCelula_(c, linha[c])));

  // a proposta (e os outros PDFs) no mesmo envio; se não entrar, cancela: o cliente nunca recebe pela metade
  try { for (let i = 1; i < docs.length; i++) dados.docs[i].k = zapExtra_(r.token, docs[i], dados.docs.map(x => x.k), conta); }
  catch (e) {
    let fim = ''; try { zapCancelarDoc_(r.token, 'Envio incompleto (erro ao anexar um PDF)', conta); } catch (e2) { fim = ' (e não consegui cancelar na ZapSign: ' + e2.message + ')'; }
    zapPut_(id, { 'Situação': 'Cancelado', 'Atualizado em': zapAgora_(), 'Observação': 'Não consegui anexar todos os PDFs: ' + e.message + '. O cliente não recebeu nada.' + fim, 'Dados': JSON.stringify(dados) });
    return solta({ ok: false, erro: 'não consegui juntar ' + (comProp ? 'a proposta' : 'todos os PDFs') + ' ao envio: ' + e.message + '. O cliente não recebeu nada; tente de novo.' });
  }
  // a assinatura na linha certa de cada PDF (sem isso ela sai na página de assinaturas, no fim do PDF)
  docs.forEach((x, i) => {
    const rub = x.pos.map(p => ({ page: p.p, relative_position_bottom: p.b, relative_position_left: p.l, relative_size_x: p.w, relative_size_y: p.h, signer_token: p.q === 'ozz' ? tOzz.token : tCli.token, type: 'signature' })).filter(p => p.signer_token);
    if (!rub.some(p => p.signer_token === tCli.token)) { if (i || !sCli.signature_placement) avisos.push('Não achei a linha de assinatura em "' + x.nome + '": a assinatura fica na página de assinaturas, no fim do PDF.'); }
    if (rub.length) try { zapApi_('post', 'docs/' + dados.docs[i].k + '/place-signatures/', { rubricas: rub }, conta, true); }
      catch (e) { avisos.push('A assinatura em "' + x.nome + '" vai ficar na página de assinaturas, no fim do PDF (' + e.message + ').'); }
  });
  if (propNova) try { pedPropostaGuardar_(o, propNova); } catch (e) { console.error('Proposta no pedido: ' + e.message); }
  // agora sim o cliente é avisado
  zapPut_(id, { 'Situação': 'Aguardando assinatura', 'Dados': JSON.stringify(dados) });
  let avisado = porEmail || porWhats;
  if (avisado) try { zapApi_('post', 'signers/' + tCli.token + '/', { send_automatic_email: porEmail, send_automatic_whatsapp: porWhats }, conta); }
    catch (e) { avisado = false; avisos.unshift('A ZapSign não mandou o link sozinha (' + e.message + '): mande pelo 📲 WhatsApp ou copie o link.'); zapPut_(id, { 'Enviado por onde': 'só o link', 'Observação': 'O link não saiu sozinho: ' + e.message }); }
  // envio antigo deste pedido com o prazo vencido: cancela, para não ficarem dois links
  if (!avulso && !conta.teste) zapLer_().filter(x => x.pedido === o.id && x.id !== id && !x.teste && x.sit === 'Prazo vencido').forEach(x => { try { zapCancelarEnvio_(x, 'Trocado por um envio novo', usuario); } catch (e) {} });
  if (quemFaz) try {
    const novo = { porEmail: d.porEmail !== false, porWhats: porWhats, copiaWhats: !!d.copiaWhats, dias: dias, lembrete: lembrete, msg: String(d.msg || '').trim().slice(0, 900), obsVendedor: d.obsVendedor !== false, obsEmails: String(d.obsEmails || '').slice(0, 300),
      codigo: cod, cpf: !!d.cpf, foto: !!d.foto, selfie: !!d.selfie, ozzAssina: avulso ? !!pad.ozzAssina : ozzAssina };   // o avulso não muda a escolha da OZZ
    Object.assign(novo, ozzAssina ? { nome: ozz.nome, email: ozz.email, cel: ozz.cel } : { nome: pad.nome || '', email: pad.email || '', cel: pad.cel || '' });
    PropertiesService.getScriptProperties().setProperty('ZAPSIGN_PADRAO', JSON.stringify(novo));
  } catch (e) {}
  try { zapWebhookLigar_(conta, false); } catch (e) { console.error('ZapSign webhook: ' + e.message); }
  const fim = { ok: true, env: id, pedido: o.id, linkCli: link(tCli), nome: cli.nome, cel: cli.cel, teste: conta.teste, docs: docs.map(x => x.nome), canal: avisado ? canal : '', prazo: zapDiaBR_(prazo), avisos: avisos };
  if (chave) { if (avulso) cache.put(chave, JSON.stringify(fim), 900); else cache.remove(chave); }
  return fim;
}
/** Guarda no pedido a proposta que o navegador gerou na hora de enviar. */
function pedPropostaGuardar_(o, p) {
  const url = pedPropostaArq_(o, Utilities.base64Decode(p.b64), p.pos), lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return;
  try {
    const a = pedLer_().find(x => x.id === o.id), sh = pedAba_(), c = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()).indexOf('Proposta para assinar (Drive)');
    if (a && c >= 0) sh.getRange(a._linha, c + 1).setValue(url);
  } finally { lock.releaseLock(); }
}
/** Mais um PDF no mesmo envio. Se a resposta se perdeu, confere se entrou antes de repetir (documento extra não dá para tirar). Devolve o código dele. */
function zapExtra_(principal, doc, tenho, conta) {
  const manda = () => { const r = zapApi_('post', 'docs/' + principal + '/upload-extra-doc/', { name: doc.nome.slice(0, 255), base64_pdf: doc.b64 }, conta); if (!r.token) throw new Error('a ZapSign não devolveu o código do PDF "' + doc.nome + '"'); return r.token; };
  try { return manda(); }
  catch (e) {
    if (e.cod && e.cod < 500 && e.cod !== 429) throw e;
    Utilities.sleep(2000);
    const det = zapApi_('get', 'docs/' + principal + '/', null, conta), achou = [].concat(det.extra_docs || []).filter(x => x && x.token && tenho.indexOf(x.token) < 0).pop();
    return achou ? achou.token : manda();
  }
}

/** Cancela um documento na ZapSign: o link do cliente para de valer. Devolve 'cancelado' ou 'assinado' (ele já tinha assinado). */
function zapCancelarDoc_(token, motivo, conta) {
  try { zapApi_('post', 'refuse/', { doc_token: token, rejected_reason: String(motivo || 'Cancelado pela OZZ Energia').slice(0, 250), notify_signer: false }, conta); return 'cancelado'; }
  catch (e) {
    if (/document_already_signed/.test(e.bruto)) return 'assinado';
    if (/document_already_refused/.test(e.bruto)) return 'cancelado';
    if (e.cod !== 403) throw e;
    // o token não pode cancelar: fecha o prazo e apaga (some da ZapSign e o link não assina mais)
    try { zapApi_('put', 'docs/' + token + '/', { date_limit_to_sign: zapHoje_(-1) }, conta); } catch (e2) {}
    zapApi_('delete', 'docs/' + token + '/', null, conta);
    return 'cancelado';
  }
}
function zapCancelarEnvio_(x, motivo, usuario) {
  const conta = zapConta_(x.teste), quem = (usuario && (usuario.nome || usuario.email)) || 'portal';
  if (!conta.token && !x.teste) return { ok: false, erro: ZAP_SEM_TOKEN };
  if (conta.token) {
    let r; try { r = zapCancelarDoc_(x.token, motivo, conta); } catch (e) { return { ok: false, erro: 'não consegui cancelar na ZapSign: ' + e.message }; }
    if (r === 'assinado') { try { zapAtualizar({ env: x.id }); } catch (e) {} return { ok: false, jaAssinado: true, erro: 'o cliente já assinou: não dá mais para cancelar' }; }
  }
  zapPut_(x.id, { 'Situação': 'Cancelado', 'Atualizado em': zapAgora_(), 'Observação': 'Cancelado por ' + quem + (motivo ? ': ' + motivo : '') });
  return { ok: true };
}
/** Botão ✖️ Cancelar envio. d = { env, motivo } */
function zapCancelar(d, usuario) {
  const x = zapLer_().find(e => e.id === String(d && d.env || ''));
  if (!x) return { ok: false, erro: 'envio não encontrado na aba ' + ABA_ZAP };
  if (!/^(Preparando|Aguardando|Prazo)/.test(x.sit)) return { ok: false, erro: 'este envio já está ' + x.sit.toLowerCase() };
  return zapCancelarEnvio_(x, String(d.motivo || '').trim().slice(0, 200), usuario);
}
/** O termo mudou, foi recusado ou voltou assinado de outro jeito: cancela o que ainda está aberto para assinar.
 *  Devolve { txt: frase para a tela ('' = não havia nada), assinado: o cliente já tinha assinado, erro }. */
function zapCancelarDoPedido_(ids, motivo, usuario) {
  ids = [].concat(ids); let n = 0, assinado = false; const erros = [];
  let l = []; try { l = zapLer_().filter(x => ids.indexOf(x.pedido) >= 0 && /^(Preparando|Aguardando|Prazo)/.test(x.sit)); } catch (e) {}
  l.forEach(x => { let r; try { r = zapCancelarEnvio_(x, motivo, usuario); } catch (e) { r = { ok: false, erro: e.message }; } if (x.teste) return; if (r.ok) { if (x.sit !== 'Prazo vencido') n++; } else { erros.push(r.erro); if (r.jaAssinado) assinado = true; } });
  return { assinado: assinado, erro: erros[0] || '', txt: [n ? 'O envio para assinar foi cancelado: o link que o cliente recebeu não vale mais.' : '', erros.length ? '⚠️ Assinatura: ' + erros[0] + '.' : ''].filter(Boolean).join(' ') };
}

/** 🔔 Reenviar: lembra o cliente, corrige o nome, o e-mail ou o celular e dá mais prazo (é o mesmo envio: não gasta outro documento).
 *  d = { env, nome, email, cel, porEmail, porWhats, dias } */
function zapReenviar(d, usuario) {
  d = d || {};
  const x = zapLer_().find(e => e.id === String(d.env || ''));
  if (!x) return { ok: false, erro: 'envio não encontrado na aba ' + ABA_ZAP };
  if (!/^(Aguardando|Prazo)/.test(x.sit)) return { ok: false, erro: 'este envio já está ' + x.sit.toLowerCase() };
  const conta = zapConta_(x.teste), venceu = x.sit === 'Prazo vencido', a = x.dados.cli || {};
  if (!conta.token) return { ok: false, erro: x.teste ? 'era um envio de teste e a conta de testes foi desligada' : ZAP_SEM_TOKEN };
  if (venceu && !x.teste && !/^AVULSO/.test(x.pedido) && zapLer_().some(e => e.pedido === x.pedido && e.id !== x.id && !e.teste && zapAberto_(e))) return { ok: false, erro: 'este pedido já tem outro envio esperando a assinatura' };
  const nome = String(d.nome == null ? a.nome : d.nome).replace(/\s+/g, ' ').trim().slice(0, 120), email = d.email == null ? a.email || '' : zapEmail_(d.email), cel = d.cel == null ? a.cel || '' : zapCel_(d.cel);
  if (nome.length < 3) return { ok: false, erro: 'informe o nome de quem assina pelo cliente' };
  if (String(d.email || '').trim() && !email) return { ok: false, erro: 'o e-mail do cliente não está completo' };
  if (String(d.cel || '').replace(/\D/g, '') && !cel) return { ok: false, erro: 'o celular do cliente precisa do DDD e do número completo' };
  if (!email && !cel) return { ok: false, erro: 'informe o e-mail ou o celular do cliente' };
  if (d.porEmail && !email) return { ok: false, erro: 'para mandar por e-mail, informe o e-mail do cliente' };
  if (d.porWhats && !cel) return { ok: false, erro: 'para a ZapSign mandar pelo WhatsApp, informe o celular do cliente com DDD' };
  if (email && x.dados.ozz && x.dados.ozz.email === email) return { ok: false, erro: 'o cliente e a OZZ não podem ter o mesmo e-mail' };
  const dias = Math.min(30, Math.max(0, Math.round(Number(d.dias)) || 0)) || (venceu ? 7 : 0), prazo = dias ? zapHoje_(dias) : x.prazo;
  const mudou = nome !== a.nome || email !== (a.email || '') || cel !== (a.cel || '');
  try {
    if (dias) zapApi_('put', 'docs/' + x.token + '/', { date_limit_to_sign: zapPrazoApi_(prazo) }, conta);
    if (mudou) zapApi_('post', 'signers/' + a.k + '/', { name: nome, email: email, phone_country: cel ? '55' : '', phone_number: cel }, conta);
  } catch (e) {
    if (/assinou/.test(e.message)) { try { zapAtualizar({ env: x.id }); } catch (e2) {} }
    return { ok: false, erro: e.message };
  }
  const canal = [d.porEmail && 'e-mail', d.porWhats && 'WhatsApp'].filter(Boolean).join(' e '); let aviso = '';
  if (canal) try { zapApi_('post', 'signers/' + a.k + '/', { send_automatic_email: !!d.porEmail, send_automatic_whatsapp: !!d.porWhats }, conta); }
    catch (e) { aviso = 'O link não foi mandado de novo: ' + e.message + '. Mande pelo 📲 WhatsApp, se tiver pressa.'; }
  const lock = LockService.getScriptLock(), ganhou = lock.tryLock(20000);
  try {
    const y = zapLer_().find(e => e.id === x.id) || x, dd = y.dados; dd.cli = Object.assign({}, dd.cli, { nome: nome, email: email, cel: cel }); dd.prazo = prazo; delete dd.voltou;
    zapPut_(x.id, { 'Situação': 'Aguardando assinatura', 'Quem assina': y.quem.replace(/^1\. .*? \(/, '1. ' + nome.replace(/\$/g, '') + ' ('), 'Prazo': zapDiaBR_(prazo), 'Atualizado em': zapAgora_(), 'Dados': JSON.stringify(dd),
      'Observação': (canal && !aviso ? 'Reenviado por ' + canal : 'Dados atualizados') + ' em ' + zapAgora_() + ' · ' + (usuario.nome || usuario.email || '') });
  } finally { if (ganhou) lock.releaseLock(); }
  return { ok: true, linkCli: x.linkCli, canal: aviso ? '' : canal, prazo: zapDiaBR_(prazo), aviso: aviso };
}

/** ↻ Atualizar: pergunta à ZapSign como está o envio e, se já assinaram, guarda os PDFs. d = { env } */
function zapAtualizar(d) {
  const x = zapLer_().find(e => e.id === String(d && d.env || ''));
  if (!x) return { ok: false, erro: 'envio não encontrado na aba ' + ABA_ZAP };
  const conta = zapConta_(x.teste);
  if (!conta.token) return { ok: false, erro: x.teste ? 'era um envio de teste e a conta de testes foi desligada' : ZAP_SEM_TOKEN };
  let det; try { det = zapApi_('get', 'docs/' + x.token + '/', null, conta); }
  catch (e) { return { ok: false, erro: e.cod === 404 ? 'não achei este envio na conta da ZapSign (o token é de outra conta?)' : e.message }; }
  return zapAplicar_(x, det);
}
/** Passa para a aba o que a ZapSign respondeu (quem abriu, quem assinou, cancelado) e, se terminou, guarda os PDFs assinados. */
function zapAplicar_(x, det) {
  const S = [].concat(det.signers || []), dt = iso => { const q = iso ? new Date(iso) : null; return q && !isNaN(q) ? Utilities.formatDate(q, 'America/Sao_Paulo', 'dd/MM HH:mm').replace(' ', ' às ') : ''; };
  const diz = (n, p) => {
    if (!p || !p.nome) return '';
    const s = S.filter(k => k && k.token === p.k)[0] || {}; let st = 'pendente';
    if (s.status === 'signed') st = 'assinou' + (dt(s.signed_at) ? ' em ' + dt(s.signed_at) : '');
    else if (Number(s.times_viewed) > 0 || /link/.test(String(s.status || ''))) st = 'abriu o link' + (dt(s.last_view_at) ? ' em ' + dt(s.last_view_at) : '') + ', falta assinar';
    return n + '. ' + p.nome + ' (' + st + ')';
  };
  const st = String(det.status || '').toLowerCase(), quem = (S.length && [diz(1, x.dados.cli), diz(2, x.dados.ozz)].filter(Boolean).join(' · ')) || x.quem, campos = {};
  let sit = x.sit;
  if (st === 'signed') sit = 'Assinado';
  else if (/refus|recus/.test(st) || det.deleted) sit = 'Cancelado';
  if (sit !== x.sit) { campos['Situação'] = sit; if (sit === 'Cancelado') campos['Observação'] = (det.deleted ? 'Apagado' : 'Cancelado') + ' na ZapSign' + (det.rejected_reason ? ': ' + det.rejected_reason : ''); }
  if (quem !== x.quem) campos['Quem assina'] = quem;
  if (Object.keys(campos).length) { campos['Atualizado em'] = zapAgora_(); zapPut_(x.id, campos); }
  let guardou = null;
  if (sit === 'Assinado' && x.dados.docs.some(k => !k.u)) guardou = zapGuardar_(x, det);
  return { ok: true, sit: sit, quem: quem, guardou: guardou, erro: guardou && !guardou.ok ? guardou.erro : '' };
}
/** Todos assinaram: baixa cada PDF assinado (o termo e a proposta), guarda na pasta do pedido e marca o pedido como Assinado.
 *  O que não baixar agora fica para a conferência de hora em hora. */
function zapGuardar_(x, det) {
  const baixados = {}, erros = [];
  x.dados.docs.filter(k => !k.u).forEach(k => {
    const l = k.k === det.token ? det.signed_file : ([].concat(det.extra_docs || []).filter(e => e && e.token === k.k)[0] || {}).signed_file;
    if (!l) { erros.push('a ZapSign ainda está montando "' + k.n + '"'); return; }
    try {
      const r = UrlFetchApp.fetch(l, { muteHttpExceptions: true }), b = r.getResponseCode() === 200 ? r.getBlob().getBytes() : [];   // link temporário (60 min), sem o token
      if (b.length < 5 || String.fromCharCode(b[0], b[1], b[2], b[3]) !== '%PDF') throw new Error('HTTP ' + r.getResponseCode());
      baixados[k.k] = b;
    } catch (e) { erros.push('não baixei "' + k.n + '": ' + String(e.message).slice(0, 120)); }
  });
  const falta = () => { const m = 'Assinado; falta guardar PDF: ' + erros.join(' · '); zapPut_(x.id, { 'Observação': m }); return { ok: false, erro: erros.join(' · ') }; };
  if (!Object.keys(baixados).length) return falta();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'planilha ocupada; o botão Atualizar tenta de novo' };
  try {
    const y = zapLer_().find(e => e.id === x.id) || x, avulso = /^AVULSO/.test(x.pedido), o = avulso ? null : pedLer_().find(p => p.id === x.pedido);
    const pasta = () => { if (o && !x.teste) return pastaDoPedido_(o); const n = x.teste ? ZAP_PASTA_TESTES : ZAP_PASTA_AVULSOS, it = DriveApp.getFoldersByName(n); return it.hasNext() ? it.next() : DriveApp.createFolder(n); };
    let p = null; const novos = {};
    y.dados.docs.forEach(k => {
      if (k.u || !baixados[k.k]) return;   // outro aviso já guardou
      p = p || pasta();
      const nome = o && !x.teste ? (k.t === 'proposta' ? 'Proposta ASSINADA (ZapSign) - ' : 'Termo de adesão ASSINADO (ZapSign) - ') + String(o.cliente || o.numero).slice(0, 60) : String(k.n).slice(0, 100) + ' - ' + (x.teste ? 'TESTE' : 'ASSINADO') + ' (ZapSign)';
      k.u = p.createFile(Utilities.newBlob(baixados[k.k], 'application/pdf', nome.replace(/[\\/:*?"<>|]+/g, ' ') + '.pdf')).getUrl(); novos[k.t] = k.u;
    });
    zapPut_(x.id, { 'PDFs assinados (Drive)': y.dados.docs.map(k => k.u).filter(Boolean).join('\n'), 'Dados': JSON.stringify(y.dados), 'Atualizado em': zapAgora_(), 'Observação': erros.length ? 'Assinado; falta guardar PDF: ' + erros.join(' · ') : (y.obs.indexOf('Assinado; falta') === 0 ? '' : y.obs) });
    if (o && !x.teste) {
      const sh = pedAba_(), cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(c => String(c).trim()), put = (n, v) => { const c = cab.indexOf(n); if (c >= 0) sh.getRange(o._linha, c + 1).setValue(v); };
      if (novos.proposta) put('Proposta assinada (Drive)', novos.proposta);
      if (novos.termo && o.sit !== 'Assinado' && o.sit !== 'Aguardando assinatura')   // pediram alteração ou recusaram o pedido: alguém confere
        zapPut_(x.id, { 'Observação': '⚠️ O cliente assinou, mas o pedido estava "' + o.sit + '": confira (os PDFs assinados estão na pasta do pedido)' });
      else if (novos.termo && o.sit !== 'Assinado') {
        const s = [].concat(det.signers || []).filter(k => k && k.token === (y.dados.cli || {}).k)[0] || {}, q = s.signed_at ? new Date(s.signed_at) : null;
        put('Termo assinado (Drive)', novos.termo); put('Assinatura conferida', 'ZapSign (' + (y.dados.docs.some(k => k.t === 'proposta') ? 'termo e proposta' : 'só o termo') + ')');
        put('Assinado em', (q && !isNaN(q) ? Utilities.formatDate(q, 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') : zapAgora_()) + ' · ZapSign'); put('Situação', 'Assinado'); put('Atualizado em', zapAgora_());
        try { controleStatus_(o.uc, 'CONTRATO ASSINADO'); } catch (e) { console.error('Planilha de controle (ZapSign): ' + e.message); }
        try { cadastroStatus_(o.uc, 'CONTRATO ASSINADO', { nome: 'ZapSign' }, 'termo assinado na ZapSign'); } catch (e) { console.error('Cadastro (ZapSign): ' + e.message); }
      }
    }
    return erros.length ? { ok: false, erro: erros.join(' · ') } : { ok: true };
  } finally { lock.releaseLock(); }
}

/** Envios para as telas: quem faz o termo vê todos; o vendedor, só os dos pedidos dele (sem os avulsos). Os códigos da ZapSign não saem daqui. */
function zapListar(usuario) {
  const todos = podeTermo_(usuario), meus = {}, conta = zapConta_();
  if (!todos) pedLer_().filter(o => pedMeu_(o, usuario)).forEach(o => { meus[o.id] = 1; });
  const limpo = p => p ? { nome: p.nome || '', email: p.email || '', cel: p.cel || '' } : null, meu = x => todos || meus[x.pedido];
  return { ok: true, modo: conta.token ? (conta.teste ? 'teste' : 'real') : '', antigos: assinAntigos_().filter(meu),
    envios: zapLer_().filter(meu).map(x => ({ id: x.id, pedido: x.pedido, cliente: x.cliente, em: x.em, por: x.por, sit: x.sit, quem: x.quem, canal: x.canal, linkCli: x.linkCli, linkOzz: x.linkOzz, atual: x.atual, obs: x.obs, teste: x.teste,
      prazo: zapDiaBR_(x.prazo), cli: limpo(x.dados.cli), ozz: limpo(x.dados.ozz), docs: x.dados.docs.map(k => ({ t: k.t, n: k.n, pdf: !!k.u })), voltou: x.dados.voltou || '' })) };
}
/** O PDF assinado de um envio (termo avulso: não tem pedido para abrir). d = { env, i } */
function zapArquivo(d) {
  const x = zapLer_().find(e => e.id === String(d && d.env || '')), k = x && x.dados.docs[Number(d.i) || 0], m = String(k && k.u || '').match(/\/d\/([\w-]{20,})/);
  if (!m) return { ok: false, erro: 'este PDF assinado ainda não foi guardado' };
  try { const b = DriveApp.getFileById(m[1]).getBlob(); return { ok: true, nome: b.getName(), tipo: 'application/pdf', b64: Utilities.base64Encode(b.getBytes()) }; }
  catch (e) { return { ok: false, erro: 'não consegui abrir o arquivo no Drive: ' + e.message }; }
}

/** De hora em hora: confere os envios que ainda esperam alguém (até 25 por vez, em rodízio) e os assinados com PDF faltando. */
function zapConferirPendentes_() {
  const tem = { real: !!zapConta_(false).token, prova: !!zapConta_(true).token };
  if (!tem.real && !tem.prova) return '';
  const l = zapLer_().filter(x => (x.teste ? tem.prova : tem.real) && (zapAberto_(x) || (x.faltaPdf && x.prazo >= zapHoje_(-30)) || (x.sit === 'Prazo vencido' && x.prazo >= zapHoje_(-3))));
  if (!l.length) return '';
  const props = PropertiesService.getScriptProperties(), ini = (Number(props.getProperty('ZAPSIGN_RODIZIO')) || 0) % l.length, vez = l.slice(ini).concat(l.slice(0, ini)).slice(0, 25);
  props.setProperty('ZAPSIGN_RODIZIO', String((ini + vez.length) % l.length));
  let ok = 0, erros = 0;
  vez.forEach(x => {
    try {
      if (x.sit === 'Preparando') {   // o script parou no meio do envio (o cliente ainda não tinha sido avisado): cancela
        const m = x.em.match(/^(\d{2})\/(\d{2})\/(\d{4}) (\d{2}):(\d{2})/), q = m ? new Date(m[3] + '-' + m[2] + '-' + m[1] + 'T' + m[4] + ':' + m[5] + ':00-03:00').getTime() : 0;
        if (Date.now() - q > 20 * 60000 && !zapCancelarEnvio_(x, 'o envio foi interrompido antes de o cliente receber; mande de novo', null).ok) erros++;
        return;
      }
      const r = zapAtualizar({ env: x.id }); if (!r.ok || r.erro) erros++; else if (r.sit === 'Assinado') ok++;
    } catch (e) { erros++; }
  });
  return vez.length + ' conferido(s), ' + ok + ' assinado(s) e guardado(s)' + (erros ? ', ' + erros + ' com erro' : '');
}

/** Aviso da ZapSign (vem sem login): é só um toque. O que vale é a consulta feita com o nosso token; código que não é nosso é ignorado. */
function zapWebhook_(req) {
  const tk = String(req.token || '').trim(), ev = String(req.event_type || '');
  if (tk.length < 20) return 'ignorado';
  const x = zapLer_().find(e => e.token === tk || e.dados.docs.some(k => k.k === tk) || [e.dados.cli, e.dados.ozz].some(p => p && p.k === tk));
  if (!x) return 'ignorado';
  if (ev === 'email_bounce') {   // o e-mail com o link voltou: avisa quem enviou, para corrigir e reenviar
    const e = zapEmail_(req.email), cli = x.dados.cli || {}, ozz = x.dados.ozz || {};
    if (!e || (e !== cli.email && e !== ozz.email) || !zapAberto_(x)) return 'ignorado';
    const lock = LockService.getScriptLock(); if (!lock.tryLock(10000)) return 'ocupado';
    try { const y = zapLer_().find(k => k.id === x.id) || x; y.dados.voltou = e; zapPut_(x.id, { 'Dados': JSON.stringify(y.dados), 'Atualizado em': zapAgora_(), 'Observação': '⚠️ O e-mail ' + e + ' voltou (não existe ou recusou): corrija em 🔔 Reenviar' }); }
    finally { lock.releaseLock(); }
    return 'ok';
  }
  if (ev === 'doc_viewed') { const c = CacheService.getScriptCache(), k = 'zap_v_' + x.id; if (c.get(k)) return 'ok'; c.put(k, '1', 60); }   // abriu várias vezes seguidas: uma consulta por minuto
  const r = zapAtualizar({ env: x.id });
  return r.ok ? 'ok' : r.erro;
}
/** Pede à ZapSign para avisar este script (webhook). Uma vez por conta; se ela não aceitar, tenta de novo no dia seguinte
 *  (sem o aviso, a conferência de hora em hora dá conta). Estado na propriedade ZAPSIGN_WEBHOOK. */
function zapWebhookLigar_(conta, forcar, site) {
  const props = PropertiesService.getScriptProperties(); let g = {}; try { g = JSON.parse(props.getProperty('ZAPSIGN_WEBHOOK') || '{}') || {}; } catch (e) {}
  const k = conta.teste ? 'teste' : 'real', a = g[k] || {}, marca = Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, conta.token)).slice(0, 10);   // muda se trocarem o token
  if (!forcar && a.marca === marca && (a.ok || Date.now() - Number(a.quando || 0) < 864e5)) return a;
  // o endereço publicado: o que o site do TI está usando; senão o que o Apps Script informa (que às vezes é o de outra implantação)
  let url = /^https:\/\/script\.google\.com\/[\w.\/-]+\/exec$/.test(String(site || '')) ? String(site) : '';
  if (!url) try { url = String(ScriptApp.getService().getUrl() || ''); } catch (e) {}
  if (!/\/exec$/.test(url)) return { ok: false, erro: 'o script não está publicado como app da Web' };
  if (a.marca === marca) (a.ids || []).forEach(id => { try { zapApi_('delete', 'user/company/webhook/delete/', { id: id }, conta); } catch (e) {} });
  const n = { ok: false, url: url, marca: marca, quando: Date.now(), ids: [], erro: '', voltou: false };
  try { const r = zapApi_('post', 'user/company/webhook/', { url: url, type: '', headers: [] }, conta); if (r.id) n.ids.push(r.id); n.ok = true; } catch (e) { n.erro = e.message; }
  if (n.ok) try { const r = zapApi_('post', 'user/company/webhook/', { url: url, type: 'email_bounce', headers: [] }, conta); if (r.id) n.ids.push(r.id); n.voltou = true; } catch (e) {}
  g[k] = n; props.setProperty('ZAPSIGN_WEBHOOK', JSON.stringify(g));
  return n;
}
/** Tela do TI: confere o token e liga o aviso automático. Não cria documento. d = { site: endereço do script que o site usa } */
function zapTestar(d) {
  const conta = zapConta_(), out = { ok: false, modo: conta.token ? (conta.teste ? 'teste' : 'real') : '', temReal: !!zapConta_(false).token, temTeste: !!zapConta_(true).token };
  if (!conta.token) { out.erro = ZAP_SEM_TOKEN; return out; }
  try { const r = zapApi_('get', 'docs/?page=1', null, conta); out.ok = true; out.docs = r.count != null ? Number(r.count) : Array.isArray(r.results) ? r.results.length : null; } catch (e) { out.erro = e.message; return out; }
  let w; try { w = zapWebhookLigar_(conta, true, d && d.site); } catch (e) { w = { ok: false, erro: e.message }; }
  out.aviso = { ok: !!w.ok, erro: w.erro || '', voltou: !!w.voltou };
  const l = zapLer_().filter(x => x.teste === conta.teste); out.abertos = l.filter(zapAberto_).length; out.assinados = l.filter(x => x.sit === 'Assinado').length;
  return out;
}

/** Até 12/2026 os termos iam pela Asten. O portal não fala mais com ela: só lê a aba antiga, para lembrar dos que ainda estavam esperando a
 *  assinatura lá (últimos 31 dias; depois disso o aviso some sozinho). */
function assinAntigos_() {
  const sh = SpreadsheetApp.getActive().getSheetByName('Asten Envelopes'); if (!sh) return [];
  const t = x => x instanceof Date ? Utilities.formatDate(x, 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') : String(x == null ? '' : x).trim(), desde = zapHoje_(-31);
  return lerAbaCob_(sh).map(o => ({ pedido: t(o['Pedido']), env: t(o['Envelope']), cliente: t(o['Cliente']), em: t(o['Enviado em']), sit: t(o['Situação']) }))
    .filter(x => x.pedido && /Aguardando|constru/i.test(x.sit) && x.em.replace(/^(\d{2})\/(\d{2})\/(\d{4}).*$/, '$3-$2-$1') >= desde).map(x => ({ pedido: x.pedido, env: x.env, cliente: x.cliente, em: x.em.slice(0, 10) }));
}

/* ===================== GDASH: TESTE DA API PÚBLICA (só leitura) =====================
 * Propriedade do script GDASH_API_KEY (GDASH → Configurações → API Keys; nunca no site, no GitHub ou no chat).
 * A chave vai no cabeçalho x-api-key (documentação: https://public-api.gdash.io/llms.txt).
 * Rode a função gdashTestar no editor: lê as cobranças pagas do GDASH dos últimos 60 dias, descobre a UC de cada uma e
 * compara com os pagamentos do Asaas da aba "Asaas Pagamentos" (pelo ID do pagamento no Asaas). NADA é gravado. */
const GDASH_URL = 'https://public-api.gdash.io/api/v1';
function gdashGet_(caminho, q) {
  const key = String(PropertiesService.getScriptProperties().getProperty('GDASH_API_KEY') || '').trim();
  if (!key) throw new Error('falta a propriedade do script GDASH_API_KEY');
  const tira = x => String(x || '').split(key).join('***');
  const qs = Object.keys(q || {}).filter(k => q[k] !== '' && q[k] != null).map(k => k + '=' + encodeURIComponent(q[k])).join('&');
  const url = GDASH_URL + caminho + (qs ? '?' + qs : '');   // a chave vai no cabeçalho x-api-key, nunca na URL (fica em log)
  let r = null;
  for (let i = 0; i < 3; i++) {   // só erro 5xx ou de rede tenta de novo (1 s, 2 s)
    try { r = UrlFetchApp.fetch(url, { muteHttpExceptions: true, headers: { 'x-api-key': key, Accept: 'application/json' } }); }
    catch (e) { if (i === 2) throw new Error('não consegui falar com o GDASH: ' + tira(e.message)); Utilities.sleep(1000 * Math.pow(2, i)); continue; }
    if (r.getResponseCode() >= 500 && i < 2) { Utilities.sleep(1000 * Math.pow(2, i)); continue; }
    break;
  }
  const cod = r.getResponseCode(); let j = null; try { j = JSON.parse(r.getContentText()); } catch (e) {}
  if (cod >= 200 && cod < 300 && j && j.ok !== false && j.success !== false) return j;
  throw new Error('o GDASH respondeu ' + cod + (j && j.message ? ': ' + tira(j.message) : '') + (cod === 400 || cod === 401 || cod === 403 ? ' (chave inválida ou desabilitada?)' : ''));
}
/** Lê todas as páginas (paginação por cursor = data de criação do último item). */
function gdashTodas_(caminho, q, max) {
  const out = [], vistos = {}, lim = 100; let cursor = '';   // mesma data de criação em duas páginas: não conta duas vezes
  for (let p = 0; p < 60 && out.length < (max || 5000); p++) {
    const j = gdashGet_(caminho, Object.assign({}, q, { limit: lim, cursor: cursor })), d = j.data || [];
    d.forEach(x => { const id = String(x.id || x.uid || ''); if (id && vistos[id]) return; if (id) vistos[id] = true; out.push(x); });
    const u = d[d.length - 1] || {}, prox = j.nextCursor !== undefined ? j.nextCursor : (d.length >= lim ? (u.created_at || u.createdAt || '') : '');
    if (!prox || !d.length || prox === cursor) break;
    cursor = prox;
  }
  return out;
}
/* Cobranças do GDASH (versão 88): lidas pela API no máximo a cada 30 min e guardadas na aba "GDASH Cobranças" (cada leitura
 * troca tudo). Servem para ligar o pagamento do Asaas à UC (transaction_id = id do pagamento no Asaas) e para criar a cobrança
 * do mês que ainda não existe no portal (cobPortalGerar_). Usina geradora fica de fora. */
const ABA_GDASH_COB = 'GDASH Cobranças';
const COLS_GDASH_COB = ['ID Asaas', 'UCs', 'Valor (R$)', 'Vencimento', 'Mês ref.', 'Situação', 'Pago em', 'Lido em'];
const gdashTem_ = () => !!String(PropertiesService.getScriptProperties().getProperty('GDASH_API_KEY') || '').trim();
/** Lê a API (se a última leitura tem mais de 30 min ou forcar) e grava a aba. Sem GDASH_API_KEY: null. Com erro: a última leitura guardada. */
function gdashAtualizar_(forcar) {
  if (!gdashTem_()) return null;
  const cache = CacheService.getScriptCache();
  if (!forcar && cache.get('gdash_lido_v1')) return gdashLer_();
  const dig = v => String(v == null ? '' : v).replace(/\.0+$/, '').replace(/\D/g, '');
  try {
    const cobs = gdashTodas_('/solar/payments/charges', {}, 8000);   // os filtros de data do GDASH não respondem: lê tudo (100 por página)
    const precisaUid = cobs.some(c => (c.consumer_units || []).some(u => !/^[\d.\-\/ ]+$/.test(String(u).trim())));
    const porUid = {};
    if (precisaUid) gdashTodas_('/solar/consumer-units', {}, 8000).forEach(u => { porUid[String(u.uid)] = { n: dig(u.novoNumeroInstalacao) || dig(u.numeroInstalacao), a: dig(u.numeroInstalacao), ger: !!u.unidadeGeradora }; });
    const out = [];
    cobs.forEach(c => {
      const id = String(c.transaction_id || '').trim() || (/^pay_/.test(String((c.providerData || {}).provider_account_id || '')) ? String(c.providerData.provider_account_id) : '');
      const ucs = []; (c.consumer_units || []).forEach(u => { const x = porUid[String(u).trim()]; if (x) { if (!x.ger) { if (x.n) ucs.push(x.n); if (x.a && x.a !== x.n) ucs.push(x.a); } } else if (dig(u).length >= 7) ucs.push(dig(u)); });
      if (!ucs.length) return;
      out.push({ pay: /^pay_\w+$/.test(id) ? id : '', ucs: ucs, v: Math.round((Number(c.amount) || 0) * 100) / 100, venc: String(c.due_date || '').slice(0, 10),
        ref: String(c.month_reference || '').slice(0, 7), st: String(c.status || ''), pago: String(c.paid_date || '').slice(0, 10) });
    });
    const lock = LockService.getScriptLock();
    if (lock.tryLock(30000)) {
      try {
        const agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
        escreveAbaCob_(abaCob_(ABA_GDASH_COB, COLS_GDASH_COB), COLS_GDASH_COB, out.map(g => [g.pay, g.ucs.join(' '), g.v, g.venc, g.ref, g.st, g.pago, agora]), [], { 3: '#,##0.00' }, [1, 2, 4, 5, 7]);
      } finally { lock.releaseLock(); }
    }
    cache.put('gdash_lido_v1', '1', 1800);
    return out;
  } catch (e) { console.error('GDASH: ' + e.message); try { return gdashLer_(); } catch (x) { return null; } }
}
/** A última leitura guardada na aba "GDASH Cobranças" (sem chamar a API). */
function gdashLer_() {
  const t = x => String(x == null ? '' : x).trim();
  return lerAbaCob_(SpreadsheetApp.getActive().getSheetByName(ABA_GDASH_COB)).map(o => ({ pay: t(o['ID Asaas']), ucs: t(o['UCs']).split(/\s+/).filter(u => u.length >= 7),
    v: Number(o['Valor (R$)']) || 0, venc: t(o['Vencimento']), ref: mesTxt_(o['Mês ref.']) || t(o['Mês ref.']), st: t(o['Situação']),
    pago: o['Pago em'] instanceof Date && !isNaN(o['Pago em']) ? Utilities.formatDate(o['Pago em'], 'America/Sao_Paulo', 'yyyy-MM-dd') : t(o['Pago em']).slice(0, 10) })).filter(g => g.ucs.length);
}
/** Pagamento do Asaas → UCs, pelas cobranças do GDASH. Sem GDASH_API_KEY: null (o casamento segue pelos outros caminhos). */
function gdashMapa_() {
  const l = gdashAtualizar_(); if (!l) return null;
  const m = {}; l.forEach(g => { if (g.pay) m[g.pay] = g.ucs; });
  return m;
}
/** Diagnóstico (só leitura): para cada pagamento em Conferir, o que o GDASH diz e por que não virou Pago. Rode no editor. */
function gdashDiagnosticoConferir() {
  const L = [], log = x => L.push(x), dig = v => String(v == null ? '' : v).replace(/\.0+$/, '').replace(/\D/g, '');
  try { CacheService.getScriptCache().remove('gdash_lido_v1'); } catch (e) {}
  const GL = gdashAtualizar_(), G = GL ? {} : null, GI = {};
  (GL || []).forEach(g => { if (g.pay) { G[g.pay] = g.ucs; GI[g.pay] = g; } });
  if (!G) { log('GDASH: sem mapa (falta GDASH_API_KEY ou o GDASH deu erro: veja Execuções)'); Logger.log(L.join('\n')); return; }
  log('Pagamentos do Asaas com UC no GDASH: ' + Object.keys(G).length);
  const ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone(), B = asaasDadosCasamento_();
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : String(x || '').trim();
  const conf = lerAbaCob_(ss.getSheetByName(ABA_ASAAS)).filter(o => String(o['Resultado']).trim() === ASAAS_RES_.conferir);
  const cont = { semGdash: 0, ucFora: 0, resolvido: [], ficou: {} };
  log('Em Conferir: ' + conf.length + (conf.filter(o => String(o['Resolvido por'] || '').trim()).length ? ' (' + conf.filter(o => String(o['Resolvido por'] || '').trim()).length + ' com "Resolvido por" preenchido: a consulta não revê esses)' : ''));
  conf.forEach(o => {
    const id = String(o['ID Asaas'] || '').trim(), g = G[id], nome = String(o['Cliente (Asaas)'] || ''), v = Number(o['Valor (R$)']) || 0;
    if (!g) { cont.semGdash++; return; }
    const ks = g.map(u => B.ucK[dig(u)] || B.ucCad[dig(u)]).filter(Boolean);
    if (!ks.length) { cont.ucFora++; log('UC fora da aba Cobranças Clientes: ' + nome + ' → ' + g.join(', ')); return; }
    const d = { id: id, cid: String(o['Cliente ID (Asaas)'] || '').trim(), valor: v, valorOrig: Number(o['Valor original (R$)']) || 0, venc: iso(o['Vencimento']), pago: iso(o['Pago em']), doc: dig(o['CPF/CNPJ']), nome: nome, ext: String(o['Ref. externa'] || ''), desc: String(o['Descrição'] || ''), obs: '', gd: g, gdRef: (GI[id] || {}).ref, gdV: (GI[id] || {}).v };
    if (!d.venc) d.venc = d.pago;
    const r = asaasCasar_(d, B);
    if (r.res !== 'conferir') { cont.resolvido.push(nome + ' → ' + r.res + ' (' + r.motivo + ')'); return; }
    const mot = r.motivo.replace(' (mesmo pagamento)', '');
    (cont.ficou[mot] = cont.ficou[mot] || []).push(nome + ' · R$ ' + v.toFixed(2) + ' venc. ' + d.venc + ' · UC ' + ks.join('/') + ' · cobranças do portal: ' +
      ([].concat.apply([], ks.map(k => B.porK[k] || [])).slice(-4).map(x => x.c + ' R$ ' + x.vals.map(y => y.toFixed(2)).join('|') + (x.vencs[0] ? ' venc ' + x.vencs[0] : '') + (x.paga ? ' PAGA ' + x.paga : '')).join(' ; ') || 'nenhuma'));
  });
  log('Sem cobrança no GDASH com esse pagamento: ' + cont.semGdash + ' · UC do GDASH fora do portal: ' + cont.ucFora);
  log('✅ Seriam resolvidos agora: ' + cont.resolvido.length + (cont.resolvido.length ? '\n   ' + cont.resolvido.slice(0, 30).join('\n   ') : ''));
  Object.keys(cont.ficou).forEach(m => log('⏸ Continuam em Conferir — ' + m + ': ' + cont.ficou[m].length + '\n   ' + cont.ficou[m].slice(0, 12).join('\n   ')));
  log('(Nada foi gravado.)');
  Logger.log(L.join('\n'));
  return L.join('\n');
}
function gdashTestar() {
  const L = [], log = x => L.push(x), dig = v => String(v == null ? '' : v).replace(/\.0+$/, '').replace(/\D/g, '');
  try {
    const desde = Utilities.formatDate(new Date(Date.now() - 60 * 864e5), 'UTC', "yyyy-MM-dd'T'00:00:00'Z'");
    let cobs = gdashTodas_('/solar/payments/charges', { paid_date_from: desde }, 3000);
    log('GDASH OK. Cobranças com pagamento desde ' + desde.slice(0, 10) + ' (filtro do GDASH): ' + cobs.length);
    if (!cobs.length) {   // o filtro de data pode não ter funcionado: lê as mais recentes sem filtro e separa as pagas aqui
      const amostra = gdashGet_('/solar/payments/charges', { limit: 5 }), d0 = amostra.data || [];
      log('Sem filtro, o GDASH devolveu ' + d0.length + ' cobrança(s) na 1ª página. Campos: ' + (d0[0] ? Object.keys(d0[0]).join(', ') : '—'));
      d0.slice(0, 3).forEach((c, i) => log('Bruto ' + (i + 1) + ': status=' + c.status + ' · due_date=' + c.due_date + ' · paid_date=' + c.paid_date + ' · created_at=' + c.created_at + ' · transaction_id=' + c.transaction_id
        + ' · providerData=' + JSON.stringify(c.providerData || null) + ' · consumer_units=' + JSON.stringify(c.consumer_units || null)));
      if (!d0.length) { log('O GDASH não devolveu nenhuma cobrança nem sem filtro: confira se a chave é da organização certa (a OZZ) e se as cobranças são geradas por ele.'); Logger.log(L.join('\n')); return L.join('\n'); }
      const todas = gdashTodas_('/solar/payments/charges', {}, 1500), lim = desde.slice(0, 10);
      cobs = todas.filter(c => c.paid_date && String(c.paid_date).slice(0, 10) >= lim);
      log('Lidas ' + todas.length + ' cobranças sem filtro (as mais recentes); com pagamento desde ' + lim + ': ' + cobs.length);
      if (!cobs.length) { Logger.log(L.join('\n')); return L.join('\n'); }
    }
    const conta = {}; cobs.forEach(c => { const k = (c.status || '?') + ' / ' + ((c.providerData || {}).provider || 'sem provedor'); conta[k] = (conta[k] || 0) + 1; });
    log('Situação / provedor: ' + Object.keys(conta).map(k => k + ' = ' + conta[k]).join(' · '));
    cobs.slice(0, 3).forEach((c, i) => log('Exemplo ' + (i + 1) + ': transaction_id = ' + (c.transaction_id || '—') + ' · providerData = ' + JSON.stringify(c.providerData || null) + ' · consumer_units = ' + JSON.stringify(c.consumer_units || null)
      + ' · valor ' + c.amount + ' · venc. ' + String(c.due_date || '').slice(0, 10) + ' · pago ' + String(c.paid_date || '').slice(0, 10) + ' · ref. ' + String(c.month_reference || '').slice(0, 10)));
    // consumer_units pode vir com o número da UC ou com o identificador interno (uid): resolve pela rota das UCs
    const precisaUid = cobs.some(c => (c.consumer_units || []).some(u => dig(u).length < 7 || dig(u).length !== String(u).trim().length));
    const porUid = {};
    if (precisaUid) {
      const ucs = gdashTodas_('/solar/consumer-units', {}, 5000);
      ucs.forEach(u => { porUid[String(u.uid)] = { n: dig(u.novoNumeroInstalacao) || dig(u.numeroInstalacao), a: dig(u.numeroInstalacao), ger: !!u.unidadeGeradora }; });
      log('UCs no GDASH: ' + ucs.length + ' (as cobranças trazem o identificador interno; resolvi pelo número da instalação)');
    }
    const ucDe = u => { const s = String(u || '').trim(); if (porUid[s]) return porUid[s]; return { n: dig(s), a: '', ger: false }; };
    // pagamentos do Asaas já lidos pelo portal, pelo ID do pagamento
    const B = asaasDadosCasamento_(), chaveDe = u => B.ucK[dig(u)] || '';
    const pags = {}; lerAbaCob_(SpreadsheetApp.getActive().getSheetByName(ABA_ASAAS)).forEach(o => { const id = String(o['ID Asaas'] || '').trim(); if (id) pags[id] = o; });
    const r = { comId: 0, achados: 0, iguais: 0, diferentes: [], conferir: [], semUcPortal: [], semPagamento: 0, variasUcs: 0 };
    cobs.forEach(c => {
      const pd = c.providerData || {}, id = String(c.transaction_id || pd.provider_object_id || '').trim();   // transaction_id = id da cobrança no Asaas
      const ucs = (c.consumer_units || []).map(ucDe).filter(u => u.n.length >= 7);
      if (ucs.length > 1) r.variasUcs++;
      if (!/^pay_/.test(id)) return;
      r.comId++;
      const o = pags[id]; if (!o) { r.semPagamento++; return; }
      r.achados++;
      const ks = ucs.map(u => chaveDe(u.n) || chaveDe(u.a)).filter(Boolean), kPortal = dig(o['UC (chave)']), res = String(o['Resultado'] || '').trim();
      const nome = String(o['Cliente (Asaas)'] || ''), txt = nome + ' (R$ ' + (Number(o['Valor (R$)']) || 0).toFixed(2) + ')';
      if (!ks.length) { r.semUcPortal.push(txt + ': UC no GDASH ' + (ucs.map(u => u.n).join(', ') || '—') + ' não está na aba Cobranças Clientes'); return; }
      if (res === ASAAS_RES_.conferir || !kPortal) { r.conferir.push(txt + ' → UC ' + ks.join(', ')); return; }
      if (ks.indexOf(kPortal) >= 0) r.iguais++; else r.diferentes.push(txt + ': portal ligou na UC ' + kPortal + ', GDASH diz ' + ks.join(', '));
    });
    log('Cobranças do GDASH com o ID do pagamento no Asaas (pay_…): ' + r.comId + ' de ' + cobs.length + (r.variasUcs ? ' · ' + r.variasUcs + ' cobranças com mais de uma UC' : ''));
    log('Achadas na aba Asaas Pagamentos: ' + r.achados + ' (as outras ' + r.semPagamento + ' o portal ainda não leu do Asaas ou são de antes)');
    log('✅ Mesma UC que o portal já tinha ligado: ' + r.iguais);
    log('⚠️ UC diferente da que o portal ligou: ' + r.diferentes.length + (r.diferentes.length ? '\n   ' + r.diferentes.slice(0, 15).join('\n   ') : ''));
    log('➕ Em Conferir (ou sem cliente) que o GDASH resolveria: ' + r.conferir.length + (r.conferir.length ? '\n   ' + r.conferir.slice(0, 20).join('\n   ') : ''));
    if (r.semUcPortal.length) log('UC do GDASH que o portal não conhece: ' + r.semUcPortal.length + '\n   ' + r.semUcPortal.slice(0, 10).join('\n   '));
    log('(Nada foi gravado.)');
  } catch (e) { log('GDASH: ' + e.message); }
  Logger.log(L.join('\n'));
  return L.join('\n');
}

/* ===================== GDASH: TESTE DAS FATURAS DE ENERGIA (só leitura) =====================
 * Lê as faturas da distribuidora que o GDASH já capturou (GET /solar/energy-billing) e compara com a aba Faturas Lidas
 * (UC + mês de referência): valor, vencimento, consumo e injetada. Mostra também as que só o GDASH tem (o que a importação
 * traria) e as que só o portal tem. NADA é gravado. Rode pelo menu OZZ Gerador → "Testar as faturas do GDASH" ou gdashFaturasTestar no editor. */
function gdashFaturasTestar() {
  const L = [], log = x => L.push(x), dig = v => String(v == null ? '' : v).replace(/\.0+$/, '').replace(/\D/g, '');
  const num = x => { const n = typeof x === 'number' ? x : Number(String(x == null ? '' : x).replace(',', '.')); return isFinite(n) ? n : null; };
  const brl = n => n == null ? '—' : 'R$ ' + n.toFixed(2).replace('.', ',');
  // mês de referência em AAAAMM, venha como vier ("2026-11", "2026-11-01T…", "11/2026", "NOV/2026")
  const MES = { JAN: 1, FEV: 2, MAR: 3, ABR: 4, MAI: 5, JUN: 6, JUL: 7, AGO: 8, SET: 9, OUT: 10, NOV: 11, DEZ: 12 };
  const mesDe = x => { const t = String(x == null ? '' : x).trim().toUpperCase(); let m;
    if ((m = t.match(/^(\d{4})-(\d{2})/))) return +m[1] * 100 + +m[2];
    if ((m = t.match(/^(\d{1,2})\/(\d{4})/))) return +m[2] * 100 + +m[1];
    if ((m = t.match(/^([A-Z]{3})\/?(\d{2,4})/)) && MES[m[1]]) return (m[2].length === 2 ? 2000 + +m[2] : +m[2]) * 100 + MES[m[1]];
    return 0; };
  const dia = x => { const t = String(x == null ? '' : x).trim(); let m; if ((m = t.match(/^(\d{4}-\d{2}-\d{2})/))) return m[1]; if ((m = t.match(/^(\d{2})\/(\d{2})\/(\d{4})/))) return m[3] + '-' + m[2] + '-' + m[1]; return ''; };
  try {
    // 1) amostra bruta (para conferir os nomes e formatos dos campos)
    const am = gdashGet_('/solar/energy-billing', { limit: 3 }), d0 = am.data || [];
    log('GDASH OK. 1ª página: ' + d0.length + ' fatura(s).');
    if (!d0.length) { log('O GDASH não devolveu nenhuma fatura de energia: confira se a captura de faturas está ligada na organização.'); return fim(); }
    log('Campos: ' + Object.keys(d0[0]).join(', '));
    d0.slice(0, 2).forEach((f, i) => log('Exemplo ' + (i + 1) + ': instalação ' + f.installationNumber + ' · ref. ' + JSON.stringify(f.referenceMonth) + ' · venc. ' + f.dueDate
      + ' · valor ' + f.accountValue + ' · situação ' + f.status + ' ' + f.statusDescription + ' · geradora ' + f.generatorUnit + ' · consumo hfp ' + JSON.stringify((f.hfp || {}).consumption)
      + ' · injeção hfp ' + JSON.stringify((f.hfp || {}).injection) + ' · CIP ' + f.publicLighting + ' · fornecimento ' + f.installationTypeDescription));
    // 2) todas as faturas
    const MAX = 4000, fs = gdashTodas_('/solar/energy-billing', {}, MAX);
    log('Faturas lidas do GDASH: ' + fs.length + (fs.length >= MAX ? ' (parei em ' + MAX + '; pode haver mais)' : ''));
    const sit = {}; fs.forEach(f => { const k = f.statusDescription || ('código ' + f.status); sit[k] = (sit[k] || 0) + 1; });
    log('Situação no GDASH: ' + Object.keys(sit).map(k => k + ' = ' + sit[k]).join(' · '));
    const meses = fs.map(f => mesDe(f.referenceMonth)).filter(Boolean).sort();
    log('Meses de referência: de ' + (meses[0] || '?') + ' a ' + (meses[meses.length - 1] || '?') + (fs.length - meses.length ? ' · ' + (fs.length - meses.length) + ' com mês que não entendi' : ''));
    log('Usinas geradoras (generatorUnit): ' + fs.filter(f => f.generatorUnit).length);
    // 3) UC antiga ↔ nova (pelas UCs do GDASH e pela aba Cobranças Clientes)
    const par = {};
    try { gdashTodas_('/solar/consumer-units', {}, 6000).forEach(u => { const a = dig(u.numeroInstalacao), b = dig(u.novoNumeroInstalacao); if (a && b && a !== b) { par[a] = b; par[b] = a; } }); } catch (e) { log('(não li as UCs do GDASH: ' + e.message + ')'); }
    try { lerAbaCob_(SpreadsheetApp.getActive().getSheetByName(ABA_COB_CLI)).forEach(o => { const a = dig(o['UC']), b = dig(o['UC antiga']); if (a && b && a !== b) { par[a] = par[a] || b; par[b] = par[b] || a; } }); } catch (e) {}
    // 4) faturas do portal por UC+mês
    const P = {}; let nP = 0;
    lerAbaCob_(SpreadsheetApp.getActive().getSheetByName('Faturas Lidas')).forEach(o => {
      const uc = dig(o['UC']), m = Number(dig(o['Mês Ref (AAAAMM)'])); if (uc.length < 7 || String(m).length !== 6) return;
      const vc = o['Vencimento'];
      P[uc + '|' + m] = { valor: num(o['Valor Total (R$)']), cons: num(o['Consumo kWh']), inj: num(o['Energia Injetada kWh']), titular: String(o['Titular'] || '').trim(),
        venc: vc instanceof Date ? Utilities.formatDate(vc, 'America/Sao_Paulo', 'yyyy-MM-dd') : dia(vc), usado: false };
      nP++;
    });
    log('Faturas na aba Faturas Lidas do portal: ' + nP);
    // 5) comparação (só as "Processado" do GDASH)
    const r = { iguais: 0, difValor: [], difVenc: [], difCons: [], soGdash: {}, soGdashN: 0, outras: 0, semMes: 0 };
    let comuns = 0, minMes = 999999;
    fs.forEach(f => {
      if (Number(f.status) !== 1) { r.outras++; return; }
      const m = mesDe(f.referenceMonth); if (!m) { r.semMes++; return; }
      const uc = dig(f.installationNumber), k = [uc, par[uc]].filter(Boolean).map(u => u + '|' + m).find(x => P[x]);
      const hfp = f.hfp || {}, cons = [hfp, f.hp || {}, f.hr || {}].reduce((t, e) => t + (num(e.consumption) || 0), 0), inj = [hfp, f.hp || {}, f.hr || {}].reduce((t, e) => t + (num(e.injection) || 0), 0);
      const val = num(f.accountValue), venc = dia(f.dueDate), nome = (f.installationName || '') + ' · UC ' + uc + ' · ' + String(m).slice(4) + '/' + String(m).slice(0, 4);
      if (!k) { r.soGdashN++; r.soGdash[m] = (r.soGdash[m] || 0) + 1; return; }
      const p = P[k]; p.usado = true; comuns++; if (m < minMes) minMes = m;
      let ok = true;
      if (val != null && p.valor != null && Math.abs(val - p.valor) > 0.05) { ok = false; r.difValor.push(nome + ': GDASH ' + brl(val) + ' × portal ' + brl(p.valor)); }
      const troca = x => x.slice(0, 5) + x.slice(8, 10) + '-' + x.slice(5, 7);
      if (venc && p.venc && venc !== p.venc && troca(venc) === p.venc) { ok = false; r.vencTrocado = (r.vencTrocado || 0) + 1; }
      else if (venc && p.venc && venc !== p.venc) { ok = false; r.difVenc.push(nome + ': GDASH ' + venc + ' × portal ' + p.venc); }
      if (cons && p.cons != null && Math.abs(cons - p.cons) > 1) { ok = false; r.difCons.push(nome + ': GDASH ' + Math.round(cons) + ' kWh (injetada ' + Math.round(inj) + ') × portal ' + Math.round(p.cons) + ' kWh (injetada ' + (p.inj == null ? '—' : Math.round(p.inj)) + ')'); }
      if (ok) r.iguais++;
    });
    log('');
    log('Faturas "Processado" do GDASH que o portal também leu: ' + comuns);
    log('✅ Iguais (valor, vencimento e consumo): ' + r.iguais);
    if (r.vencTrocado) log('📅 Vencimento com dia e mês trocados no portal: ' + r.vencTrocado + ' (use o menu "Corrigir datas trocadas da aba Faturas Lidas")');
    log('⚠️ Valor diferente: ' + r.difValor.length + (r.difValor.length ? '\n   ' + r.difValor.slice(0, 15).join('\n   ') : ''));
    log('⚠️ Vencimento diferente: ' + r.difVenc.length + (r.difVenc.length ? '\n   ' + r.difVenc.slice(0, 10).join('\n   ') : ''));
    log('⚠️ Consumo diferente: ' + r.difCons.length + (r.difCons.length ? '\n   ' + r.difCons.slice(0, 10).join('\n   ') : ''));
    log('➕ Só no GDASH (o que a importação traria para o portal): ' + r.soGdashN + (r.soGdashN ? ' · por mês: ' + Object.keys(r.soGdash).sort().map(m => String(m).slice(4) + '/' + String(m).slice(0, 4) + ' = ' + r.soGdash[m]).join(' · ') : ''));
    const soPortal = Object.keys(P).filter(k => !P[k].usado && Number(k.split('|')[1]) >= (minMes === 999999 ? 0 : minMes));
    log('Só no portal (desde o 1º mês em comum; o GDASH não tem ou não processou): ' + soPortal.length + (soPortal.length ? '\n   ' + soPortal.slice(0, 10).map(k => P[k].titular + ' · UC ' + k.replace('|', ' · ')).join('\n   ') : ''));
    log('Fora da comparação: ' + r.outras + ' fatura(s) do GDASH que não estão "Processado"' + (r.semMes ? ' · ' + r.semMes + ' sem mês de referência' : ''));
    log('(Nada foi gravado.)');
  } catch (e) { log('GDASH: ' + e.message); }
  return fim();
  function fim() { Logger.log(L.join('\n')); return L.join('\n'); }
}
/** Menu: roda o teste, grava o resultado na aba "Teste GDASH Faturas" (sempre dá para ver) e tenta abrir numa janela. */
function gdashFaturasTestarMenu() {
  const ss = SpreadsheetApp.getActive();
  try { ss.toast('Lendo as faturas do GDASH… pode levar 1 ou 2 minutos.', 'Teste GDASH', 120); } catch (e) {}
  let t;
  try { t = gdashFaturasTestar(); } catch (e) { t = 'Erro no teste: ' + e.message; }
  // o resultado vai para uma aba (uma linha por linha do texto): não some se a janela não abrir
  try {
    let sh = ss.getSheetByName('Teste GDASH Faturas'); if (!sh) sh = ss.insertSheet('Teste GDASH Faturas'); else sh.clear();
    const linhas = ('Teste feito em ' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') + ' (só leitura: nada foi gravado no portal)\n\n' + t).split('\n');
    sh.getRange(1, 1, linhas.length, 1).setNumberFormat('@').setValues(linhas.map(x => [x]));
    sh.setColumnWidth(1, 1100); ss.setActiveSheet(sh);
  } catch (e) { console.error('Aba do teste: ' + e.message); }
  try {
    const h = HtmlService.createHtmlOutput('<pre style="white-space:pre-wrap;font:12px/1.45 monospace;margin:0">' + t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])) + '</pre>').setWidth(900).setHeight(600);
    SpreadsheetApp.getUi().showModalDialog(h, 'Faturas do GDASH × Faturas Lidas (só leitura)');
  } catch (e) {
    try { SpreadsheetApp.getUi().alert('Teste das faturas do GDASH', 'O resultado está na aba "Teste GDASH Faturas".\n\n' + t.slice(0, 1500), SpreadsheetApp.getUi().ButtonSet.OK); } catch (e2) {}
  }
  return t;
}

/* ===================== DIAGNÓSTICO: CONTA DIGITAL DA RGE/CPFL =====================
 * Para saber se dá para baixar sozinho o PDF das contas pelo "LINK DE ACESSO A CONTA" da PROGRAMAÇÃO
 * (contadigital.cpfl.com.br, que pede os 4 primeiros dígitos do CPF/CNPJ).
 * Abre UM link (a conta mais recente que tem link e os 4 dígitos) e mostra como a página funciona: redirecionamentos,
 * formulário e campos, captcha, se é um app em JavaScript e os endereços que o JavaScript chama.
 * NÃO preenche nem envia os 4 dígitos, NÃO grava nada na planilha de controle nem no portal (só a aba do resultado).
 * O resultado não mostra o nome do titular, o link inteiro (o código do link é escondido) nem valores de campos.
 */
function contaDigitalTestar() {
  const L = [], log = x => L.push(x);
  // esconde o código do link e qualquer pedaço longo (token) do endereço; nunca mostra a query
  const esc = u => { const m = String(u || '').match(/^(https?:\/\/[^\/?#]+)([^?#]*)/i); if (!m) return String(u || '').slice(0, 60);
    return m[1] + m[2].split('/').map(p => p.length >= 12 || /\d{5,}/.test(p) ? '…' : p).join('/') + (/[?]/.test(u) ? '?…' : ''); };
  const p = lerProgramacao();
  if (!p.ok) return 'Não consegui ler a PROGRAMAÇÃO: ' + p.erro;
  const cs = p.contas.filter(c => /contadigital\.cpfl\.com\.br/i.test(c.link));
  log('Contas na PROGRAMAÇÃO: ' + p.contas.length + ' · com link da Conta Digital: ' + cs.length + ' · com os 4 dígitos do CPF/CNPJ: ' + cs.filter(c => c.doc4).length);
  const hosts = {}; p.contas.forEach(c => { const h = (String(c.link).match(/^https?:\/\/([^\/]+)/i) || [])[1]; if (h) hosts[h] = (hosts[h] || 0) + 1; });
  log('Endereços dos links: ' + (Object.keys(hosts).map(h => h + ' (' + hosts[h] + ')').join(' · ') || 'nenhum'));
  const c = cs.filter(c => c.doc4).sort((a, b) => a.venc < b.venc ? 1 : -1)[0] || cs.sort((a, b) => a.venc < b.venc ? 1 : -1)[0];
  if (!c) return L.join('\n') + '\n\nNenhuma conta com link da Conta Digital.';
  log('Conta usada no teste: linha ' + c.linha + ' da PROGRAMAÇÃO · vencimento ' + c.venc + ' · situação ' + c.situacao + ' · tem os 4 dígitos: ' + (c.doc4 ? 'sim' : 'não'));
  log('Link (código escondido): ' + esc(c.link));
  log('');
  // 1) abre o link seguindo os redirecionamentos um a um
  let url = c.link, r = null, cookies = {};
  for (let i = 0; i < 6; i++) {
    try { r = UrlFetchApp.fetch(url, { followRedirects: false, muteHttpExceptions: true, headers: Object.keys(cookies).length ? { Cookie: Object.keys(cookies).map(k => k + '=' + cookies[k]).join('; ') } : {} }); }
    catch (e) { log('Erro ao abrir: ' + e.message); return L.join('\n'); }
    const h = r.getAllHeaders(), cod = r.getResponseCode();
    let sc = h['Set-Cookie'] || h['set-cookie'] || []; if (!Array.isArray(sc)) sc = [sc];
    sc.forEach(x => { const m = String(x).match(/^([^=;\s]+)=([^;]*)/); if (m) cookies[m[1]] = m[2]; });
    log('Passo ' + (i + 1) + ': ' + cod + ' · ' + esc(url) + ' · tipo ' + (h['Content-Type'] || h['content-type'] || '?') + ' · ' + r.getContent().length + ' bytes' + (sc.length ? ' · cookies: ' + sc.map(x => String(x).split('=')[0]).join(', ') : ''));
    const loc = h['Location'] || h['location'];
    if (cod >= 300 && cod < 400 && loc) { url = /^https?:/i.test(loc) ? loc : url.replace(/^(https?:\/\/[^\/]+).*$/i, '$1') + (loc.charAt(0) === '/' ? loc : '/' + loc); continue; }
    break;
  }
  const tipo = String((r.getAllHeaders()['Content-Type'] || r.getAllHeaders()['content-type'] || '')).toLowerCase();
  if (/pdf/.test(tipo) || r.getContent().slice(0, 4).map(b => String.fromCharCode(b)).join('') === '%PDF') {
    log('\n✅ O link já devolve o PDF direto, sem pedir os 4 dígitos: dá para baixar todos sozinho.'); return L.join('\n');
  }
  const html = r.getContentText();
  const tit = (html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1];
  log('\nTítulo da página: ' + (tit ? tit.replace(/\s+/g, ' ').trim().slice(0, 120) : '—'));
  // 2) captcha e tipo de página
  const cap = [['reCAPTCHA', /recaptcha|g-recaptcha/i], ['hCaptcha', /hcaptcha/i], ['Cloudflare Turnstile', /turnstile|challenges\.cloudflare/i], ['captcha (outro)', /captcha/i]].filter(x => x[1].test(html)).map(x => x[0]);
  log('Captcha: ' + (cap.length ? '⚠️ ' + cap.join(', ') : 'não achei'));
  const spa = [['Angular', /ng-version|<app-root/i], ['React', /id="root"|__NEXT_DATA__|react/i], ['Vue', /id="app"|data-v-|vue/i], ['Blazor', /blazor/i], ['ASP.NET WebForms', /__VIEWSTATE/i]].filter(x => x[1].test(html)).map(x => x[0]);
  log('Tecnologia da página: ' + (spa.join(', ') || 'HTML comum'));
  // 3) formulários e campos (sem os valores)
  const forms = html.match(/<form[\s\S]*?<\/form>/gi) || [];
  log('Formulários: ' + forms.length);
  forms.slice(0, 5).forEach((f, i) => {
    const at = n => ((f.match(new RegExp('<form[^>]*\\s' + n + '="([^"]*)"', 'i')) || [])[1] || '');
    log('  Formulário ' + (i + 1) + ': método ' + (at('method') || 'GET') + ' · envia para ' + (esc(at('action')) || '(a mesma página)'));
    (f.match(/<(input|select|textarea|button)\b[^>]*>/gi) || []).slice(0, 25).forEach(t => {
      const a = n => ((t.match(new RegExp('\\s' + n + '="([^"]*)"', 'i')) || [])[1] || '');
      log('    ' + t.match(/^<(\w+)/)[1].toLowerCase() + ' · nome "' + a('name') + '" · id "' + a('id') + '" · tipo ' + (a('type') || '—') + (a('maxlength') ? ' · máx. ' + a('maxlength') : '') + (a('placeholder') ? ' · dica "' + a('placeholder').slice(0, 60) + '"' : ''));
    });
  });
  const soltos = (html.replace(/<form[\s\S]*?<\/form>/gi, '').match(/<input\b[^>]*>/gi) || []);
  if (soltos.length) log('Campos fora de formulário: ' + soltos.slice(0, 10).map(t => '"' + (((t.match(/\sname="([^"]*)"/i) || t.match(/\sid="([^"]*)"/i) || [])[1]) || '?') + '" (' + (((t.match(/\stype="([^"]*)"/i) || [])[1]) || 'text') + ')').join(', '));
  // 4) textos que pedem o CPF/CNPJ
  const txt = html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
  const pede = (txt.match(/[^.]{0,80}(CPF|CNPJ|d[ií]gitos)[^.]{0,80}/gi) || []).slice(0, 3);
  if (pede.length) log('Texto sobre CPF/CNPJ: ' + pede.map(x => '"' + x.trim().replace(/\d{3,}/g, '…').replace(/\b[A-ZÀ-Ú]{2,}(\s+(DE|DA|DO|DOS|DAS|E)?\s*[A-ZÀ-Ú]{2,})+\b/g, m => /^(CPF|CNPJ)( OU (CPF|CNPJ))?$/.test(m) ? m : '…') + '"').join(' | '));
  // 5) os scripts da própria página: que endereços eles chamam (para o PDF)
  const base = url.replace(/^(https?:\/\/[^\/]+).*$/i, '$1');
  const srcs = (html.match(/<script[^>]+src="([^"]+)"/gi) || []).map(t => t.match(/src="([^"]+)"/i)[1]);
  log('Scripts: ' + srcs.length + (srcs.length ? ' · ' + srcs.slice(0, 8).map(esc).join(' · ') : ''));
  const inl = (html.match(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/gi) || []).join('\n');
  const ends = {}, capJs = {};
  const acha = js => { [['reCAPTCHA', /recaptcha/i], ['hCaptcha', /hcaptcha/i], ['Cloudflare Turnstile', /turnstile/i]].forEach(x => { if (x[1].test(js)) capJs[x[0]] = 1; }); return (js.match(/["'`](\/?[A-Za-z0-9_\-\/.]*(api|Api|API|boleto|Boleto|pdf|Pdf|PDF|fatura|Fatura|conta|Conta|segunda|valid|Valid|document|Document|cpf|Cpf|CPF)[A-Za-z0-9_\-\/.{}$]*)["'`]/g) || [])
    .map(x => x.slice(1, -1)).filter(x => x.length >= 4 && x.length <= 90 && /\//.test(x)).forEach(x => { ends[esc(x)] = 1; }); };
  acha(inl);
  srcs.filter(u => !/^https?:/i.test(u) || u.indexOf(base) === 0).slice(0, 6).forEach(u => {
    const full = /^https?:/i.test(u) ? u : base + (u.charAt(0) === '/' ? u : '/' + u);
    try { const j = UrlFetchApp.fetch(full, { muteHttpExceptions: true }); if (j.getResponseCode() === 200) acha(j.getContentText()); } catch (e) {}
  });
  const le = Object.keys(ends);
  if (Object.keys(capJs).length) log('Captcha dentro do JavaScript: ⚠️ ' + Object.keys(capJs).join(', '));
  log('Endereços que o JavaScript chama (' + le.length + '): ' + (le.slice(0, 40).join(' · ') || 'nenhum'));
  log('\nCookies recebidos: ' + (Object.keys(cookies).join(', ') || 'nenhum'));
  log('\nNada foi enviado ao site além de abrir o link (os 4 dígitos NÃO foram usados).');
  return L.join('\n');
}
function contaDigitalTestarMenu() {
  const ss = SpreadsheetApp.getActive();
  try { ss.toast('Abrindo um link da Conta Digital…', 'Teste Conta Digital', 60); } catch (e) {}
  let t;
  try { t = contaDigitalTestar(); } catch (e) { t = 'Erro no teste: ' + e.message; }
  try {
    let sh = ss.getSheetByName('Teste Conta Digital'); if (!sh) sh = ss.insertSheet('Teste Conta Digital'); else sh.clear();
    const linhas = ('Teste feito em ' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') + ' (só leitura: nada foi gravado nem enviado)\n\n' + t).split('\n');
    sh.getRange(1, 1, linhas.length, 1).setNumberFormat('@').setValues(linhas.map(x => [x]));
    sh.setColumnWidth(1, 1100); ss.setActiveSheet(sh);
  } catch (e) { console.error('Aba do teste: ' + e.message); }
  try {
    const h = HtmlService.createHtmlOutput('<pre style="white-space:pre-wrap;font:12px/1.45 monospace;margin:0">' + t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])) + '</pre>').setWidth(900).setHeight(600);
    SpreadsheetApp.getUi().showModalDialog(h, 'Conta Digital da RGE: como o link funciona (só leitura)');
  } catch (e) {
    try { SpreadsheetApp.getUi().alert('Teste da Conta Digital', 'O resultado está na aba "Teste Conta Digital".\n\n' + t.slice(0, 1500), SpreadsheetApp.getUi().ButtonSet.OK); } catch (e2) {}
  }
  return t;
}

/* ===================== IMPORTAR FATURAS DO GDASH =====================
 * Traz para a aba Faturas Lidas as faturas "Processado" do GDASH que o portal ainda não tem (UC + mês de referência,
 * contando UC antiga ↔ nova). Nunca mexe numa fatura que o portal já tem: a lida do PDF vale mais (e, se o PDF for
 * lido depois no Leitor, ele substitui a linha do GDASH). Só conserta o vencimento do portal quando é a mesma data
 * com dia e mês trocados. Campos além de vencimento, valor e consumo só entram se baterem com o PDF em pelo menos
 * 90% das faturas que os dois têm (a conferência aparece na prévia). O GDASH não manda o PDF nem as linhas da conta
 * (TUSD R$, TE R$, bandeira): a cobrança dessas faturas fica "Conferir" até o PDF ser lido. Menu: OZZ Gerador. */
const GDASH_LIDO_POR = 'GDASH (importado)';

function gdashImportarMenu() {
  const ss = SpreadsheetApp.getActive(), ui = SpreadsheetApp.getUi();
  try { ss.toast('Lendo as faturas do GDASH… pode levar 1 ou 2 minutos.', 'Importar do GDASH', 120); } catch (e) {}
  let p;
  try { p = gdashImportar_(false); } catch (e) { ui.alert('Importar do GDASH', 'Erro: ' + e.message, ui.ButtonSet.OK); return; }
  if (!p.novas && !p.fixVenc) { ui.alert('Importar do GDASH', p.texto + '\n\nNada para importar.', ui.ButtonSet.OK); return; }
  const r = ui.alert('Importar do GDASH (prévia)', p.texto.slice(0, 4500) + '\n\nGravar agora na aba Faturas Lidas?', ui.ButtonSet.YES_NO);
  if (r !== ui.Button.YES) return;
  try { ss.toast('Gravando as faturas do GDASH…', 'Importar do GDASH', 120); } catch (e) {}
  let g;
  try { g = gdashImportar_(true); } catch (e) { ui.alert('Importar do GDASH', 'Erro ao gravar: ' + e.message, ui.ButtonSet.OK); return; }
  let cob = '';
  try { cobPortalComLock_(); cob = '\nAs Cobranças Portal foram recalculadas.'; } catch (e) { cob = '\n(As Cobranças Portal serão recalculadas no próximo Atualizar: ' + e.message + ')'; }
  ui.alert('Importar do GDASH', 'Pronto: ' + g.gravadas + ' fatura(s) importada(s)' + (g.fixVenc ? ' e ' + g.fixVenc + ' vencimento(s) corrigido(s)' : '') + '.' + cob, ui.ButtonSet.OK);
}

function gdashImportar_(gravar) {
  const ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone();
  const dig = v => String(v == null ? '' : v).replace(/\.0+$/, '').replace(/\D/g, '');
  const num = x => { if (x === '' || x == null) return null; const n = typeof x === 'number' ? x : Number(String(x).replace(',', '.')); return isFinite(n) ? n : null; };
  const mesDe = x => { const m = String(x == null ? '' : x).trim().match(/^(\d{4})-(\d{2})/); return m ? +m[1] * 100 + +m[2] : 0; };
  const iso = x => { if (x instanceof Date && !isNaN(x)) return Utilities.formatDate(x, tz, 'yyyy-MM-dd'); const t = String(x == null ? '' : x).trim(); let m;
    if ((m = t.match(/^(\d{4}-\d{2}-\d{2})/))) return m[1]; if ((m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/))) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2); return ''; };
  const br = s => s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '';
  const soma = (f, k) => { let t = null; [f.hfp, f.hp, f.hr].forEach(e => { const v = num((e || {})[k]); if (v != null) t = (t || 0) + v; }); return t; };
  const L = [], log = x => L.push(x);

  // 1) GDASH (se a mesma UC e mês vier repetida, vale a atualizada por último)
  const fs = gdashTodas_('/solar/energy-billing', {}, 6000), G = {}, fora = {};
  fs.forEach(f => {
    if (Number(f.status) !== 1) { const k = f.statusDescription || ('código ' + f.status); fora[k] = (fora[k] || 0) + 1; return; }
    const m = mesDe(f.referenceMonth), uc = dig(f.installationNumber); if (!m || uc.length < 7) return;
    const k = uc + '|' + m; if (!G[k] || String(f.updatedAt || '') > String(G[k].updatedAt || '')) G[k] = f;
  });
  const par = {};
  try { gdashTodas_('/solar/consumer-units', {}, 6000).forEach(u => { const a = dig(u.numeroInstalacao), b = dig(u.novoNumeroInstalacao); if (a && b && a !== b) { par[a] = b; par[b] = a; } }); } catch (e) {}
  const nomes = {};
  try { lerAbaCob_(ss.getSheetByName(ABA_COB_CLI)).forEach(o => { const a = dig(o['UC']), b = dig(o['UC antiga']), n = String(o['Cliente'] || '').trim();
    if (a && b && a !== b) { par[a] = par[a] || b; par[b] = par[b] || a; } if (n) { if (a) nomes[a] = n; if (b) nomes[b] = nomes[b] || n; } }); } catch (e) {}

  // 2) portal
  let sh = ss.getSheetByName('Faturas Lidas');
  if (!sh) { sh = ss.insertSheet('Faturas Lidas'); sh.getRange(1, 1, 1, COLS_FATURAS.length).setValues([COLS_FATURAS]).setFontWeight('bold').setBackground('#ede7f6'); sh.setFrozenRows(1); }
  const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim());
  const P = {};
  lerAbaCob_(sh).forEach(o => { const uc = dig(o['UC']), m = Number(dig(o['Mês Ref (AAAAMM)'])); if (uc.length < 7 || String(m).length !== 6) return;
    P[uc + '|' + m] = o; const t = String(o['Titular'] || '').trim(); if (t) nomes[uc] = t; });

  // 3) conferência campo a campo nas faturas que os dois têm (o PDF é a referência)
  const CAMPOS = [
    { col: 'Energia Injetada kWh', g: f => f.generatorUnit ? null : soma(f, 'compensatedConsumption'), tol: 1 },
    { col: 'Injetada (TE) kWh', g: f => f.generatorUnit ? null : soma(f, 'compensatedConsumption'), tol: 1 },
    { col: 'Geração injetada kWh (medidor)', g: f => f.generatorUnit ? soma(f, 'injection') : null, tol: 1 },
    { col: 'Saldo kWh', g: f => soma(f, 'creditBalance'), tol: 1 },
    { col: 'Custo Mínimo kWh', g: f => num(f.availabilityCost), tol: 0.5 },
    { col: 'Iluminação pública R$', g: f => num(f.publicLighting), tol: 0.05 },
    { col: 'TUSD R$/kWh', g: f => num((f.hfp || {}).tusdRate), rel: 0.01 },
    { col: 'TE R$/kWh', g: f => num((f.hfp || {}).teRate), rel: 0.01 },
    { col: 'Leitura Atual', g: f => iso(f.currentReadingDate), data: 1 },
    { col: 'Leitura Anterior', g: f => iso(f.previousReadingDate), data: 1 },
    { col: 'Próxima Leitura', g: f => iso(f.nextReadingDate), data: 1 },
    { col: 'Data Emissão', g: f => iso(f.billingDate), data: 1 }
  ].filter(c => cab.indexOf(c.col) >= 0);
  CAMPOS.forEach(c => { c.n = 0; c.ok = 0; });
  const novas = [], fixVenc = [];
  Object.keys(G).forEach(k => {
    const f = G[k], uc = k.split('|')[0], m = k.split('|')[1];
    const kp = [uc, par[uc]].filter(Boolean).map(u => u + '|' + m).find(x => P[x]);
    if (!kp) { novas.push(f); return; }
    const o = P[kp];
    CAMPOS.forEach(c => {
      const a = c.g(f), b = c.data ? iso(o[c.col]) : num(o[c.col]); if (a == null || a === '' || b == null || b === '') return;
      c.n++; if (c.data ? a === b : c.rel ? Math.abs(a - b) <= c.rel * Math.max(Math.abs(b), 1e-9) : Math.abs(a - b) <= c.tol) c.ok++;
    });
    const vg = iso(f.dueDate), vp = iso(o['Vencimento']);
    if (vg && vp && vg !== vp && vg.slice(0, 5) + vg.slice(8, 10) + '-' + vg.slice(5, 7) === vp) fixVenc.push({ linha: o._linha, txt: br(vg), uc: uc, m: m });
  });
  const usar = CAMPOS.filter(c => c.n >= 20 && c.ok / c.n >= 0.9);

  // 4) prévia
  const porMes = {}; novas.forEach(f => { const m = mesDe(f.referenceMonth); porMes[m] = (porMes[m] || 0) + 1; });
  const usinas = novas.filter(f => f.generatorUnit).length;
  log('Faturas "Processado" do GDASH: ' + Object.keys(G).length + ' · o portal já tem ' + (Object.keys(G).length - novas.length) + ' (não mexo nelas).');
  log('➕ Vou importar: ' + novas.length + (usinas ? ' (' + usinas + ' de usina geradora)' : '') + (novas.length ? ' · por mês: ' + Object.keys(porMes).sort().map(m => String(m).slice(4) + '/' + String(m).slice(0, 4) + ' = ' + porMes[m]).join(' · ') : ''));
  if (fixVenc.length) log('📅 Vencimento com dia e mês trocados que vou corrigir pela data do GDASH: ' + fixVenc.length + ' (' + fixVenc.slice(0, 5).map(x => 'UC ' + x.uc + ' ' + x.m.slice(4) + '/' + x.m.slice(0, 4) + ' → ' + x.txt).join(' · ') + ')');
  log('Sempre entram: UC, titular, CPF/CNPJ, distribuidora, fornecimento, mês, vencimento, valor e consumo.');
  log('Conferência com as faturas lidas do PDF (só entra o que bate em 90% ou mais):');
  CAMPOS.forEach(c => log('   ' + (usar.indexOf(c) >= 0 ? '✅ ' : '— ') + c.col + ': ' + (c.n ? Math.round(100 * c.ok / c.n) + '% de ' + c.n : 'sem dados para comparar')));
  log('As faturas importadas ficam marcadas "' + GDASH_LIDO_POR + '", sem PDF. A cobrança delas fica "Conferir" até o PDF ser lido no Leitor (o GDASH não manda TUSD, TE e bandeira em R$).');
  const fk = Object.keys(fora); if (fk.length) log('Fora (não estão "Processado" no GDASH): ' + fk.map(k => k + ' = ' + fora[k]).join(' · '));
  const res = { texto: L.join('\n'), novas: novas.length, fixVenc: fixVenc.length };
  if (!gravar) return res;

  // 5) gravar (com o lock: o Leitor e as cobranças gravam na mesma aba)
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(60000)) throw new Error('a planilha está ocupada agora; tente de novo em 1 minuto');
  try {
    const agora = new Date(), iD = FAT_COLS_DATA_.map(c => cab.indexOf(c));
    const linhas = novas.map(f => {
      const uc = dig(f.installationNumber), r = cab.map(() => ''), put = (c, v) => { const i = cab.indexOf(c); if (i >= 0 && v != null && v !== '') r[i] = v; };
      put('Lido em', agora); put('Lido por', GDASH_LIDO_POR); put('Arquivo', 'GDASH (sem PDF) ' + String(f.id || '').slice(0, 60));
      put('UC', uc); put('Titular', limpa(nomes[uc] || nomes[par[uc]] || String(f.installationName || '')));
      put('CPF/CNPJ', limpa(String(f.cpfOrCnpj || ''))); put('Distribuidora', limpa(String(f.utilityCompany || ''))); put('Tipo Fornecimento', String(f.installationTypeDescription || ''));
      put('Mês Ref (AAAAMM)', mesDe(f.referenceMonth)); put('Vencimento', br(iso(f.dueDate))); put('Valor Total (R$)', num(f.accountValue)); put('Consumo kWh', soma(f, 'consumption'));
      const tp = tipoUc_(uc); put('Tipo da UC', f.generatorUnit || (tp && tp[0] === 'usina') ? 'Usina geradora' : 'Unidade consumidora');
      usar.forEach(c => { const v = c.g(f); put(c.col, c.data ? br(v) : v); });
      return r;
    });
    datasComoTexto_(linhas, iD);
    if (linhas.length) sh.getRange(sh.getLastRow() + 1, 1, linhas.length, cab.length).setValues(linhas);
    const cV = cab.indexOf('Vencimento') + 1;
    fixVenc.forEach(x => sh.getRange(x.linha, cV).setValue("'" + x.txt));
  } finally { lock.releaseLock(); }
  res.gravadas = novas.length;
  return res;
}

/** Importação automática (pela atualização automática): mesma regra do menu, sem a prévia.
    Só entram as faturas "Processado" que o portal não tem; a leitura do PDF continua valendo quando existir.
    Liga/desliga em Config!B10 (SIM/NÃO). Resultado da última vez na propriedade GDASH_FAT_ULT. */
const GDASH_FAT_INTERVALO_H_ = 3;
function gdashFaturasAuto_(forcar) {
  if (!gdashTem_()) return '';
  const cfg = SpreadsheetApp.getActive().getSheetByName(ABA_CONFIG);
  if (cfg) {
    if (!String(cfg.getRange('A10').getValue())) {
      cfg.getRange('A10').setValue('GDASH: importar faturas').setFontWeight('bold');
      cfg.getRange('B10').setValue('SIM');
      cfg.getRange('C10').setValue('← SIM: a cada ' + GDASH_FAT_INTERVALO_H_ + ' h a atualização automática traz as faturas novas do GDASH para a Faturas Lidas (só as que o portal não tem). NÃO desliga');
    }
    if (/^N/i.test(String(cfg.getRange('B10').getValue()).trim())) return '';
  }
  const props = PropertiesService.getScriptProperties();
  let ult = null; try { ult = JSON.parse(props.getProperty('GDASH_FAT_ULT') || 'null'); } catch (e) {}
  if (!forcar && ult && ult.em && Date.now() - new Date(ult.em).getTime() < GDASH_FAT_INTERVALO_H_ * 3600e3) return '';
  const quando = new Date().toISOString();
  let g;
  try { g = gdashImportar_(true); }
  catch (e) { props.setProperty('GDASH_FAT_ULT', JSON.stringify({ em: quando, erro: String(e.message).slice(0, 300) })); throw e; }
  let cob = '';
  if (g.gravadas || g.fixVenc) { try { cobPortalComLock_(); cob = ' · Cobranças Portal recalculadas'; } catch (e) { cob = ' · Cobranças Portal ficam para o próximo Atualizar (' + e.message + ')'; } }
  props.setProperty('GDASH_FAT_ULT', JSON.stringify({ em: quando, gravadas: g.gravadas, fixVenc: g.fixVenc }));
  return g.gravadas + ' importada(s), ' + g.fixVenc + ' vencimento(s) corrigido(s)' + cob;
}

/** O que a tela mostra: situação da ligação e os pagamentos dos últimos 120 dias. */
function asaasDados_() {
  const props = PropertiesService.getScriptProperties(), ligado = !!asaasChave_();
  let ult = null, err = null; try { ult = JSON.parse(props.getProperty('ASAAS_ULTIMA') || 'null'); } catch (e) {}
  try { err = JSON.parse(props.getProperty('ASAAS_ERRO') || 'null'); } catch (e) {}
  const ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone();
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : '', t = x => String(x == null ? '' : x).trim();
  const lim = Utilities.formatDate(new Date(Date.now() - 120 * 864e5), tz, 'yyyy-MM-dd');
  const doc = d => { d = String(d || '').replace(/\D/g, ''); return d.length === 11 ? '***.' + d.slice(3, 6) + '.' + d.slice(6, 9) + '-**' : d.length === 14 ? d.slice(0, 2) + '.' + d.slice(2, 5) + '.' + d.slice(5, 8) + '/' + d.slice(8, 12) + '-' + d.slice(12) : ''; };
  const pags = lerAbaCob_(ss.getSheetByName(ABA_ASAAS)).filter(o => t(o['ID Asaas'])).map(o => ({
    id: t(o['ID Asaas']), n: t(o['Cliente (Asaas)']), doc: doc(o['CPF/CNPJ']), v: typeof o['Valor (R$)'] === 'number' ? o['Valor (R$)'] : null,
    venc: iso(o['Vencimento']), pago: iso(o['Pago em']), forma: t(o['Forma']), desc: t(o['Descrição']), link: /^https:\/\//.test(t(o['Link da cobrança'])) ? t(o['Link da cobrança']) : '',
    res: t(o['Resultado']), k: t(o['UC (chave)']).replace(/\D/g, ''), c: mesTxt_(o['Mês']), mais: asaasCobrePag_(o).slice(1), cliP: t(o['Cliente (portal)']), motivo: t(o['Motivo']), por: t(o['Resolvido por']) }))
    .map(p => { if (p.res === ASAAS_RES_.amais) p.amaisFeito = p.motivo.indexOf(ASAAS_AMAIS_FEITO_) >= 0; return p; })
    .filter(p => p.res === ASAAS_RES_.conferir || (p.res === ASAAS_RES_.amais && !p.amaisFeito) || (p.pago || p.venc) >= lim);   // "Pagou a mais" sem resolver aparece sempre
  return { ligado: ligado, ultima: ult, erro: err, pags: pags };
}

/** A equipe resolve um pagamento: ligar = { id, k, c } marca a cobrança paga; ligar = { id, cs: [{ k, c }, …] } é um acordo
 *  (versão 89): um pagamento que quita várias cobranças, todas marcadas pagas por ele; ignorar = { id, motivo };
 *  desfazer = { id } volta para Conferir (num acordo, tira a marca de todas as cobranças dele). */
function asaasResolver(d, usuario) {
  const id = String(d && d.id || '').trim(), acao = String(d && d.acao || ''), quem = usuario.nome || usuario.email || '';
  if (!id || ['ligar', 'ignorar', 'desfazer', 'amais', 'amais_ok'].indexOf(acao) < 0) return { ok: false, erro: 'pedido inválido' };
  const txt = String(d && d.motivo || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  if (acao === 'amais_ok' && txt.length < 5) return { ok: false, erro: 'escreva o que foi feito (ex.: abatido no boleto de dez/26)' };
  const cs = [], visto = {};
  (Array.isArray(d.cs) && d.cs.length ? d.cs : [{ k: d.k, c: d.c }]).forEach(x => {
    const k = String(x && x.k || '').replace(/\D/g, ''), c = String(x && x.c || '').trim();
    if (!visto[k + '|' + c]) { visto[k + '|' + c] = true; cs.push({ k: k, c: c }); }
  });
  cs.sort((a, b) => a.c < b.c ? -1 : a.c > b.c ? 1 : a.k < b.k ? -1 : a.k > b.k ? 1 : 0);   // a 1ª (mês mais antigo) vai nas colunas UC/Mês
  if (acao === 'ligar' && (!cs.length || cs.length > 24 || cs.some(x => x.k.length < 7 || !/^\d{4}-\d{2}$/.test(x.c)))) return { ok: false, erro: 'escolha a cobrança' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'a planilha está gravando agora; tente de novo em 1 minuto' };
  try {
    const sh = abaCob_(ABA_ASAAS, COLS_ASAAS), o = lerAbaCob_(sh).find(x => String(x['ID Asaas']).trim() === id);
    if (!o) return { ok: false, erro: 'pagamento não encontrado na aba ' + ABA_ASAAS };
    const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), put = (n, v) => sh.getRange(o._linha, cab.indexOf(n) + 1).setValue(v);
    const tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone(), agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
    const pago = o['Pago em'] instanceof Date ? Utilities.formatDate(o['Pago em'], tz, 'yyyy-MM-dd') : Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
    const COL_AC = 'Outras cobranças (acordo)', putAc = v => { if (cab.indexOf(COL_AC) >= 0) put(COL_AC, v); };   // a aba pode ter colunas a mais de alguém (aí a coluna nova não entra sozinha)
    if (acao === 'ligar' && cs.length > 1 && cab.indexOf(COL_AC) < 0)
      return { ok: false, erro: 'a aba ' + ABA_ASAAS + ' não tem a coluna "' + COL_AC + '": crie essa coluna no fim do cabeçalho e tente de novo' };
    if (acao === 'ligar') {
      const cliL = lerAbaCob_(SpreadsheetApp.getActive().getSheetByName(ABA_COB_CLI));
      const nomeDe = k => (cliL.find(x => String(x['UC (chave)']).replace(/\D/g, '') === k) || {})['Cliente'] || '', acordo = cs.length > 1;
      // cobrança que já estava paga (por outra coisa) fica como está: asaasMarcarPagas_ não grava por cima
      asaasMarcarPagas_(cs.map(x => ({ k: x.k, c: x.c, pago: pago, nome: nomeDe(x.k) })), 'Asaas (' + (acordo ? 'acordo, ' : '') + 'ligado por ' + quem + ')');
      put('Resultado', ASAAS_RES_.marcada); put('UC (chave)', "'" + cs[0].k); put('Mês', "'" + cs[0].c); put('Cliente (portal)', nomeDe(cs[0].k));
      putAc(cs.slice(1).map(x => x.k + '|' + x.c).join(', '));
      put('Motivo', acordo ? 'acordo ligado à mão em ' + agora + ': ' + asaasAcordoTxt_(cs, Number(o['Valor (R$)']) || 0) : 'ligado à mão em ' + agora); put('Resolvido por', quem);
    }
    // pagou a mais (versão 90): amais = uma pessoa marca, em Conferir, um pagamento que é dinheiro a mais do cliente (não liga em cobrança);
    // amais_ok = o que foi feito com ele (devolvido, abatido…), que fica no Motivo
    if (acao === 'amais') {
      if (String(o['Resultado']).trim() !== ASAAS_RES_.conferir) return { ok: false, erro: 'só um pagamento em Conferir pode virar "Pagou a mais"' };
      put('Resultado', ASAAS_RES_.amais); put('Mês', ''); putAc('');
      put('Motivo', 'marcado como pago a mais por ' + quem + ' em ' + agora + (txt ? ': ' + txt : '')); put('Resolvido por', quem);
    }
    if (acao === 'amais_ok') {
      const mot = String(o['Motivo'] || '');
      if (String(o['Resultado']).trim() !== ASAAS_RES_.amais) return { ok: false, erro: 'este pagamento não está em "Pagou a mais"' };
      if (mot.indexOf(ASAAS_AMAIS_FEITO_) >= 0) return { ok: false, erro: 'este pagamento a mais já foi resolvido' };
      put('Motivo', mot.replace(/ \(revisto em [^)]*\)$/, '') + ASAAS_AMAIS_FEITO_ + txt + ' (' + quem + ', ' + agora + ')'); put('Resolvido por', quem);
    }
    if (acao === 'ignorar') { put('Resultado', ASAAS_RES_.ignorada); put('Motivo', String(d.motivo || 'não é cobrança de energia').slice(0, 200) + ' (' + agora + ')'); put('Resolvido por', quem); }
    if (acao === 'desfazer') {
      // tira o "Paga" que o Asaas pôs (só se foi o Asaas que marcou). Acordo: de cada cobrança dele, só a marca do acordo com a
      // data deste pagamento (a que já estava paga por outra coisa quando o acordo foi ligado continua paga).
      const lista = asaasCobrePag_(o), acordo = lista.length > 1, pagoO = o['Pago em'] instanceof Date;
      if (String(o['Resultado']).trim() === ASAAS_RES_.marcada && lista.length) {
        const shA = abaCob_(ABA_COB_AND, COLS_COB_AND), cA = shA.getRange(1, 1, 1, shA.getLastColumn()).getValues()[0].map(x => String(x).trim());
        const linA = {}; lerAbaCob_(shA).forEach(x => { const ch = String(x['Chave']).trim(); if (ch) linA[ch] = x; });
        const isoA = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : '';
        lista.forEach(ch => {
          const a = linA[ch], pp = a ? String(a['Paga por'] || '') : '';
          if (!a || (acordo ? !/^Asaas \(acordo/.test(pp) || (pagoO && isoA(a['Paga em']) !== pago) : !/^Asaas/.test(pp))) return;
          shA.getRange(a._linha, cA.indexOf('Paga em') + 1).setValue(''); shA.getRange(a._linha, cA.indexOf('Paga por') + 1).setValue('');
          shA.getRange(a._linha, cA.indexOf('Atualizado em') + 1).setValue(agora + ' · ' + quem + ' (desfez o Asaas' + (acordo ? ': acordo' : '') + ')');
        });
      }
      put('Resultado', ASAAS_RES_.conferir); putAc(''); put('Motivo', 'desfeito por ' + quem + ' em ' + agora); put('Resolvido por', quem);
    }
  } finally { lock.releaseLock(); }
  return { ok: true, asaas: asaasDados_(), and: lerAndamentoLimpo_() };
}
/** Texto do acordo para o Motivo: as cobranças, a soma do portal e o valor pago (ex.: "3 cobranças (07/2026, 08/2026, 09/2026) ·
 *  soma no portal R$ 10500,00 · pago R$ 10000,00 (R$ 500,00 a menos)"). */
function asaasAcordoTxt_(cs, valor) {
  const brl = v => 'R$ ' + Number(v).toFixed(2).replace('.', ','), mBR = c => c.slice(5) + '/' + c.slice(0, 4);
  const meses = cs.map(x => mBR(x.c) + (x.k !== cs[0].k ? ' da UC ' + x.k : '')).join(', ');
  let t = cs.length + ' cobranças (' + meses + ')';
  try {
    const B = asaasDadosCasamento_(); let soma = 0; const sem = [];
    cs.forEach(x => { const y = (B.porK[x.k] || []).find(z => z.c === x.c), v = y && y.vals.length ? y.vals[0] : 0; if (v > 0) soma += v; else sem.push(mBR(x.c)); });
    const dif = valor - soma;
    t += ' · soma no portal ' + brl(soma) + (sem.length ? ' (sem valor: ' + sem.join(', ') + ')' : '') + ' · pago ' + brl(valor) +
      (Math.abs(dif) > 0.05 ? ' (' + brl(Math.abs(dif)) + (dif < 0 ? ' a menos)' : ' a mais)') : ' (igual)');
  } catch (e) { t += ' · pago ' + brl(valor); }
  return t;
}
function asaasDadosSeguro_() { try { return asaasDados_(); } catch (e) { return { ligado: false, erro: { erro: e.message }, pags: [] }; } }
function lerAndamentoLimpo_() { const a = lerAndamento_(); Object.keys(a).forEach(ch => { delete a[ch]._linha; }); return a; }

/* ===================== PIX PARA A RGE (12/2026): o cliente pagou → a OZZ paga a conta da RGE =====================
 * A OZZ paga as contas da RGE por Pix no Asaas (o Pix copia e cola da PROGRAMAÇÃO). Na atualização automática e no botão
 * "Consultar o Asaas agora" o script LÊ as transferências feitas no Asaas (só leitura: nunca cria, altera nem cancela nada lá)
 * e guarda na aba "RGE Pix (Asaas)" SÓ as que foram para a RGE (CNPJ da RGE SUL ou a chave Pix dos códigos da PROGRAMAÇÃO).
 * Cada Pix é ligado à conta da RGE na PROGRAMAÇÃO quando:
 *   1. o código do Pix (txid) que o Asaas devolve é o do Pix copia e cola da conta e o valor é igual; ou
 *   2. o valor é igual ao da conta (no centavo), a descrição do Pix tem o nome do titular (ou a UC) e só uma conta bate.
 * Ligou → a conta fica PAGO na PROGRAMAÇÃO (com a DATA DE PAGAMENTO do Pix e uma nota com o Pix) e a cobrança do cliente
 * fica com "RGE paga" (aba Cobranças Andamento). Só marca conta AGENDADO (ou sem situação) e nunca mexe no que uma pessoa marcou.
 * O resto fica em "Conferir" (Cobranças → Pix para a RGE), onde a equipe liga, ignora ou desfaz. NÃO em Config!B12 deixa tudo para conferir. */
const ABA_RGE_PIX = 'RGE Pix (Asaas)';
const COLS_RGE_PIX = ['ID Asaas', 'Pix em', 'Valor (R$)', 'Taxa (R$)', 'Descrição', 'Destinatário', 'CNPJ destinatário', 'Chave Pix',
  'Código do Pix (txid)', 'Resultado', 'UC', 'Vencimento da conta', 'Valor da conta (R$)', 'Titular (PROGRAMAÇÃO)', 'Mês da conta',
  'Linha PROGRAMAÇÃO', 'Motivo', 'Lido em', 'Resolvido por', 'Situação antes', 'Data de pagamento posta', 'Cobrança (chave)', 'Comprovante',
  'Tipo', 'Vencimento do boleto', 'Linha digitável'];
const RGE_PIX_RES_ = { marcada: 'Marcada', conferir: 'Conferir', ignorada: 'Ignorada', ja: 'Já estava paga' };
const RGE_PIX_AUTO_ = 'Pix Asaas (automático)';
const RGE_PIX_EXTRATO_ = '(lido pelo extrato do Asaas: sem o destinatário)';
const RGE_PIX_CNPJS_ = ['02016440000162'];   // RGE SUL DISTRIBUIDORA DE ENERGIA S.A. (outro CNPJ: propriedade do script RGE_PIX_CNPJS, separados por vírgula)
const RGE_PIX_JANELA_ = 40;   // dias de transferências lidas a cada consulta (pega também o Pix agendado que saiu depois)
const RGE_PIX_MESES_ = ['JANEIRO', 'FEVEREIRO', 'MARCO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'];
// palavras que não identificam ninguém (tiradas do nome e da descrição) e nomes comuns demais (valem meio ponto)
const RGE_PIX_FORA_ = {}; ('LTDA ME EPP EIRELI SA CIA DE DA DO DAS DOS EM COM PARA POR MEI SOCIEDADE EMPRESA FATURA FATURAS MINIMA MINIMO ' +
  'CONTA CONTAS RGE SUL PIX PAGAMENTO PGTO REF REFERENTE ENERGIA LUZ UC MES ' + RGE_PIX_MESES_.join(' ') + ' JAN FEV MAR ABR MAI JUN JUL AGO SET OUT NOV DEZ')
  .split(' ').forEach(w => { RGE_PIX_FORA_[w] = 1; });
const RGE_PIX_COMUM_ = {}; ('SANTA SANTO SAO MARIA JOSE JOAO ANA PAULO SILVA SANTOS SOUZA SOUSA OLIVEIRA PEREIRA COSTA LIMA FERREIRA RODRIGUES ALVES ' +
  'GOMES MARTINS COMERCIO SERVICOS INDUSTRIA TRANSPORTES ADMINISTRACAO PARTICIPACOES CENTRO CENTER BRASIL RIO GRANDE NOVA NOVO AUTO AGRO')
  .split(' ').forEach(w => { RGE_PIX_COMUM_[w] = 1; });
const rgePixNorm_ = s => String(s == null ? '' : s).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim();
const rgePixBR_ = iso => /^\d{4}-\d{2}-\d{2}/.test(iso || '') ? iso.slice(8, 10) + '/' + iso.slice(5, 7) + '/' + iso.slice(0, 4) : '';
const rgePixRS_ = v => v == null || v === '' ? '—' : 'R$ ' + Number(v).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const rgePixDig_ = x => String(x == null ? '' : x).replace(/\.0+$/, '').replace(/\D/g, '');
const rgePixDt_ = s => s ? new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)), 12) : '';
const rgePixData_ = t => String((t && (t.effectiveDate || t.transferDate || t.scheduleDate || t.dateCreated)) || '').slice(0, 10);

/** Campos de um código Pix copia e cola (EMV: 2 dígitos de id + 2 de tamanho + valor). */
function emvCampos_(s) {
  const o = {}; s = String(s == null ? '' : s).trim(); let i = 0;
  while (i + 4 <= s.length) {
    const id = s.substr(i, 2), tam = s.substr(i + 2, 2);
    if (!/^\d{2}$/.test(id) || !/^\d{2}$/.test(tam) || i + 4 + Number(tam) > s.length) break;
    o[id] = s.substr(i + 4, Number(tam)); i += 4 + Number(tam);
  }
  return o;
}
/** Código da conta (txid, campo 62/05) e chave Pix (campo 26/01) de um Pix copia e cola. */
function pixTxid_(payload) { const e = emvCampos_(payload); return e['62'] ? String(emvCampos_(e['62'])['05'] || '').trim() : ''; }
function pixChave_(payload) { const e = emvCampos_(payload); return e['26'] ? String(emvCampos_(e['26'])['01'] || '').trim().toLowerCase() : ''; }

/** Config!B12: SIM (padrão) = o Pix que bate com uma conta deixa a conta PAGO sozinho; NÃO = tudo fica para conferir. */
function rgePixAutoLigado_(soLer) {
  const cfg = SpreadsheetApp.getActive().getSheetByName(ABA_CONFIG);
  if (!cfg) return true;
  if (!String(cfg.getRange('A12').getValue())) {
    if (soLer) return true;
    cfg.getRange('A12').setValue('Pix para a RGE: marcar sozinho').setFontWeight('bold');
    cfg.getRange('B12').setValue('SIM');
    cfg.getRange('C12').setValue('← SIM: o Pix feito no Asaas para a RGE que bate com uma conta da PROGRAMAÇÃO (código do Pix, ou valor e nome do titular) deixa a conta PAGO sozinho. NÃO: todos ficam para conferir em Cobranças → Pix para a RGE');
  }
  return !/^N/i.test(String(cfg.getRange('B12').getValue()).trim());
}

/** Transferências feitas no Asaas criadas desde "desde" (AAAA-MM-DD). Só leitura. */
function asaasTransferencias_(chave, desde) {
  const out = [], vistos = {};
  for (let off = 0, voltas = 0; voltas < 40; voltas++) {
    let r;
    try { r = asaasGet_('/transfers?dateCreated%5Bge%5D=' + desde + '&limit=100&offset=' + off, chave); }
    catch (e) { if (/negou o acesso/.test(e.message)) throw new Error('o Asaas negou o acesso às transferências (a chave de API não tem permissão para ler transferências)'); throw e; }
    (r.data || []).forEach(t => { if (t && t.id && !vistos[t.id]) { vistos[t.id] = true; out.push(t); } });
    if (!r.hasMore || !(r.data || []).length) break;
    off += (r.data || []).length;
  }
  return out;
}
/** Plano B quando a chave não pode ler transferências (só a chave com permissão de saque lê): o extrato do Asaas
 *  (/financialTransactions, só leitura). Cada saída do tipo TRANSFER vira uma "transferência" sem destinatário
 *  (o extrato não diz para quem foi); a tarifa (TRANSFER_FEE) entra pelo transferId. O id é o da transferência,
 *  o mesmo que /transfers usaria: se um dia a chave puder ler transferências, nada se repete. */
function asaasExtratoTransf_(chave, desde, ate) {
  const saidas = [], taxas = {};
  for (let off = 0, voltas = 0; voltas < 60; voltas++) {
    let r;
    try { r = asaasGet_('/financialTransactions?startDate=' + desde + '&finishDate=' + ate + '&limit=100&offset=' + off, chave); }
    catch (e) { if (/negou o acesso/.test(e.message)) throw new Error('o Asaas negou o acesso às transferências e ao extrato (a chave de API não tem permissão para ler o extrato)'); throw e; }
    (r.data || []).forEach(x => {
      const tipo = String(x && x.type || '').toUpperCase(), v = Number(x && x.value);
      if (tipo === 'TRANSFER_FEE' && x.transferId) taxas[x.transferId] = (taxas[x.transferId] || 0) + Math.abs(v || 0);
      if (tipo === 'TRANSFER' && v < 0) saidas.push(x);
    });
    if (!r.hasMore || !(r.data || []).length) break;
    off += (r.data || []).length;
  }
  const vistos = {};
  return saidas.map(x => {
    const id = x.transferId ? String(x.transferId) : 'ext_' + String(x.id);
    return { id: id, value: Math.round(Math.abs(Number(x.value)) * 100) / 100, transferFee: taxas[x.transferId] || 0, status: 'DONE', viaExtrato: true,
      effectiveDate: String(x.date || '').slice(0, 10), dateCreated: String(x.date || '').slice(0, 10), description: String(x.description || '') };
  }).filter(t => !vistos[t.id] && (vistos[t.id] = true));
}
/** O Pix (transação) de uma transferência, pelo identificador fim a fim. null = o Asaas não achou; erro de rede vira exceção. */
function asaasPixTx_(t, chave) {
  const e2e = String(t && t.endToEndIdentifier || '').trim();
  if (!e2e) return null;
  const r = asaasGet_('/pix/transactions?endToEndIdentifier=' + encodeURIComponent(e2e), chave);
  // confere o identificador: se o Asaas ignorar o filtro, a lista traz outros Pix
  return (r.data || []).find(x => x && (String(x.endToEndIdentifier || '') === e2e || (x.transferId && String(x.transferId) === String(t.id)))) || null;
}
/** Códigos de conta (txid) que o Asaas devolve no Pix: o identificador de conciliação, o campo 62/05 do copia e cola e
 *  qualquer número de 25 dígitos (o formato do código das contas da RGE). Só serve para achar a conta pelo código exato. */
function rgePixTxids_(t, tx) {
  const out = {}, add = x => { x = String(x == null ? '' : x).trim(); if (/^[A-Za-z0-9]{10,35}$/.test(x)) out[x] = 1; };
  if (tx) {
    add(tx.conciliationIdentifier); add(pixTxid_(tx.payload));
    if (tx.qrCode) { add(tx.qrCode.conciliationIdentifier); add(pixTxid_(tx.qrCode.payload)); }
  }
  (JSON.stringify([t || {}, tx || {}]).match(/(^|[^0-9])[0-9]{25}(?=[^0-9]|$)/g) || []).forEach(m => add(m.replace(/^[^0-9]/, '')));
  return Object.keys(out);
}
function rgePixCnpjs_() {
  const l = RGE_PIX_CNPJS_.slice();
  String(PropertiesService.getScriptProperties().getProperty('RGE_PIX_CNPJS') || '').split(/[,;\s]+/).forEach(x => {
    x = x.replace(/\D/g, ''); if (x.length === 14 && l.indexOf(x) < 0) l.push(x); });
  return l;
}
/** Foi para a RGE? 'cnpj' (CNPJ da RGE), 'chave' (a chave Pix dos códigos da PROGRAMAÇÃO), 'nome' (só o nome diz RGE: vai para conferir) ou ''. */
function rgePixTipo_(doc, chave, nome, B) {
  doc = String(doc || '').replace(/\D/g, '');
  if (doc && B.cnpjs.indexOf(doc) >= 0) return 'cnpj';
  const k = String(chave || '').trim().toLowerCase();
  if (k && B.chaves[k]) return 'chave';
  if (/(^| )RGE( |$)/.test(rgePixNorm_(nome))) return 'nome';
  return '';
}
/** Pix (transferência do Asaas + transação Pix, se houver) no formato do casamento. */
/** Boletos pagos pelo Asaas (Pague Contas). Só GET: lê, não paga. */
function asaasBoletos_(chave) {
  const out = [], vistos = {};
  for (let off = 0, voltas = 0; voltas < 30; voltas++) {
    const r = asaasGet_('/bill?limit=100&offset=' + off, chave);
    (r.data || []).forEach(b => { if (b && b.id && !vistos[b.id]) { vistos[b.id] = true; out.push(b); } });
    if (!r.hasMore || !(r.data || []).length) break;
    off += (r.data || []).length;
  }
  return out;
}
/** Linha digitável (47 ou 48 números) → código de barras de 44. Arrecadação (começa com 8): tira o dígito de cada bloco de 12. */
function rgeBarra44_(lin) {
  const d = String(lin == null ? '' : lin).replace(/\D/g, '');
  if (d.length === 44) return d;
  if (d.length === 48 && d[0] === '8') return d.slice(0, 11) + d.slice(12, 23) + d.slice(24, 35) + d.slice(36, 47);
  if (d.length === 47) return d.slice(0, 4) + d.slice(32, 47) + d.slice(4, 9) + d.slice(10, 20) + d.slice(21, 31);
  return '';
}
/** O boleto é de conta de luz (arrecadação, segmento 3 = energia elétrica e gás)? */
const rgeBoletoEnergia_ = b => { const x = rgeBarra44_(b.identificationField || b.barCode); return x[0] === '8' && x[1] === '3'; };
/** Boleto pago → o mesmo formato do Pix (rgePixDe_), com boleto: true. */
function rgeBoletoDe_(b, tipo, hoje) {
  const data = String(b.paymentDate || b.scheduleDate || '').slice(0, 10), num = x => x == null || x === '' || isNaN(Number(x)) ? null : Math.round(Number(x) * 100) / 100;
  return { id: String(b.id), valor: num(b.value) || 0, valorOrig: num(b.originalValue), taxa: num(b.fee) || 0, boleto: true,
    desc: String(b.description || '').replace(/\s+/g, ' ').trim().slice(0, 300), data: /^\d{4}-\d{2}-\d{2}$/.test(data) ? data : hoje,
    dest: String(b.beneficiaryName || b.companyName || '').trim(), banco: '', doc: String(b.beneficiaryCpfCnpj || '').replace(/\D/g, ''), chave: '', txids: [],
    vencB: String(b.dueDate || '').slice(0, 10), barra: String(b.identificationField || b.barCode || '').replace(/\D/g, ''), rge: tipo,
    rec: /^https:\/\//.test(String(b.transactionReceiptUrl || '')) ? String(b.transactionReceiptUrl) : '' };
}
function rgePixDe_(t, tx, tipo, hoje) {
  const ba = t.bankAccount || {}, ea = (tx && tx.externalAccount) || {}, data = rgePixData_(t);
  return { id: String(t.id), valor: Number(t.value) || 0, taxa: Number(t.transferFee) || 0,
    desc: String(t.description || (tx && tx.description) || '').replace(/\s+/g, ' ').trim().slice(0, 300),
    data: /^\d{4}-\d{2}-\d{2}$/.test(data) ? data : hoje,
    dest: t.viaExtrato ? RGE_PIX_EXTRATO_ : String(ba.ownerName || ba.accountName || ea.name || '').trim(), banco: String((ba.bank && ba.bank.name) || ea.ispbName || '').trim(),
    doc: String(ba.cpfCnpj || ea.cpfCnpj || '').replace(/\D/g, ''), chave: String(ba.pixAddressKey || ea.addressKey || (tx && tx.addressKey) || '').trim(),
    txids: rgePixTxids_(t, tx), rge: tipo, rec: /^https:\/\//.test(String(t.transactionReceiptUrl || '')) ? String(t.transactionReceiptUrl) : '' };
}
/** Pix guardado na aba (para conferir de novo): o mesmo formato de rgePixDe_. */
function rgePixDaLinha_(o, B, tz) {
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : String(x == null ? '' : x).trim();
  const t = x => String(x == null ? '' : x).trim();
  return { id: t(o['ID Asaas']), valor: Number(o['Valor (R$)']) || 0, desc: t(o['Descrição']), data: iso(o['Pix em']),
    txids: t(o['Código do Pix (txid)']).split(/[\s,]+/).filter(Boolean),
    rge: t(o['Destinatário']) === RGE_PIX_EXTRATO_ ? 'extrato' : rgePixTipo_(o['CNPJ destinatário'], o['Chave Pix'], t(o['Destinatário']).split(' · ')[0], B) || (t(o['Tipo']) === 'Boleto' ? 'boleto' : 'nome'),
    boleto: t(o['Tipo']) === 'Boleto', vencB: iso(o['Vencimento do boleto']), barra: t(o['Linha digitável']).replace(/\D/g, '') };
}

/** Base do casamento: as contas da PROGRAMAÇÃO (leitura guardada), os códigos e chaves dos Pix copia e cola, e as contas que já
 *  têm um Pix ligado (aba RGE Pix). */
function rgePixBase_(contas, ja, tz) {
  const B = { contas: [], porTxid: {}, chaves: {}, ligadas: {}, cnpjs: rgePixCnpjs_() };
  (contas || []).forEach(c => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.venc || '')) return;
    const x = { linha: c.linha, nome: String(c.nome || ''), uc: String(c.uc || ''), ucA: String(c.ucAntiga || ''), u: rgePixDig_(c.uc), a: rgePixDig_(c.ucAntiga),
      venc: c.venc, valor: typeof c.valor === 'number' ? Math.round(c.valor * 100) / 100 : null, mes: String(c.mes || ''),
      sit: String(c.situacao || '').toUpperCase().trim(), toks: rgePixToks_(c.nome) };
    if (x.u.length < 7) x.u = ''; if (x.a.length < 7) x.a = '';
    if (!x.u && !x.a) return;
    x.pago = /^PAGO/.test(x.sit);
    const tx = pixTxid_(c.pix), ch = pixChave_(c.pix);
    if (tx && tx.length >= 10) { if (B.porTxid[tx]) B.porTxid[tx].dup = true; else B.porTxid[tx] = x; }
    if (ch) B.chaves[ch] = 1;
    B.contas.push(x);
  });
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : '';
  Object.keys(ja || {}).forEach(id => {
    const o = ja[id], r = String(o['Resultado']).trim();
    if (r !== RGE_PIX_RES_.marcada && r !== RGE_PIX_RES_.ja) return;
    const vc = o['Valor da conta (R$)'];
    rgePixLigar_(B, [rgePixDig_(o['UC'])], iso(o['Vencimento da conta']), id, typeof vc === 'number' ? vc : null, Number(o['Linha PROGRAMAÇÃO']) || 0);
  });
  return B;
}
/** Guarda que a conta (UC + vencimento, com o valor e a linha) já tem o Pix id. A mesma UC pode ter duas contas da RGE
 *  com o mesmo vencimento (conta refeita, ou de dois meses): o valor (ou a linha da PROGRAMAÇÃO) diz qual. */
function rgePixLigar_(B, ucs, venc, id, valor, linha) {
  if (!venc) return;
  ucs.filter(Boolean).forEach(u => { const l = B.ligadas[u + '|' + venc] = B.ligadas[u + '|' + venc] || []; l.push({ id: id, valor: valor, linha: linha || 0 }); });
}
/** O Pix (outro que não "menos") já ligado a esta conta, ou ''. */
function rgePixLigadaA_(B, c, menos) {
  const igual = (a, b) => a != null && b != null && Math.abs(a - b) < 0.005;
  for (const u of [c.u, c.a]) {
    if (!u) continue;
    for (const e of (B.ligadas[u + '|' + c.venc] || [])) {
      if (e.id === menos) continue;
      if (igual(e.valor, c.valor) || (e.linha && e.linha === c.linha) || (e.valor == null && c.valor == null)) return e.id;
    }
  }
  return '';
}
/** Palavras do nome que identificam o titular (sem LTDA, DE, FATURA, meses, números…). */
function rgePixToks_(s) {
  const out = [];
  rgePixNorm_(s).split(' ').forEach(w => { if (w.length >= 3 && !RGE_PIX_FORA_[w] && !/^\d+$/.test(w) && out.indexOf(w) < 0) out.push(w); });
  return out;
}
/** O que a descrição do Pix diz: palavras, números longos (UC, com ou sem pontos) e meses (pelo nome ou MM/AAAA). */
function rgePixDescInfo_(desc) {
  const N = rgePixNorm_(desc), toks = {}, meses = [];
  N.split(' ').forEach(w => {
    if (w) toks[w] = 1;
    const i = RGE_PIX_MESES_.indexOf(w), j = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'].indexOf(w);
    if (i >= 0 && meses.indexOf(i + 1) < 0) meses.push(i + 1); if (j >= 0 && meses.indexOf(j + 1) < 0) meses.push(j + 1);
  });
  const s = String(desc == null ? '' : desc);
  (s.match(/(^|[^\d])(\d{1,2})\/(\d{2}|\d{4})(?!\d)/g) || []).forEach(m => { const n = Number(m.replace(/^[^\d]/, '').split('/')[0]); if (n >= 1 && n <= 12 && meses.indexOf(n) < 0) meses.push(n); });
  const nums = s.replace(/(\d)[.\-\/](?=\d)/g, '$1').match(/\d{7,}/g) || [];
  return { toks: toks, nums: nums, meses: meses };
}
/** Quanto a descrição identifica o titular da conta: 1 por palavra do nome (0,5 se for comum), 2 se tem a UC. Liga com 1 ou mais. */
function rgePixPontos_(c, D) {
  let n = 0;
  c.toks.forEach(w => { if (D.toks[w]) n += RGE_PIX_COMUM_[w] ? 0.5 : 1; });
  if ((c.u && D.nums.indexOf(c.u) >= 0) || (c.a && D.nums.indexOf(c.a) >= 0)) n += 2;
  return n;
}

/** Liga um Pix a uma conta da PROGRAMAÇÃO. Devolve { res: 'marcada' | 'ja' | 'conferir', conta, motivo, como }. */
function rgePixCasar_(p, B) {
  const igual = (a, b) => a != null && b != null && Math.abs(a - b) < 0.005;
  const perto = c => { const d = (Date.parse(c.venc + 'T12:00:00') - Date.parse(p.data + 'T12:00:00')) / 864e5; return d >= -120 && d <= 35; };
  const outro = c => rgePixLigadaA_(B, c, p.id);
  const desc = c => c.nome + ' (venc. ' + rgePixBR_(c.venc) + (c.valor != null ? ', ' + rgePixRS_(c.valor) : '') + ')';
  const fim = (c, como) => ({ res: c.pago ? 'ja' : 'marcada', conta: c, como: como, motivo: como + (c.pago ? ' · a conta já estava PAGO na PROGRAMAÇÃO' : '') });
  // 0. boleto (Pague Contas): a UC no código de barras, ou o valor E o vencimento do boleto iguais aos de uma só conta
  if (p.boleto) {
    const vals = [p.valor, p.valorOrig].filter(v => v != null), igualV = c => vals.some(v => igual(v, c.valor));
    const barra = rgeBarra44_(p.barra), livre = barra[0] === '8' ? barra.slice(19) : '';
    const temUc = c => !!livre && ((c.u && livre.indexOf(c.u) >= 0) || (c.a && livre.indexOf(c.a) >= 0));
    const forte = (c, como) => { const o = outro(c);
      if (o) return { res: 'conferir', conta: c, motivo: como + ' da conta de ' + desc(c) + ', que já tem o pagamento ' + o + ' ligado: pagou duas vezes?' };
      return Object.assign(fim(c, como), { forte: true }); };
    const ucV = B.contas.filter(c => temUc(c) && igualV(c) && (!p.vencB || c.venc === p.vencB || perto(c)));
    const ucVV = ucV.filter(c => c.venc === p.vencB);
    if (ucVV.length === 1 || (!ucVV.length && ucV.length === 1)) return forte(ucVV[0] || ucV[0], 'boleto: a UC no código de barras e o valor batem');
    const vv = p.vencB ? B.contas.filter(c => c.venc === p.vencB && igualV(c)) : [];
    const vvL = vv.filter(c => !outro(c));
    if (vvL.length === 1) return forte(vvL[0], 'boleto: valor e vencimento iguais aos da conta' + (vv.length > 1 ? ' (as outras com esse valor e vencimento já têm pagamento)' : ''));
    if (vvL.length > 1) {
      const D0 = rgePixDescInfo_(p.desc), um = vvL.filter(c => temUc(c) || rgePixPontos_(c, D0) >= 1);
      if (um.length === 1) return forte(um[0], 'boleto: valor e vencimento iguais e ' + (temUc(um[0]) ? 'a UC no código de barras' : 'o nome na descrição'));
      return { res: 'conferir', motivo: 'boleto: ' + vvL.length + ' contas com esse valor e vencimento: escolha qual' };
    }
    if (vv.length) return forte(vv[0], 'boleto: valor e vencimento iguais aos da conta');
    const soUc = B.contas.filter(c => temUc(c) && perto(c) && !outro(c));
    if (soUc.length === 1) return { res: 'conferir', conta: soUc[0], motivo: 'boleto: o código de barras tem a UC de ' + desc(soUc[0]) + ', mas o valor ou o vencimento é diferente' };
  }
  // 1. o código do Pix (txid) é o do Pix copia e cola de uma conta
  for (const tx of (p.txids || [])) {
    const c = B.porTxid[tx];
    if (!c) continue;
    if (c.dup) return { res: 'conferir', conta: c, motivo: 'o código do Pix aparece em mais de uma conta da PROGRAMAÇÃO' };
    const o = outro(c);
    if (o) return { res: 'conferir', conta: c, motivo: 'o código do Pix é da conta de ' + desc(c) + ', que já tem o Pix ' + o + ' ligado: pagou duas vezes?' };
    if (!igual(p.valor, c.valor)) return { res: 'conferir', conta: c, motivo: 'o código do Pix é da conta de ' + desc(c) + ', mas o valor pago (' + rgePixRS_(p.valor) + ') é diferente' };
    return fim(c, 'código do Pix e valor iguais aos da conta');
  }
  // 2. valor igual (no centavo) e o nome do titular (ou a UC) na descrição do Pix; só uma conta
  const D = rgePixDescInfo_(p.desc);
  const mesmoValor = B.contas.filter(c => igual(p.valor, c.valor) && perto(c));
  const livres = mesmoValor.filter(c => !outro(c));
  const comNome = livres.filter(c => rgePixPontos_(c, D) >= 1);
  let esc = comNome.length === 1 ? comNome[0] : null;
  if (!esc && comNome.length > 1 && D.meses.length) {   // o mesmo cliente com duas contas de mesmo valor: o mês escrito na descrição desempata
    const m = comNome.filter(c => D.meses.indexOf(Number(String(c.mes).slice(0, 2))) >= 0);
    if (m.length === 1) esc = m[0];
  }
  if (esc) {
    const uc = (esc.u && D.nums.indexOf(esc.u) >= 0) || (esc.a && D.nums.indexOf(esc.a) >= 0);
    return fim(esc, 'valor igual ao da conta e a descrição do Pix tem ' + (uc ? 'a UC' : 'o nome do titular') + (mesmoValor.length > 1 ? ' (' + mesmoValor.length + ' contas com esse valor)' : ''));
  }
  if (comNome.length > 1) return { res: 'conferir', motivo: comNome.length + ' contas com esse valor e esse nome (' + comNome.map(c => c.mes || rgePixBR_(c.venc)).join(', ') + '): escolha qual' };
  if (mesmoValor.length && !livres.length) { const c = mesmoValor[0]; return { res: 'conferir', conta: c, motivo: 'a conta de mesmo valor, ' + desc(c) + ', já tem o Pix ' + outro(c) + ' ligado: pagou duas vezes?' }; }
  if (livres.length === 1) return { res: 'conferir', conta: livres[0], motivo: 'o valor é o da conta de ' + desc(livres[0]) + ', mas a descrição do Pix não tem o nome do titular nem a UC: confira' };
  if (livres.length > 1) return { res: 'conferir', motivo: livres.length + ' contas com esse valor e a descrição do Pix não diz de quem é: escolha qual' };
  const porNome = B.contas.filter(c => perto(c) && !c.pago && !outro(c) && rgePixPontos_(c, D) >= 1);
  if (porNome.length === 1) return { res: 'conferir', conta: porNome[0], motivo: 'a descrição tem o nome de ' + desc(porNome[0]) + ', mas o valor do Pix (' + rgePixRS_(p.valor) + ') é diferente' };
  if (porNome.length > 1) return { res: 'conferir', motivo: 'a descrição tem o nome de ' + porNome.length + ' contas em aberto, mas nenhuma com esse valor' };
  return { res: 'conferir', motivo: 'nenhuma conta da PROGRAMAÇÃO com esse valor e vencimento perto do Pix (até 120 dias antes ou 35 depois)' };
}
/** Depois do casamento: destinatário só pelo nome, conta fora de AGENDADO e marcação sozinha desligada vão para conferir. */
function rgePixAjusta_(r, p, auto) {
  // o extrato não diz para quem foi o Pix: nunca marca sozinho
  if (p.rge === 'extrato') {
    const m = (r.motivo ? r.motivo + ' · ' : '') + 'lido pelo extrato do Asaas, que não diz para quem foi o Pix: confira e clique em Ligar';
    return r.res === 'marcada' || r.res === 'ja' ? { res: 'conferir', conta: r.conta, motivo: m } : Object.assign({}, r, { motivo: m });
  }
  if (r.res !== 'marcada' && r.res !== 'ja') return r;
  if (p.rge === 'boleto' && !r.forte) return { res: 'conferir', conta: r.conta, motivo: r.motivo + ' · boleto de luz sem o CNPJ da RGE no Asaas: confira' };
  if (p.rge === 'nome' && !r.forte) return { res: 'conferir', conta: r.conta, motivo: r.motivo + ' · mas o destinatário só parece a RGE pelo nome (o CNPJ e a chave Pix não são os das contas): confira' };
  if (r.res === 'ja') return r;
  const s = r.conta.sit;
  if (s && s !== 'AGENDADO') return { res: 'conferir', conta: r.conta, motivo: r.motivo + ' · a conta está como "' + s + '" na PROGRAMAÇÃO: confira' };
  if (!auto) return { res: 'conferir', conta: r.conta, motivo: r.motivo + ' · marcar sozinho está desligado (Config!B12): confira e ligue' };
  return r;
}

/** Marca PAGO na PROGRAMAÇÃO as contas dos Pix. marcas = [{ id, c: conta, data: AAAA-MM-DD do Pix, nota, forcar }].
 *  Acha a linha de novo (UC nova ou antiga + vencimento + valor); conta já PAGO fica como está; sem forcar, só mexe em AGENDADO
 *  ou vazio. DATA DE PAGAMENTO = dia do Pix, só se estiver vazia. Devolve { id: { ok, ja, linha, antes, dataPosta, motivo } }. */
function rgePixAplicarProg_(marcas) {
  const out = {}, falha = m => { marcas.forEach(x => { if (!out[x.id]) out[x.id] = { ok: false, motivo: m }; }); return out; };
  let ss; try { ss = SpreadsheetApp.openById(idPlanilhaControle_()); } catch (e) { return falha('não consegui abrir a planilha de controle'); }
  const sh = ss.getSheetByName(ABA_PROGRAMACAO_EXT);
  if (!sh || sh.getLastRow() < 2) return falha('aba ' + ABA_PROGRAMACAO_EXT + ' não encontrada na planilha de controle');
  const tz = ss.getSpreadsheetTimeZone();
  const up = x => String(x == null ? '' : x).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : String(x == null ? '' : x).trim().replace(/^(\d{2})\/(\d{2})\/(\d{4}).*/, '$3-$2-$1');
  const larg = sh.getLastColumn(), cab = sh.getRange(1, 1, 1, larg).getValues()[0].map(up);
  const C = { uc: cab.indexOf('NUMERO DA UC'), ant: cab.indexOf('UC ANTIGA'), venc: cab.indexOf('DATA DE VENCIMENTO'), valor: cab.indexOf('VALOR DA CONTA'),
    sit: cab.indexOf('SITUACAO'), pago: cab.indexOf('DATA DE PAGAMENTO') };
  if (C.sit < 0 || C.venc < 0 || C.uc < 0) return falha('não achei as colunas NÚMERO DA UC, DATA DE VENCIMENTO e SITUAÇÃO na PROGRAMAÇÃO');
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, larg).getValues();
  const quando = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  try {
    marcas.forEach(m => {
      const c = m.c, bate = r => [r[C.uc], C.ant >= 0 ? r[C.ant] : ''].map(rgePixDig_).some(u => u.length >= 7 && (u === c.u || u === c.a)) && iso(r[C.venc]) === c.venc &&
        (c.valor == null || C.valor < 0 || typeof r[C.valor] !== 'number' || Math.abs(r[C.valor] - c.valor) < 0.005);
      let i = c.linha >= 2 && c.linha - 2 < v.length && bate(v[c.linha - 2]) ? c.linha - 2 : -1;
      if (i < 0) {
        const l = []; v.forEach((r, j) => { if (bate(r)) l.push(j); });
        if (l.length !== 1) { out[m.id] = { ok: false, motivo: l.length ? 'há ' + l.length + ' contas com essa UC, vencimento e valor na PROGRAMAÇÃO' : 'a conta não está mais na PROGRAMAÇÃO com essa UC, vencimento e valor' }; return; }
        i = l[0];
      }
      const r = v[i], antes = String(r[C.sit] == null ? '' : r[C.sit]).trim(), s = up(antes);
      if (s === 'PAGO') { out[m.id] = { ok: true, ja: true, linha: i + 2 }; return; }
      if (s && s !== 'AGENDADO' && !m.forcar) { out[m.id] = { ok: false, motivo: 'a conta está como "' + antes + '" na PROGRAMAÇÃO' }; return; }
      const cel = sh.getRange(i + 2, C.sit + 1);
      cel.setValue('PAGO');
      cel.setNote(m.nota + ' em ' + quando + (antes ? ' (antes: ' + antes + ')' : ''));
      if (C.pago < 0) {   // primeira vez: cria a coluna no fim, sem mexer nas outras (igual ao Contas a pagar)
        C.pago = sh.getLastColumn();
        sh.getRange(1, C.pago + 1).setValue('DATA DE PAGAMENTO').setFontWeight('bold');
        sh.getRange(2, C.pago + 1, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat('dd/MM/yyyy');
      }
      let posta = false;
      if (!(r[C.pago] instanceof Date) && !String(r[C.pago] == null ? '' : r[C.pago]).trim()) {
        sh.getRange(i + 2, C.pago + 1).setValue(rgePixDt_(m.data)).setNumberFormat('dd/MM/yyyy'); posta = true; r[C.pago] = rgePixDt_(m.data);
      }
      r[C.sit] = 'PAGO';
      out[m.id] = { ok: true, linha: i + 2, antes: antes, dataPosta: posta };
    });
  } catch (e) { return falha('não consegui gravar na planilha de controle (a conta que implantou o script precisa ser Editor dela): ' + e.message); }
  return out;
}
/** Desfaz a marca de um Pix na PROGRAMAÇÃO: só se a conta ainda está PAGO com a nota deste Pix (senão alguém mexeu: fica como está). */
function rgePixDesfazerProg_(o, quem, tzPortal) {
  const t = x => String(x == null ? '' : x).trim(), id = t(o['ID Asaas']), antes = t(o['Situação antes']);
  if (!antes || antes === 'PAGO') return { ok: true, nada: true };
  const isoP = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tzPortal, 'yyyy-MM-dd') : '';
  const u = rgePixDig_(o['UC']), venc = isoP(o['Vencimento da conta']), linha = Number(o['Linha PROGRAMAÇÃO']) || 0, data = isoP(o['Pix em']);
  let ss; try { ss = SpreadsheetApp.openById(idPlanilhaControle_()); } catch (e) { return { ok: false, msg: 'não consegui abrir a planilha de controle: a PROGRAMAÇÃO não foi alterada' }; }
  const sh = ss.getSheetByName(ABA_PROGRAMACAO_EXT);
  if (!sh || sh.getLastRow() < 2) return { ok: false, msg: 'aba ' + ABA_PROGRAMACAO_EXT + ' não encontrada: nada foi alterado lá' };
  const tz = ss.getSpreadsheetTimeZone();
  const up = x => String(x == null ? '' : x).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : String(x == null ? '' : x).trim().replace(/^(\d{2})\/(\d{2})\/(\d{4}).*/, '$3-$2-$1');
  const larg = sh.getLastColumn(), cab = sh.getRange(1, 1, 1, larg).getValues()[0].map(up);
  const C = { uc: cab.indexOf('NUMERO DA UC'), ant: cab.indexOf('UC ANTIGA'), venc: cab.indexOf('DATA DE VENCIMENTO'), sit: cab.indexOf('SITUACAO'), pago: cab.indexOf('DATA DE PAGAMENTO') };
  if (C.sit < 0 || C.venc < 0 || C.uc < 0) return { ok: false, msg: 'não achei as colunas da PROGRAMAÇÃO: nada foi alterado lá' };
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, larg).getValues();
  const bate = r => [r[C.uc], C.ant >= 0 ? r[C.ant] : ''].map(rgePixDig_).indexOf(u) >= 0 && iso(r[C.venc]) === venc;
  let i = linha >= 2 && linha - 2 < v.length && bate(v[linha - 2]) ? linha - 2 : -1;
  if (i < 0) { const l = []; v.forEach((r, j) => { if (bate(r)) l.push(j); }); if (l.length === 1) i = l[0]; }
  if (i < 0) return { ok: false, msg: 'a conta não está mais na PROGRAMAÇÃO: nada foi alterado lá' };
  const cel = sh.getRange(i + 2, C.sit + 1);
  if (up(v[i][C.sit]) !== 'PAGO' || String(cel.getNote() || '').indexOf(id) < 0)
    return { ok: false, msg: 'a conta não está mais com a marca deste Pix na PROGRAMAÇÃO (alguém mexeu nela): ficou como está' };
  const volta = antes === '(vazio)' ? '' : antes;
  try {
    cel.setValue(volta);
    cel.setNote('Voltou para ' + (volta || 'vazio') + ': o Pix ' + id + ' foi desfeito no portal por ' + quem + ' em ' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'));
    if (t(o['Data de pagamento posta']) === 'SIM' && C.pago >= 0 && iso(v[i][C.pago]) === data) sh.getRange(i + 2, C.pago + 1).clearContent();
  } catch (e) { return { ok: false, msg: 'não consegui gravar na planilha de controle: ' + e.message }; }
  return { ok: true, linha: i + 2, u: u, venc: venc, sit: volta || 'AGENDADO' };
}
/** Atualiza a leitura guardada da PROGRAMAÇÃO (sem ler a planilha toda de novo). mud = [{ linha, u, a, venc, situacao, pagoEm }]. */
function rgePixCacheProg_(mud) {
  try {
    const c = lerCacheGrande_(CACHE_PROG_);
    if (!c || !c.contas) return;
    mud.forEach(m => {
      const da = x => [x.uc, x.ucAntiga].map(rgePixDig_).some(d => d && (d === m.u || d === m.a));
      const it = c.contas.find(x => x.linha === m.linha && x.venc === m.venc && da(x)) || c.contas.find(x => x.venc === m.venc && da(x));
      if (it) { it.situacao = m.situacao; if (m.pagoEm !== undefined) it.pagoEm = m.pagoEm; }
    });
    delete c.doCache; gravarCacheGrande_(CACHE_PROG_, c);
  } catch (e) {}
  fluxoSituacao_(mud.map(m => ({ ucs: [m.u, m.a], venc: m.venc, sit: m.situacao })));
}

/** Cobranças Andamento: o contexto para marcar "RGE paga" (a aba, as linhas por chave e a cobrança de cada conta da RGE:
 *  'UC|vencimento da conta' → 'UC (chave)|mês', pela UC nova ou antiga do cliente e o Vencimento RGE da cobrança). */
function rgePixAndCtx_() {
  const ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone(), sh = abaCob_(ABA_COB_AND, COLS_COB_AND);
  const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), linhas = {};
  lerAbaCob_(sh).forEach(o => { const ch = String(o['Chave'] || '').trim(); if (ch) linhas[ch] = o; });
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : '';
  const ucsDe = {}, nome = {};
  lerAbaCob_(ss.getSheetByName(ABA_COB_CLI)).forEach(o => { const k = rgePixDig_(o['UC (chave)']); if (!k) return;
    ucsDe[k] = [k, rgePixDig_(o['UC']), rgePixDig_(o['UC antiga'])].filter(u => u.length >= 7); nome[k] = String(o['Cliente'] || ''); });
  // UC + vencimento RGE → as cobranças (com o mês de referência da conta: duas contas de meses diferentes podem vencer no mesmo dia)
  const idx = {}, add = (k, c, vr, ref) => {
    if (!k || !/^\d{4}-\d{2}$/.test(c) || !/^\d{4}-\d{2}-\d{2}$/.test(vr)) return;
    (ucsDe[k] || [k]).forEach(u => { const l = idx[u + '|' + vr] = idx[u + '|' + vr] || []; if (!l.some(x => x.ch === k + '|' + c)) l.push({ ch: k + '|' + c, ref: /^\d{4}-\d{2}$/.test(ref) ? ref : '' }); });
  };
  lerAbaCob_(ss.getSheetByName(ABA_COB)).forEach(o => { if (String(o['Aba'] || '').trim() !== '(fora das abas)') add(rgePixDig_(o['UC (chave)']), mesTxt_(o['Mês']), iso(o['Vencimento RGE']), mesTxt_(o['Mês ref. RGE'])); });
  lerAbaCob_(ss.getSheetByName(ABA_COB_PORTAL)).forEach(o => add(rgePixDig_(o['UC (chave)']), mesTxt_(o['Mês']), iso(o['Vencimento RGE']), mesTxt_(o['Mês ref. RGE'])));
  return { sh: sh, cab: cab, linhas: linhas, idx: idx, nome: nome };
}
/** A cobrança desta conta: mesma UC e vencimento RGE. Se mais de uma cobrança tem esse vencimento, vale a do mesmo
 *  mês de referência (REF* da aba = MÊS DE REFERÊNCIA da PROGRAMAÇÃO); sem ele, a primeira. */
function rgePixChCob_(A, c) {
  const l = [].concat((c.u && A.idx[c.u + '|' + c.venc]) || [], (c.a && A.idx[c.a + '|' + c.venc]) || []);
  if (!l.length) return '';
  const m = /^(\d{1,2})\/(\d{4})$/.exec(String(c.mes || '').trim()), ref = m ? m[2] + '-' + m[1].padStart(2, '0') : '';
  return ((ref && l.find(x => x.ref === ref)) || l[0]).ch;
}
/** Marca "RGE paga" na cobrança (só se ainda está vazio: o que alguém marcou fica). Devolve a chave da cobrança ou ''. */
function rgePixAndamento_(A, ch, data, quem) {
  const col = n => A.cab.indexOf(n) + 1;
  if (!ch || col('RGE paga em') < 1 || col('RGE paga por') < 1) return '';
  let o = A.linhas[ch], linha;
  if (o && (o['RGE paga em'] instanceof Date || String(o['RGE paga em'] == null ? '' : o['RGE paga em']).trim())) return ch;
  const k = ch.split('|')[0], c = ch.split('|')[1];
  if (o) linha = o._linha;
  else {
    linha = Math.max(A.sh.getLastRow(), 1) + 1;
    A.sh.getRange(linha, col('Chave')).setValue(ch); A.sh.getRange(linha, col('UC (chave)')).setValue("'" + k);
    A.sh.getRange(linha, col('Mês')).setValue("'" + c); A.sh.getRange(linha, col('Cliente')).setValue(limpa(A.nome[k] || ''));
    o = A.linhas[ch] = { _linha: linha, 'Chave': ch };
  }
  A.sh.getRange(linha, col('RGE paga em')).setValue(rgePixDt_(data)).setNumberFormat('dd/MM/yyyy');
  A.sh.getRange(linha, col('RGE paga por')).setValue(quem);
  if (col('Atualizado em')) A.sh.getRange(linha, col('Atualizado em')).setValue(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') + ' · ' + quem);
  o['RGE paga em'] = rgePixDt_(data); o['RGE paga por'] = quem;
  return ch;
}
/** Tira o "RGE paga" que um Pix pôs (só se foi um Pix: "Pix Asaas …"). */
function rgePixAndDesfazer_(A, ch, quem) {
  const o = ch ? A.linhas[ch] : null, col = n => A.cab.indexOf(n) + 1;
  if (!o || !/^Pix Asaas/.test(String(o['RGE paga por'] || ''))) return false;
  A.sh.getRange(o._linha, col('RGE paga em')).setValue(''); A.sh.getRange(o._linha, col('RGE paga por')).setValue('');
  if (col('Atualizado em')) A.sh.getRange(o._linha, col('Atualizado em')).setValue(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') + ' · ' + quem + ' (desfez o Pix da RGE)');
  o['RGE paga em'] = ''; o['RGE paga por'] = '';
  return true;
}
/** Valores de uma linha da aba RGE Pix (por nome de coluna). */
function rgePixValores_(p, r, lerEm) {
  const c = r.conta, liga = r.res === 'marcada' || r.res === 'ja';
  return { 'ID Asaas': p.id, 'Pix em': rgePixDt_(p.data), 'Valor (R$)': p.valor, 'Taxa (R$)': p.taxa || '', 'Descrição': limpa(p.desc),
    'Destinatário': limpa([p.dest, p.banco].filter(Boolean).join(' · ')), 'CNPJ destinatário': p.doc ? "'" + p.doc : '', 'Chave Pix': p.chave ? "'" + p.chave : '',
    'Código do Pix (txid)': (p.txids || []).length ? "'" + p.txids.join(' ') : '',
    'Resultado': RGE_PIX_RES_[r.res], 'UC': c ? "'" + (c.uc || c.ucA) : '', 'Vencimento da conta': c ? rgePixDt_(c.venc) : '',
    'Valor da conta (R$)': c && c.valor != null ? c.valor : '', 'Titular (PROGRAMAÇÃO)': c ? limpa(c.nome) : '', 'Mês da conta': c && c.mes ? "'" + c.mes : '',
    'Linha PROGRAMAÇÃO': c ? (r.linha || c.linha || '') : '', 'Motivo': limpa(r.motivo || ''), 'Lido em': lerEm,
    'Resolvido por': liga ? (r.por || RGE_PIX_AUTO_) : (r.por || ''), 'Situação antes': r.res === 'marcada' ? (r.antes || '') : r.res === 'ja' ? 'PAGO' : '',
    'Data de pagamento posta': r.dataPosta ? 'SIM' : '', 'Cobrança (chave)': r.ch ? "'" + r.ch : '', 'Comprovante': p.rec || '',
    'Tipo': p.boleto ? 'Boleto' : 'Pix', 'Vencimento do boleto': p.boleto && p.vencB ? rgePixDt_(p.vencB) : '', 'Linha digitável': p.boleto && p.barra ? "'" + p.barra : '' };
}
const RGE_PIX_RESULT_COLS_ = ['Resultado', 'UC', 'Vencimento da conta', 'Valor da conta (R$)', 'Titular (PROGRAMAÇÃO)', 'Mês da conta', 'Linha PROGRAMAÇÃO',
  'Motivo', 'Resolvido por', 'Situação antes', 'Data de pagamento posta', 'Cobrança (chave)'];

/** Lê os Pix novos para a RGE no Asaas, liga às contas e grava. lim = { buscas, ms } (no botão: menos, para responder rápido). */
function rgePixSincronizar_(simular, lim) {
  lim = lim || { buscas: 60, ms: 100000 };
  const chave = asaasChaveTransf_();
  if (!chave) return { ok: false, semChave: true, erro: 'falta a chave de API do Asaas (Propriedades do script: ASAAS_API_KEY)' };
  const props = PropertiesService.getScriptProperties(), tz = 'America/Sao_Paulo', t0 = Date.now();
  const hoje = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd'), lerEm = Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy HH:mm');
  const erro = m => { if (!simular) props.setProperty('RGEPIX_ERRO', JSON.stringify({ em: lerEm, erro: m })); return { ok: false, erro: m }; };
  let trs, extrato = false;
  const desde = Utilities.formatDate(new Date(Date.now() - RGE_PIX_JANELA_ * 864e5), tz, 'yyyy-MM-dd');
  try { trs = asaasTransferencias_(chave, desde); }
  catch (e) {
    if (!/negou o acesso/.test(e.message)) return erro(e.message);
    // a chave sem permissão de saque não lê transferências (e não deve ter essa permissão): lê o extrato
    try { trs = asaasExtratoTransf_(chave, desde, hoje); extrato = true; } catch (e2) { return erro(e2.message); }
  }
  const pr = programacaoComCache_(false);
  if (!pr || !pr.ok) return erro('não consegui ler a PROGRAMAÇÃO: ' + ((pr && pr.erro) || 'sem resposta'));
  const ss = SpreadsheetApp.getActive(), sTz = ss.getSpreadsheetTimeZone();
  const sh = simular ? ss.getSheetByName(ABA_RGE_PIX) : abaCob_(ABA_RGE_PIX, COLS_RGE_PIX);
  const ja = {}; lerAbaCob_(sh).forEach(o => { const id = String(o['ID Asaas'] || '').trim(); if (id) ja[id] = o; });
  const B = rgePixBase_(pr.contas, ja, sTz), auto = rgePixAutoLigado_(simular);
  let nao = {}; try { nao = JSON.parse(props.getProperty('RGEPIX_NAO') || '{}') || {}; } catch (e) {}
  const conta = { lidos: trs.length, pendentes: 0, faltam: 0, boletos: 0 };
  let buscas = 0, semPixTx = false;
  const pode = () => buscas < lim.buscas && Date.now() - t0 < lim.ms;
  let itens = [];
  // Pix guardado quando só dava para ler o extrato (sem o destinatário), ainda em Conferir e sem ninguém resolver:
  // agora que a transferência veio completa, é refeito (destinatário, código do Pix) e casado de novo
  const doExtrato = o => o && String(o['Destinatário'] || '').trim() === RGE_PIX_EXTRATO_ &&
    String(o['Resultado']).trim() === RGE_PIX_RES_.conferir && !String(o['Resolvido por'] || '').trim();
  trs.forEach(t => {
    const id = String(t.id || ''), velho = !t.viaExtrato && doExtrato(ja[id]) ? ja[id] : null;
    if (!id || (ja[id] && !velho)) return;
    const add = p => itens.push(velho ? { novo: false, refaz: true, o: velho, p: p } : { novo: true, p: p });
    const st = String(t.status || '').toUpperCase();
    if (st !== 'DONE') { if (st === 'PENDING' || st === 'BANK_PROCESSING') conta.pendentes++; return; }
    if (t.viaExtrato) {
      // o extrato não diz o destinatário: entra se a descrição fala da RGE ou se o valor é o de uma conta da PROGRAMAÇÃO
      // perto da data; nunca marca sozinho (fica para conferir)
      const data = rgePixData_(t) || hoje, dP = Date.parse(data + 'T12:00:00'), v = Number(t.value) || 0;
      const temConta = B.contas.some(c => c.valor != null && Math.abs(c.valor - v) < 0.005 && (d => d >= -120 && d <= 35)((Date.parse(c.venc + 'T12:00:00') - dP) / 864e5));
      const tipoX = rgePixTipo_('', '', t.description, B) || temConta ? 'extrato' : '';
      if (!tipoX) { nao[id] = data; return; }
      if (nao[id]) delete nao[id];
      add(rgePixDe_(t, null, tipoX, hoje));
      return;
    }
    const ba = t.bankAccount || {}, temDest = !!(ba.cpfCnpj || ba.pixAddressKey || ba.ownerName || ba.accountName);
    let tipo = rgePixTipo_(ba.cpfCnpj, ba.pixAddressKey, ba.ownerName || ba.accountName, B), tx = null;
    if (!tipo && (temDest || nao[id])) return;   // foi para outro destinatário: não guarda nada dela
    if (tipo && (!t.endToEndIdentifier || semPixTx)) { add(rgePixDe_(t, null, tipo, hoje)); return; }
    if (!tipo && (!t.endToEndIdentifier || semPixTx)) return;   // sem destinatário e sem como consultar o Pix
    // o Pix (transação) traz o código da conta (txid) e, se a transferência veio sem destinatário, quem recebeu
    if (!pode()) { conta.faltam++; return; }   // fica para a próxima consulta
    buscas++;
    try { tx = asaasPixTx_(t, chave); }
    catch (e) {
      // a chave não pode ler os Pix: segue sem o código da conta (liga só por valor e nome)
      if (/negou|recusou/.test(e.message)) { semPixTx = true; if (tipo) add(rgePixDe_(t, null, tipo, hoje)); return; }
      conta.faltam++; return;
    }
    if (!tipo) {
      const ea = (tx && tx.externalAccount) || {};
      tipo = rgePixTipo_(ea.cpfCnpj, ea.addressKey || (tx && tx.addressKey), ea.name, B);
      if (!tipo) { nao[id] = rgePixData_(t) || hoje; return; }
    }
    add(rgePixDe_(t, tx, tipo, hoje));
  });
  // boletos pagos (Pague Contas): as contas da RGE pagas pelo código de barras. Entra se é da RGE (CNPJ ou nome) ou se é
  // boleto de luz com o valor e o vencimento de uma conta da PROGRAMAÇÃO; os outros (aluguel, internet…) não são guardados
  let semBoletos = '';
  if (!extrato) {
    let bs = [];
    try { bs = asaasBoletos_(chave); } catch (e) { semBoletos = e.message; }
    bs.forEach(b => {
      const id = String(b.id || ''), st = String(b.status || '').toUpperCase(), data = String(b.paymentDate || b.scheduleDate || '').slice(0, 10);
      if (!id || ja[id] || (data && data < desde)) return;
      if (st !== 'PAID') { if (st === 'PENDING' || st === 'BANK_PROCESSING') conta.pendentes++; return; }
      let tipo = rgePixTipo_(b.beneficiaryCpfCnpj, '', b.beneficiaryName || b.companyName, B);
      if (!tipo && rgeBoletoEnergia_(b)) {
        const v = [Number(b.value), Number(b.originalValue)], ven = String(b.dueDate || '').slice(0, 10);
        if (B.contas.some(c => c.venc === ven && c.valor != null && v.some(x => Math.abs(x - c.valor) < 0.005))) tipo = 'boleto';
      }
      if (!tipo) return;
      conta.boletos++;
      itens.push({ novo: true, p: rgeBoletoDe_(b, tipo, hoje) });
    });
  }
  // os que estavam em Conferir e ninguém resolveu: a conta pode ter entrado na PROGRAMAÇÃO (ou mudado) depois
  Object.keys(ja).forEach(id => {
    const o = ja[id];
    if (String(o['Resultado']).trim() !== RGE_PIX_RES_.conferir || String(o['Resolvido por'] || '').trim()) return;
    if (itens.some(x => x.refaz && x.p.id === id)) return;
    itens.push({ novo: false, o: o, p: rgePixDaLinha_(o, B, sTz) });
  });
  // em ordem de data: o Pix mais antigo liga primeiro (o segundo Pix da mesma conta vai para conferir)
  itens.sort((a, b) => a.p.data < b.p.data ? -1 : a.p.data > b.p.data ? 1 : a.p.id < b.p.id ? -1 : 1);
  itens.forEach(x => {
    x.r = rgePixAjusta_(rgePixCasar_(x.p, B), x.p, auto);
    if (x.r.res === 'marcada' || x.r.res === 'ja') { const c = x.r.conta; rgePixLigar_(B, [c.u, c.a], c.venc, x.p.id, c.valor, c.linha); }
  });
  // revisão que continua igual não regrava
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, sTz, 'yyyy-MM-dd') : '';
  itens = itens.filter(x => {
    if (x.novo || x.refaz || x.r.res !== 'conferir') return true;
    const o = x.o, c = x.r.conta;
    return String(o['Motivo'] || '').replace(/ \(revisto em [^)]*\)$/, '') !== x.r.motivo || rgePixDig_(o['UC']) !== (c ? (c.u || c.a) : '') || iso(o['Vencimento da conta']) !== (c ? c.venc : '');
  });
  const resumo = () => { const r = { lidos: conta.lidos, novos: 0, revistos: 0, marcada: 0, conferir: 0, ja: 0, pendentes: conta.pendentes, faltam: conta.faltam };
    if (semPixTx) r.semPixTx = true;
    if (extrato) r.extrato = true;
    r.boletos = conta.boletos; if (semBoletos) r.semBoletos = semBoletos;
    itens.forEach(x => { if (x.novo) r.novos++; else if (x.r.res !== 'conferir') r.revistos++; if (x.novo || x.r.res !== 'conferir') r[x.r.res]++; }); return r; };
  if (simular) return { ok: true, simulado: true, res: resumo(), itens: itens.map(x => ({ id: x.p.id, novo: x.novo, data: x.p.data, valor: x.p.valor, desc: x.p.desc,
    res: x.r.res, motivo: x.r.motivo, conta: x.r.conta ? { nome: x.r.conta.nome, venc: x.r.conta.venc, valor: x.r.conta.valor, linha: x.r.conta.linha } : null })) };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, erro: 'a planilha está gravando agora; tenta de novo em 1 minuto' };
  try {
    // outra consulta pode ter rodado ao mesmo tempo (acionador + botão): relê a aba e não grava por cima do que ela fez
    const agora = {}; lerAbaCob_(sh).forEach(o => { const i = String(o['ID Asaas'] || '').trim(); if (i) agora[i] = o; });
    itens = itens.filter(x => {
      const o = agora[x.p.id];
      if (x.novo) return !o;
      return o && o._linha === x.o._linha && String(o['Resultado']).trim() === RGE_PIX_RES_.conferir && !String(o['Resolvido por'] || '').trim();
    });
    const B2 = rgePixBase_([], agora, sTz);   // contas ligadas por Pix de fora desta rodada
    itens.forEach(x => {
      if (x.r.res !== 'marcada' && x.r.res !== 'ja') return;
      const c = x.r.conta, i = rgePixLigadaA_(B2, c, x.p.id);
      if (i) x.r = { res: 'conferir', conta: c, motivo: 'a conta de ' + c.nome + ' (venc. ' + rgePixBR_(c.venc) + ') já tem o Pix ' + i + ' ligado: pagou duas vezes?' };
    });
    const marcar = itens.filter(x => x.r.res === 'marcada');
    if (marcar.length) {
      const f = rgePixAplicarProg_(marcar.map(x => ({ id: x.p.id, c: x.r.conta, data: x.p.data,
        nota: 'Marcado PAGO pelo Pix para a RGE feito no Asaas em ' + rgePixBR_(x.p.data) + ' (' + rgePixRS_(x.p.valor) + ', ' + x.p.id + '): ' + (x.r.como || 'bateu com a conta') })));
      marcar.forEach(x => {
        const g = f[x.p.id];
        if (!g || !g.ok) { x.r = { res: 'conferir', conta: x.r.conta, motivo: x.r.motivo + ' · não marquei na PROGRAMAÇÃO: ' + ((g && g.motivo) || 'erro ao gravar') }; return; }
        x.r.linha = g.linha;
        if (g.ja) { x.r.res = 'ja'; x.r.motivo += ' · a conta já estava PAGO na PROGRAMAÇÃO'; }
        else { x.r.antes = g.antes || '(vazio)'; x.r.dataPosta = !!g.dataPosta; }
      });
    }
    // a cobrança do cliente com essa conta fica com "RGE paga" (Cobranças Andamento)
    const ligar = itens.filter(x => x.r.res === 'marcada' || x.r.res === 'ja');
    if (ligar.length) { const A = rgePixAndCtx_(); ligar.forEach(x => { x.r.ch = rgePixAndamento_(A, rgePixChCob_(A, x.r.conta), x.p.data, RGE_PIX_AUTO_); }); }
    // aba RGE Pix (Asaas): as colunas são achadas pelo título (alguém pode ter mudado a ordem)
    const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), col = n => cab.indexOf(n) + 1;
    const novas = itens.filter(x => x.novo).map(x => { const o = rgePixValores_(x.p, x.r, lerEm), L = cab.map(() => ''); Object.keys(o).forEach(n => { if (col(n)) L[col(n) - 1] = o[n]; }); return L; });
    if (novas.length) {
      const ini = sh.getLastRow() + 1;
      sh.getRange(ini, 1, novas.length, cab.length).setValues(novas);
      ['Pix em', 'Vencimento da conta'].forEach(n => { if (col(n)) sh.getRange(ini, col(n), novas.length, 1).setNumberFormat('dd/MM/yyyy'); });
    }
    itens.filter(x => !x.novo).forEach(x => {
      const o = rgePixValores_(x.p, x.r, lerEm);
      o['Motivo'] = limpa(x.r.motivo + ' (revisto em ' + lerEm + ')');
      (x.refaz ? Object.keys(o) : RGE_PIX_RESULT_COLS_).forEach(n => { if (col(n)) sh.getRange(x.o._linha, col(n)).setValue(o[n]); });
    });
  } finally { lock.releaseLock(); }
  const mud = itens.filter(x => x.r.res === 'marcada').map(x => ({ linha: x.r.linha, u: x.r.conta.u, a: x.r.conta.a, venc: x.r.conta.venc, situacao: 'PAGO',
    pagoEm: x.r.dataPosta ? rgePixBR_(x.p.data) : undefined }));
  if (mud.length) rgePixCacheProg_(mud);
  // as transferências que não foram para a RGE (consultadas uma vez) ficam só pelo id, enquanto estão na janela de leitura
  const limNao = Utilities.formatDate(new Date(Date.now() - (RGE_PIX_JANELA_ + 5) * 864e5), tz, 'yyyy-MM-dd');
  let ids = Object.keys(nao).filter(i => String(nao[i]) >= limNao).sort((a, b) => String(nao[a]) < String(nao[b]) ? 1 : -1);
  while (ids.length && JSON.stringify(ids.reduce((o, i) => { o[i] = nao[i]; return o; }, {})).length > 8000) ids = ids.slice(0, Math.floor(ids.length * 0.8));
  props.setProperty('RGEPIX_NAO', JSON.stringify(ids.reduce((o, i) => { o[i] = nao[i]; return o; }, {})));
  const res = resumo();
  props.setProperty('RGEPIX_ULTIMA', JSON.stringify({ em: lerEm, lidos: trs.length, res: res }));
  props.deleteProperty('RGEPIX_ERRO');
  return { ok: true, lidos: trs.length, res: res };
}

/** Os Pix para a RGE para a tela (os em Conferir sempre; os outros dos últimos 120 dias). */
function rgePixDados_() {
  const props = PropertiesService.getScriptProperties(), ligado = !!asaasChaveTransf_();
  let ult = null, err = null; try { ult = JSON.parse(props.getProperty('RGEPIX_ULTIMA') || 'null'); } catch (e) {}
  try { err = JSON.parse(props.getProperty('RGEPIX_ERRO') || 'null'); } catch (e) {}
  const ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone();
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : '', t = x => String(x == null ? '' : x).trim();
  const num = x => typeof x === 'number' && isFinite(x) ? x : null;
  const lim = Utilities.formatDate(new Date(Date.now() - 120 * 864e5), tz, 'yyyy-MM-dd');
  const l = lerAbaCob_(ss.getSheetByName(ABA_RGE_PIX)).filter(o => t(o['ID Asaas'])).map(o => ({
    id: t(o['ID Asaas']), em: iso(o['Pix em']), v: num(o['Valor (R$)']), taxa: num(o['Taxa (R$)']), desc: t(o['Descrição']), dest: t(o['Destinatário']),
    res: t(o['Resultado']), uc: t(o['UC']), u: rgePixDig_(o['UC']), venc: iso(o['Vencimento da conta']), vc: num(o['Valor da conta (R$)']),
    tit: t(o['Titular (PROGRAMAÇÃO)']), mes: o['Mês da conta'] instanceof Date ? Utilities.formatDate(o['Mês da conta'], tz, 'MM/yyyy') : t(o['Mês da conta']),
    linha: Number(o['Linha PROGRAMAÇÃO']) || 0, motivo: t(o['Motivo']), por: t(o['Resolvido por']), ch: t(o['Cobrança (chave)']),
    rec: /^https:\/\//.test(t(o['Comprovante'])) ? t(o['Comprovante']) : '', tipo: t(o['Tipo']) || 'Pix', vb: iso(o['Vencimento do boleto']) }))
    .filter(x => x.res === RGE_PIX_RES_.conferir || x.em >= lim);
  try { rgePixGeradoras_(l); } catch (e) {}
  return { ligado: ligado, ultima: ult, erro: err, auto: rgePixAutoLigado_(true), l: l };
}
/** Chave do nome para comparar titular × investidor: as palavras que identificam (sem LTDA, DE, ME…), em ordem. '' se é curto demais. */
function rgePixChaveNome_(s) {
  const w = rgePixToks_(s).sort();
  return w.length >= 2 || (w.length === 1 && w[0].length >= 5 && !RGE_PIX_COMUM_[w[0]]) ? w.join(' ') : '';
}
/** Separa os Pix das geradoras (só na tela; a aba não muda). Em cada Pix põe:
 *    g: 'usina' = a conta é de uma UC geradora (Cobranças Usinas / Rateio usinas);
 *       'inv'   = o titular da conta é um investidor (INVESTIDORES, FATURAS GERADOR, GERADORES - CONSÓRCIO) e a UC não é
 *                 de cliente cobrado nas abas do mês; sem conta, o nome do investidor está na descrição do Pix;
 *    gn: o nome da usina / investidor;
 *    cli: o titular é um investidor, mas a UC é de um cliente cobrado (fica com as unidades consumidoras): o nome do cliente. */
function rgePixGeradoras_(l) {
  if (!l || !l.length) return;
  const ss = SpreadsheetApp.getActive(), tipos = tiposUc_(), inv = {};
  const addInv = n => { n = String(n == null ? '' : n).trim(); const k = n && rgePixChaveNome_(n); if (k && !inv[k]) inv[k] = n; };
  lerAbaCob_(ss.getSheetByName(ABA_COB_US)).forEach(o => addInv(o['Usina / investidor']));
  Object.keys(tipos).forEach(u => { if (tipos[u][0] === 'usina') addInv(tipos[u][1]); });
  const cli = {};
  lerAbaCob_(ss.getSheetByName(ABA_COB_CLI)).forEach(o => {
    if (String(o['Fora das abas'] || '').trim().toUpperCase() === 'SIM') return;   // só na CLIENTES, sem cobrança nas abas do mês
    const n = String(o['Cliente'] || '').trim();
    [o['UC (chave)'], o['UC'], o['UC antiga']].map(rgePixDig_).forEach(u => { if (u.length >= 7 && !cli[u]) cli[u] = n || u; });
  });
  const chaves = Object.keys(inv).map(k => ({ k: k, w: k.split(' ') }));
  l.forEach(x => {
    const tp = x.u ? tipos[x.u] : null;
    if (tp && tp[0] === 'usina') { x.g = 'usina'; x.gn = tp[1] || ''; return; }
    if (x.u) {
      const k = rgePixChaveNome_(x.tit);
      if (!k || !inv[k]) return;
      if (cli[x.u]) { x.cli = cli[x.u]; return; }
      x.g = 'inv'; x.gn = inv[k]; return;
    }
    // Pix sem conta: o nome inteiro do investidor (2 palavras ou mais) na descrição
    const D = {}; rgePixNorm_(x.desc).split(' ').forEach(w => { D[w] = 1; });
    const ach = chaves.filter(c => c.w.length >= 2 && c.w.every(w => D[w]));
    if (ach.length === 1) { x.g = 'inv'; x.gn = inv[ach[0].k]; x.gd = 1; }
  });
}
function rgePixDadosSeguro_() { try { return rgePixDados_(); } catch (e) { return { ligado: false, erro: { erro: e.message }, l: [] }; } }

/** As contas da RGE (PROGRAMAÇÃO, leitura guardada) para o fluxo das Cobranças: dos últimos 150 dias. O código Pix copia e cola
 *  (para pagar) e o link da conta só das que não estão PAGO; o código só para quem tem a área Análise (Contas a pagar). */
function rgeContasSite_(comPix) {
  const pr = programacaoComCache_(false);
  if (!pr || !pr.ok) return null;
  const lim = Utilities.formatDate(new Date(Date.now() - 150 * 864e5), 'America/Sao_Paulo', 'yyyy-MM-dd');
  return { em: pr.lidoEm || '', l: (pr.contas || []).filter(c => c.venc && c.venc >= lim && (rgePixDig_(c.uc).length >= 7 || rgePixDig_(c.ucAntiga).length >= 7)).map(c => {
    const pago = /^PAGO/i.test(c.situacao || ''), o = { l: c.linha, n: c.nome, uc: c.uc || c.ucAntiga || '', u: rgePixDig_(c.uc), a: rgePixDig_(c.ucAntiga), venc: c.venc,
      valor: typeof c.valor === 'number' ? c.valor : null, sit: c.situacao || 'AGENDADO', mes: c.mes || '' };
    if (c.pagoEm) o.pago = c.pagoEm;
    if (!pago && c.link) { o.link = c.link; if (c.doc4) o.d4 = c.doc4; }
    if (!pago && comPix && /^000201/.test(String(c.pix || ''))) o.pix = c.pix;
    return o;
  }) };
}
/** Junta na resposta do site as contas da RGE e os Pix para a RGE (os Pix e os códigos só para quem tem a área Análise). */
function rgeAnexar_(r, usuario) {
  const ana = !!(PERFIS_[usuario.perfil] && PERFIS_[usuario.perfil].areas.indexOf('ana') >= 0);
  try { r.rgeContas = rgeContasSite_(ana); } catch (e) { r.rgeContas = null; }
  if (ana) { if (r.rgePix === undefined) r.rgePix = rgePixDadosSeguro_(); }
  else delete r.rgePix;
  return r;
}

/** A equipe resolve um Pix para a RGE: ligar = { id, linha, uc, venc } liga à conta (marca PAGO se ainda não estava);
 *  ignorar = { id, motivo }; desfazer = { id } volta para Conferir (tira o PAGO e o "RGE paga" que este Pix pôs). */
/** DIAGNÓSTICO do Pix para a RGE. Rode no editor (Executar → diagnosticoPixRge) e copie o "Registro de execução".
 *  Só mostra CONTAGENS e tipos: nenhum nome, valor, chave ou id sai no registro. Não muda nada. */
function diagnosticoPixRge() {
  const L = [], log = s => L.push(s), cnt = (o, k) => { k = String(k == null || k === '' ? '(vazio)' : k); o[k] = (o[k] || 0) + 1; };
  const props = PropertiesService.getScriptProperties(), tz = 'America/Sao_Paulo';
  const nomes = Object.keys(props.getProperties()).filter(n => /asaas|transf|rge/i.test(n)).sort();
  log('Propriedades (só os nomes): ' + nomes.join(', '));
  const kT = String(props.getProperty('ASAAS_TRANSF_KEY') || '').trim(), kA = asaasChave_();
  log('ASAAS_TRANSF_KEY: ' + (kT ? 'tem' : 'NÃO TEM (o nome tem que ser exatamente ASAAS_TRANSF_KEY)') + ' · ASAAS_API_KEY: ' + (kA ? 'tem' : 'não tem') +
    (kT && kA && kT === kA ? ' · ATENÇÃO: as duas são a mesma chave' : ''));
  const chave = asaasChaveTransf_(); if (!chave) { Logger.log(L.join('\n')); return L.join('\n'); }
  const desde = Utilities.formatDate(new Date(Date.now() - RGE_PIX_JANELA_ * 864e5), tz, 'yyyy-MM-dd'), hoje = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  let B = null;
  try { const pr = programacaoComCache_(false); B = rgePixBase_(pr.contas, {}, SpreadsheetApp.getActive().getSpreadsheetTimeZone());
    log('PROGRAMAÇÃO: ' + B.contas.length + ' conta(s) · ' + Object.keys(B.chaves).length + ' chave(s) Pix das contas · ' + B.cnpjs.length + ' CNPJ(s) da RGE conhecidos');
  } catch (e) { log('PROGRAMAÇÃO: erro ' + e.message); }
  let trs = [];
  try { trs = asaasTransferencias_(chave, desde); log('Transferências desde ' + desde + ': ' + trs.length); }
  catch (e) { log('Transferências: ERRO ' + e.message); }
  if (trs.length) {
    const st = {}, op = {}, tp = {}, f = { doc: 0, docRge: 0, nome: 0, nomeRge: 0, chave: 0, chaveConta: 0, e2e: 0, semDest: 0, descRge: 0, valorConta: 0 };
    trs.forEach(t => { const ba = t.bankAccount || {}; cnt(st, t.status); cnt(op, t.operationType); cnt(tp, t.type);
      const doc = String(ba.cpfCnpj || '').replace(/\D/g, ''), nm = ba.ownerName || ba.accountName || '', k = String(ba.pixAddressKey || '').trim().toLowerCase();
      if (doc) f.doc++; if (B && doc && B.cnpjs.indexOf(doc) >= 0) f.docRge++;
      if (nm) f.nome++; if (/(^| )RGE( |$)/.test(rgePixNorm_(nm))) f.nomeRge++;
      if (k) f.chave++; if (B && k && B.chaves[k]) f.chaveConta++;
      if (t.endToEndIdentifier) f.e2e++; if (!doc && !nm && !k) f.semDest++;
      if (/(^| )RGE( |$)/.test(rgePixNorm_(t.description))) f.descRge++;
      if (B && B.contas.some(c => c.valor != null && Math.abs(c.valor - Number(t.value)) < 0.005)) f.valorConta++; });
    log('  status: ' + JSON.stringify(st) + ' · operationType: ' + JSON.stringify(op) + ' · type: ' + JSON.stringify(tp));
    log('  com CNPJ/CPF do destinatário: ' + f.doc + ' (da RGE: ' + f.docRge + ') · com nome: ' + f.nome + ' (com "RGE": ' + f.nomeRge + ')');
    log('  com chave Pix: ' + f.chave + ' (igual à de uma conta: ' + f.chaveConta + ') · sem destinatário nenhum: ' + f.semDest + ' · com endToEnd: ' + f.e2e);
    log('  "RGE" na descrição: ' + f.descRge + ' · valor igual ao de alguma conta da PROGRAMAÇÃO: ' + f.valorConta);
    const amostra = trs.filter(t => t.endToEndIdentifier).slice(0, 5); let ok = 0, ext = 0, extRge = 0, conc = 0, errTx = '';
    amostra.forEach(t => { try { const x = asaasPixTx_(t, chave); if (!x) return; ok++; const ea = x.externalAccount || {};
      if (ea.cpfCnpj || ea.name) ext++; if (B && B.cnpjs.indexOf(String(ea.cpfCnpj || '').replace(/\D/g, '')) >= 0) extRge++; if (x.conciliationIdentifier) conc++; }
      catch (e) { errTx = e.message; } });
    log('  Pix (transação) de ' + amostra.length + ' transferência(s): achou ' + ok + ' · com destinatário ' + ext + ' (RGE: ' + extRge + ') · com código da conta ' + conc + (errTx ? ' · erro: ' + errTx : ''));
  }
  try { const r = asaasGet_('/pix/transactions?limit=100', chave), tp = {}, st = {}; let rge = 0, conc = 0, recentes = 0;
    (r.data || []).forEach(x => { cnt(tp, x.type); cnt(st, x.status); const ea = x.externalAccount || {};
      if (B && B.cnpjs.indexOf(String(ea.cpfCnpj || '').replace(/\D/g, '')) >= 0) rge++; if (x.conciliationIdentifier) conc++;
      if (String(x.dateCreated || x.effectiveDate || '').slice(0, 10) >= desde) recentes++; });
    log('Pix (transações), últimos 100: tipos ' + JSON.stringify(tp) + ' · status ' + JSON.stringify(st) + ' · desde ' + desde + ': ' + recentes + ' · para CNPJ da RGE: ' + rge + ' · com código da conta: ' + conc);
  } catch (e) { log('Pix (transações): ERRO ' + e.message); }
  try { const tp = {}; let n = 0;
    for (let off = 0, v = 0; v < 10; v++) { const r = asaasGet_('/financialTransactions?startDate=' + desde + '&finishDate=' + hoje + '&limit=100&offset=' + off, chave);
      (r.data || []).forEach(x => { n++; if (Number(x.value) < 0) cnt(tp, x.type); }); if (!r.hasMore || !(r.data || []).length) break; off += r.data.length; }
    log('Extrato desde ' + desde + ': ' + n + ' lançamento(s) · saídas por tipo: ' + JSON.stringify(tp));
  } catch (e) { log('Extrato: ERRO ' + e.message); }
  // Pague Contas (boletos pagos pelo Asaas): as contas da RGE pagas por código de barras não aparecem nas transferências
  try { const st = {}, seg = {}, campos = {}; let n = 0, recentes = 0, valor = 0, valorVenc = 0, valorVencUm = 0, comVenc = 0;
    for (let off = 0, v = 0; v < 10; v++) { const r = asaasGet_('/bill?limit=100&offset=' + off, chave);
      (r.data || []).forEach(x => { n++; Object.keys(x || {}).forEach(k => { campos[k] = 1; }); cnt(st, x.status);
        const lin = String(x.identificationField || x.barCode || '').replace(/\D/g, ''); cnt(seg, lin ? (lin[0] === '8' ? 'arrecadação segmento ' + lin[1] : 'boleto bancário') : '(sem linha)');
        const d = String(x.paymentDate || x.scheduleDate || x.dateCreated || '').slice(0, 10); if (d >= desde) recentes++;
        const ven = String(x.dueDate || '').slice(0, 10); if (ven) comVenc++;
        if (B) { const vv = Number(x.value), cs = B.contas.filter(c => c.valor != null && Math.abs(c.valor - vv) < 0.005); if (cs.length) valor++;
          const cv = cs.filter(c => c.venc === ven); if (cv.length) valorVenc++; if (cv.length === 1) valorVencUm++; } });
      if (!r.hasMore || !(r.data || []).length) break; off += r.data.length; }
    log('Pague Contas (boletos): ' + n + ' · desde ' + desde + ': ' + recentes + ' · status ' + JSON.stringify(st) + ' · tipo ' + JSON.stringify(seg));
    log('  com vencimento: ' + comVenc + ' · valor igual ao de uma conta: ' + valor + ' · valor E vencimento iguais: ' + valorVenc + ' (com uma só conta: ' + valorVencUm + ')');
    log('  campos que o Asaas manda: ' + Object.keys(campos).sort().join(', '));
  } catch (e) { log('Pague Contas: ERRO ' + e.message); }
  let nao = {}; try { nao = JSON.parse(props.getProperty('RGEPIX_NAO') || '{}') || {}; } catch (e) {}
  let ult = null; try { ult = JSON.parse(props.getProperty('RGEPIX_ULTIMA') || 'null'); } catch (e) {}
  log('Guardados como "não é da RGE": ' + Object.keys(nao).length + ' · última consulta: ' + (ult ? ult.em + ', lidos ' + ult.lidos + ', ' + JSON.stringify(ult.res) : 'nenhuma'));
  const out = L.join('\n'); Logger.log(out); return out;
}
/** Esquece os Pix guardados como "não é da RGE": a próxima consulta olha todos de novo. Rode no editor se precisar. */
function pixRgeOlharTodosDeNovo() { PropertiesService.getScriptProperties().deleteProperty('RGEPIX_NAO'); Logger.log('Pronto: na próxima consulta o portal olha todos os Pix de novo.'); }

function rgePixResolver(d, usuario) {
  const id = String(d && d.id || '').trim(), acao = String(d && d.acao || ''), quem = usuario.nome || usuario.email || '';
  if (!id || ['ligar', 'ignorar', 'desfazer'].indexOf(acao) < 0) return { ok: false, erro: 'pedido inválido' };
  const motivo = String(d && d.motivo || '').replace(/\s+/g, ' ').trim().slice(0, 200);
  if (acao === 'ignorar' && motivo.length < 3) return { ok: false, erro: 'escreva por que ignorar este Pix' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'a planilha está gravando agora; tente de novo em 1 minuto' };
  let aviso = '';
  try {
    const sh = abaCob_(ABA_RGE_PIX, COLS_RGE_PIX), todas = lerAbaCob_(sh), o = todas.find(x => String(x['ID Asaas']).trim() === id);
    if (!o) return { ok: false, erro: 'Pix não encontrado na aba ' + ABA_RGE_PIX };
    const ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone();
    const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim());
    const put = (n, v) => { const c = cab.indexOf(n) + 1; if (c) sh.getRange(o._linha, c).setValue(v); };
    const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : '';
    const agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'), res = String(o['Resultado']).trim();
    if (acao === 'ignorar') {
      if (res !== RGE_PIX_RES_.conferir) return { ok: false, erro: 'só um Pix em Conferir pode ser ignorado' };
      put('Resultado', RGE_PIX_RES_.ignorada); put('Motivo', limpa(motivo + ' (ignorado por ' + quem + ' em ' + agora + ')')); put('Resolvido por', quem);
    }
    if (acao === 'ligar') {
      if (res !== RGE_PIX_RES_.conferir) return { ok: false, erro: 'só um Pix em Conferir pode ser ligado (desfaça antes)' };
      const u = rgePixDig_(d.uc), venc = String(d.venc || ''), linha = Number(d.linha) || 0;
      if (u.length < 7 || !/^\d{4}-\d{2}-\d{2}$/.test(venc)) return { ok: false, erro: 'escolha a conta da RGE' };
      const pr = programacaoComCache_(false);
      const da = x => [x.uc, x.ucAntiga].map(rgePixDig_).indexOf(u) >= 0 && x.venc === venc;
      // a mesma UC pode ter duas contas com esse vencimento: vale a linha escolhida; sem ela, o valor (se só uma tem esse valor)
      const cands = pr && pr.ok ? (pr.contas || []).filter(da) : [], vD = typeof d.valor === 'number' ? d.valor : null;
      const doValor = vD == null ? [] : cands.filter(x => typeof x.valor === 'number' && Math.abs(x.valor - vD) < 0.005);
      const ct = cands.find(x => x.linha === linha) || (cands.length === 1 ? cands[0] : doValor.length === 1 ? doValor[0] : null);
      if (!ct) return { ok: false, erro: cands.length > 1 ? 'esta UC tem ' + cands.length + ' contas com esse vencimento na PROGRAMAÇÃO e não sei qual: clique em Atualizar e escolha de novo' : 'não achei esta conta na PROGRAMAÇÃO (UC e vencimento). Clique em Atualizar.' };
      const c = { linha: ct.linha, nome: ct.nome, uc: ct.uc, ucA: ct.ucAntiga, u: rgePixDig_(ct.uc), a: rgePixDig_(ct.ucAntiga), venc: venc,
        valor: typeof ct.valor === 'number' ? ct.valor : null, mes: ct.mes || '' };
      if (c.u.length < 7) c.u = ''; if (c.a.length < 7) c.a = '';
      const igualV = (a, b) => typeof a === 'number' && b != null && Math.abs(a - b) < 0.005;
      const outro = todas.find(x => x !== o && [RGE_PIX_RES_.marcada, RGE_PIX_RES_.ja].indexOf(String(x['Resultado']).trim()) >= 0 &&
        [c.u, c.a].filter(Boolean).indexOf(rgePixDig_(x['UC'])) >= 0 && iso(x['Vencimento da conta']) === venc &&
        (igualV(x['Valor da conta (R$)'], c.valor) || (Number(x['Linha PROGRAMAÇÃO']) || 0) === c.linha || (typeof x['Valor da conta (R$)'] !== 'number' && c.valor == null)));
      if (outro) return { ok: false, erro: 'esta conta já tem o Pix ' + String(outro['ID Asaas']).trim() + ' ligado. Se pagou duas vezes, ignore este Pix (com o motivo) ou desfaça o outro antes.' };
      const data = iso(o['Pix em']) || Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd'), valor = Number(o['Valor (R$)']) || 0;
      const g = rgePixAplicarProg_([{ id: id, c: c, data: data, forcar: true,
        nota: 'Marcado PAGO pelo Pix para a RGE feito no Asaas em ' + rgePixBR_(data) + ' (' + rgePixRS_(valor) + ', ' + id + '), ligado no portal por ' + quem }])[id];
      if (!g || !g.ok) return { ok: false, erro: (g && g.motivo) || 'não consegui marcar na PROGRAMAÇÃO' };
      const A = rgePixAndCtx_(), ch = rgePixAndamento_(A, rgePixChCob_(A, c), data, 'Pix Asaas (ligado por ' + quem + ')');
      const r = { res: g.ja ? 'ja' : 'marcada', conta: c, linha: g.linha, antes: g.ja ? 'PAGO' : (g.antes || '(vazio)'), dataPosta: !!g.dataPosta, ch: ch, por: quem,
        motivo: 'ligado à mão por ' + quem + ' em ' + agora + (c.valor != null && Math.abs(c.valor - valor) >= 0.005 ? ' · valor do Pix ' + rgePixRS_(valor) + ', conta ' + rgePixRS_(c.valor) : '') +
          (g.ja ? ' · a conta já estava PAGO na PROGRAMAÇÃO' : '') };
      const vals = rgePixValores_({ id: id, data: data, valor: valor, txids: [] }, r, '');
      RGE_PIX_RESULT_COLS_.forEach(n => put(n, vals[n]));
      if (!g.ja) rgePixCacheProg_([{ linha: g.linha, u: c.u, a: c.a, venc: venc, situacao: 'PAGO', pagoEm: g.dataPosta ? rgePixBR_(data) : undefined }]);
      if (g.ja) aviso = 'a conta já estava PAGO na PROGRAMAÇÃO: este Pix só ficou ligado a ela';
    }
    if (acao === 'desfazer') {
      if (res === RGE_PIX_RES_.conferir) return { ok: false, erro: 'este Pix já está em Conferir' };
      if (res === RGE_PIX_RES_.marcada) {
        const q = rgePixDesfazerProg_(o, quem, tz);
        if (!q.ok) aviso = q.msg;
        else if (!q.nada) rgePixCacheProg_([{ linha: q.linha, u: q.u, a: '', venc: q.venc, situacao: q.sit, pagoEm: String(o['Data de pagamento posta'] || '').trim() === 'SIM' ? '' : undefined }]);
      }
      if (res === RGE_PIX_RES_.marcada || res === RGE_PIX_RES_.ja) rgePixAndDesfazer_(rgePixAndCtx_(), String(o['Cobrança (chave)'] || '').trim(), quem);
      put('Resultado', RGE_PIX_RES_.conferir); put('Situação antes', ''); put('Data de pagamento posta', ''); put('Cobrança (chave)', '');
      put('Motivo', limpa('desfeito por ' + quem + ' em ' + agora + (aviso ? ' · ' + aviso : ''))); put('Resolvido por', quem + ' (desfez)');
    }
  } finally { lock.releaseLock(); }
  return { ok: true, aviso: aviso, rgePix: rgePixDados_(), and: lerAndamentoLimpo_() };
}

/** Botão "Consultar o Asaas agora" do site. */
function asaasAgora(usuario) {
  const r = asaasSincronizar_(false);
  if (!r.ok) return r;
  let rp; try { rp = rgePixSincronizar_(false, { buscas: 25, ms: 45000 }); } catch (e) { rp = { ok: false, erro: e.message }; }   // Pix para a RGE
  return { ok: true, res: r.res, lidos: r.lidos, asaas: asaasDados_(), and: lerAndamentoLimpo_(), rgePix: rgePixDadosSeguro_(),
    rgeRes: rp && rp.ok ? rp.res : null, rgeErro: rp && !rp.ok ? rp.erro : '' };
}

function abaCob_(nome, cols) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(nome);
  if (!sh) {
    sh = ss.insertSheet(nome);
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold').setBackground('#ede7f6');
    sh.setFrozenRows(1);
  } else completaCabecalho_(sh, cols);
  return sh;
}

/** Lê uma aba de cobranças como lista de objetos {coluna: valor}, achando as colunas pelo título. */
function lerAbaCob_(sh) {
  if (!sh || sh.getLastRow() < 2) return [];
  const v = sh.getRange(1, 1, sh.getLastRow(), sh.getLastColumn()).getValues(), cab = v[0].map(x => String(x).trim());
  return v.slice(1).map((r, i) => { const o = { _linha: i + 2 }; cab.forEach((c, j) => { if (c) o[c] = r[j]; }); return o; });
}

/** Copia o resultado da leitura da planilha de controle para as duas abas daqui (mantém as colunas do portal). */
function cobGravarAbas_(r) {
  const tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
  const hoje = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  const data = iso => iso ? new Date(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)), 12) : '';
  const isoDe = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : '';
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(60000)) throw new Error('outra gravação das cobranças está em andamento');
  try {
    // ---- clientes: guarda o que o portal escreveu (entrada manual e anotação) antes de reescrever
    const shC = abaCob_(ABA_COB_CLI, COLS_COB_CLI), antes = {};
    lerAbaCob_(shC).forEach(o => { const k = String(o['UC (chave)'] || ''); if (k) antes[k] = o; });
    const ultMes = r.meses.length ? r.meses[r.meses.length - 1] : null;
    // a UC nova passou a ser a chave do cliente (a planilha ganhou o número novo): o que o portal guardou com o número antigo vem junto
    const troca = {}, temK = {}; r.clientes.forEach(c => { temK[c.k] = true; });
    r.clientes.forEach(c => {
      if (antes[c.k]) return;
      const velha = [ligDig_(c.ucA), 'N:' + normAba_(c.n)].find(u => u.length >= 7 && u !== c.k && antes[u] && !temK[u]);
      if (velha) { antes[c.k] = antes[velha]; delete antes[velha]; troca[velha] = c.k; }
    });
    try { cobTrocaChaves_(troca); } catch (e) { console.error('Troca de chave das cobranças: ' + e.message); }
    // o que a equipe mudou na planilha desde a última cópia vai para o cadastro do portal (e dele para o Rateio)
    try {
      const lig = cadastroDaPlanilha_(antes, r.clientes); r.avisos = (r.avisos || []).concat(lig.avisos);
      if (lig.mudou.length) PropertiesService.getScriptProperties().setProperty('CAD_PLANILHA', JSON.stringify({ em: Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'), n: lig.mudou.length, l: lig.mudou.slice(0, 25).map(x => x.slice(0, 160)) }));
      try { cadastroUsinaDoRateio_(); } catch (e) { console.error('Usina do Rateio → cadastro: ' + e.message); }
    } catch (e) { console.error('Planilha de controle → cadastro: ' + e.message); }
    const cadUc = cadastroPorUc_(), digU = v => String(v == null ? '' : v).replace(/\.0+$/, '').replace(/\D/g, '');
    const entradaDe = {}, linhasC = r.clientes.map(c => {
      const a = antes[c.k] || {}, man = a['Entrada no rateio (ajuste manual)'];
      const cd = cadUc[c.k] || cadUc[digU(c.uc)] || cadUc[digU(c.ucA)];
      entradaDe[c.k] = (cd && cd.entrada) || isoDe(man) || c.anexo || '';
      const g = c.rge || {};
      return [c.k, c.n, c.uc, c.ucA, c.inv, c.vend, c.resp, c.tel, c.cid, c.stCli, c.anexo ? data(c.anexo) : c.anexoTxt, man || '', a['Anotação'] || '',
        g.ref || '', g.venc ? data(g.venc) : '', g.valor == null ? '' : g.valor, g.sit || '', c.fora ? 'SIM' : '', c.semCad ? 'SIM' : '',
        a['Anotado por'] || '', a['Anotado em'] || '', g.link || '',
        c.plano ? c.plano.pct : '', c.plano ? c.plano.sobre : '', c.plano && c.plano.vlKwh != null ? c.plano.vlKwh : '', c.plano ? c.plano.mes : '',
        a['Desconto % (ajuste manual)'] === undefined ? '' : a['Desconto % (ajuste manual)'], a['Desconto sobre (ajuste manual)'] || '',
        a['R$/kWh investidor (ajuste manual)'] === undefined ? '' : a['R$/kWh investidor (ajuste manual)']];
    });
    // cliente que saiu da leitura mas tem algo escrito pelo portal: a linha continua (não perde a anotação)
    Object.keys(antes).forEach(k => {
      if (r.clientes.some(c => c.k === k)) return;
      const a = antes[k];
      if (a['Entrada no rateio (ajuste manual)'] || a['Anotação'] || a['Desconto % (ajuste manual)'] !== '' && a['Desconto % (ajuste manual)'] !== undefined) linhasC.push(COLS_COB_CLI.map(c => a[c] === undefined ? '' : a[c]));
    });
    escreveAbaCob_(shC, COLS_COB_CLI, linhasC, [11, 12, 15], { 16: '#,##0.00' }, [1, 3, 4, 14]);
    // ---- cobranças: reescreve tudo
    const porCli = {}, and = lerAndamento_();
    r.cobrancas.forEach(x => { x.and = and[x.k + '|' + x.c]; (porCli[x.k] = porCli[x.k] || []).push(x); });
    r.clientes.forEach(c => { if (c.fora && ultMes) (porCli[c.k] = porCli[c.k] || []).push({ k: c.k, c: ultMes.comp, l: '', v: null, s: 'sem_fatura', st: '', ref: '', cob: '', vr: '', conf: '', rge: '', pg: '', refPg: '', obs: '', fora: true }); });
    const nomes = {}; r.clientes.forEach(c => { nomes[c.k] = c; });
    const donos = donosCob_(cadLidas_(), r.clientes.map(c => [c.k, c.uc, c.ucA]));   // a UC trocou de dono: cada um com as suas
    const abaDe = {}; r.meses.forEach(m => { abaDe[m.comp] = m.aba; });
    const linhas = [];
    Object.keys(porCli).forEach(k => {
      const c = nomes[k] || {}, l = [], sit = [];
      porDono_(donos[k], porCli[k], x => [x.n || '', x.fora ? '' : x.c]).forEach(g => { cobSituacoes_(g.l, g.dono ? g.dono.entrada : entradaDe[k], hoje).forEach((e, i) => { l.push(g.l[i]); sit.push(e); }); });
      l.forEach((x, i) => linhas.push([k + '|' + x.c + '|' + (x.l || 'fora'), x.c, x.fora ? '(fora das abas)' : abaDe[x.c] || '', x.l || '', x.ref || '', k, x.n || c.n || '', c.uc || '',
        c.inv || '', c.vend || '', x.v == null ? '' : x.v, x.cob ? data(x.cob) : '', x.vr ? data(x.vr) : '', x.st || '', SIT_COB_[sit[i]] || sit[i],
        x.rge || '', /^\d{4}-\d{2}-\d{2}$/.test(x.conf) ? data(x.conf) : x.conf || '', x.pg || '', x.refPg || '', x.obs || '',
        x.lu == null ? '' : x.lu, x.iv == null ? '' : x.iv, x.sal == null ? '' : x.sal, x.rat == null ? '' : x.rat, x.inj == null ? '' : x.inj]));
    });
    linhas.sort((a, b) => a[1] < b[1] ? -1 : a[1] > b[1] ? 1 : String(a[6]).localeCompare(String(b[6])));
    escreveAbaCob_(abaCob_(ABA_COB, COLS_COB), COLS_COB, linhas, [12, 13, 17], { 11: '#,##0.00', 21: '#,##0.00', 22: '#,##0.00' }, [1, 2, 5, 6, 8]);
    // usinas (UCs geradoras) da planilha de controle: a regra do tipo de UC usa
    const shU = abaCob_(ABA_COB_US, COLS_COB_US);
    escreveAbaCob_(shU, COLS_COB_US, (r.usinas || []).map(u => [u.uc, u.ucA, u.nome, u.origem]), [], {}, [1, 2]);
    try { CacheService.getScriptCache().remove('tipos_uc_v2'); } catch (e) {}
    const props = PropertiesService.getScriptProperties();
    props.setProperty('COB_SYNC', JSON.stringify({ em: Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'), avisos: r.avisos || [] }));
  } finally { lock.releaseLock(); }
}

/** Mês AAAA-MM de uma célula: o Google Sheets transforma o texto "2026-11" em data (01/11/2026), então aceita os dois. */
function mesTxt_(x) {
  if (x instanceof Date && !isNaN(x)) return Utilities.formatDate(x, SpreadsheetApp.getActive().getSpreadsheetTimeZone(), 'yyyy-MM');
  const t = String(x == null ? '' : x).trim();
  let m = t.match(/^(\d{4})-(\d{2})/); if (m) return m[1] + '-' + m[2];
  m = t.match(/^\d{1,2}\/(\d{1,2})\/(\d{4})/); if (m) return m[2] + '-' + String(m[1]).padStart(2, '0');
  m = t.match(/^(\d{1,2})\/(\d{4})$/); if (m) return m[2] + '-' + String(m[1]).padStart(2, '0');
  return t;
}

/** Reescreve o corpo de uma aba (cabeçalho fica), com formato de data/número nas colunas indicadas (1 = primeira). */
function escreveAbaCob_(sh, cols, linhas, colsData, colsNum, colsTexto) {
  const larg = Math.max(sh.getLastColumn(), cols.length), cab = sh.getRange(1, 1, 1, larg).getValues()[0].map(x => String(x).trim());
  // a ordem das colunas pode ter mudado à mão: escreve cada coluna no lugar do seu título
  const pos = cols.map(c => cab.indexOf(c));
  const corpo = linhas.map(l => { const row = Array(larg).fill(''); pos.forEach((p, i) => { if (p >= 0) row[p] = l[i] === undefined || l[i] === null ? '' : l[i]; }); return row; });
  if (sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, larg).clearContent();
  // meses ("2026-11") e UCs como TEXTO: senão o Google Sheets transforma em data ou número
  (colsTexto || []).forEach(c => { const p = pos[c - 1]; if (p >= 0 && corpo.length) sh.getRange(2, p + 1, corpo.length, 1).setNumberFormat('@'); });
  if (corpo.length) {
    sh.getRange(2, 1, corpo.length, larg).setValues(corpo);
    colsData.forEach(c => { const p = pos[c - 1]; if (p >= 0) sh.getRange(2, p + 1, corpo.length, 1).setNumberFormat('dd/MM/yyyy'); });
    Object.keys(colsNum || {}).forEach(c => { const p = pos[Number(c) - 1]; if (p >= 0) sh.getRange(2, p + 1, corpo.length, 1).setNumberFormat(colsNum[c]); });
  }
}

/** Plano do cliente para o cálculo: o ajuste manual vale mais que o que veio da ASSINATURA (campo a campo). */
function planoDe_(o) {
  const nm = x => typeof x === 'number' && isFinite(x) ? x : null, tx = x => String(x == null ? '' : x).trim().toLowerCase();
  const p = { pct: nm(o['Desconto % (ASSINATURA)']), sobre: tx(o['Desconto sobre (ASSINATURA)']) || 'injetado', vlKwh: nm(o['R$/kWh investidor (ASSINATURA)']),
    mes: o['Plano: mês do bloco da ASSINATURA'] instanceof Date ? Utilities.formatDate(o['Plano: mês do bloco da ASSINATURA'], 'America/Sao_Paulo', 'yyyy-MM-dd') : String(o['Plano: mês do bloco da ASSINATURA'] || ''), manual: {} };
  if (nm(o['Desconto % (ajuste manual)']) != null) { p.pct = nm(o['Desconto % (ajuste manual)']); p.manual.pct = true; }
  if (/^(total|injetado)$/.test(tx(o['Desconto sobre (ajuste manual)']))) { p.sobre = tx(o['Desconto sobre (ajuste manual)']); p.manual.sobre = true; }
  if (nm(o['R$/kWh investidor (ajuste manual)']) != null) { p.vlKwh = nm(o['R$/kWh investidor (ajuste manual)']); p.manual.vlKwh = true; }
  if (p.pct != null && p.pct > 1) p.pct = p.pct / 100;   // digitado como 20 em vez de 0,2
  return p.pct == null && p.vlKwh == null ? null : p;
}

/** As UCs que trocaram de dono (donosUc_), por qualquer número da UC: os do cadastro e os da planilha de controle. cls = [[chave, UC, UC antiga]]. */
function donosCob_(linhasCad, cls) {
  const dns = donosUc_(linhasCad), m = Object.assign({}, dns);
  if (Object.keys(dns).length) cls.forEach(l => { const us = l.map(ligDig_).filter(u => u.length >= 7), dn = us.map(u => dns[u]).filter(Boolean)[0]; if (dn) us.forEach(u => { if (!m[u]) m[u] = dn; }); });
  return m;
}
/** Plano da ASSINATURA que é do dono antigo (velha = a linha da planilha ainda é dele, ou o bloco é de um mês dele): não vale para o cliente novo, fica só o ajuste manual. */
function planoDoNovo_(p, dn, velha) {
  if (!p || !dn || (!velha && !(p.mes && p.mes.slice(0, 7) < dn.desde))) return p;
  const m = p.manual || {}, q = { pct: m.pct ? p.pct : null, sobre: m.sobre ? p.sobre : 'injetado', vlKwh: m.vlKwh ? p.vlKwh : null, mes: '', manual: m };
  return q.pct == null && q.vlKwh == null ? null : q;
}

/** O que o cadastro (o) diz do cliente das Cobranças (cl) vale mais que a planilha de controle. */
function cobDoCadastro_(cl, o) {
  cl.cadId = o.id;
  const pc = planoCadastro_(o);
  if (pc) {
    const p = cl.plano || { pct: null, sobre: 'injetado', vlKwh: null, mes: '', manual: {} };
    p.manual = p.manual || {};
    if (pc.pct != null) { p.pct = pc.pct; p.manual.pct = true; }
    if (pc.sobre) { p.sobre = pc.sobre; p.manual.sobre = true; }
    if (pc.vlKwh != null) { p.vlKwh = pc.vlKwh; p.manual.vlKwh = true; }
    p.parcela = pc.parcela || '';   // parcelamento da RGE pago pelo cliente (vale também para quem tem o plano na ASSINATURA)
    p.gerExt = pc.gerExt || '';   // geração própria externa: os kWh da OZZ são informados fatura a fatura
    p.origem = 'cadastro'; cl.plano = p;
  }
  if (o.entrada) { cl.anexo = o.entrada; cl.anexoManual = true; }
  if (o.status) cl.stCli = o.status;
  if (o.usina) cl.inv = o.usina;
  if (o.vendedor) cl.vend = o.vendedor;
  if (o.responsavel) cl.resp = o.responsavel;
  if (o.telefone) cl.tel = o.telefone;
  return cl;
}
/** O cadastro do portal (Registrar cliente) vale mais que a planilha de controle: plano, entrada no rateio, status,
    usina, vendedor, responsável e telefone. Cliente CONECTADO que só existe no portal entra como "sem fatura" no último mês.
    UC que trocou de dono (donos): o cliente da linha passa a ser o novo; o que a planilha ainda tem do antigo não passa para ele. */
function cobComCadastro_(clientes, cobs, meses, and, linhasCad, donos) {
  let cad = {};
  try { cad = cadastroPorUc_(linhasCad); } catch (e) { return clientes; }
  const dig = v => String(v == null ? '' : v).replace(/\.0+$/, '').replace(/\D/g, ''), usados = {}, ult = Object.keys(meses).sort().pop(), ja = {};
  const semFat = k => ({ k: k, c: ult, l: 0, v: null, s: 'sem_fatura', st: '', ref: '', cob: '', vr: '', conf: '', rge: '', pg: '', refPg: '', obs: '', fora: true, and: (and || {})[k + '|' + ult] || null });
  clientes.forEach(cl => {
    const o = cad[cl.k] || cad[dig(cl.uc)] || cad[dig(cl.ucA)];
    if (!o) return;
    const dn = (donos || {})[cl.k];
    if (dn) {
      const velha = !!donoAntigo_(dn, cl.n, '');
      cl.plano = planoDoNovo_(cl.plano, dn, velha);
      if (velha) { const m = cl.anexoManual; Object.assign(cl, { n: o.nome, inv: '', vend: '', resp: '', tel: '', cid: o.cidade || '', stCli: '', anexo: m ? cl.anexo : '', anexoG: '', anexoTxt: '' }); }
      if (cl.rge && cl.rge.ref < dn.desde) cl.rge = null;   // a última conta que chegou ainda é do tempo do antigo
    }
    usados[o.id] = true; cobDoCadastro_(cl, o);
    if (dn && ult && !ligCanc_(o.status) && (/CONECTAD/i.test(o.status || '') || o.entrada)) {   // o novo ainda não está em nenhuma aba: aparece como "sem fatura"
      const l = cobs.filter(x => x.k === cl.k && x.c === ult), d = l.length && l.every(x => x.dn) ? dn.antigos.find(c => c.id === l[0].dn) : null;
      if (!l.length) cobs.push(semFat(cl.k));
      else if (d) cobs.push(Object.assign(semFat(cl.k), { and: null, noNome: d.nome }));   // a linha da aba do mês ainda está no nome do antigo (a marca deste mês é da cobrança dele)
    }
  });
  Object.keys(cad).forEach(u => {
    const o = cad[u];
    // só do portal: conectado, ou já no rateio (tem data de entrada) e não cancelado
    if (usados[o.id] || ja[o.id] || dig(o.uc).length < 7 || /CANCEL/i.test(o.status || '') || !(/CONECTAD/i.test(o.status || '') || o.entrada)) return;
    ja[o.id] = true;
    const k = dig(o.uc), pc = planoCadastro_(o);
    clientes.push({ k: k, n: o.nome, uc: o.uc, ucA: o.ucAntiga || '', inv: o.usina || '', vend: o.vendedor || '', resp: o.responsavel || '', tel: o.telefone || '',
      cid: o.cidade || '', stCli: o.status || '', anexo: o.entrada || '', anexoG: '', anexoManual: !!o.entrada, anexoTxt: '', nota: '', notaPor: '', notaEm: '',
      rge: null, fora: true, semCad: false, soPortal: true, cadId: o.id,
      plano: pc ? { pct: pc.pct, sobre: pc.sobre || 'injetado', vlKwh: pc.vlKwh, parcela: pc.parcela || '', gerExt: pc.gerExt || '', mes: '', origem: 'cadastro', manual: { pct: pc.pct != null, sobre: !!pc.sobre, vlKwh: pc.vlKwh != null } } : null });
    if (ult) cobs.push(semFat(k));
  });
  return clientes;
}

/** Ficha das Cobranças → cadastro do portal: grava a entrada no rateio e o plano (cria o cliente no cadastro se ainda não existir). */
function cobParaCadastro_(o, ent, plano, usuario) {
  const sh = abaCadastro_(), base = { sh: sh, linhas: cadastroLinhas_(sh) }, t = x => String(x == null ? '' : x).trim();
  const i = cadastroAcha_(base.linhas, [o['UC (chave)'], o['UC'], o['UC antiga']]), campos = { entrada: ent || '' };
  const mem = ligMem_(usuario, 'ficha das Cobranças'); mem.semManual = mem.semGerar = mem.contaCadastro = true;   // a ficha já escreveu as colunas dela e recalcula no fim
  if (i < 0) {
    mem.soCompleta = true;
    const us = usinaPorNome_()(o['Investidor']);
    Object.assign(campos, { nome: t(o['Cliente']), telefone: t(o['Telefone']), cidade: t(o['Cidade']), uc: t(o['UC']) || t(o['UC (chave)']), distribuidora: 'RGE',
      vendedor: t(o['Vendedor']), ucAntiga: t(o['UC antiga']), ug: us ? us.ug : '', usina: us ? us.nome : t(o['Investidor']), status: t(o['Status na CLIENTES']),
      responsavel: t(o['Responsável']), origem: 'Cobranças (ficha do cliente)' });
  }
  if (plano) {
    campos.descPct = plano.pct === '' ? '' : Math.round(plano.pct * 100 * 100) / 100;
    campos.descSobre = plano.sobre || ''; campos.vlKwh = plano.vlKwh === '' ? '' : plano.vlKwh;
    if (plano.parcela !== undefined) campos.parcela = plano.parcela;   // 'cliente' ou vazio (a OZZ paga)
    if (plano.gerExt !== undefined) campos.gerExt = plano.gerExt;   // 'sim' ou vazio
  }
  cadastroMudar_(base, i, campos, mem);
  return ligAvisos_(mem, usuario);
}

/** Faturas da RGE lidas pelo Leitor (aba Faturas Lidas), no formato das Cobranças: uma por UC e mês de referência. */
/* Próxima leitura da fatura (AAAA-MM-DD): a da própria conta; nas faturas lidas antes da versão 51, estimada
   pela leitura atual + os dias do ciclo (est = true). É o prazo para sair a conta do mês seguinte. */
function proxLeitura_(o, tz) {
  const d = x => {
    if (x instanceof Date && !isNaN(x)) return Utilities.formatDate(x, tz, 'yyyy-MM-dd');
    const m = String(x == null ? '' : x).match(/(\d{2})\/(\d{2})\/(\d{4})/); return m ? m[3] + '-' + m[2] + '-' + m[1] : '';
  };
  const p = d(o['Próxima Leitura']);
  if (p) return { d: p, est: false };
  const la = d(o['Leitura Atual']), dias = Number(o['Dias']) || 30;
  if (!la) return null;
  const t = new Date(la + 'T12:00:00Z'); t.setUTCDate(t.getUTCDate() + (dias >= 25 && dias <= 35 ? dias : 30));
  return { d: t.toISOString().slice(0, 10), est: true };
}
function fatLidasCob_() {
  const ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone();
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : '';
  const t = x => x instanceof Date ? Utilities.formatDate(x, tz, 'dd/MM/yyyy') : String(x == null ? '' : x).trim();
  let tipos = {}; try { tipos = tiposUc_(); } catch (e) {}
  return lerAbaCob_(ss.getSheetByName('Faturas Lidas')).map(o => {
    const uc = String(o['UC'] == null ? '' : o['UC']).replace(/\.0+$/, '').replace(/\D/g, ''), m = String(o['Mês Ref (AAAAMM)'] || '').replace(/\D/g, '');
    if (uc.length < 7 || m.length !== 6) return null;
    const n = x => typeof x === 'number' && isFinite(x) ? x : null, vc = o['Vencimento'];
    return { uc: uc, ucTxt: t(o['UC']), ref: m.slice(0, 4) + '-' + m.slice(4), venc: vc instanceof Date ? Utilities.formatDate(vc, tz, 'yyyy-MM-dd') : String(vc || '').trim().replace(/^(\d{2})\/(\d{2})\/(\d{4}).*/, '$3-$2-$1'),
      prox: proxLeitura_(o, tz), tit: tipos[uc] ? undefined : t(o['Titular']),   // de ninguém: o nome é o da conta
      tipo: /usina/i.test(t(o['Tipo da UC'])) ? 'usina' : ((tipos[uc] || [])[0] || ''), pdf: /\/d\//.test(t(o['PDF (Drive)'])), valor: n(o['Valor Total (R$)']), cons: n(o['Consumo kWh']), inj: n(o['Energia Injetada kWh']), saldo: n(o['Saldo kWh']), lido: iso(o['Lido em']), por: t(o['Lido por']),
      // linhas da conta (faturas lidas a partir da versão 34): o cálculo da cobrança usa
      itens: n(o['TUSD R$']) != null && n(o['TE R$']) != null ? { tusdTarifa: n(o['TUSD R$/kWh']), teTarifa: n(o['TE R$/kWh']), tusd: n(o['TUSD R$']), te: n(o['TE R$']),
        bandeira: n(o['Bandeira R$']) || 0, cip: n(o['Iluminação pública R$']) || 0, injKwh: n(o['Injetada (TE) kWh']) != null ? n(o['Injetada (TE) kWh']) : n(o['Energia Injetada kWh']),
        injOuc: n(o['Injetada de outra UC kWh']), injOucValor: n(o['Injetada de outra UC R$']), ozzInf: n(o['kWh da OZZ (informado)']), ozzPor: t(o['kWh da OZZ informado por']),
        outros: t(o['Outros débitos e créditos']).split(' | ').map(x => { const m = x.match(/^(.*) = (-?[\d.]+)$/); return m ? { desc: m[1], valor: Number(m[2]) } : null; }).filter(Boolean) } : null };
  }).filter(Boolean);
}

/** Geração própria externa (versão 72): a energia do cliente que vem de outra UC dele chega como "oUC", igual à da OZZ.
    Com os kWh da OZZ informados na fatura, o resto da energia "oUC" é do cliente: o crédito dele entra na fatura sem desconto
    (proporcional ao valor das linhas "oUC") e o kWh sai do injetado da OZZ. Devolve { it } pronto para o cálculo ou { falta }. */
function cobItensExt_(it, plano) {
  if (!it || !plano || plano.gerExt !== 'sim') return { it: it };
  if (it.ozzInf == null) return { falta: 'cliente com geração própria externa: informe os kWh da OZZ desta fatura (Cobranças → ficha do cliente)' };
  if (!(it.injOuc > 0) || it.injOucValor == null) return { falta: 'cliente com geração própria externa: leia a fatura de novo no Leitor (faltam as linhas de outra UC)' };
  const cli = Math.max(0, it.injOuc - it.ozzInf);
  if (!cli) return { it: it };
  const outros = (it.outros || []).concat([{ desc: 'Energia injetada própria (geração externa) ' + Math.round(cli) + ' kWh', valor: -Math.round(it.injOucValor * cli / it.injOuc * 100) / 100 }]);
  return { it: Object.assign({}, it, { outros: outros }) };
}

/** Cliente com geração própria externa: grava os kWh da OZZ de uma fatura (aba Faturas Lidas) e recalcula as cobranças do portal.
    d = { uc, ref: 'AAAA-MM', kwh } (kwh vazio apaga). */
function fatOzzInformar(d, usuario) {
  const uc = String(d && d.uc || '').replace(/\D/g, ''), ref = String(d && d.ref || '').replace(/\D/g, ''), t = String(d && d.kwh == null ? '' : d.kwh).trim();
  if (uc.length < 7 || ref.length !== 6) return { ok: false, erro: 'fatura inválida' };
  const kwh = t === '' ? '' : Number(t.replace(/\./g, '').replace(',', '.'));
  if (kwh !== '' && !(kwh >= 0 && kwh < 10000000)) return { ok: false, erro: 'kWh inválido' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'a planilha está gravando agora; tente de novo em 1 minuto' };
  try {
    const sh = SpreadsheetApp.getActive().getSheetByName('Faturas Lidas');
    if (!sh || sh.getLastRow() < 2) return { ok: false, erro: 'fatura não encontrada' };
    completaCabecalho_(sh, COLS_FATURAS);
    const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim());
    const iU = cab.indexOf('UC'), iM = cab.indexOf('Mês Ref (AAAAMM)'), iO = cab.indexOf('kWh da OZZ (informado)'), iP = cab.indexOf('kWh da OZZ informado por'), iT = cab.indexOf('Injetada de outra UC kWh');
    const v = sh.getRange(2, 1, sh.getLastRow() - 1, cab.length).getValues();
    const k = v.findIndex(r => String(r[iU]).replace(/\.0+$/, '').replace(/\D/g, '') === uc && String(r[iM]).replace(/\D/g, '') === ref);
    if (k < 0) return { ok: false, erro: 'fatura não encontrada na aba Faturas Lidas' };
    const tot = typeof v[k][iT] === 'number' ? v[k][iT] : null;
    if (kwh !== '' && tot != null && kwh > tot + 0.5) return { ok: false, erro: 'a fatura tem só ' + Math.round(tot) + ' kWh vindos de outra UC' };
    const quem = (usuario.nome || usuario.email || '') + ' · ' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
    sh.getRange(k + 2, iO + 1).setValue(kwh);
    sh.getRange(k + 2, iP + 1).setValue(kwh === '' ? '' : quem);
    try { cobPortalGerar_(); } catch (e) { console.error('Cobranças do portal: ' + e.message); }
    return { ok: true, kwh: kwh, por: kwh === '' ? '' : quem };
  } finally { lock.releaseLock(); }
}

/** O cálculo da cobrança (o mesmo da tela e da aba ASSINATURA). it = itens da fatura; plano = { pct (fração), sobre, vlKwh }. */
function cobCalc_(it, plano, contaRge) {
  const r2 = v => Math.round(v * 100) / 100;
  const tt = it.tusd + it.te, rep = (it.outros || []).filter(o => !COB_NAO_REPASSA_.test(o.desc) || (plano.parcela === 'cliente' && COB_PARCELA_.test(o.desc))).reduce((a, o) => a + o.valor, 0);
  const sem = tt + (it.bandeira || 0) + (it.cip || 0) + rep;
  // energia da placa do próprio cliente (linha "Energia injetada própria (placa do cliente) N kWh" dos outros): o crédito já está no rep; o kWh sai do injetado da OZZ
  const prop = (it.outros || []).reduce((a, o) => { const m = String(o.desc || '').match(/^Energia injetada própria \((?:placa do cliente|geração externa)\) (\d+) kWh$/); return a + (m ? Number(m[1]) : 0); }, 0);
  const inj = Math.max(0, (it.injKwh || 0) - prop);
  /* 2 tipos de desconto: injetado (padrão) = % × (kWh injetado da OZZ × (tarifa TUSD + TE) + bandeira);
     total = % × (TUSD + TE + bandeira), sem custeio e multa */
  const base = plano.sobre !== 'total' ? inj * ((it.tusdTarifa || 0) + (it.teTarifa || 0)) + (it.bandeira || 0)
    : tt + (it.bandeira || 0);
  const desconto = plano.pct * base, cobranca = sem - desconto, investidor = plano.vlKwh != null ? inj * plano.vlKwh : null;
  return { sem: r2(sem), desconto: r2(desconto), cobranca: r2(cobranca), investidor: investidor == null ? null : r2(investidor),
    lucro: contaRge != null ? r2(cobranca - contaRge - (investidor || 0)) : null };
}

const nMesG_ = m => Number(String(m).slice(0, 4)) * 12 + Number(String(m).slice(5, 7)) - 1;
const mesMais1_ = m => { let y = Number(m.slice(0, 4)), n = Number(m.slice(5, 7)) + 1; if (n > 12) { n = 1; y++; } return y + '-' + String(n).padStart(2, '0'); };

/** Config!B11: SIM = o portal também cria a cobrança calculada pela fatura da RGE lida (como era até 12/2026);
    NÃO (padrão) = a cobrança é só a da planilha de controle ou a do GDASH; o cálculo fica só como informação na ficha. */
function cobCalcPortalLigado_() {
  const cfg = SpreadsheetApp.getActive().getSheetByName(ABA_CONFIG);
  if (!cfg) return false;
  if (!String(cfg.getRange('A11').getValue())) {
    cfg.getRange('A11').setValue('Cobrança calculada pelo portal').setFontWeight('bold');
    cfg.getRange('B11').setValue('NÃO');
    cfg.getRange('C11').setValue('← NÃO: a cobrança é a da planilha de controle ou a do GDASH (o cálculo pela fatura fica só na ficha). SIM: o portal também cria a cobrança calculada pela fatura da RGE lida');
  }
  return /^S/i.test(String(cfg.getRange('B11').getValue()).trim());
}

/** Dias antes do vencimento da RGE para vencer a cobrança (Config!B8; padrão 2). */
function cobDiasAntes_() {
  const cfg = SpreadsheetApp.getActive().getSheetByName(ABA_CONFIG);
  if (!cfg) return 2;
  if (!String(cfg.getRange('A8').getValue())) {
    cfg.getRange('A8').setValue('Cobrança: dias antes do venc. da RGE').setFontWeight('bold');
    cfg.getRange('B8').setValue(2);
    cfg.getRange('C8').setValue('← a cobrança criada pelo portal vence estes dias antes do vencimento da conta da RGE');
  }
  const v = Number(cfg.getRange('B8').getValue());
  return isFinite(v) && v >= 0 && v <= 60 ? Math.round(v) : 2;
}

/** Gera (ou recalcula) a aba Cobranças Portal a partir das faturas lidas. Chamar com o lock da planilha já pego.
    Não muda os valores de uma cobrança já emitida no portal (só avisa se o novo cálculo for diferente) e nunca apaga o ajuste à mão. */
/** Em que aba (mês) da planilha de controle cai uma cobrança do GDASH, como número de mês (ano*12 + mês-1). dl = o padrão do
 *  cliente (meses entre a ref. da conta da RGE e a aba; null sem padrão); off = meses entre o vencimento da cobrança e a aba.
 *  Sem o padrão: pelo vencimento, mas nunca antes da ref. nem mais de 1 mês depois dela (ref. 10 → aba 10 ou 11); e nunca
 *  mais de 1 mês longe do vencimento da própria cobrança (ex.: vence 29/11 → aba 10, 11 ou 12, nunca janeiro). */
function gdashMesN_(g, dl, off) {
  let nc = nMesG_(g.venc.slice(0, 7)) + (off || 0);
  if (/^\d{4}-\d{2}$/.test(g.ref)) nc = dl != null ? nMesG_(g.ref) + dl : Math.min(Math.max(nc, nMesG_(g.ref)), nMesG_(g.ref) + 1);
  const vN = nMesG_(g.venc.slice(0, 7));
  return Math.min(Math.max(nc, vN - 1), vN + 1);
}
/** O vencimento puxou a cobrança do GDASH para longe do mês que a referência da RGE dá (cobrança antiga reemitida com
 *  vencimento novo: ex. ref. 05 com vencimento em 29/10 cai em setembro). O mês calculado não é confiável. */
function gdashMesForcado_(g, dl, off) {
  if (!/^\d{4}-\d{2}$/.test(g.ref) || !/^\d{4}-\d{2}/.test(g.venc || '')) return false;
  const nR = nMesG_(g.ref), solto = dl != null ? nR + dl : Math.min(Math.max(nMesG_(g.venc.slice(0, 7)) + (off || 0), nR), nR + 1);
  return solto !== gdashMesN_(g, dl, off);
}
function cobPortalGerar_() {
  const ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone();
  const dig = v => String(v == null ? '' : v).replace(/\.0+$/, '').replace(/\D/g, '');
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : String(x == null ? '' : x).trim();
  const data = s => /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)), 12) : '';
  const num = x => typeof x === 'number' && isFinite(x) ? x : null;
  // clientes: aba Cobranças Clientes (planilha de controle + ASSINATURA) e o cadastro do portal (vale mais)
  const cli = {}, liga = (u, o) => { const d = dig(u); if (d.length >= 7 && !cli[d]) cli[d] = o; };
  let cad = {}, cadL = []; try { cadL = cadLidas_(); cad = cadastroPorUc_(cadL); } catch (e) {}
  const linhasCli = lerAbaCob_(ss.getSheetByName(ABA_COB_CLI)), donos = donosCob_(cadL, linhasCli.map(o => [o['UC (chave)'], o['UC'], o['UC antiga']])), MANUAL = { 'Desconto % (ajuste manual)': '', 'Desconto sobre (ajuste manual)': '', 'R$/kWh investidor (ajuste manual)': '' };
  const doMes = (c, comp) => c.velho && comp < donos[c.k].desde ? c.velho : c;   // a UC trocou de dono: antes disso, o cliente antigo
  const doCad = (o, base) => {
    const pc = planoCadastro_(o), p = base.plano ? Object.assign({}, base.plano) : { pct: null, sobre: 'injetado', vlKwh: null };
    if (pc) { if (pc.pct != null) p.pct = pc.pct; if (pc.sobre) p.sobre = pc.sobre; if (pc.vlKwh != null) p.vlKwh = pc.vlKwh; if (pc.parcela) p.parcela = pc.parcela; if (pc.gerExt) p.gerExt = pc.gerExt; base.planoDe = 'cadastro'; }
    base.plano = p.pct == null && p.vlKwh == null ? null : p;
    if (o.nome && !base.n) base.n = o.nome;
    if (o.entrada) base.entrada = o.entrada;
    return base;
  };
  linhasCli.forEach(o => {
    const k = dig(o['UC (chave)']); if (!k) return;
    let b = { k: k, n: String(o['Cliente'] || ''), plano: planoDe_(o), planoDe: 'ASSINATURA' };
    const dn = donos[k];
    if (dn) {
      const velha = !!donoAntigo_(dn, b.n, ''), vo = doCad(dn.antigos[0], { k: k, n: dn.antigos[0].nome, plano: planoDe_(Object.assign({}, o, MANUAL)), planoDe: 'ASSINATURA' });
      b.plano = planoDoNovo_(b.plano, dn, velha); if (velha) b.n = dn.atual.nome; b.velho = vo;
    }
    if (b.plano && (b.plano.manual || {}).pct) b.planoDe = 'ajuste nas Cobranças';
    const cd = cad[k] || cad[dig(o['UC'])] || cad[dig(o['UC antiga'])];
    if (cd) b = doCad(cd, b);
    [k, o['UC'], o['UC antiga']].forEach(u => liga(u, b));
  });
  Object.keys(cad).forEach(u => {   // só no cadastro do portal
    if (cli[u]) return;
    const o = cad[u], b = doCad(o, { k: dig(o.uc) || u, n: o.nome, plano: null, planoDe: '' });
    if (donos[b.k]) { const vo = donos[b.k].antigos[0]; b.velho = doCad(vo, { k: b.k, n: vo.nome, plano: null, planoDe: '' }); }
    [o.uc, o.ucAntiga].forEach(x => liga(x, b));
  });
  const sh = abaCob_(ABA_COB_PORTAL, COLS_COB_PORTAL), antes = {};
  lerAbaCob_(sh).forEach(o => { const ch = String(o['Chave'] || '').trim(); if (ch) antes[ch] = o; });
  const and = lerAndamento_(), dias = cobDiasAntes_(), agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  const res = { criadas: 0, recalculadas: 0, faltaPlano: 0, conferir: 0 }, linhas = {};
  // em que mês cobrar: cada cliente tem o seu padrão na planilha de controle (a fatura de ref. 10 vai para a aba de outubro
  // ou de novembro) e quase nunca muda. Vale o da última cobrança dele com ref.; cliente novo: o mês do vencimento da RGE.
  const nMes = m => Number(m.slice(0, 4)) * 12 + Number(m.slice(5, 7)) - 1, deN = n => Math.floor(n / 12) + '-' + String(n % 12 + 1).padStart(2, '0');
  const desloc = {}, ultC = {}, temCob = {}, offV = {}, ultV = {}, valPlan = {};
  lerAbaCob_(ss.getSheetByName(ABA_COB)).forEach(o => {
    const k = dig(o['UC (chave)']), c = mesTxt_(o['Mês']), r = mesTxt_(o['Mês ref. RGE']);
    // para a cobrança do GDASH: o mês que a planilha já tem e quantos meses a aba fica depois do vencimento da cobrança
    if (k && /^\d{4}-\d{2}$/.test(c) && typeof o['Fatura (R$)'] === 'number' && o['Fatura (R$)'] > 0) {
      temCob[k + '|' + c] = true; (valPlan[k] = valPlan[k] || []).push({ c: c, v: o['Fatura (R$)'] });
      const vc = iso(o['Cobrança']);
      if (/^\d{4}-\d{2}-\d{2}$/.test(vc) && !(ultV[k] && ultV[k] > c)) { const d = nMesG_(c) - nMesG_(vc.slice(0, 7)); if (d >= -1 && d <= 1) { ultV[k] = c; offV[k] = d; } }
    }
    if (!k || !/^\d{4}-\d{2}$/.test(c) || !/^\d{4}-\d{2}$/.test(r) || !(typeof o['Fatura (R$)'] === 'number' && o['Fatura (R$)'] > 0)) return;
    if (ultC[k] && ultC[k] > c) return;
    ultC[k] = c; desloc[k] = nMes(c) - nMes(r);
  });
  // 12/2026: a cobrança vale a da planilha de controle ou a do GDASH; a calculada pela fatura lida só entra com Config!B11 = SIM
  // (as já emitidas, enviadas, pagas ou ajustadas continuam: veja "cobrança que perdeu a fatura" lá embaixo)
  const calcPortal = cobCalcPortalLigado_();
  fatLidasCob_().forEach(f => {
    if (!calcPortal) return;
    if (f.tipo === 'usina') return;
    let c = cli[f.uc]; if (!c) return;
    const dl = desloc[c.k] != null && desloc[c.k] >= 0 && desloc[c.k] <= 2 ? desloc[c.k] : null;
    let comp = dl != null ? deN(nMes(f.ref) + dl) : /^\d{4}-\d{2}/.test(f.venc) ? f.venc.slice(0, 7) : mesMais1_(f.ref);
    // nunca mais de 1 mês longe do vencimento da conta da RGE (um padrão errado jogava a cobrança para 2 meses depois)
    if (/^\d{4}-\d{2}/.test(f.venc)) { const vN = nMes(f.venc.slice(0, 7)); comp = deN(Math.min(Math.max(nMes(comp), vN - 1), vN + 1)); }
    c = doMes(c, comp);
    const ch = c.k + '|' + comp, a = antes[ch] || {}, an = and[ch];
    const avisos = [];
    let sit = 'Calculada', calc = null;
    if (!c.plano || c.plano.pct == null) { sit = 'Falta o plano'; res.faltaPlano++; }
    else if (!f.itens) { sit = 'Conferir'; avisos.push(f.por === GDASH_LIDO_POR ? 'a fatura veio do GDASH, sem o PDF e sem as linhas da conta (TUSD, TE, bandeira): leia o PDF no Leitor para calcular'
      : 'a fatura foi lida antes da versão 34, sem as linhas da conta: leia o PDF de novo no Leitor'); }
    else { const ex = cobItensExt_(f.itens, c.plano); if (ex.falta) { sit = 'Conferir'; avisos.push(ex.falta); } else calc = cobCalc_(ex.it, c.plano, f.valor); }
    if (f.itens && !(f.itens.injKwh > 0)) { if (sit === 'Calculada') sit = 'Conferir'; avisos.push('a fatura não tem energia injetada (o cliente já recebe os créditos?)'); }
    let venc = '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(f.venc)) { const d = data(f.venc); d.setDate(d.getDate() - dias); venc = Utilities.formatDate(d, tz, 'yyyy-MM-dd'); }
    else avisos.push('sem o vencimento da conta da RGE');
    let L = [ch, c.k, comp, f.ref, c.n, f.ucTxt || f.uc, data(f.venc), f.valor == null ? '' : f.valor,
      calc ? calc.sem : '', c.plano && c.plano.pct != null ? c.plano.pct : '', c.plano ? c.plano.sobre || 'injetado' : '', calc ? calc.desconto : '', calc ? calc.cobranca : '',
      f.itens && f.itens.injKwh != null ? f.itens.injKwh : '', c.plano && c.plano.vlKwh != null ? c.plano.vlKwh : '', calc && calc.investidor != null ? calc.investidor : '',
      calc && calc.lucro != null ? calc.lucro : '', data(venc), a['Valor ajustado (R$)'] === undefined ? '' : a['Valor ajustado (R$)'], a['Motivo do ajuste'] || '',
      a['Ajustado por'] || '', '', '', c.plano ? c.planoDe : '', agora, ''];
    const ajustada = num(a['Valor ajustado (R$)']) != null;
    if (ajustada && sit === 'Calculada') sit = 'Ajustada';
    if (an && (an.emitida || an.enviada || an.paga) && antes[ch]) {
      // já emitida: fica como estava; só avisa se a fatura nova deu outro valor
      const velho = num(a['Cobrança calculada (R$)']);
      L = COLS_COB_PORTAL.map(n => a[n] === undefined ? '' : a[n]);
      L[COLS_COB_PORTAL.indexOf('Calculada em')] = a['Calculada em'] || agora;
      if (calc && velho != null && Math.abs(calc.cobranca - velho) > 0.009) avisos.push('a fatura foi relida e o cálculo novo deu ' + calc.cobranca.toFixed(2).replace('.', ',') + ' (a cobrança já foi emitida: não mudei)');
      sit = 'Emitida';
    } else if (antes[ch]) res.recalculadas++; else res.criadas++;
    if (sit === 'Conferir') res.conferir++;
    L[COLS_COB_PORTAL.indexOf('Situação')] = sit;
    L[COLS_COB_PORTAL.indexOf('Aviso')] = avisos.join(' · ');
    linhas[ch] = L;
  });
  // versão 88: o mês que ainda não tem cobrança (a aba do mês da planilha de controle chega atrasada e a fatura pode não ter
  // sido lida) usa a cobrança que o GDASH já mandou ao cliente. Só do mês passado em diante e depois do último mês da planilha.
  // Quando a planilha ou a fatura daquele mês chegar, vale ela (a do GDASH só fica se já foi paga, emitida ou ajustada).
  const hojeN = nMesG_(Utilities.formatDate(new Date(), tz, 'yyyy-MM')), gd = {};
  let gdl = []; try { gdl = gdashLer_(); } catch (e) {}
  const pagosGd = {}, forcGd = {}, TIPOS = gdl.length ? tiposUc_() : {};   // lida uma vez só
  gdl.forEach(g => {
    if (!(g.v > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(g.venc) || /cancel|refund|estorn|delet|expir|fail/i.test(g.st)) return;
    let c = g.ucs.map(u => cli[u]).filter(Boolean)[0]; if (!c) return;
    if (g.ucs.some(u => { const t = TIPOS[u]; return !!(t && t[0] === 'usina'); })) return;
    // o mês da cobrança sai da referência da conta da RGE com o padrão do cliente na planilha (ref. 10 → aba 10 ou 11);
    // sem a referência ou sem o padrão, pelo vencimento da cobrança
    const dl = desloc[c.k] != null && desloc[c.k] >= 0 && desloc[c.k] <= 2 ? desloc[c.k] : null;
    const nc = gdashMesN_(g, dl, offV[c.k]);
    const comp = deN(nc), ch = c.k + '|' + comp; c = doMes(c, comp);
    // paga à mão no GDASH (só demonstrativo, sem boleto do Asaas): o Asaas nunca vai avisar, então o pagamento vem do GDASH.
    // Cobrança antiga reemitida (o vencimento a puxou para longe da referência) não marca: o mês dela aqui não é confiável.
    if (nMes(comp) >= hojeN - 12) {
      if (gdashMesForcado_(g, dl, offV[c.k])) (forcGd[ch] = forcGd[ch] || []).push(g);
      else (pagosGd[ch] = pagosGd[ch] || { k: c.k, c: comp, nome: c.n, l: [] }).l.push(g);
    }
    if (nMes(comp) < hojeN - 1 || temCob[ch] || (ultC[c.k] && comp <= ultC[c.k]) || linhas[ch]) return;
    // a mesma cobrança já está na planilha de controle num mês vizinho (mesmo valor): não cria outra (o padrão antigo do
    // cliente jogava a cobrança da ref. 09 para novembro, e ela já estava na aba de outubro)
    if ((valPlan[c.k] || []).some(p => Math.abs(p.v - g.v) <= 0.05 && Math.abs(nMes(p.c) - nc) <= 2)) return;
    (gd[ch] = gd[ch] || { c: c, comp: comp, l: [] }).l.push(g);
  });
  // grava "Paga" (Paga por = GDASH) nas que ainda não estão pagas; a cobrança já paga não muda
  // (todas as cobranças do GDASH daquele mês pagas e nenhuma com boleto do Asaas)
  const pagarGd = Object.keys(pagosGd).map(ch => pagosGd[ch]).filter(x => !(and[x.k + '|' + x.c] || {}).paga &&
    x.l.every(g => !g.pay && /^\d{4}-\d{2}-\d{2}$/.test(g.pago))).map(x => Object.assign(x, { pago: x.l.map(g => g.pago).sort().pop() }));
  if (pagarGd.length) {
    try { asaasMarcarPagas_(pagarGd, 'GDASH (paga à mão, sem boleto)'); pagarGd.forEach(x => { and[x.k + '|' + x.c] = Object.assign({}, and[x.k + '|' + x.c], { paga: x.pago }); }); res.pagasGdash = pagarGd.length; }
    catch (e) { console.error('Cobranças pagas no GDASH: ' + e.message); }
  }
  // marca errada de antes desta regra: a cobrança ficou "paga" pelo GDASH só pela baixa à mão de uma cobrança reemitida (de
  // outra referência; ex. ref. 05 com vencimento 29/10 caiu em setembro). Tira a marca (volta a ficar em aberto; se o cliente
  // pagou pelo Asaas, a próxima consulta liga o pagamento) quando: a data da marca é a da baixa da reemitida, nenhuma cobrança
  // do GDASH deste mês foi baixada à mão nesse dia e as deste mês não bastam para marcar paga. Só a marca do GDASH; a de uma
  // pessoa ou do Asaas nunca muda.
  const desmarcar = [];
  Object.keys(forcGd).forEach(ch => {
    const an = and[ch]; if (!an || !an.paga || !/^GDASH \(paga à mão/.test(an.pagaPor || '')) return;
    const doMes = (pagosGd[ch] || { l: [] }).l;
    if (doMes.length && doMes.every(g => !g.pay && /^\d{4}-\d{2}-\d{2}$/.test(g.pago))) return;   // as do mês sustentam a marca
    if (doMes.some(g => !g.pay && g.pago === an.paga)) return;
    const f = forcGd[ch].filter(g => !g.pay && g.pago === an.paga); if (!f.length) return;
    // valor igual ao da cobrança deste mês: pode ser ela mesma com a referência errada no GDASH; não mexe
    const kM = ch.split('|')[0], cM = ch.split('|')[1];
    const valsMes = doMes.map(g => g.v).concat((valPlan[kM] || []).filter(p => p.c === cM).map(p => p.v));
    if (f.some(g => valsMes.some(v => Math.abs(g.v - v) <= Math.max(1, v * 0.05)))) return;
    desmarcar.push({ ch: ch, linha: an._linha, nota: 'GDASH: tirou a marca de paga (a baixa à mão em ' + an.paga.split('-').reverse().join('/') + ' foi de outra cobrança: ' +
      f.map(g => 'R$ ' + g.v.toFixed(2).replace('.', ',') + ' ref. ' + g.ref.slice(5) + '/' + g.ref.slice(0, 4)).join(', ') + ')' });
  });
  if (desmarcar.length) {
    try { const feitas = cobDesmarcarGdash_(desmarcar); res.desmarcadasGdash = feitas.length; feitas.forEach(ch => { if (and[ch]) and[ch] = Object.assign({}, and[ch], { paga: '', pagaPor: '' }); }); }
    catch (e) { console.error('Marcas erradas do GDASH: ' + e.message); }
  }
  Object.keys(gd).forEach(ch => {
    const x = gd[ch], c = x.c, a = antes[ch] || {}, an = and[ch];
    x.l.sort((p, q) => p.venc < q.venc ? -1 : 1);
    const soma = Math.round(x.l.reduce((t, g) => t + g.v, 0) * 100) / 100, venc = x.l[0].venc;
    if (an && (an.emitida || an.enviada || an.paga) && antes[ch]) { linhas[ch] = COLS_COB_PORTAL.map(n => a[n] === undefined ? '' : a[n]); return; }
    const ajustada = num(a['Valor ajustado (R$)']) != null;
    linhas[ch] = [ch, c.k, x.comp, x.l[0].ref, c.n, x.l[0].ucs[0] || c.k, '', '', '', '', '', '', soma, '', '', '', '', data(venc),
      ajustada ? a['Valor ajustado (R$)'] : '', a['Motivo do ajuste'] || '', a['Ajustado por'] || '', ajustada ? 'Ajustada' : 'GDASH',
      'cobrança do GDASH: a planilha de controle e a fatura deste mês ainda não chegaram' + (x.l.length > 1 ? ' · ' + x.l.length + ' cobranças no GDASH' : ''),
      'GDASH', agora, x.l.map(g => g.v.toFixed(2)).join(' + ')];
    res.gdash = (res.gdash || 0) + 1;
  });
  // cobrança que perdeu a fatura (linha apagada da Faturas Lidas) mas já foi emitida ou ajustada: continua
  Object.keys(antes).forEach(ch => {
    if (linhas[ch]) return;
    const a = antes[ch], an = and[ch];
    if ((an && (an.emitida || an.enviada || an.paga)) || num(a['Valor ajustado (R$)']) != null) linhas[ch] = COLS_COB_PORTAL.map(n => a[n] === undefined ? '' : a[n]);
  });
  const out = Object.keys(linhas).sort((x, y) => { const a = linhas[x], b = linhas[y]; return a[2] < b[2] ? -1 : a[2] > b[2] ? 1 : String(a[4]).localeCompare(String(b[4])); }).map(ch => linhas[ch]);
  out.forEach(L => [6, 17].forEach(i => { if (typeof L[i] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(L[i])) L[i] = data(L[i]); }));
  escreveAbaCob_(sh, COLS_COB_PORTAL, out, [7, 18], { 8: '#,##0.00', 9: '#,##0.00', 10: '0.00%', 12: '#,##0.00', 13: '#,##0.00', 16: '#,##0.00', 17: '#,##0.00', 19: '#,##0.00' }, [1, 2, 3, 4, 6, 26]);
  res.total = out.length;
  return res;
}

/** Recalcula depois da cópia da planilha de controle (o plano e a ligação UC → cliente podem ter mudado). */
function cobPortalComLock_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return;
  try { cobPortalGerar_(); } catch (e) { Logger.log('Cobranças do portal: ' + e.message); } finally { lock.releaseLock(); }
}

/** Botão "Recalcular" das Cobranças (e 1ª vez, para as faturas já lidas). */
function cobPortalGerar(usuario) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, erro: 'a planilha está gravando agora; tente de novo em 1 minuto' };
  try { const r = cobPortalGerar_(); console.log('Cobranças do portal recalculadas por ' + (usuario.email || '?') + ': ' + JSON.stringify(r)); return Object.assign({ ok: true }, r); }
  finally { lock.releaseLock(); }
}

/** Ajuste à mão do valor de uma cobrança do portal (valor vazio = volta a valer o calculado). Pede o motivo. */
function cobPortalAjustar(d, usuario) {
  const ch = String(d && d.chave || '').trim(), motivo = String(d && d.motivo || '').trim().slice(0, 300);
  const valor = d && d.valor !== '' && d.valor != null ? Number(d.valor) : null;
  if (!ch) return { ok: false, erro: 'cobrança não informada' };
  if (valor != null && !(valor >= 0)) return { ok: false, erro: 'valor inválido' };
  if (valor != null && !motivo) return { ok: false, erro: 'diga o motivo do ajuste' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'a planilha está gravando agora; tente de novo em 1 minuto' };
  try {
    const sh = abaCob_(ABA_COB_PORTAL, COLS_COB_PORTAL), o = lerAbaCob_(sh).find(x => String(x['Chave']).trim() === ch);
    if (!o) return { ok: false, erro: 'não achei esta cobrança na aba ' + ABA_COB_PORTAL + ': clique em Recalcular' };
    const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), col = n => cab.indexOf(n) + 1;
    const quem = (usuario.nome || usuario.email || '') + ' em ' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
    sh.getRange(o._linha, col('Valor ajustado (R$)')).setValue(valor == null ? '' : Math.round(valor * 100) / 100).setNumberFormat('#,##0.00');
    sh.getRange(o._linha, col('Motivo do ajuste')).setValue(valor == null ? '' : limpa(motivo));
    sh.getRange(o._linha, col('Ajustado por')).setValue(valor == null ? '' : quem);
    if (!/^(Emitida|Falta o plano|Conferir)$/.test(String(o['Situação']))) sh.getRange(o._linha, col('Situação')).setValue(valor == null ? 'Calculada' : 'Ajustada');
    return { ok: true, chave: ch, valor: valor, motivo: valor == null ? '' : motivo, por: valor == null ? '' : quem };
  } finally { lock.releaseLock(); }
}

/** As cobranças do portal, no formato da tela. */
function cobPortalLer_() {
  const tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : '';
  const n = x => typeof x === 'number' && isFinite(x) ? x : null, t = x => String(x == null ? '' : x).trim();
  return lerAbaCob_(SpreadsheetApp.getActive().getSheetByName(ABA_COB_PORTAL)).filter(o => t(o['Chave'])).map(o => ({
    ch: t(o['Chave']), k: t(o['UC (chave)']).replace(/\D/g, ''), c: mesTxt_(o['Mês']), ref: mesTxt_(o['Mês ref. RGE']), n: t(o['Cliente']), uc: t(o['UC da fatura']),
    vr: iso(o['Vencimento RGE']), conta: n(o['Conta RGE (R$)']), sem: n(o['Sem a OZZ (R$)']), pct: n(o['Desconto %']), sobre: t(o['Desconto sobre']),
    desc: n(o['Desconto (R$)']), calc: n(o['Cobrança calculada (R$)']), inj: n(o['Injetada (kWh)']), vlKwh: n(o['R$/kWh investidor']), inv: n(o['Investidor (R$)']),
    lucro: n(o['Lucro (R$)']), venc: iso(o['Vencimento da cobrança']), aj: n(o['Valor ajustado (R$)']), motivo: t(o['Motivo do ajuste']), ajPor: t(o['Ajustado por']),
    sit: t(o['Situação']), aviso: t(o['Aviso']), planoDe: t(o['Plano de']), em: t(o['Calculada em']),
    gdv: t(o['Valores GDASH (R$)']).split('+').map(x => Number(x.trim())).filter(x => x > 0) }));
}

/** Lê as duas abas daqui e devolve no formato que a tela usa. null = ainda não foram preenchidas. */
function cobDados_(semGdash) {
  const ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone();
  const shC = ss.getSheetByName(ABA_COB_CLI), shL = ss.getSheetByName(ABA_COB);
  if (!shL || shL.getLastRow() < 2) return null;
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : '';
  const t = x => x instanceof Date ? Utilities.formatDate(x, tz, 'dd/MM/yyyy') : String(x == null ? '' : x).trim();
  const clientes = lerAbaCob_(shC).filter(o => o['UC (chave)']).map(o => {
    const man = iso(o['Entrada no rateio (ajuste manual)']), anexo = iso(o['Anexo G (planilha de controle)']);
    const ref = mesTxt_(o['Última conta RGE: ref.']);
    return { k: t(o['UC (chave)']), n: t(o['Cliente']), uc: t(o['UC']), ucA: t(o['UC antiga']), inv: t(o['Investidor']), vend: t(o['Vendedor']),
      resp: t(o['Responsável']), tel: t(o['Telefone']), cid: t(o['Cidade']), stCli: t(o['Status na CLIENTES']),
      anexo: man || anexo, anexoG: anexo, anexoManual: !!man, anexoTxt: anexo ? '' : t(o['Anexo G (planilha de controle)']),
      nota: t(o['Anotação']), notaPor: t(o['Anotado por']), notaEm: t(o['Anotado em']),
      rge: ref ? { ref: ref, venc: iso(o['Última conta RGE: vencimento']), valor: typeof o['Última conta RGE: valor'] === 'number' ? o['Última conta RGE: valor'] : null, sit: t(o['Última conta RGE: situação']), link: /^https:\/\//i.test(t(o['Última conta RGE: link'])) ? t(o['Última conta RGE: link']) : '' } : null,
      fora: t(o['Fora das abas']) === 'SIM', semCad: t(o['Não está na CLIENTES']) === 'SIM', plano: planoDe_(o) };
  });
  // 4 primeiros dígitos do CPF/CNPJ do titular (o site da RGE pede ao abrir a conta): vêm da PROGRAMAÇÃO, pelo link da conta
  try {
    const d4 = {};
    ((programacaoComCache_(false) || {}).contas || []).forEach(k => { if (k.link && k.doc4) d4[k.link] = k.doc4; });
    clientes.forEach(c => { if (c.rge && c.rge.link && d4[c.rge.link]) c.rge.d4 = d4[c.rge.link]; });
  } catch (e) { /* sem os dígitos o link abre igual */ }
  const and = lerAndamento_();
  Object.keys(and).forEach(ch => { delete and[ch]._linha; });
  // UC que trocou de dono (o antigo cancelou): as cobranças do tempo dele ficam com ele (x.dn = ID dele no cadastro), com o nome e o telefone dele (antigos)
  let cadL = []; try { cadL = cadLidas_(); } catch (e) {}
  const donos = donosCob_(cadL, clientes.map(c => [c.k, c.uc, c.ucA])), donoMes = {}, antigos = {}, linhaDe = {};
  clientes.forEach(c => { const d = donoAntigo_(donos[c.k], c.n, ''); if (!d) return;   // a linha da planilha ainda é dele (o ajuste manual do plano e da entrada já é do novo)
    const p = c.plano, m = p && p.manual || {}; linhaDe[c.k + '~' + d.id] = Object.assign({}, c, { anexo: c.anexoG, anexoManual: false, plano: p && Object.assign({}, p, { pct: m.pct ? null : p.pct, vlKwh: m.vlKwh ? null : p.vlKwh, manual: {} }) }); });
  const dono = (x, k, nome, c) => {
    const dn = donos[k], ch = k + '|' + c; if (!dn) return x;
    const d = nome === null && donoMes[ch] !== undefined ? donoMes[ch] : donoAntigo_(dn, nome, c); if (nome !== null) donoMes[ch] = d;
    if (!d) return x;
    x.dn = d.id;
    if (!antigos[k + '~' + d.id]) antigos[k + '~' + d.id] = cobDoCadastro_(Object.assign({ inv: '', vend: '', resp: '', tel: '', stCli: '', anexo: '', anexoManual: false, plano: null }, linhaDe[k + '~' + d.id] || {},
      { k: k, n: d.nome, uc: d.uc, ucA: d.ucAntiga, cid: d.cidade, anexoG: '', anexoTxt: '', nota: '', notaPor: '', notaEm: '', rge: null, fora: false, semCad: false, antigo: true, agora: dn.atual.nome, agoraId: dn.atual.id }), d);
    return x;
  };
  const meses = {}, cobs = lerAbaCob_(shL).filter(o => o['UC (chave)'] && o['Mês']).map(o => {
    const fora = t(o['Aba']) === '(fora das abas)', c = mesTxt_(o['Mês']), v = typeof o['Fatura (R$)'] === 'number' ? o['Fatura (R$)'] : null, st = t(o['STATUS (planilha)']);
    if (!fora) meses[c] = t(o['Aba']);
    return dono({ k: t(o['UC (chave)']), c: c, l: Number(o['Linha']) || 0, v: v, s: fora ? 'sem_fatura' : cobStatus_(st, v), st: st, ref: mesTxt_(o['Mês ref. RGE']),
      cob: iso(o['Cobrança']), vr: iso(o['Vencimento RGE']), conf: iso(o['CONF']) || t(o['CONF']), rge: t(o['Conta RGE']), pg: t(o['PGTO']), refPg: t(o['REF PGTO']),
      obs: t(o['Observações']), fora: fora, and: and[t(o['UC (chave)']) + '|' + c] || null,
      lu: typeof o['Lucro (planilha)'] === 'number' ? o['Lucro (planilha)'] : null, iv: typeof o['Investidor R$ (planilha)'] === 'number' ? o['Investidor R$ (planilha)'] : null }, fora ? '' : t(o['UC (chave)']), t(o['Cliente']), c);
  });
  let sync = {}; try { sync = JSON.parse(PropertiesService.getScriptProperties().getProperty('COB_SYNC') || '{}'); } catch (e) {}
  const agora = new Date();
  // faturas da RGE lidas pelo Leitor (aba Faturas Lidas): uma por UC e mês de referência
  const faturas = fatLidasCob_();
  faturas.forEach(f => { const d = donoAntigo_(donos[f.uc], '', f.ref); if (d) f.dn = d.id; });   // o titular na RGE pode demorar para mudar: na conta vale o mês
  let portal = []; try { portal = cobPortalLer_(); portal.forEach(p => { p.and = and[p.k + '|' + p.c] || null; dono(p, p.k, null, p.c); }); } catch (e) { console.error('Cobranças do portal: ' + e.message); }
  const cls = cobComCadastro_(clientes, cobs, meses, and, cadL, donos);
  let gdash = null; if (!semGdash) try { gdash = cobGdashPorMes_(cls, cobs); if (gdash) gdash.l.forEach(g => dono(g, g.k, null, g.c)); } catch (e) { console.error('Planilha × GDASH: ' + e.message); }
  return { ok: true, hoje: Utilities.formatDate(agora, 'America/Sao_Paulo', 'yyyy-MM-dd'), lidoEm: sync.em || '', avisos: sync.avisos || [],
    prazoDias: PRAZO_1A_FATURA_DIAS, meses: Object.keys(meses).sort().map(c => ({ comp: c, aba: meses[c] })), clientes: cls, antigos: Object.keys(antigos).map(ch => antigos[ch]), cobrancas: cobs, faturas: faturas, portal: portal, diasAntes: cobDiasAntes_(), asaas: asaasDadosSeguro_(), gdash: gdash };
}
/** Vista "Planilha × GDASH" (12/2026): as cobranças do GDASH (aba "GDASH Cobranças") de cada cliente, cada uma no mês (aba)
 *  da planilha de controle em que ela cai, pela mesma regra que cria a cobrança do GDASH no portal. Últimos 13 meses.
 *  Sem GDASH_API_KEY: null. O site compara com o valor da planilha. */
function cobGdashPorMes_(clientes, cobs) {
  if (!gdashTem_()) return null;
  const dig = v => String(v == null ? '' : v).replace(/\.0+$/, '').replace(/\D/g, '');
  const porUc = {}; clientes.forEach(c => [c.k, c.uc, c.ucA].forEach(u => { const d = dig(u); if (d.length >= 7 && !porUc[d]) porUc[d] = c.k; }));
  // o padrão de cada cliente na planilha (igual ao cobPortalGerar_): a última cobrança com valor
  const desloc = {}, ultC = {}, offV = {}, ultV = {};
  cobs.forEach(o => {
    if (o.fora || !(o.v > 0) || !/^\d{4}-\d{2}$/.test(o.c)) return;
    const k = o.k, c = o.c;
    if (/^\d{4}-\d{2}-\d{2}$/.test(o.cob) && !(ultV[k] && ultV[k] > c)) { const d = nMesG_(c) - nMesG_(o.cob.slice(0, 7)); if (d >= -1 && d <= 1) { ultV[k] = c; offV[k] = d; } }
    if (!/^\d{4}-\d{2}$/.test(o.ref) || (ultC[k] && ultC[k] > c)) return;
    ultC[k] = c; desloc[k] = nMesG_(c) - nMesG_(o.ref);
  });
  const hN = nMesG_(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM')), deN = n => Math.floor(n / 12) + '-' + String(n % 12 + 1).padStart(2, '0');
  const l = [], semCli = {}, TIPOS = tiposUc_();
  gdashLer_().forEach(g => {
    if (!(g.v > 0) || !/^\d{4}-\d{2}-\d{2}$/.test(g.venc) || /cancel|refund|estorn|delet|expir|fail/i.test(g.st)) return;
    if (g.ucs.some(u => { const t = TIPOS[u]; return !!(t && t[0] === 'usina'); })) return;
    const k = g.ucs.map(u => porUc[u]).filter(Boolean)[0];
    if (!k) { if (nMesG_(g.venc.slice(0, 7)) >= hN - 13) semCli[g.ucs[0]] = 1; return; }
    const dl = desloc[k] != null && desloc[k] >= 0 && desloc[k] <= 2 ? desloc[k] : null;
    const nc = gdashMesN_(g, dl, offV[k]);
    if (nc < hN - 13 || nc > hN + 2) return;
    const o = { k: k, c: deN(nc), v: g.v, venc: g.venc, ref: g.ref };   // pago e bol (tem boleto do Asaas) só quando têm valor: a resposta fica menor
    if (g.pago) o.pago = g.pago; if (g.pay) o.bol = 1;
    l.push(o);
  });
  let em = ''; try { const sh = SpreadsheetApp.getActive().getSheetByName(ABA_GDASH_COB); if (sh && sh.getLastRow() > 1) em = String(sh.getRange(2, COLS_GDASH_COB.indexOf('Lido em') + 1).getDisplayValue()); } catch (e) {}
  return { l: l, semCli: Object.keys(semCli).length, lidoEm: em };
}

/** Pedido do site. Sem forcar: devolve o que está nas abas (e começa a primeira cópia se estiverem vazias).
    Com forcar: começa uma cópia nova em segundo plano e devolve o que já existe, com preparando = true. */
function cobrancasComCache_(forcar) {
  const props = PropertiesService.getScriptProperties();
  const d = cobDados_();
  let est = {}; try { est = JSON.parse(props.getProperty('COB_ESTADO') || '{}'); } catch (e) {}
  const rodando = est.estado === 'rodando' && Date.now() - (est.desde || 0) < 7 * 60000;
  if (d && !forcar && !rodando) return d;
  if (!rodando) {
    // terminou com erro há pouco: mostra o erro (Atualizar tenta de novo)
    if (!forcar && est.estado === 'erro' && Date.now() - (est.fim || 0) < 2 * 60000) {
      if (d) { d.avisos = (d.avisos || []).concat('a última cópia da planilha de controle deu erro: ' + est.erro); return d; }
      return { ok: false, erro: est.erro };
    }
    props.setProperty('COB_ESTADO', JSON.stringify({ estado: 'rodando', desde: Date.now() }));
    try {
      ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'cobrancasPreparar').forEach(t => ScriptApp.deleteTrigger(t));
      ScriptApp.newTrigger('cobrancasPreparar').timeBased().after(1000).create();
    } catch (e) {
      props.deleteProperty('COB_ESTADO');
      return { ok: false, erro: 'não consegui iniciar a leitura em segundo plano: ' + e.message + ' (rode a função "configurar" no editor do Apps Script uma vez para autorizar)' };
    }
    est = { desde: Date.now() };
  }
  const r = d || { ok: true };
  r.preparando = true; r.desde = est.desde;
  return r;
}

/** Roda pelo acionador de uma vez (ou no editor, para testar): lê a planilha de controle e grava as abas de cobranças. */
function cobrancasPreparar() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'cobrancasPreparar').forEach(t => ScriptApp.deleteTrigger(t));
  const props = PropertiesService.getScriptProperties(), t0 = Date.now();
  let est;
  try {
    const r = lerCobrancas();
    if (r.ok) { cobGravarAbas_(r); cobPortalComLock_(); est = { estado: 'pronto', fim: Date.now() }; }
    else est = { estado: 'erro', erro: r.erro, fim: Date.now() };
  } catch (e) { est = { estado: 'erro', erro: String(e && e.message || e).slice(0, 300), fim: Date.now() }; }
  props.setProperty('COB_ESTADO', JSON.stringify(est));
  Logger.log('Cobranças: ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s → ' + JSON.stringify(est));
}

/** O site salva a entrada no rateio (ajuste manual; vazio = volta a valer o Anexo G) e a anotação de um cliente,
    e recalcula a Situação das linhas dele na aba Cobranças. */
function cobSalvarCliente(d, usuario) {
  const k = String(d && d.k || '').trim();
  if (!k) return { ok: false, erro: 'cliente não informado' };
  const ent = String(d.entrada || '').trim();
  if (ent && !/^\d{4}-\d{2}-\d{2}$/.test(ent)) return { ok: false, erro: 'data inválida' };
  const nota = String(d.nota == null ? '' : d.nota).trim().slice(0, 2000);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'a planilha está gravando as cobranças agora; tente de novo em 1 minuto' };
  try {
    const ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone();
    const shC = ss.getSheetByName(ABA_COB_CLI), shL = ss.getSheetByName(ABA_COB);
    if (!shC || !shL) return { ok: false, erro: 'as abas de cobranças ainda não existem: clique em Atualizar' };
    const cab = shC.getRange(1, 1, 1, shC.getLastColumn()).getValues()[0].map(x => String(x).trim()), c = n => cab.indexOf(n) + 1;
    const o = lerAbaCob_(shC).find(x => String(x['UC (chave)']) === k);
    if (!o) return { ok: false, erro: 'não achei este cliente na aba ' + ABA_COB_CLI + ': clique em Atualizar' };
    const quando = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
    const dt = ent ? new Date(Number(ent.slice(0, 4)), Number(ent.slice(5, 7)) - 1, Number(ent.slice(8, 10)), 12) : '';
    shC.getRange(o._linha, c('Entrada no rateio (ajuste manual)')).setValue(dt).setNumberFormat('dd/MM/yyyy');
    shC.getRange(o._linha, c('Anotação')).setValue(nota ? limpa(nota) : '');
    shC.getRange(o._linha, c('Anotado por')).setValue(usuario.nome || usuario.email || '');
    shC.getRange(o._linha, c('Anotado em')).setValue(quando);
    if (d.plano) {   // ajuste manual do plano (vazio = volta a valer a ASSINATURA)
      const pp = d.plano, num = x => x === '' || x == null ? '' : Number(String(x).replace(',', '.'));
      const pct = num(pp.pct), vl = num(pp.vlKwh), sob = /^(total|injetado)$/.test(String(pp.sobre || '')) ? pp.sobre : '';
      if ((pct !== '' && !(pct >= 0 && pct <= 100)) || (vl !== '' && !(vl >= 0 && vl < 10))) return { ok: false, erro: 'plano inválido' };
      if (c('Desconto % (ajuste manual)') > 0) {
        shC.getRange(o._linha, c('Desconto % (ajuste manual)')).setValue(pct === '' ? '' : (pct > 1 ? pct / 100 : pct));
        shC.getRange(o._linha, c('Desconto sobre (ajuste manual)')).setValue(sob);
        shC.getRange(o._linha, c('R$/kWh investidor (ajuste manual)')).setValue(vl);
      }
    }
    // o cadastro do portal é o cadastro único: a entrada no rateio e o plano ficam lá também (e o Início no Rateio)
    let tambem = [];
    try {
      let pl = null;
      if (d.plano) {
        const num = x => x === '' || x == null ? '' : Number(String(x).replace(',', '.'));
        const p0 = num(d.plano.pct);
        pl = { pct: p0 === '' ? '' : (p0 > 1 ? p0 / 100 : p0), sobre: /^(total|injetado)$/.test(String(d.plano.sobre || '')) ? d.plano.sobre : '', vlKwh: num(d.plano.vlKwh),
          parcela: d.plano.parcela === undefined ? undefined : (d.plano.parcela === 'cliente' ? 'cliente' : ''),
          gerExt: d.plano.gerExt === undefined ? undefined : (d.plano.gerExt === 'sim' ? 'sim' : '') };
      }
      tambem = cobParaCadastro_(o, ent, pl, usuario);
    } catch (e) { console.error('Cobranças → cadastro: ' + e.message); }
    // recalcula a Situação das linhas deste cliente
    const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : '';
    cobRecalc_(k, ent || iso(o['Anexo G (planilha de controle)']));
    if (d.plano) { try { cobPortalGerar_(); } catch (e) { console.error('Cobranças do portal: ' + e.message); } }   // o plano mudou: recalcula
    return { ok: true, k: k, entrada: ent, nota: nota, notaPor: usuario.nome || usuario.email || '', notaEm: quando, tambem: tambem };
  } finally { lock.releaseLock(); }
}

function lerCobrancas(ssAberta) {
  let ss = ssAberta;
  if (!ss) {
    const id = idPlanilhaControle_();
    if (!id) return { ok: false, erro: 'a planilha de controle não está configurada (Config!B4)' };
    try { ss = SpreadsheetApp.openById(id); } catch (e) { return { ok: false, erro: 'não consegui abrir a planilha de controle: ' + e.message }; }
  }
  const tz = ss.getSpreadsheetTimeZone(), agora = new Date();
  const N = x => String(x == null ? '' : x).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const dig = x => String(x == null ? '' : x).replace(/\.0+$/, '').replace(/\D/g, '');
  const ucOk = x => typeof x === 'number' ? (Number.isInteger(x) && x >= 1e6) : dig(x).length >= 7;
  const txt = x => x instanceof Date ? Utilities.formatDate(x, tz, 'dd/MM/yyyy') : String(x == null ? '' : x).trim().replace(/\.0+$/, '');
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : '';
  const num = x => typeof x === 'number' && isFinite(x) ? Math.round(x * 100) / 100 : null;
  const am = (y, m) => y + '-' + String(m).padStart(2, '0');
  const avisos = [];
  const abas = {}; ss.getSheets().forEach(a => { abas[N(a.getName())] = a; }); abaFatGerador_(abas);

  /* ---------- CLIENTES: dados do cliente e UC antiga → nova ---------- */
  const cad = {}, ucNova = {};
  const shC = abas['CLIENTES'];
  if (shC) {
    const v = shC.getDataRange().getValues();
    const CONHECIDAS = ['CLIENTE', 'NOVA UC', 'ANTIGA UC', 'INVESTIDOR', 'ANEXO G', 'STATUS', 'VENDEDOR', 'CONTATO', 'RESPONSAVEL'];
    let h = -1, melhor = 0;
    for (let i = 0; i < Math.min(10, v.length); i++) {
      const p = CONHECIDAS.filter(n => v[i].map(N).indexOf(n) >= 0).length;
      if (p > melhor && v[i].map(N).indexOf('CLIENTE') >= 0) { melhor = p; h = i; }
    }
    if (h >= 0) {
      const cab = v[h].map(N), c = n => cab.indexOf(n);
      const C = { nome: c('CLIENTE'), nova: c('NOVA UC'), ant: c('ANTIGA UC'), inv: c('INVESTIDOR'), anexo: c('ANEXO G'), st: c('STATUS'),
        vend: c('VENDEDOR'), cont: c('CONTATO'), resp: c('RESPONSAVEL'), cid: c('CIDADE') };
      for (let i = h + 1; i < v.length; i++) {
        const r = v[i], nome = String(r[C.nome] || '').trim(); if (!nome || N(nome) === 'CLIENTE') continue;
        const nova = C.nova >= 0 ? dig(r[C.nova]) : '', ant = C.ant >= 0 ? dig(r[C.ant]) : '';
        if (nova.length < 7 && ant.length < 7) continue;
        if (nova.length >= 7 && ant.length >= 7) ucNova[ant] = nova;
        const ax = C.anexo >= 0 ? r[C.anexo] : '';
        const o = { n: nome, st: C.st >= 0 ? String(r[C.st] || '').trim().toUpperCase() : '', anexo: iso(ax), anexoTxt: ax instanceof Date ? '' : txt(ax),
          inv: C.inv >= 0 ? limparNome(r[C.inv]) || String(r[C.inv] || '').trim() : '', vend: C.vend >= 0 ? String(r[C.vend] || '').trim() : '',
          tel: C.cont >= 0 ? telefone_(r[C.cont]) : '', resp: C.resp >= 0 ? String(r[C.resp] || '').trim() : '', cid: C.cid >= 0 ? String(r[C.cid] || '').trim() : '',
          ucN: C.nova >= 0 ? txt(r[C.nova]) : '', ucA: C.ant >= 0 ? txt(r[C.ant]) : '',
          // UC do próprio usineiro (RESPONSAVEL/CONTATO = "INVESTIDOR"): recebe créditos da usina dele, mas não é cobrada
          doInv: [C.resp, C.cont].some(j => j >= 0 && /\bINVESTIDOR\b/.test(N(r[j]))) };
        const k = nova.length >= 7 ? nova : ant;
        const b = cad[k], canc = b && [b, o].map(x => ligCanc_(x.st));
        if (!b || (canc[0] !== canc[1] ? canc[0] : !b.anexo && o.anexo)) cad[k] = o;   // UC repetida: a linha de quem não cancelou; entre iguais, a que tem o Anexo G
      }
    } else avisos.push('aba CLIENTES: não achei o cabeçalho');
  } else avisos.push('aba CLIENTES não encontrada');
  const chave = (nova, antiga, nome) => {
    const n = dig(nova), a = dig(antiga);
    if (n.length >= 7) return n;
    if (a.length >= 7) return ucNova[a] || a;
    return 'N:' + N(nome);
  };

  /* ---------- abas dos meses ---------- */
  const STOP = ['TOTAL', 'INVESTIDOR'];
  const cobs = [], clientes = {}, meses = [];
  const statusDe = (st, fat) => {
    const s = N(st);
    if (/^PAGO/.test(s)) return 'pago';
    if (/ATRAS|INADIMP/.test(s)) return 'atrasado';
    if (/UPLOAD/.test(s)) return 'nao_emitiu';   // AGUARDANDO UPLOAD: a cobrança ainda não foi feita
    if (/^AGUARD/.test(s)) return 'aguardando';
    if (/ENVIAR/.test(s)) return 'enviar';
    if (/NAO EMIT|N EMIT/.test(s)) return 'nao_emitiu';
    if (!s) return fat > 0 ? 'sem_status' : 'sem_fatura';
    return 'outro';
  };
  const compsLidos = {};
  abasDosMeses_(ss).forEach(({ sh, mi, anoAba }) => {   // "DEZEMBRO.26" também (o ano do nome vale mais que o das datas)
    const v = sh.getDataRange().getValues();
    const h = v.slice(0, 6).findIndex(r => r.map(N).indexOf('CLIENTE') >= 0);
    if (h < 0) { avisos.push('aba ' + sh.getName() + ': sem cabeçalho CLIENTE'); return; }
    const cab = v[h].map(N), c = n => cab.indexOf(n);
    const C = { cli: c('CLIENTE'), uc: c('UC'), nova: c('NOVA UC'), fat: c('FATURA'), cob: c('COBRANCA') >= 0 ? c('COBRANCA') : cab.findIndex(x => /^COBRANCA\b/.test(x)), vr: c('VENCIMENTO RGE'), st: c('STATUS'),
      vend: c('VENDEDOR'), conf: c('CONF'), rge: colRgeAba_(cab), ref: c('REF'), pg: c('PGTO'), refPg: c('REF PGTO'), obs: c('OBSERVACOES'), inv: c('INVESTIDOR'),
      lu: c('LUCRO'), ivR: cab.lastIndexOf('INVESTIDOR'), sal: c('SALDO'), rat: c('RATEIO'), inj: c('INJETADO') };   // a 2ª coluna INVESTIDOR (depois de INJETADO) é o valor em R$
    if (C.ivR === C.inv) C.ivR = -1;
    if (C.cli < 0 || (C.uc < 0 && C.nova < 0)) { avisos.push('aba ' + sh.getName() + ': sem coluna UC'); return; }
    // ano da aba: pelas datas de cobrança (a aba DEZEMBRO pode ser do ano passado)
    const votos = {};
    for (let i = h + 1; i < v.length; i++) {
      const d = C.cob >= 0 ? v[i][C.cob] : null;
      if (d instanceof Date && !isNaN(d)) { const y = d.getFullYear() + (d.getMonth() - mi > 6 ? 1 : d.getMonth() - mi < -6 ? -1 : 0); votos[y] = (votos[y] || 0) + 1; }
    }
    const anos = Object.keys(votos).sort((a, b) => votos[b] - votos[a]);
    const ano = anoAba || (anos.length ? Number(anos[0]) : (mi > agora.getMonth() ? agora.getFullYear() - 1 : agora.getFullYear()));
    const comp = am(ano, mi + 1);
    if (compsLidos[comp]) { avisos.push('as abas ' + compsLidos[comp] + ' e ' + sh.getName() + ' parecem ser do mesmo mês: usei a ' + compsLidos[comp]); return; }
    compsLidos[comp] = sh.getName();
    meses.push({ aba: sh.getName(), comp: comp, temRef: C.ref >= 0 });
    for (let i = h + 1; i < v.length; i++) {
      const r = v[i], nome = String(r[C.cli] == null ? '' : r[C.cli]).replace(/\s+/g, ' ').trim();
      if (STOP.indexOf(N(nome)) >= 0) break;          // fim da lista de clientes da aba
      if (!nome) continue;
      const uc = C.uc >= 0 ? r[C.uc] : '', nova = C.nova >= 0 ? r[C.nova] : '';
      const temUc = ucOk(uc) || ucOk(nova);
      const k = chave(temUc && ucOk(nova) ? nova : '', temUc && ucOk(uc) ? uc : '', nome);
      const fat = C.fat >= 0 ? num(r[C.fat]) : null;
      const st = C.st >= 0 ? String(r[C.st] == null ? '' : r[C.st]).trim() : '';
      // REF*: mês de referência da conta da RGE (mês depois do da aba = ano anterior)
      let ref = '';
      const mr = C.ref >= 0 ? MESES_.indexOf(N(r[C.ref])) : -1;
      if (mr >= 0) ref = am(mr > mi ? ano - 1 : ano, mr + 1);
      const rgeV = C.rge >= 0 ? r[C.rge] : '';
      cobs.push({ k: k, n: nome, c: comp, l: i + 1, v: fat, s: statusDe(st, fat), st: st, ref: ref, cob: C.cob >= 0 ? iso(r[C.cob]) : '', vr: C.vr >= 0 ? iso(r[C.vr]) : '',
        conf: C.conf >= 0 ? (iso(r[C.conf]) || txt(r[C.conf])) : '', rge: rgeV instanceof Date ? 'PAGO ' + txt(rgeV) : txt(rgeV).toUpperCase(),
        pg: C.pg >= 0 ? txt(r[C.pg]).toUpperCase() : '', refPg: C.refPg >= 0 ? txt(r[C.refPg]).toUpperCase() : '', obs: C.obs >= 0 ? txt(r[C.obs]) : '',
        lu: C.lu >= 0 ? num(r[C.lu]) : null, iv: C.ivR >= 0 ? num(r[C.ivR]) : null, sal: C.sal >= 0 ? num(r[C.sal]) : null, inj: C.inj >= 0 ? num(r[C.inj]) : null,
        rat: C.rat >= 0 && typeof r[C.rat] === 'number' && isFinite(r[C.rat]) && r[C.rat] > 0 ? Math.round((r[C.rat] > 1 ? r[C.rat] / 100 : r[C.rat]) * 1e6) / 1e6 : null });   // RATEIO: participação na conta da RGE (53% = 0,53)
      // dados do cliente: a aba mais nova ganha (as abas não vêm na ordem do tempo: JANEIRO.27 é lida antes de DEZEMBRO.26)
      const cl = clientes[k] || (clientes[k] = { k: k, de: {} });
      const poe = (campo, x) => { if (x && !(cl.de[campo] > comp)) { cl[campo] = x; cl.de[campo] = comp; } };
      poe('n', nome);
      if (temUc) { if (ucOk(nova)) poe('ucN', txt(nova)); if (ucOk(uc)) poe('ucA', txt(uc)); }
      if (C.vend >= 0) poe('vend', String(r[C.vend] == null ? '' : r[C.vend]).trim());
      if (C.inv >= 0) { const x = String(r[C.inv] == null ? '' : r[C.inv]).trim(); poe('inv', x && (limparNome(x) || x)); }
    }
  });
  meses.sort((a, b) => a.comp < b.comp ? -1 : 1);

  /* ---------- clientes conectados na CLIENTES que não aparecem em nenhuma aba ---------- */
  Object.keys(cad).forEach(k => {
    const o = cad[k];
    if (!clientes[k] && !o.doInv && /^CONECTAD/.test(N(o.st))) clientes[k] = { k: k, n: o.n, ucN: o.ucN, ucA: o.ucA, vend: o.vend, inv: o.inv, foraDasAbas: true };
  });

  /* ---------- ASSINATURA: plano de cada cliente (o último bloco de cálculo dele) ----------
     Cada cliente, em cada mês, tem um bloco que começa na linha "Mes/Ref". Do bloco mais novo saem:
     % de desconto ("desconto aplicado"/"DESCONTO", ou o número escrito na fórmula do desconto), a base do desconto
     (sobre o total ou sobre o injetado: fórmula que aponta para "DESCONTO SOBRE O INJETADO" ou que multiplica o injetado)
     e o R$/kWh do investidor. Só lê o fim da aba (os meses mais recentes). */
  const planos = {};
  const shA = abas['ASSINATURA'];
  if (shA && shA.getLastRow() > 20) {
    const ult = shA.getLastRow(), ini = Math.max(1, ult - 8000), nl = ult - ini + 1;
    const v = shA.getRange(ini, 1, nl, 18).getValues(), fP = shA.getRange(ini, 16, nl, 1).getFormulas();
    const lb = x => N(x).toLowerCase();
    for (let i = 0; i < nl; i++) {
      if (lb(v[i][1]) !== 'mes ref') continue;
      const uc = v[i + 1] ? v[i + 1] : [];
      if (lb(uc[1]) !== 'uc') continue;
      const k = chave(uc[4], uc[2], '');
      if (k.indexOf('N:') === 0) continue;
      let pct = null, vl = null, sobre = 'injetado', fDesc = '';   // versão 72: o padrão é sobre o injetado
      for (let j = i + 2; j < Math.min(nl, i + 24); j++) {
        if (lb(v[j][1]) === 'mes ref') break;
        const o = lb(v[j][14]), val = v[j][15], f = String(fP[j][0] || '');
        if ((o === 'desconto aplicado' || o === 'desconto') && typeof val === 'number' && val > 0 && val < 1 && !/\//.test(f)) pct = val;
        if (o === 'desconto' && typeof val === 'number' && val >= 1 && f) fDesc = f;
        if (o === 'investidor' && typeof val === 'number' && val > 0 && val < 3 && vl == null) vl = val;
      }
      if (fDesc) {
        const lit = fDesc.match(/(?:^=|[*(])\s*(0[.,]\d+)\s*\*/) || fDesc.match(/\*\s*(0[.,]\d+)\s*$/);
        if (pct == null && lit) pct = Number(lit[1].replace(',', '.'));
        const ref = fDesc.match(/^=\s*R(\d+)\s*$/);
        // a fórmula do desconto diz qual é: aponta para "DESCONTO SOBRE O INJETADO" ou multiplica o injetado; senão é sobre o valor total
        if (ref) { const r0 = Number(ref[1]) - ini; sobre = r0 >= 1 && /INJETADO/.test(N(v[r0 - 1][17])) ? 'injetado' : 'total'; }
        else sobre = /C\d+\s*\*\s*\(\s*L\d+/.test(fDesc) ? 'injetado' : 'total';
      }
      if (pct != null) planos[k] = { pct: Math.round(pct * 10000) / 10000, sobre: sobre, vlKwh: vl, mes: v[i][2] instanceof Date ? Utilities.formatDate(v[i][2], tz, 'yyyy-MM-dd') : '' };
    }
  } else avisos.push('aba ASSINATURA não encontrada (o plano de cada cliente não foi lido)');

  /* ---------- usinas (UCs geradoras): INVESTIDORES, FATURAS GERADOR e GERADORES - CONSÓRCIO ---------- */
  const usinasCtl = [], vistaU = {};
  const ucsDoTexto = x => (String(x == null ? '' : x).match(/\d{1,3}(?:\.\d{3}){1,2}\.00\d-\d{2}|\b(?:30|40)\d{8}\b/g) || []);   // UC nova termina em .001-XX (763.071.001-39, 1.597.422.001-78)
  [['INVESTIDORES', ['NOVA UC GERADORA', 'UC GERADORA']], ['FATURAS GERADOR', ['NOVA UC', 'UC']], ['GERADORES CONSORCIO', ['UC GERADORA']]].forEach(([aba, cols]) => {
    const sh = abas[aba]; if (!sh) return;
    const v = sh.getDataRange().getValues();
    const h = v.slice(0, 8).findIndex(r => r.map(N).indexOf('INVESTIDOR') >= 0 && cols.some(cn => r.map(N).indexOf(cn) >= 0));
    if (h < 0) return;
    const cab = v[h].map(N), ci = cab.indexOf('INVESTIDOR'), cc = cols.map(cn => cab.indexOf(cn)).filter(i => i >= 0);
    for (let i = h + 1; i < v.length; i++) {
      const nome = String(v[i][ci] || '').trim(); if (!nome || /^TOTAL/.test(N(nome))) continue;
      const ucs = [];
      cc.forEach(c => { const x = v[i][c]; if (typeof x === 'number' && Number.isInteger(x) && x > 1e9) ucs.push(String(x)); else ucsDoTexto(x).forEach(u => ucs.push(u)); });
      const nova = ucs.find(u => /\./.test(u)) || '', ant = ucs.find(u => !/\./.test(u)) || '';
      const k = dig(nova) || dig(ant); if (!k || vistaU[k + '|' + aba]) continue;
      vistaU[k + '|' + aba] = true;
      usinasCtl.push({ uc: nova, ucA: ant, nome: limparNome(nome) || nome, origem: sh.getName() });
    }
  });

  /* ---------- PROGRAMAÇÃO: última conta da RGE de cada UC ---------- */
  const prog = lerProgramacao(ss), ultRge = {};
  if (!prog.ok) avisos.push(prog.erro);
  else prog.contas.forEach(ct => {
    let ref = '';
    const m = String(ct.mes || '').match(/^(\d{1,2})\/(\d{4})$/);
    if (m) ref = am(Number(m[2]), Number(m[1]));
    else if (ct.venc) { let y = Number(ct.venc.slice(0, 4)), mm = Number(ct.venc.slice(5, 7)) - 1; if (mm < 1) { mm = 12; y--; } ref = am(y, mm); }   // sem mês: o do vencimento − 1
    if (!ref) return;
    const k = chave(ct.uc, ct.ucAntiga, '');
    const o = { ref: ref, est: !m, venc: ct.venc, valor: ct.valor, sit: ct.situacao, link: ct.link || '', d4: ct.link && ct.doc4 || '' };
    const a = ultRge[k];
    if (!a || ref > a.ref || (ref === a.ref && String(ct.venc) > String(a.venc))) ultRge[k] = o;
  });

  const lista = Object.keys(clientes).map(k => {
    const cl = clientes[k], o = cad[k] || {};
    return { k: k, n: o.n || cl.n, uc: cl.ucN || o.ucN || cl.ucA || o.ucA || '', ucA: cl.ucN && cl.ucA ? cl.ucA : (o.ucN && o.ucA ? o.ucA : ''),
      inv: cl.inv || o.inv || '', vend: cl.vend || o.vend || '', tel: o.tel || '', resp: o.resp || '', cid: o.cid || '',
      stCli: o.st || '', anexo: o.anexo || '', anexoTxt: o.anexoTxt || '', rge: ultRge[k] || null, fora: !!cl.foraDasAbas, semCad: !cad[k], plano: planos[k] || null };
  });
  return { ok: true, hoje: Utilities.formatDate(agora, 'America/Sao_Paulo', 'yyyy-MM-dd'), lidoEm: Utilities.formatDate(agora, 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'),
    meses: meses, clientes: lista, cobrancas: cobs, usinas: usinasCtl, avisos: avisos };
}

/* =========================================================
 * CADASTRO DE CLIENTES (aba "Clientes" desta planilha)
 * ========================================================= */

/**
 * Cliente de um termo gerado → cadastro. Procura pela UC (ou, sem UC, pelo documento + nome).
 * Já cadastrado: só completa os campos vazios (não apaga o que alguém editou). Novo: cria.
 * Devolve 'criado' | 'completado' | 'igual' | 'sem dados'.
 */
function cadastroDoTermo_(d, usuario) {
  const txt = v => String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
  const dig = v => String(v == null ? '' : v).replace(/\D/g, '');
  const nome = txt(d.titular);
  if (nome.length < 3) return 'sem dados';
  let doc = txt(d.documento);
  if (/\*/.test(doc) || [11, 14].indexOf(dig(doc).length) < 0) doc = '';   // CPF escondido da fatura (******.080-**) não serve
  const cu = txt(d.cidade).split('/');
  let dist = txt(d.distribuidora).split('/')[0].trim();
  if (/^RGE/i.test(dist)) dist = 'RGE';
  const endereco = [txt(d.endereco), txt(d.bairro)].filter(Boolean).join(', ');
  // o plano e o % de desconto vêm da proposta (pelo número dela; sem número, a proposta mais nova da mesma UC)
  let plano = '', descPct = '';
  try {
    const np = txt(d.num_proposta), sp = SpreadsheetApp.getActive().getSheetByName(ABA_PROPOSTAS), nuc = dig(d.codigo_uc);
    if (sp && sp.getLastRow() > 1) {
      const v = sp.getRange(2, 1, sp.getLastRow() - 1, 16).getValues();
      let achou = -1;
      for (let i = v.length - 1; i >= 0 && achou < 0; i--) if (np && String(v[i][1]).trim() === np) achou = i;
      for (let i = v.length - 1; i >= 0 && achou < 0; i--) if (nuc.length >= 7 && dig(v[i][6]) === nuc) achou = i;
      if (achou >= 0) {
        plano = txt(v[achou][14]);
        const ds = v[achou][15], n = typeof ds === 'number' ? ds : Number(String(ds == null ? '' : ds).replace('%', '').replace(',', '.').trim());
        if (String(ds == null ? '' : ds).trim() !== '' && isFinite(n) && n > 0) descPct = n <= 1 ? Math.round(n * 10000) / 100 : Math.round(n * 100) / 100;
      }
    }
  } catch (e) {}
  const consumo = Number(String(d.consumo == null ? '' : d.consumo).replace(/\./g, '').replace(',', '.').replace(/[^\d.]/g, ''));
  // contrato e rateio no cadastro (só o que estiver vazio): desconto da proposta (sobre o total, como nos planos) e consumo médio
  const extrasDoTermo = { descPct: descPct, descSobre: descPct !== '' ? 'injetado' : '', consumo: consumo > 0 ? Math.round(consumo) : '', status: STATUS_EM_ASSINATURA };   // vira CONTRATO ASSINADO quando o termo assinado volta (igual à planilha de controle)
  const novo = { nome: nome, doc: doc, telefone: txt(d.celular), email: txt(d.email).toLowerCase(), endereco: endereco,
    cidade: txt(cu[0]), uf: txt(cu[1]).toUpperCase().slice(0, 2), cep: txt(d.cep), uc: txt(d.codigo_uc), distribuidora: dist,
    plano: plano, vendedor: txt(d.consultor) };

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = abaCadastro_(), base = { sh: sh, linhas: cadastroLinhas_(sh) }, nu = dig(novo.uc), nd = dig(novo.doc);
    let i = cadastroDe_(base.linhas, novo.uc, nome, novo.doc);   // pela UC nova ou pela antiga (a de quem cancelou pode ser de um cliente novo)
    if (i < 0 && nu.length < 7 && nd) i = base.linhas.findIndex(r => String(r[0]).trim() && dig(r[4]) === nd && String(r[3]).trim().toUpperCase() === nome.toUpperCase());
    const mem = ligMem_({ nome: (usuario.nome || usuario.email || '') + ' (termo)' }, 'termo de adesão gerado'), dados = Object.assign({}, novo, extrasDoTermo);
    if (i < 0) { cadastroMudar_(base, -1, Object.assign(dados, { origem: 'Termo de adesão' }), mem); return 'criado'; }
    // já cadastrado: só o que está vazio (e o status, que só anda para a frente: ANDAMENTO, CONECTADO e cancelado ficam)
    const at = cadastroObj_(base.linhas[i]), so = {}, n0 = statusNivel_(at.status);
    Object.keys(dados).forEach(k => { if (!at[k] && dados[k] !== '' && dados[k] != null) so[k] = dados[k]; });
    if (n0 >= 0 && n0 < statusNivel_(STATUS_EM_ASSINATURA)) so.status = STATUS_EM_ASSINATURA;
    return cadastroMudar_(base, i, so, mem) ? 'completado' : 'igual';
  } finally { lock.releaseLock(); }
}
function abaCadastro_() {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(ABA_CADASTRO);
  if (!sh) sh = ss.insertSheet(ABA_CADASTRO);
  if (sh.getLastRow() === 0) {
    sh.appendRow(COLS_CADASTRO);
    sh.getRange(1, 1, 1, COLS_CADASTRO.length).setFontWeight('bold').setBackground('#3a0a8c').setFontColor('#ffffff');
    sh.setFrozenRows(1);
    // documento, telefone, CEP e UC como TEXTO, para não perder zeros nem virar número
    sh.getRange(2, 4, sh.getMaxRows() - 1, 12).setNumberFormat('@');
  } else completaCabecalho_(sh, COLS_CADASTRO);
  return sh;
}

function cadastroLinhas_(sh) {
  const n = sh.getLastRow() - 1;
  return n < 1 ? [] : sh.getRange(2, 1, n, COLS_CADASTRO.length).getValues();
}

function cadastroObj_(r) {
  const d = v => v instanceof Date ? Utilities.formatDate(v, 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') : String(v || '');
  const o = { id: String(r[0]), criadoEm: d(r[1]), criadoPor: String(r[2] || ''), atualizadoEm: d(r[15]), atualizadoPor: String(r[16] || '') };
  CAMPOS_CADASTRO.forEach((c, i) => { o[c] = String(r[3 + i] == null ? '' : r[3 + i]).trim(); });
  CAMPOS_CADASTRO_EXTRA.forEach((c, i) => {
    const v = r[CAD_X_ + i];
    o[c] = v instanceof Date ? Utilities.formatDate(v, 'America/Sao_Paulo', 'yyyy-MM-dd') : (typeof v === 'number' ? String(v) : String(v == null ? '' : v).trim());
  });
  return o;
}

/** Cadastro do portal por UC (a nova e a antiga, só os dígitos). A UC trocou de dono: vale o que não foi cancelado; se todos foram, o cadastrado por último. */
function cadastroPorUc_(linhas) {
  const m = {}, saiu = [];
  (linhas || cadLidas_()).forEach(r => {
    if (!String(r[0]).trim()) return;
    const o = cadastroObj_(r), us = [o.uc, o.ucAntiga].map(ligDig_).filter(u => u.length >= 7);
    us.forEach(u => { if (!m[u] || ligCanc_(m[u].status)) m[u] = o; });
    if (us.length > 1 && ligCanc_(o.status)) saiu.push(us);
  });
  // quem cancelou tinha o número novo e o antigo da UC e o cliente de hoje foi cadastrado com um só: os dois são dele
  saiu.forEach(us => { const o = us.map(u => m[u]).find(x => !ligCanc_(x.status)); if (o) us.forEach(u => { if (ligCanc_(m[u].status)) m[u] = o; }); });
  return m;
}
/** O cliente novo de uma UC fica com os dois números dela (o novo e o antigo da RGE) que quem cancelou (ex) tinha. c = { uc, ucAntiga }: muda ele mesmo. */
function ucsDoAntigo_(c, ex) {
  const l = [c.uc, c.ucAntiga].map(ligDig_), e = [ex.uc, ex.ucAntiga].map(ligDig_);
  if (e.some(u => u.length < 7) || l.every(u => u.length >= 7) || !l.some(u => u && e.indexOf(u) >= 0)) return false;
  c.uc = ex.uc; c.ucAntiga = ex.ucAntiga;
  return true;
}
/** As linhas do cadastro, sem criar a aba quando ela ainda não existe. */
function cadLidas_() { const sh = SpreadsheetApp.getActive().getSheetByName(ABA_CADASTRO); return sh && sh.getLastRow() > 1 ? cadastroLinhas_(abaCadastro_()) : []; }

/** Quanto dois nomes se parecem, de 0 a 1: as palavras em comum (sem LTDA, DOS…). */
function nomeParece_(a, b) {
  if (normAba_(a) && normAba_(a) === normAba_(b)) return 1;
  const p = x => normAba_(x).split(' ').filter(w => w.length > 2 && !/^(LTDA|EPP|EIRELI|MEI|DOS|DAS)$/.test(w)), A = p(a), B = p(b);
  return A.length && B.length ? A.filter(w => B.indexOf(w) >= 0).length / Math.min(A.length, B.length) : 0;
}
/** O nome (e o CPF/CNPJ, se vier) é de outra pessoa, e não deste cliente do cadastro? Os documentos decidem quando os dois são válidos; senão, o nome
 *  (quem é da mesma família divide o sobrenome: metade das palavras em comum ainda é outra pessoa). Sem nome não dá para dizer: não é. */
function outraPessoa_(o, nome, doc) {
  const a = docInteiro_(o.doc), b = docInteiro_(doc), vale = x => cpfValido_(x) || cnpjValido_(x);
  return vale(a) && vale(b) ? ligDoc_(a) !== ligDoc_(b) : !!normAba_(o.nome) && !!normAba_(nome) && nomeParece_(o.nome, nome) <= 0.5;
}
/** Os índices (em linhas) dos cadastros que usam alguma destas UCs. */
function cadastrosDaUc_(linhas, ucs) {
  const l = (Array.isArray(ucs) ? ucs : [ucs]).map(ligDig_).filter(u => u.length >= 7), out = [];
  if (l.length) linhas.forEach((r, i) => { if (String(r[0]).trim() && (l.indexOf(ligDig_(r[11])) >= 0 || l.indexOf(ligDig_(r[CAD_X_])) >= 0)) out.push(i); });
  return out;
}
/** Quem tinha estas UCs antes: o último cliente cancelado que as usa (o cliente id não conta), ou null. */
function donoAntes_(linhas, ucs, id) {
  const l = cadastrosDaUc_(linhas, ucs).filter(i => String(linhas[i][0]) !== String(id || '') && ligCanc_(linhas[i][CAD_X_ + 3]));
  return l.length ? cadastroObj_(linhas[l[l.length - 1]]) : null;
}
/**
 * A UC trocou de dono: quem cancelou continua no cadastro e outro cliente usa a mesma UC. Só as UCs com mais de um cadastro:
 * { dígitos da UC: { atual (o mesmo de cadastroPorUc_), antigos: [o mais novo primeiro], desde: 'AAAA-MM' em que o atual entrou } }.
 */
function donosUc_(linhas) {
  const m = {}, out = {};
  linhas.forEach((r, i) => { if (String(r[0]).trim()) [r[11], r[CAD_X_]].map(ligDig_).forEach((u, k, l) => { if (u.length >= 7 && l.indexOf(u) === k) (m[u] = m[u] || []).push(i); }); });
  Object.keys(m).filter(u => m[u].length > 1).forEach(u => {
    const l = m[u].map(i => cadastroObj_(linhas[i])), atual = l.find(c => !ligCanc_(c.status)) || l[l.length - 1], antigos = l.filter(c => c !== atual && ligCanc_(c.status)).reverse();
    if (antigos.length) out[u] = { atual: atual, antigos: antigos, desde: atual.entrada ? atual.entrada.slice(0, 7) : atual.criadoEm.replace(/^(\d{2})\/(\d{2})\/(\d{4}).*/, '$3-$2') };
  });
  return out;
}
/** De quem é a cobrança deste mês numa UC que trocou de dono: o cadastro do dono antigo (o nome na aba do mês é o dele; sem nome, o mês é de antes do cliente novo) ou null (é do cliente de hoje). */
function donoAntigo_(dn, nome, comp) {
  if (!dn) return null;
  const p = c => nomeParece_(c.nome, nome), m = dn.antigos.reduce((x, c) => p(c) > p(x) ? c : x), a = p(m), b = p(dn.atual);
  if (a !== b) return a > b ? m : null;
  return comp && comp < dn.desde ? dn.antigos.find(c => !c.entrada || c.entrada.slice(0, 7) <= comp) || dn.antigos[dn.antigos.length - 1] : null;
}
/** O que está nesta UC (cobrança, proposta, termo…) é deste cadastro? Devolve f(nome escrito lá, 'AAAA-MM'). Sem troca de dono, tudo é. */
function soDele_(dn, id) {
  const antigo = !!dn && dn.antigos.some(c => c.id === id);
  return (nome, comp) => { if (!dn) return true; const d = donoAntigo_(dn, nome, comp); return d ? d.id === id : !antigo; };
}
/** As linhas (cobranças) de uma UC separadas por dono: [{ dono: null (o cliente de hoje) | cadastro antigo, l: [linhas] }]. nomeMes(x) = [nome na aba, 'AAAA-MM']. */
function porDono_(dn, l, nomeMes) {
  if (!dn) return [{ dono: null, l: l }];
  const g = [];
  l.forEach(x => { const d = donoAntigo_(dn, nomeMes(x)[0], nomeMes(x)[1]); let y = g.find(z => z.dono === d); if (!y) g.push(y = { dono: d, l: [] }); y.l.push(x); });
  return g;
}

/** Plano do cliente no cadastro (null = não preenchido). Desconto em fração (20% → 0,2). */
function planoCadastro_(o) {
  if (!o) return null;
  const n = x => { const v = Number(String(x == null ? '' : x).replace(',', '.')); return String(x == null ? '' : x).trim() !== '' && isFinite(v) ? v : null; };
  const pct = n(o.descPct), vl = n(o.vlKwh), sob = /^(total|injetado)$/i.test(o.descSobre) ? o.descSobre.toLowerCase() : '';
  const parc = /^cliente$/i.test(String(o.parcela || '').trim()) ? 'cliente' : '', ext = /^sim$/i.test(String(o.gerExt || '').trim()) ? 'sim' : '';
  if (pct == null && vl == null && !sob && !parc && !ext) return null;
  return { pct: pct == null ? null : (pct > 1 ? pct / 100 : pct), sobre: sob, vlKwh: vl, parcela: parc, gerExt: ext };
}

/* =========================================================
 * LIGAÇÕES (12/2026): a mesma informação em mais de um lugar anda junta
 *   cadastro ⇄ Rateio Beneficiárias ⇄ Cobranças, e o que a equipe muda na planilha de controle (que aqui só é LIDA) chega ao cadastro.
 *   - a última mudança feita por alguém vale e vai para as outras cópias;
 *   - uma cópia só acompanha quando estava vazia ou igual ao valor anterior: se alguém escreveu outra coisa nela, ela fica;
 *   - ninguém é apagado do Rateio: quem sai de uma usina ganha o mês de Término e pode voltar;
 *   - tudo fica escrito na aba "Histórico do cadastro" (quem, quando, onde, de, para e por causa de quê).
 * As funções terminadas em _ supõem que quem chamou já pegou a trava do script.
 * ========================================================= */
const ABA_CAD_HIST = 'Histórico do cadastro';
const COLS_CAD_HIST = ['Quando', 'Quem', 'Cliente', 'UC', 'ID do cadastro', 'Onde', 'O que mudou', 'De', 'Para', 'Por causa de'];
const LIG_HIST_MAX_ = 9000;   // passou disso, saem as 3.000 linhas mais antigas

const ligDig_ = v => String(v == null ? '' : v).replace(/\.0+$/, '').replace(/\D/g, '');
/** Compara documentos sem os zeros da frente (a planilha guarda CPF como número e perde o zero). */
const ligDoc_ = v => ligDig_(v).replace(/^0+/, '');
const ligForn_ = v => { const s = normAba_(v); return /MONO/.test(s) ? 'MONO' : /BI/.test(s) ? 'BI' : /TRI/.test(s) ? 'TRI' : ''; };   // "Trifásico", "TRI" e "trifasico" são o mesmo
const ligNum_ = v => { const n = typeof v === 'number' ? v : Number(String(v == null ? '' : v).trim().replace(',', '.')); return isFinite(n) && n > 0 ? String(Math.round(n)) : ''; };
const ligCanc_ = s => /CANCEL/i.test(String(s == null ? '' : s));
/** AAAAMM + n meses; AAAAMM → "MM/AAAA"; "AAAA-MM-DD" → AAAAMM. */
const mesSoma_ = (am, n) => { const t = Math.floor(am / 100) * 12 + am % 100 - 1 + n; return Math.floor(t / 12) * 100 + (t % 12) + 1; };
const mesBR_ = am => Number(am) > 200000 ? String(Number(am) % 100).padStart(2, '0') + '/' + Math.floor(Number(am) / 100) : '';
const mesDeIso_ = s => /^\d{4}-\d{2}/.test(String(s || '')) ? Number(String(s).slice(0, 4) + String(s).slice(5, 7)) : '';
/** Título da coluna de um campo do cadastro. */
const cadNome_ = c => { const i = CAMPOS_CADASTRO.indexOf(c); return i >= 0 ? COLS_CADASTRO[3 + i] : COLS_CADASTRO_EXTRA[CAMPOS_CADASTRO_EXTRA.indexOf(c)] || c; };
/** Em que ponto do caminho o cliente está (para o status só andar para a frente): 0 vazio, 9 cancelado, -1 outro texto. */
function statusNivel_(s) {
  s = normAba_(s);
  return !s ? 0 : /CANCEL/.test(s) ? 9 : /^CONECTAD/.test(s) ? 5 : /ANDAMENTO/.test(s) ? 4 : /ASSINAD/.test(s) ? 3 : /ASSINATURA/.test(s) ? 2 : /NEGOCIA/.test(s) ? 1 : -1;
}

/** O que é dividido por uma mudança: quem fez, por causa de quê, as linhas do Rateio já lidas, o histórico e os avisos para a tela.
 *  Quem chama pode ligar: lote (várias mudanças; termina com ligFim_) · soCompleta (só preenche o que falta: ninguém troca de usina) ·
 *  curto (uma linha de histórico por cliente no que só foi preenchido) · semManual (não mexe nas colunas "ajuste manual") ·
 *  semGerar (quem chamou recalcula as cobranças) · semRateio (a mudança veio do próprio Rateio) · semEntrar (não põe ninguém novo no Rateio) ·
 *  inicio (AAAAMM quando o Início está vazio). exDono = o cliente cancelado que tinha a UC antes deste (cadastroMudar_ e cadastroSalvar preenchem). */
function ligMem_(usuario, causa) {
  const u = usuario || {};
  return { quem: u.nome || u.email || 'portal', causa: causa, hoje: Number(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyyMM')), hist: [], tambem: [] };
}

function ligHist_(mem, c, onde, campo, de, para) {
  const mes = /AAAAMM/.test(campo), t = x => x instanceof Date ? Utilities.formatDate(x, 'America/Sao_Paulo', mes ? 'MM/yyyy' : 'dd/MM/yyyy') : mes && mesBR_(x) || String(x == null ? '' : x);
  mem.hist.push([new Date(), mem.quem, (c && c.nome) || '', (c && (c.uc || c.ucAntiga)) || '', (c && c.id) || '', onde, campo.replace(' (AAAAMM)', ''), t(de), t(para), mem.causa]);
}

/** A aba Rateio Beneficiárias inteira, lida uma vez só por operação. */
function ligBenef_(mem) {
  if (mem.benef) return mem.benef;
  const sh = ratAba_('benef'), larg = RAT_ABAS_.benef.cols.length, n = sh.getLastRow() - 1;
  const v = n > 0 ? sh.getRange(2, 1, n, larg).getValues() : [];
  return (mem.benef = { sh: sh, v: v, larg: larg, n0: v.length, mudou: {}, tz: SpreadsheetApp.getActive().getSpreadsheetTimeZone() });
}
/** Essa UC já esteve num rateio salvo dessa usina? (então a saída dela precisa ficar registrada, e não só trocar de usina) */
function ligJaUsou_(ucs, ug, mem) {
  if (!mem.usou) {
    mem.usou = {};
    const sh = ratAba_('gerados'), n = sh.getLastRow() - 1;
    if (n > 0) sh.getRange(2, 4, n, 6).getValues().forEach(r => { mem.usou[ligDig_(r[0]) + '|' + ligDig_(r[5])] = true; });   // Unidade Geradora … Número da UC
  }
  return ucs.some(u => mem.usou[ug + '|' + u]);
}

/** O que a tela conta para quem mudou. Quem não usa o Rateio (Administrativo) não vê os textos dele. */
const ligAvisos_ = (mem, usuario) => mem.tambem.filter((t, i, l) => l.indexOf(t) === i && (temRat_(usuario) || !/^(⚠️ )?Rateio/.test(t)));

/** As UCs (só os números) com as duas numerações da RGE: junta a antiga ou a nova que a planilha de controle liga a elas, para uma UC nunca virar duas. */
function ligUcs_(mem, ucs) {
  const l = ucs.map(ligDig_).filter(u => u.length >= 7);
  if (l.length && !mem.par) try { mem.par = ucPares_([]); } catch (e) { mem.par = {}; }
  return l.concat(l.map(u => mem.par[u])).filter((u, i, a) => u && a.indexOf(u) === i);
}

/** Em que usina(s) estas UCs ainda recebem no Rateio: [{ l (linha da aba), uc, ug, usina, titular, inicio, termino }]. */
function ratOndeEsta_(ucs) {
  const mem = ligMem_(null, ''), meus = ligUcs_(mem, ucs), B = ligBenef_(mem);
  if (!meus.length) return [];
  return B.v.map((r, i) => ({ r: r, i: i })).filter(x => meus.indexOf(ligDig_(x.r[0])) >= 0).map(x => ({ l: x.i + 2, uc: ligDig_(x.r[0]), ug: ligDig_(x.r[3]), usina: String(x.r[4] || '').trim(), titular: String(x.r[5] || '').trim(),
    inicio: ratMes_(x.r[10], B.tz), termino: ratMes_(x.r[11], B.tz) })).filter(x => !(Number(x.termino) && Number(x.termino) < mem.hoje));
}

/** Muda uma célula de uma beneficiária (na memória; ligGravar_ escreve) e anota no histórico. */
function ligPut_(mem, c, i, k, v) {
  const r = ligBenef_(mem).v[i];
  if (String(r[k] == null ? '' : r[k]) === String(v == null ? '' : v)) return false;
  if (!mem.curto || String(r[k] == null ? '' : r[k]).trim() !== '') ligHist_(mem, c, 'Rateio · ' + (String(r[4] || '').trim() || String(r[3] || '').trim() || 'sem usina'), RAT_ABAS_.benef.cols[k], r[k], v);
  r[k] = v; mem.benef.mudou[i] = true;
  return true;
}
function ligObs_(mem, i, txt) {
  const r = ligBenef_(mem).v[i];
  r[12] = [String(r[12] == null ? '' : r[12]).trim(), txt].filter(Boolean).join(' · ').slice(-600); mem.benef.mudou[i] = true;
}
/** Tira do rateio: o último mês em que a UC ainda recebe dessa usina. */
function ligEncerra_(mem, c, i, mes, porque) {
  ligPut_(mem, c, i, 11, mes);
  ligObs_(mem, i, 'saiu, último mês ' + mesBR_(mes) + ': ' + porque);
}

/** A cópia acompanha o original? Só quando estava vazia ou igual ao valor anterior. Devolve o valor novo ou null (fica como está). */
function ligSegue_(copia, antes, depois, norm) {
  const c = norm(copia), a = norm(antes), d = norm(depois);
  if (!d || c === d) return null;
  if (!c) return depois;
  return c === a ? depois : null;
}

/**
 * Põe a UC numa usina a partir do mês "desde" e tira das linhas "saem" (índices em ligBenef_). Quatro jeitos, do mais simples ao mais completo:
 *   saiu dela há pouco → continua a mesma linha; nunca entrou num rateio salvo da outra → só troca de usina;
 *   senão → linha nova, com o Início, e a antiga ganha o Término (o mês anterior).
 * Devolve { res: 'voltou' | 'movida' | 'criada', txt } para o aviso da tela.
 */
function ligEntra_(mem, c, ucs, saem, ug, usina, desde) {
  const dig = ligDig_, B = ligBenef_(mem), fim = i => Number(ratMes_(B.v[i][11], B.tz)) || 0, para = usina || ug;
  const nomeU = i => String(B.v[i][4] || '').trim() || String(B.v[i][3] || '').trim() || 'sem nome';
  const antes = mesSoma_(desde || mem.hoje, -1), tira = l => l.forEach(i => ligEncerra_(mem, c, i, antes, 'foi para a usina ' + para));
  const velha = B.v.map((r, i) => i).filter(i => ucs.indexOf(dig(B.v[i][0])) >= 0 && dig(B.v[i][3]) === dig(ug) && fim(i)).sort((x, y) => fim(y) - fim(x))[0];
  if (velha != null && fim(velha) >= antes && !outraPessoa_(c, B.v[velha][5], B.v[velha][1])) {   // a linha que era de outro cliente (a UC trocou de dono) não volta
    ligPut_(mem, c, velha, 11, ''); ligObs_(mem, velha, 'voltou em ' + mesBR_(desde || mem.hoje)); tira(saem);
    return { res: 'voltou', txt: 'Rateio: voltou para a usina ' + para };
  }
  if (saem.length === 1 && (desde || mem.hoje) <= mem.hoje && !ligJaUsou_(ucs, dig(B.v[saem[0]][3]), mem)) {
    const de = nomeU(saem[0]);
    ligPut_(mem, c, saem[0], 3, ug); ligPut_(mem, c, saem[0], 4, usina || '');
    return { res: 'movida', txt: 'Rateio: passou da usina ' + de + ' para a ' + para };
  }
  const m = saem.length ? B.v[saem[0]] : null, veio = m ? nomeU(saem[0]) : '';
  const tem = (k, v) => m && String(m[k] == null ? '' : m[k]).trim() !== '' ? m[k] : v;
  B.v.push([m && dig(m[0]) !== dig(c.uc) && dig(c.uc).length < 7 ? m[0] : c.uc, tem(1, c.doc || ''), tem(2, 'CONSÓRCIO'), ug, usina || '', tem(5, c.nome || ''), tem(6, c.fornecimento || ''),
    tem(7, Number(String(c.consumo || '').replace(',', '.')) || ''), tem(8, ''), tem(9, ''), desde || '', '', veio ? 'veio da usina ' + veio + ' em ' + mesBR_(desde) : mem.obsNova || 'Cadastro do portal', '']);
  ligHist_(mem, c, 'Rateio · ' + para, 'Entrou nas beneficiárias', veio, para);
  tira(saem);
  return veio ? { res: 'movida', txt: 'Rateio: passou da usina ' + veio + ' (até ' + mesBR_(antes) + ') para a ' + para + ' (de ' + mesBR_(desde) + ' em diante)' }
    : { res: 'criada', txt: 'Rateio: entrou nas beneficiárias da usina ' + para };
}

/** A UC ainda recebe no nome de quem cancelou (ex) e já é de outro cliente (c): a linha dele termina no mês passado e a do cliente de hoje começa neste mês, na mesma usina. l = as linhas (índices em ligBenef_). */
function ligPassa_(mem, ex, c, l) {
  const B = ligBenef_(mem), hoje = mem.hoje, passado = mesSoma_(hoje, -1), cons = Number(ligNum_(c.consumo)), nomeU = i => String(B.v[i][4] || '').trim() || String(B.v[i][3] || '').trim() || 'sem nome';
  l.forEach(i => {
    const r = B.v[i];
    if ((Number(ratMes_(r[10], B.tz)) || 0) >= hoje) { ligPut_(mem, c, i, 5, c.nome); ligPut_(mem, c, i, 1, c.doc || ''); ligObs_(mem, i, 'era de ' + ex.nome); return; }   // ainda nem tinha começado: só troca o nome
    B.v.push([ligDig_(c.uc).length >= 7 ? c.uc : r[0], c.doc || '', r[2], r[3], r[4], c.nome, c.fornecimento || r[6], cons || r[7], r[8], r[9], hoje, '', 'era de ' + ex.nome + ' até ' + mesBR_(passado), '']);
    ligHist_(mem, c, 'Rateio · ' + nomeU(i), 'Entrou nas beneficiárias', ex.nome, c.nome);
    ligEncerra_(mem, ex, i, passado, 'a UC passou para ' + c.nome);
  });
  mem.tambem.push('Rateio: a UC continua na usina ' + l.map(nomeU).join(' e ') + ', agora no nome de ' + c.nome + ' (' + ex.nome + ' até ' + mesBR_(passado) + ')');
}

/**
 * Cadastro → Rateio Beneficiárias. a = como o cadastro estava (null = cliente novo), c = como ficou.
 *  - usina trocada: sai da antiga e entra na nova (ligEntra_);
 *  - cancelado: sai de todas; deixou de ser cancelado: volta para a usina do cadastro;
 *  - UC nova, nome, CPF/CNPJ, fornecimento, consumo e entrada acompanham (ligSegue_).
 * Quem está em mais de uma usina de propósito não sai de nenhuma sozinho. Devolve '' | 'criada' | 'atualizada' | 'movida' | 'encerrada' | 'voltou'.
 */
function ligarRateio_(a, c, mem) {
  const dig = ligDig_, novo = !a; a = a || {};
  const ucs = ligUcs_(mem, [c.uc, c.ucAntiga]).concat([a.uc, a.ucAntiga].map(dig).filter(u => u.length >= 7));
  if (!ucs.length) return '';
  const B = ligBenef_(mem), hoje = mem.hoje, passado = mesSoma_(hoje, -1);
  const fim = i => Number(ratMes_(B.v[i][11], B.tz)) || 0, usDe = i => dig(B.v[i][3]), viva = i => !(fim(i) && fim(i) < hoje);
  const nomeU = i => String(B.v[i][4] || '').trim() || String(B.v[i][3] || '').trim() || 'sem nome';
  const daUc = l => B.v.map((r, i) => i).filter(i => l.indexOf(dig(B.v[i][0])) >= 0); let minhas = daUc(ucs);
  // cancelado de uma UC que já é de outro cliente: no Rateio ela é do outro · ex = quem cancelou e tinha esta UC antes deste cliente
  const dono = !novo && ligCanc_(c.status) ? cadastroPorUc_()[dig(a.uc) || dig(a.ucAntiga)] : null, deOutro = !!dono && dono.id !== c.id && !ligCanc_(dono.status);
  const ex = mem.exDono, dele = ex ? daUc(ligUcs_(mem, [ex.uc, ex.ucAntiga])).filter(i => viva(i) && outraPessoa_(c, B.v[i][5], B.v[i][1])) : [];
  const tiraDe = (l, porque) => {
    l = l.filter(i => !(fim(i) && fim(i) <= hoje)); if (!l.length) return false;   // quem já tem término fica como está
    l.forEach(i => ligEncerra_(mem, c, i, passado, porque));
    mem.tambem.push('Rateio: saiu da usina ' + l.map(nomeU).join(' e ') + ' (último mês ' + mesBR_(passado) + ')');
    return true;
  };
  let res = '';

  // o número da UC mudou no cadastro (UC nova da RGE ou correção): a beneficiária fica com o número novo
  if (!novo && !deOutro && dig(c.uc).length >= 7 && dig(a.uc).length >= 7 && dig(a.uc) !== dig(c.uc)) {
    const l = minhas.filter(i => dig(B.v[i][0]) === dig(a.uc) && viva(i));
    l.forEach(i => ligPut_(mem, c, i, 0, c.uc));
    if (l.length) { res = 'atualizada'; mem.tambem.push('Rateio: número da UC'); }
  }

  // cancelou: sai do rateio a partir deste mês (se a UC já passou para outro cliente, é dele que ela é agora: continua)
  if (ligCanc_(c.status)) {
    if (novo || ligCanc_(a.status) || !minhas.some(viva)) return res;
    if (deOutro) {
      const l = minhas.filter(i => viva(i) && outraPessoa_(dono, B.v[i][5], B.v[i][1]) && !outraPessoa_(c, B.v[i][5], B.v[i][1]));
      if (!l.length) { mem.tambem.push('Rateio: a UC agora é de ' + dono.nome + ' e continua recebendo'); return res; }
      ligPassa_(mem, c, dono, l); return 'atualizada';
    }
    return tiraDe(minhas, 'cliente cancelado') ? 'encerrada' : res;
  }

  const ugA = dig(a.ug), ugD = dig(c.ug), trocou = !novo && ugA !== ugD, voltou = !novo && ligCanc_(a.status);
  if (dele.length) {   // a UC ainda recebia no nome de quem cancelou: na mesma usina, continua no nome do cliente novo; em outra, a linha dele termina no mês passado
    if (novo && (ugD.length < 7 || dele.some(i => usDe(i) === ugD))) { ligPassa_(mem, ex, c, dele); res = 'criada'; }
    else {
      dele.forEach(i => ligEncerra_(mem, ex, i, passado, 'a UC passou para ' + c.nome));
      mem.tambem.push('Rateio: ' + ex.nome + ' saiu da usina ' + dele.map(nomeU).join(' e ') + ' (último mês ' + mesBR_(passado) + ')');
    }
    minhas = daUc(ucs);
  }
  const escolheu = !mem.soCompleta && (novo || trocou || voltou);   // alguém disse agora de qual usina ele recebe
  const mesEnt = mesDeIso_(c.entrada);
  if (ugD.length < 7) {   // ficou sem usina no cadastro: sai da que ele tinha
    if (escolheu && ugA.length >= 7 && tiraDe(minhas.filter(i => usDe(i) === ugA), 'ficou sem usina no cadastro')) res = 'encerrada';
  } else if (dig(c.uc).length >= 7) {
    const la = minhas.filter(i => usDe(i) === ugD), fora = minhas.filter(i => usDe(i) !== ugD && viva(i));
    const duas = l => mem.tambem.push('⚠️ Rateio: a UC também está na usina ' + l.map(nomeU).join(' e ') + '. Se ela saiu de lá, encerre no Rateio');
    if (la.some(viva)) { if (escolheu && fora.length) duas(fora); }
    else if (escolheu && voltou && !trocou && fora.length) duas(fora);   // já tinham colocado o cliente em outra usina: não mexe
    else if (escolheu || (!mem.semEntrar && !la.length && !fora.length)) {
      // de onde ele sai: da usina que estava no cadastro; se ele não estava nela, da única em que está no Rateio
      const deA = trocou && ugA.length >= 7 ? fora.filter(i => usDe(i) === ugA) : [], saem = deA.length ? deA : escolheu && fora.length === 1 ? fora : [];
      // a troca vale deste mês em diante; se a data de entrada também mudou agora, a partir dela
      const mudouEnt = mesEnt && String(a.entrada || '') !== String(c.entrada || '') && mesEnt >= mesSoma_(hoje, -12) && mesEnt <= mesSoma_(hoje, 3);
      const r = ligEntra_(mem, c, ucs, saem, c.ug, c.usina, saem.length || la.length || voltou ? (mudouEnt ? mesEnt : hoje) : mem.inicio || mesEnt);
      res = r.res; mem.tambem.push(r.txt);
      const ficou = fora.filter(i => saem.indexOf(i) < 0); if (ficou.length) duas(ficou);
    }
  }

  // os dados do cliente nas linhas em que ele ainda recebe
  const txt = normAba_, campos = {};
  B.v.forEach((r, i) => {
    if (ucs.indexOf(dig(r[0])) < 0 || !viva(i)) return;
    const nela = ugD.length >= 7 && dig(r[3]) === ugD;
    [[1, 'doc', ligDoc_], [5, 'nome', txt], [6, 'fornecimento', txt], [7, 'consumo', ligNum_]].concat(nela ? [[4, 'usina', txt]] : []).forEach(x => {
      const v = ligSegue_(r[x[0]], a[x[1]], c[x[1]], x[2]);
      if (v !== null && ligPut_(mem, c, i, x[0], x[1] === 'consumo' ? Number(String(v).replace(',', '.')) : v)) campos[cadNome_(x[1]).replace(/ \(.*$/, '')] = true;
    });
    if (nela && mesEnt) {   // início: vazio, ou igual ao da entrada anterior
      const ini = Number(ratMes_(r[10], B.tz)) || 0;
      if ((!ini || (ini === mesDeIso_(a.entrada) && ini !== mesEnt)) && ligPut_(mem, c, i, 10, mem.inicio && !ini ? mem.inicio : mesEnt)) campos['Início'] = true;
    }
  });
  const nomes = Object.keys(campos);
  if (nomes.length && !/criada|movida/.test(res)) { mem.tambem.push('Rateio: ' + nomes.join(', ').toLowerCase().replace('cpf/cnpj', 'CPF/CNPJ')); if (!res) res = 'atualizada'; }
  return res;
}

/** Cadastro → Cobranças: a entrada no rateio e o plano ficam iguais nas colunas "ajuste manual" (apagar no cadastro apaga lá também:
 *  volta a valer a planilha de controle) e as cobranças do cliente são recalculadas. */
function ligarCobrancas_(a, c, mem) {
  const novo = !a, ex = novo ? mem.exDono : null; a = a || ex || {};   // ex = quem cancelou e tinha esta UC: o plano, a entrada e a anotação dele não passam para o cliente novo
  const mud = k => String(a[k] == null ? '' : a[k]) !== String(c[k] == null ? '' : c[k]);
  const plano = ['descPct', 'descSobre', 'vlKwh', 'parcela', 'gerExt'].filter(mud), ent = mud('entrada'), num = mud('uc') || mud('ucAntiga');
  if (!plano.length && !ent && !num && !ex) return;
  // o plano só entra na conta quando o portal calcula as cobranças (Config!B11); a UC liga a cobrança do GDASH ao cliente
  if (plano.length && mem.calcPortal === undefined) mem.calcPortal = cobCalcPortalLigado_();
  if ((num && !novo) || (plano.length && mem.calcPortal)) mem.regerar = true;
  if (mem.semManual && (mem.lote || (!ent && !ex))) return;
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_COB_CLI), meus = [c.uc, c.ucAntiga].map(ligDig_).filter(u => u.length >= 7);
  if (!sh || !meus.length) return;
  const o = lerAbaCob_(sh).find(x => [x['UC (chave)'], x['UC'], x['UC antiga']].map(ligDig_).some(u => u.length >= 7 && meus.indexOf(u) >= 0));
  if (!o) {   // só existe no portal: a UC do cadastro é a chave das cobranças dele
    if (!novo && ligDig_(a.uc).length >= 7 && ligDig_(c.uc).length >= 7 && ligDig_(a.uc) !== ligDig_(c.uc)) { const x = {}; x[ligDig_(a.uc)] = ligDig_(c.uc); cobTrocaChaves_(x); }
    return;
  }
  if (!mem.semManual) {   // a ficha das Cobranças já gravou estas colunas ela mesma
    const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim());
    const put = (n, v, fmt) => { const j = cab.indexOf(n); if (j < 0) return; const cel = sh.getRange(o._linha, j + 1); cel.setValue(v); if (fmt) cel.setNumberFormat(fmt); };
    const n = x => String(x == null ? '' : x).trim() === '' ? '' : Number(String(x).replace(',', '.'));
    if (ent || ex) put('Entrada no rateio (ajuste manual)', c.entrada ? new Date(Number(c.entrada.slice(0, 4)), Number(c.entrada.slice(5, 7)) - 1, Number(c.entrada.slice(8, 10)), 12) : '', 'dd/MM/yyyy');
    if (ex || mud('descPct')) { const p = n(c.descPct); put('Desconto % (ajuste manual)', p === '' ? '' : (p > 1 ? p / 100 : p)); }
    if (ex || mud('descSobre')) put('Desconto sobre (ajuste manual)', c.descSobre || '');
    if (ex || mud('vlKwh')) put('R$/kWh investidor (ajuste manual)', n(c.vlKwh));
    const quais = [ent && 'entrada no rateio', plano.length && 'plano'].filter(Boolean), nota = String(o['Anotação'] == null ? '' : o['Anotação']).trim();
    if (ex) { if (nota && nota.indexOf('(' + ex.nome + ') ') !== 0) put('Anotação', '(' + ex.nome + ') ' + nota); mem.tambem.push('Cobranças: as novas saem no nome de ' + c.nome + ' e as antigas continuam no de ' + ex.nome); }
    else if (quais.length) mem.tambem.push('Cobranças: ' + quais.join(' e '));
  }
  if ((ent || ex) && !mem.lote) cobRecalc_(String(o['UC (chave)']));
}

/** O que mudou no próprio cadastro, campo a campo. */
function cadastroHist_(a, c, mem) {
  if (!a) { ligHist_(mem, c, 'Cadastro', 'Cliente cadastrado', '', c.nome); return; }
  const so = [];
  CAMPOS_CADASTRO.concat(CAMPOS_CADASTRO_EXTRA).forEach(k => {
    if (k === 'origem' || String(a[k] || '') === String(c[k] || '')) return;
    if (k === 'ug' && String(a.usina || '') !== String(c.usina || '')) return;   // trocou de usina: o nome dela já conta
    if (mem.curto && !a[k]) so.push(cadNome_(k)); else ligHist_(mem, c, 'Cadastro', cadNome_(k), a[k], c[k]);
  });
  if (so.length) ligHist_(mem, c, 'Cadastro', 'Campos vazios preenchidos', '', so.join(', '));
}

/**
 * O cadastro mudou: leva para o Rateio e para as Cobranças e anota no histórico. Chame depois de gravar a linha do cadastro.
 * a = cadastroObj_ de antes (null = cliente novo), c = cadastroObj_ de agora. mem.lote = várias mudanças juntas: quem chama termina com ligFim_.
 * mem.semRateio = a mudança veio do próprio Rateio.
 */
function cadastroLigar_(a, c, mem) {
  cadastroHist_(a, c, mem);
  let rateio = '';
  if (!mem.semRateio) try { rateio = ligarRateio_(a, c, mem); } catch (e) { console.error('Cadastro → rateio: ' + e.message); mem.tambem.push('⚠️ não consegui acertar o Rateio: ' + e.message); }
  try { ligarCobrancas_(a, c, mem); } catch (e) { console.error('Cadastro → cobranças: ' + e.message); mem.tambem.push('⚠️ não consegui acertar as Cobranças: ' + e.message); }
  mem.exDono = null;
  if (!mem.lote) ligFim_(mem);
  return rateio;
}

/** Escreve o que ficou na memória: as linhas do Rateio que mudaram, as novas e o histórico. */
function ligGravar_(mem) {
  const B = mem.benef, cel = (x, k) => (k === 0 || k === 1 || k === 3) && typeof x === 'string' && /^\d+$/.test(x) ? "'" + x : limpa(x);   // UC e CPF só com números continuam texto (senão a planilha tira o zero da frente)
  if (B) {
    Object.keys(B.mudou).map(Number).forEach(i => { if (i < B.n0) B.sh.getRange(i + 2, 1, 1, B.larg).setValues([B.v[i].map(cel)]); });
    const novas = B.v.slice(B.n0);
    if (novas.length) B.sh.getRange(B.n0 + 2, 1, novas.length, B.larg).setValues(novas.map(r => r.map(cel)));
    B.n0 = B.v.length; B.mudou = {};
  }
  if (!mem.hist.length) return;
  const l = mem.hist; mem.hist = [];
  try {   // o histórico nunca impede a mudança
    const sh = abaCob_(ABA_CAD_HIST, COLS_CAD_HIST);
    if (sh.getLastRow() > LIG_HIST_MAX_) sh.deleteRows(2, 3000);
    const l0 = sh.getLastRow() + 1;
    sh.getRange(l0, 2, l.length, COLS_CAD_HIST.length - 1).setNumberFormat('@');
    sh.getRange(l0, 1, l.length, COLS_CAD_HIST.length).setValues(l.map(r => r.map(limpa)));
    sh.getRange(l0, 1, l.length, 1).setNumberFormat('dd/MM/yyyy HH:mm');
  } catch (e) { console.error('Histórico do cadastro: ' + e.message); }
}
function ligFim_(mem) {
  ligGravar_(mem);
  try { CacheService.getScriptCache().remove('tipos_uc_v2'); } catch (e) {}   // a etiqueta USINA/BENEFICIÁRIA e a usina de cada UC
  if (mem.regerar && !mem.semGerar) { mem.regerar = false; try { cobPortalGerar_(); } catch (e) { console.error('Cobranças do portal: ' + e.message); } }   // o plano ou a UC mudou: recalcula
}

/** Devolve uma função: nome do investidor → { ug, nome } da aba Rateio Usinas (nome igual ou, se só uma começa igual, ela); null = não achei. */
function usinaPorNome_() {
  const us = {}, N = x => normAba_(limparNome(x) || x);
  try { ratLer_('usinas').forEach(u => { if (String(u.ug || '').trim() && N(u.nome)) us[N(u.nome)] = { ug: String(u.ug).trim(), nome: String(u.nome).trim() }; }); } catch (e) {}
  return nome => {
    const k = N(nome); if (!k) return null; if (us[k]) return us[k];
    const ks = Object.keys(us).filter(n => n.indexOf(k) === 0 || k.indexOf(n) === 0); return ks.length === 1 ? us[ks[0]] : null;
  };
}

/** O número de um cliente mudou (UC antiga → nova): o que o portal marcou nas cobranças dele com a chave antiga passa para a nova.
 *  troca = { 'chave antiga': 'chave nova' }. Uma cobrança que já existe com a chave nova não é tocada. */
function cobTrocaChaves_(troca) {
  if (!Object.keys(troca).length) return;
  const ss = SpreadsheetApp.getActive();
  [[ABA_COB_AND, ['Chave', 'UC (chave)']], [ABA_COB_PORTAL, ['Chave', 'UC (chave)']], [ABA_ASAAS, ['UC (chave)', 'Outras cobranças (acordo)']], [ABA_RGE_PIX, ['Cobrança (chave)']]].forEach(x => {
    const sh = ss.getSheetByName(x[0]), n = sh ? sh.getLastRow() - 1 : 0; if (n < 1) return;
    const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(y => String(y).trim()), cs = x[1].map(c => cab.indexOf(c)).filter(j => j >= 0);
    const cols = cs.map(j => sh.getRange(2, j + 1, n, 1).getValues().map(r => String(r[0] == null ? '' : r[0]).trim())), ja = {}; if (!cs.length) return;
    if (x[1][0] === 'Chave') cols[0].forEach(v => { ja[v] = true; });
    const nova = v => v.split(',').map(p => { const q = p.trim().split('|'); return troca[q[0]] ? [troca[q[0]]].concat(q.slice(1)).join('|') : p.trim(); }).join(',');
    for (let i = 0; i < n; i++) {
      if (x[1][0] === 'Chave' && nova(cols[0][i]) !== cols[0][i] && ja[nova(cols[0][i])]) continue;
      cols.forEach((l, c) => { const v = nova(l[i]); if (v !== l[i] && l[i]) sh.getRange(i + 2, cs[c] + 1).setNumberFormat('@').setValue(v); });
    }
  });
}

/**
 * O que a equipe mudou na planilha de controle desde a última cópia vai para o cadastro do portal (e dele para o Rateio). Compara a cópia
 * anterior com a leitura de agora: o que já era diferente antes não muda sozinho, fica na lista de diferenças (Tabela de clientes).
 *  - status, usina (INVESTIDOR), nome, telefone, responsável, cidade, vendedor e Anexo G acompanham quando no cadastro estavam vazios ou iguais ao antigo;
 *  - o status também anda para a frente (ANDAMENTO → CONECTADO, cancelado), mesmo que no cadastro estivesse em outro ponto do caminho;
 *  - plano: só quando o cadastro tinha o mesmo da ASSINATURA · NOVA UC: o número antigo vira a "UC antiga" · cliente novo na aba CLIENTES: entra no cadastro.
 *  - UC de quem cancelou aqui que passou para outra pessoa lá: cliente novo (o cancelado fica como está). O que é do cancelado nunca muda o cliente novo da mesma UC.
 * Muita coisa de uma vez (uma coluna inteira trocada, uma aba com problema) não é aplicada: aparece nas diferenças e num aviso.
 * antes = { chave: linha da cópia anterior }; as colunas "ajuste manual" dela acompanham o cadastro. Devolve { mudou: [texto], avisos: [texto] }.
 */
function cadastroDaPlanilha_(antes, clientes) {
  const out = { mudou: [], avisos: [] }; if (!Object.keys(antes).length) return out;   // primeira cópia: não há com o que comparar
  const dig = ligDig_, N = normAba_, NU = x => N(limparNome(x) || x), t = x => String(x == null ? '' : x).trim(), tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : '', n = x => typeof x === 'number' && isFinite(x) ? x : null, perto = (a, b) => a != null && b != null && Math.abs(a - b) < 0.00005;
  const dataDe = s => s ? new Date(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)), 12) : '';
  const sh = abaCadastro_(), base = { sh: sh, linhas: cadastroLinhas_(sh) }, usinaDe = usinaPorNome_(), muda = [], novos = [];
  clientes.forEach(c => {
    const a = antes[c.k], i = cadastroAcha_(base.linhas, [c.k, c.uc, c.ucA], c.n), outro = i >= 0 && cadastroDe_(base.linhas, [c.k, c.uc, c.ucA], c.n) < 0;
    if (!a) { if ((i < 0 || outro) && !c.semCad && dig(c.uc).length >= 7 && !ligCanc_(c.stCli)) novos.push(c); return; }   // apareceu agora na aba CLIENTES
    if (i < 0) return;
    if (outro) { if (!ligCanc_(c.stCli) && (NU(a['Cliente']) !== NU(c.n) || ligCanc_(a['Status na CLIENTES']))) novos.push(c); return; }   // a linha de quem cancelou agora é de outra pessoa
    const o = cadastroObj_(base.linhas[i]), campos = {};
    [['nome', a['Cliente'], c.n, N], ['telefone', a['Telefone'], c.tel, dig], ['responsavel', a['Responsável'], c.resp, N], ['cidade', a['Cidade'], c.cid, N], ['vendedor', a['Vendedor'], c.vend, N],
      ['entrada', iso(a['Anexo G (planilha de controle)']), c.anexo, t]].forEach(x => {
      if (x[3](x[1]) === x[3](x[2])) return;   // não mudou na planilha
      const v = ligSegue_(o[x[0]], x[1], x[2], x[3]); if (v !== null) campos[x[0]] = t(v);
    });
    const sA = N(a['Status na CLIENTES']), sN = N(c.stCli), sC = N(o.status), nC = statusNivel_(sC);
    if (sN && sA !== sN && sC !== sN && (!sC || sC === sA || (nC >= 0 && nC !== 9 && statusNivel_(sN) > nC))) campos.status = t(c.stCli);
    if (c.inv && NU(a['Investidor']) !== NU(c.inv)) {
      const us = usinaDe(c.inv), uA = usinaDe(a['Investidor']);
      if ((!o.usina && !dig(o.ug)) || (uA && dig(uA.ug) === dig(o.ug)) || (o.usina && NU(o.usina) === NU(a['Investidor']))) {
        if (!us) out.avisos.push('Cadastro: ' + (c.n || c.k) + ' passou para a usina ' + c.inv + ' na planilha de controle, mas ela não está no Rateio (aba Rateio Usinas)');
        else if (dig(us.ug) !== dig(o.ug)) { campos.ug = us.ug; campos.usina = us.nome; }
      }
    }
    const pc = planoCadastro_(o), pl = c.plano || {};
    if (pc) {
      const pA = n(a['Desconto % (ASSINATURA)']), vA = n(a['R$/kWh investidor (ASSINATURA)']), bA = t(a['Desconto sobre (ASSINATURA)']).toLowerCase();
      if (n(pl.pct) != null && !perto(pA, pl.pct) && perto(pc.pct, pA)) campos.descPct = String(Math.round(pl.pct * 10000) / 100);
      if (n(pl.vlKwh) != null && !perto(vA, pl.vlKwh) && perto(pc.vlKwh, vA)) campos.vlKwh = String(pl.vlKwh);
      if (pl.sobre && bA && pl.sobre !== bA && pc.sobre === bA) campos.descSobre = pl.sobre;
    }
    // a RGE deu o número novo e a planilha já tem: o cadastro, que estava com o antigo, também passa a ter
    if (dig(c.ucA).length >= 7 && dig(c.uc).length >= 7 && dig(c.uc) !== dig(c.ucA) && dig(o.uc) === dig(c.ucA) && dig(a['UC']) !== dig(c.uc) && cadastroAcha_(base.linhas, c.uc) < 0) {
      campos.uc = t(c.uc); if (!dig(o.ucAntiga)) campos.ucAntiga = dig(o.uc);
    }
    if (Object.keys(campos).length) muda.push({ i: i, a: a, campos: campos });
  });
  if (!muda.length && !novos.length) return out;
  const limite = Math.max(12, Math.ceil(clientes.length * 0.2));
  if (muda.length > limite || novos.length > limite) {
    out.avisos.push('Cadastro: a planilha de controle mudou para ' + (muda.length + novos.length) + ' clientes de uma vez, então não levei sozinho. Veja em Clientes → Tabela de clientes → Diferenças com a planilha');
    return out;
  }
  const mem = ligMem_({ nome: 'Planilha de controle' }, 'mudou na planilha de controle'); mem.lote = mem.semManual = mem.semGerar = true;
  muda.forEach(x => {
    const r = cadastroMudar_(base, x.i, x.campos, mem); if (!r) return;
    const A = r.antes, D = r.depois, f = s => { const v = Number(String(s).replace(',', '.')); return t(s) === '' || !isFinite(v) ? null : v > 1 ? v / 100 : v; }, a = x.a;
    // as colunas "ajuste manual" são a cópia do cadastro nas Cobranças: acompanham se estavam iguais a ele
    if (A.entrada !== D.entrada && A.entrada && iso(a['Entrada no rateio (ajuste manual)']) === A.entrada) a['Entrada no rateio (ajuste manual)'] = dataDe(D.entrada);
    if (A.descPct !== D.descPct && perto(n(a['Desconto % (ajuste manual)']), f(A.descPct))) a['Desconto % (ajuste manual)'] = f(D.descPct);
    if (A.descSobre !== D.descSobre && t(a['Desconto sobre (ajuste manual)']) && t(a['Desconto sobre (ajuste manual)']) === A.descSobre) a['Desconto sobre (ajuste manual)'] = D.descSobre;
    if (A.vlKwh !== D.vlKwh && perto(n(a['R$/kWh investidor (ajuste manual)']), n(Number(A.vlKwh)))) a['R$/kWh investidor (ajuste manual)'] = Number(D.vlKwh);
    const quais = Object.keys(x.campos).filter(k => k !== 'ug' && k !== 'vlKwh');
    if (quais.length) out.mudou.push(D.nome + ': ' + quais.map(k => cadNome_(k).replace(/ \(.*$/, '').toLowerCase().replace(/^uc/, 'UC') + ' ' + (k === 'entrada' ? D[k].split('-').reverse().join('/') : D[k])).join(', '));
  });
  novos.forEach(c => {
    if (cadastroDe_(base.linhas, [c.uc, c.ucA], c.n) >= 0) return;
    const us = usinaDe(c.inv), ex = donoAntes_(base.linhas, [c.uc, c.ucA]), a = antes[c.k];
    // a data do Anexo G que ficou na linha pode ser a do cliente antigo
    cadastroMudar_(base, -1, { nome: t(c.n), telefone: t(c.tel), cidade: t(c.cid), uc: t(c.uc), distribuidora: 'RGE', vendedor: t(c.vend), ucAntiga: t(c.ucA), ug: us ? us.ug : '', usina: us ? us.nome : t(c.inv),
      status: t(c.stCli), entrada: ex && c.anexo === ex.entrada ? '' : c.anexo || '', responsavel: t(c.resp), origem: 'Planilha de controle' }, mem);
    if (ex && a) {   // o que estava escrito nas Cobranças era do cliente antigo
      ['Entrada no rateio (ajuste manual)', 'Desconto % (ajuste manual)', 'Desconto sobre (ajuste manual)', 'R$/kWh investidor (ajuste manual)'].forEach(k => { a[k] = ''; });
      if (t(a['Anotação']) && t(a['Anotação']).indexOf('(' + ex.nome + ') ') !== 0) a['Anotação'] = '(' + ex.nome + ') ' + t(a['Anotação']);
    }
    out.mudou.push(t(c.n) + ': cliente novo, cadastrado no portal' + (ex ? ' (a UC era de ' + ex.nome + ')' : ''));
  });
  ligFim_(mem);
  return out;
}

/** Cliente sem usina no cadastro que o Rateio já põe em uma (e só uma) usina: o cadastro passa a dizer qual é. Só preenche o que está em branco, até 40 por vez (roda de hora em hora). */
function cadastroUsinaDoRateio_() {
  const dig = ligDig_, vivas = {}, hoje = ligMem_({}, '').hoje, tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone(), nomes = {};
  ratLer_('usinas').forEach(u => { nomes[dig(u.ug)] = String(u.nome || '').trim(); });
  ratLer_('benef').forEach(b => { const u = dig(b.uc), fim = Number(ratMes_(b.termino, tz)) || 0; if (u.length >= 7 && dig(b.ug) && !(fim && fim < hoje)) (vivas[u] = vivas[u] || {})[dig(b.ug)] = b; });
  if (!Object.keys(vivas).length) return 0;
  const sh = abaCadastro_(), base = { sh: sh, linhas: cadastroLinhas_(sh) }, mem = ligMem_({ nome: 'Rateio' }, 'a usina que o Rateio já tinha'); let n = 0;
  mem.lote = mem.semRateio = true;
  base.linhas.forEach((r, i) => {
    const c = cadastroObj_(r); if (n >= 40 || !c.id || dig(c.ug) || ligCanc_(c.status)) return;
    const l = {}; [c.uc, c.ucAntiga].map(dig).filter(u => u.length >= 7).forEach(u => Object.assign(l, vivas[u] || {}));
    const ks = Object.keys(l); if (ks.length !== 1) return;
    const nome = nomes[ks[0]] || String(l[ks[0]].nomeUg || '').trim();
    if (c.usina && normAba_(limparNome(c.usina) || c.usina) !== normAba_(limparNome(nome) || nome)) return;   // o cadastro diz outra: é diferença, para uma pessoa resolver
    if (cadastroAcha_(base.linhas, [c.uc, c.ucAntiga]) !== i) return;   // a UC já é de outro cliente
    if (cadastroMudar_(base, i, { ug: String(l[ks[0]].ug).trim(), usina: nome }, mem)) n++;
  });
  if (n) ligFim_(mem);
  return n;
}

/** Acha a linha do cadastro (índice, base 0) por qualquer número da UC. -1 = não está. A UC que trocou de dono tem dois cadastros: vale o que não foi
 *  cancelado (se todos foram, o último). Com o nome (o da linha da planilha de controle, que ainda pode ser a do dono antigo), vale o que mais parece. */
function cadastroAcha_(linhas, ucs, nome) {
  const l = cadastrosDaUc_(linhas, ucs); if (l.length < 2) return l.length ? l[0] : -1;
  const viva = l.filter(i => !ligCanc_(linhas[i][CAD_X_ + 3])), atual = viva.length ? viva[0] : l[l.length - 1], p = i => nomeParece_(linhas[i][3], nome);
  return nome === undefined ? atual : l.reduce((m, i) => p(i) > p(m) ? i : m, atual);
}
/** O mesmo, para quem vai escrever o cliente deste nome: -1 também quando a UC só está no cadastro de quem cancelou e o nome (ou o CPF/CNPJ) é de outra pessoa (é cliente novo). */
function cadastroDe_(linhas, ucs, nome, doc) {
  const i = cadastroAcha_(linhas, ucs, nome);
  return i >= 0 && ligCanc_(linhas[i][CAD_X_ + 3]) && outraPessoa_(cadastroObj_(linhas[i]), nome, doc) ? -1 : i;
}

/**
 * Muda alguns campos de um cliente do cadastro (ou cria, com novo = {campos}) e leva a mudança adiante. Uma porta só para o Rateio, o termo,
 * as faturas e a planilha de controle escreverem no cadastro. campos: textos como os de cadastroObj_ (entrada em AAAA-MM-DD).
 * base = { sh, linhas } já lidos (as linhas ficam atualizadas). Devolve { antes, depois, rateio } ou null se nada mudou.
 */
function cadastroMudar_(base, i, campos, mem) {
  const t = x => String(x == null ? '' : x).trim(), sh = base.sh, novo = i < 0;
  const antes = novo ? null : cadastroObj_(base.linhas[i]);
  if (novo && !ligCanc_(campos.status)) { const ex = donoAntes_(base.linhas, [campos.uc, campos.ucAntiga]); if (ex) { campos = Object.assign({}, campos); ucsDoAntigo_(campos, ex); } }
  const mudam = Object.keys(campos).filter(k => (CAMPOS_CADASTRO.indexOf(k) >= 0 || CAMPOS_CADASTRO_EXTRA.indexOf(k) >= 0) && t(campos[k]) !== (novo ? '' : t(antes[k])));
  if (!mudam.length) return null;
  // a UC era de um cliente que cancelou? (o Rateio e as Cobranças dele não passam para o novo)
  const vira = k => mudam.indexOf(k) >= 0 ? campos[k] : novo ? '' : antes[k];
  mem.exDono = !ligCanc_(vira('status')) && (novo || mudam.indexOf('uc') >= 0) ? donoAntes_(base.linhas, [vira('uc'), vira('ucAntiga')], antes && antes.id) : null;
  const cel = (k, v) => {
    if (t(v) === '') return '';
    if (k === 'entrada') return new Date(Number(v.slice(0, 4)), Number(v.slice(5, 7)) - 1, Number(v.slice(8, 10)), 12);
    if (k === 'descPct' || k === 'vlKwh' || k === 'consumo') return Number(String(v).replace(',', '.'));
    return limpa(t(v));
  };
  const agora = new Date(), colDe = k => { const j = CAMPOS_CADASTRO.indexOf(k); return j >= 0 ? 3 + j : CAD_X_ + CAMPOS_CADASTRO_EXTRA.indexOf(k); };
  const TEXTO = ['doc', 'telefone', 'cep', 'uc', 'ucAntiga', 'ug'];   // senão a planilha tira o zero da frente ou transforma em número
  const r = novo ? COLS_CADASTRO.map(() => '') : base.linhas[i].slice();
  if (novo) { r[0] = 'C' + Utilities.getUuid().replace(/-/g, '').slice(0, 9).toUpperCase(); r[1] = agora; r[2] = mem.quem; }
  else { r[15] = agora; r[16] = mem.quem; }
  mudam.forEach(k => { r[colDe(k)] = cel(k, campos[k]); });
  const l = novo ? sh.getLastRow() + 1 : i + 2;
  if (novo) {
    sh.getRange(l, 4, 1, 12).setNumberFormat('@'); ['ucAntiga', 'ug'].forEach(k => sh.getRange(l, colDe(k) + 1).setNumberFormat('@'));
    sh.getRange(l, 1, 1, r.length).setValues([r]);
    sh.getRange(l, colDe('entrada') + 1).setNumberFormat('dd/MM/yyyy');
  } else {   // só as células que mudaram: o resto da linha não é reescrito
    mudam.forEach(k => { const x = sh.getRange(l, colDe(k) + 1); if (k === 'entrada') x.setNumberFormat('dd/MM/yyyy'); else if (TEXTO.indexOf(k) >= 0) x.setNumberFormat('@'); x.setValue(r[colDe(k)]); });
    sh.getRange(l, 16, 1, 2).setValues([[agora, mem.quem]]);
  }
  if (novo) base.linhas.push(r); else base.linhas[i] = r;
  if (mem.contaCadastro) mem.tambem.push('Cadastro do cliente: ' + (novo ? 'cadastrado' : mudam.map(k => cadNome_(k).replace(/ \(.*$/, '')).filter((n, k, l) => l.indexOf(n) === k && n !== 'UC geradora').join(', ').toLowerCase().replace('uc ', 'UC ').replace('cpf/cnpj', 'CPF/CNPJ')));
  // relê do que ficou na memória (os textos com apóstrofo voltam sem ele na próxima leitura)
  const depois = cadastroObj_(r.map(x => typeof x === 'string' && x[0] === "'" ? x.slice(1) : x));
  return { antes: antes, depois: depois, rateio: cadastroLigar_(antes, depois, mem) };
}

/** Status que o portal muda sozinho (termo gerado, termo assinado): só anda para a frente. ANDAMENTO, CONECTADO, cancelado ou outro texto ficam. */
function cadastroStatus_(uc, status, usuario, causa) {
  const sh = abaCadastro_(), base = { sh: sh, linhas: cadastroLinhas_(sh) }, i = cadastroAcha_(base.linhas, uc);
  if (i < 0) return 'nao achei';
  const n = statusNivel_(cadastroObj_(base.linhas[i]).status), m = statusNivel_(status);
  if (n < 0 || n >= m) return 'mantido';
  cadastroMudar_(base, i, { status: status }, ligMem_(usuario, causa));
  return 'ok';
}

/** O que uma fatura lida sabe e está em branco neste cadastro: { doc, fornecimento, consumo } (só o que falta). */
function cadastroFaltaNa_(o, f) {
  const t = x => String(x == null ? '' : x).trim(), doc = docInteiro_(t(f.doc).replace(/^(CPF|CNPJ)\s*/i, '')), campos = {}, hist = historicoValido_(f.historico).slice(-12).filter(h => h.kwh > 0);
  if (!t(o.doc) && !/\*/.test(doc) && (cpfValido_(doc) || cnpjValido_(doc))) campos.doc = doc;   // número lido errado não entra (o cadastro não deixaria mais salvar)
  if (!t(o.fornecimento) && t(f.fornecimento)) campos.fornecimento = t(f.fornecimento);
  if (!ligNum_(o.consumo) && hist.length >= 6) campos.consumo = String(Math.round(hist.reduce((s, h) => s + h.kwh, 0) / hist.length));
  return campos;
}
/**
 * Cliente novo: o que o portal já sabe desta UC entra nos campos que ficaram em branco (a última fatura lida e a usina de quem já está no Rateio).
 * c = os campos digitados (muda ele mesmo). ex = quem cancelou e tinha esta UC (o CPF/CNPJ da conta que ainda está no nome dele não serve). Devolve os textos para a tela.
 */
function cadastroJaSabe_(c, ex) {
  const ucs = [c.uc, c.ucAntiga].map(ligDig_).filter(u => u.length >= 7), txt = [], nomes = { doc: 'CPF/CNPJ', fornecimento: 'fornecimento', consumo: 'consumo médio' };
  if (!ucs.length) return txt;
  try {
    const l = lerAbaCob_(SpreadsheetApp.getActive().getSheetByName('Faturas Lidas')).filter(o => ucs.indexOf(ligDig_(o['UC'])) >= 0 && !/^\[escaneado\]/.test(String(o['Arquivo'] || '')) && !/^usina/i.test(String(o['Tipo da UC'] || '')))
      .sort((a, b) => Number(ligDig_(b['Mês Ref (AAAAMM)'])) - Number(ligDig_(a['Mês Ref (AAAAMM)'])))[0];
    if (l) {
      const hist = []; String(l['Histórico 12 meses (kWh)'] || '').replace(/(\d{2})\/(\d{4}): ([\d.]+)/g, (x, m, a, k) => { hist.push({ mes: Number(a + m), kwh: Number(k) }); });
      const f = cadastroFaltaNa_(c, { doc: ex && nomeParece_(c.nome, l['Titular']) <= nomeParece_(ex.nome, l['Titular']) ? '' : l['CPF/CNPJ'], fornecimento: l['Tipo Fornecimento'], historico: hist }), ks = Object.keys(f);
      Object.assign(c, f);
      if (ks.length) txt.push('Cadastro: ' + ks.map(k => nomes[k]).join(', ') + ' pela fatura de ' + mesBR_(ligDig_(l['Mês Ref (AAAAMM)'])));
    }
  } catch (e) { console.error('Cliente novo × faturas lidas: ' + e.message); }
  try {
    const us = ligDig_(c.ug).length >= 7 || ligCanc_(c.status) ? [] : ratOndeEsta_(ucs).filter((x, i, a) => x.ug.length >= 7 && a.findIndex(y => y.ug === x.ug) === i);
    if (us.length === 1) {
      const u = ratLer_('usinas').find(x => ligDig_(x.ug) === us[0].ug) || {};
      c.ug = String(u.ug || us[0].ug).trim(); c.usina = String(u.nome || us[0].usina || '').trim();
      if (!ex) txt.push('Rateio: ele já recebe da usina ' + (c.usina || c.ug) + ' (ficou no cadastro)');   // com dono antigo, quem conta é o Rateio (ligarRateio_)
    }
  } catch (e) { console.error('Cliente novo × Rateio: ' + e.message); }
  return txt;
}

/**
 * Esta conta mostra que o cliente já recebe o crédito da OZZ? (o status passa a CONECTADO sozinho). Precisa de tudo isto:
 *  - status antes disso no caminho (vazio a ANDAMENTO): cancelado, CONECTADO e outro texto ficam;
 *  - energia injetada vinda de outra UC ("oUC"; a da placa do próprio cliente vem sem isso) ou, na conta sem as linhas, injetada com participação na geração;
 *  - num mês em que ele já estava no rateio (a entrada do cadastro ou o Início no Rateio) e com a usina conhecida;
 *  - nenhuma conta com essa energia antes de ele entrar: quem já recebia de outro lugar fica para uma pessoa conferir (Rateio → Ver problemas).
 */
function contaConecta_(o, f, mem, dn) {
  const n = statusNivel_(o.status), mes = Number(f.mes), num = x => typeof x === 'number' ? x : Number(String(x == null ? '' : x).trim() || NaN);
  const veio = (ouc, linhas, inj, part) => isFinite(ouc) && linhas > 0 ? ouc > 0 : inj > 0 && part > 0;
  if (n < 0 || n >= statusNivel_(STATUS_CONECTADO) || o.gerExt === 'sim' || !veio(num(f.injOuc), num(f.teValor), num(f.injetada), num(f.participacao))) return false;
  const ucs = ligUcs_(mem, [o.uc, o.ucAntiga]), B = ligBenef_(mem), am = (i, c) => Number(ratMes_(B.v[i][c], B.tz)) || 0;
  const nele = B.v.map((r, i) => i).filter(i => ucs.indexOf(ligDig_(B.v[i][0])) >= 0 && (!am(i, 11) || am(i, 11) >= mes) && !donoAntigo_(dn, B.v[i][5], ''));
  const desde = mesDeIso_(o.entrada) || nele.map(i => am(i, 10)).filter(Boolean).sort()[0]; if (!desde || mes < desde || (!nele.length && ligDig_(o.ug).length < 7)) return false;
  if (!mem.injDesde) {   // { UC: o primeiro mês com energia de outra UC } nas contas já guardadas
    mem.injDesde = {};
    lerAbaCob_(SpreadsheetApp.getActive().getSheetByName('Faturas Lidas')).forEach(x => {
      const u = ligDig_(x['UC']), m = Number(ligDig_(x['Mês Ref (AAAAMM)']));
      if (m && veio(num(x['Injetada de outra UC kWh']), num(x['TE R$']), num(x['Energia Injetada kWh']), num(x['Participação na Geração %'])) && !(mem.injDesde[u] <= m)) mem.injDesde[u] = m;
    });
  }
  return !!dn || !ucs.some(u => mem.injDesde[u] < desde);   // com dono antigo, as contas de antes são dele
}

/**
 * Fatura da RGE lida → cadastro do cliente: só o que está em branco (CPF/CNPJ quando a conta mostra inteiro, fornecimento e consumo médio).
 * Fatura escaneada não preenche nada (os números vieram da imagem) e usina não é cliente. Roda dentro da trava do Leitor.
 * A primeira conta com crédito também anda o status para CONECTADO (contaConecta_).
 * Devolve { completou, sem: [{ uc, nome, mes }], conectou: [nomes] } (sem = beneficiárias que não estão no cadastro).
 */
function cadastroDaFatura_(lista, usuario) {
  const sh = abaCadastro_(), base = { sh: sh, linhas: cadastroLinhas_(sh) }, out = { completou: 0, sem: [], conectou: [] }, visto = {}, t = x => String(x == null ? '' : x).trim();
  let tipos = {}; try { tipos = tiposUc_(); } catch (e) {}
  const dns = donosUc_(base.linhas);
  const mem = ligMem_(usuario, 'fatura da RGE lida'); mem.lote = mem.soCompleta = mem.semEntrar = mem.curto = mem.semManual = mem.semGerar = true;
  lista.slice().sort((a, b) => Number(b.mes) - Number(a.mes)).forEach(f => {   // a fatura mais nova de cada UC
    const uc = ligDig_(f.uc), tp = tipos[uc]; if (uc.length < 7 || !(Number(f.mes) > 200000) || visto[uc] || (tp && tp[0] === 'usina')) return;
    visto[uc] = true;
    const i = cadastroAcha_(base.linhas, uc);
    if (i < 0) { out.sem.push({ uc: t(f.uc), nome: t(f.titular), mes: Number(f.mes) }); return; }
    if (/^\[escaneado\]/.test(t(f.arquivo)) || f.ocr === true || f.ocr === 'true') return;
    const o = cadastroObj_(base.linhas[i]), dn = dns[uc];   // a UC trocou de dono e a conta ainda está no nome do antigo: o CPF/CNPJ dela não é deste cliente
    const campos = cadastroFaltaNa_(o, dn && dn.antigos.some(c => nomeParece_(c.nome, f.titular) >= nomeParece_(o.nome, f.titular)) ? Object.assign({}, f, { doc: '' }) : f);
    if (Object.keys(campos).length) out.completou++;
    if (contaConecta_(o, f, mem, dn)) { campos.status = STATUS_CONECTADO; out.conectou.push(o.nome); }
    cadastroMudar_(base, i, campos, mem);
  });
  ligFim_(mem);
  return out;
}

function cadastroListar(usuario) {
  const linhas = cadastroLinhas_(abaCadastro_()).filter(r => String(r[0]).trim() && String(r[3]).trim());
  const contrato = !!(usuario && PERFIS_[usuario.perfil] && PERFIS_[usuario.perfil].areas.indexOf('ana') >= 0);
  // R$/kWh do investidor é valor da empresa: só TI e Admin
  const clientes = linhas.map(cadastroObj_).map(c => { if (!contrato) delete c.vlKwh; return c; });
  // em que usina(s) o Rateio põe cada cliente (quando não é a do cadastro, a tela mostra)
  if (temRat_(usuario)) try {
    const em = {}, hoje = Number(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyyMM'));
    ratLer_('benef').forEach(b => { if (!(Number(b.termino) && Number(b.termino) < hoje)) { const u = ligDig_(b.uc); (em[u] = em[u] || []).push({ ug: ligDig_(b.ug), usina: b.nomeUg || b.ug }); } });
    clientes.forEach(c => { c.noRateio = [c.uc, c.ucAntiga].map(ligDig_).filter((u, i, l) => u.length >= 7 && l.indexOf(u) === i).reduce((l, u) => l.concat(em[u] || []), []); });
  } catch (e) { console.error('Cadastro × Rateio: ' + e.message); }
  let usinas = [];
  try { usinas = ratLer_('usinas').filter(u => String(u.ug || '').trim() && !String(u.inativa || '').trim()).map(u => ({ ug: String(u.ug).trim(), nome: String(u.nome || '').trim() })); } catch (e) {}
  return { ok: true, clientes: clientes, usinas: usinas, contrato: contrato };
}

/**
 * Cria (sem id) ou altera (com id) um cliente. Não deixa repetir a mesma UC (ou, sem UC, o mesmo documento), a não ser que ela seja de quem cancelou:
 * o antigo continua na tabela como cancelado e o novo passa a valer. A tela confirma antes (sem d.trocaDono volta { troca: { id, nome, status } }).
 */
function cadastroSalvar(d, usuario) {
  const txt = (v, max) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max || 200);
  const dig = v => String(v == null ? '' : v).replace(/\D/g, '');
  const novo = {};
  CAMPOS_CADASTRO.forEach(c => { novo[c] = txt(d[c], c === 'endereco' ? 300 : 200); });
  novo.uf = novo.uf.toUpperCase().slice(0, 2);
  novo.email = novo.email.toLowerCase();
  if (novo.nome.length < 3) return { ok: false, erro: 'informe o nome do cliente' };
  const nd = dig(novo.doc);
  if (nd && nd.length !== 11 && nd.length !== 14) return { ok: false, erro: 'o CPF precisa ter 11 dígitos e o CNPJ, 14' };
  if (novo.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(novo.email)) return { ok: false, erro: 'o e-mail parece incompleto' };
  // campos do cadastro único (versão 36)
  const ex = {};
  CAMPOS_CADASTRO_EXTRA.forEach(c => { ex[c] = txt(d[c], 200); });
  const numOk = (x, min, max) => x === '' || (isFinite(Number(x.replace(',', '.'))) && Number(x.replace(',', '.')) >= min && Number(x.replace(',', '.')) <= max);
  if (ex.entrada && !/^\d{4}-\d{2}-\d{2}$/.test(ex.entrada)) return { ok: false, erro: 'a data de entrada no rateio está inválida' };
  if (!numOk(ex.descPct, 0, 100)) return { ok: false, erro: 'o desconto precisa ser um número de 0 a 100' };
  if (!numOk(ex.vlKwh, 0, 10)) return { ok: false, erro: 'o R$/kWh do investidor parece errado' };
  if (!numOk(ex.consumo, 0, 10000000)) return { ok: false, erro: 'o consumo médio precisa ser um número' };
  if (ex.descSobre && !/^(total|injetado)$/.test(ex.descSobre)) ex.descSobre = '';
  ex.parcela = /^cliente$/i.test(ex.parcela || '') ? 'cliente' : '';
  ex.gerExt = /^sim$/i.test(ex.gerExt || '') ? 'sim' : '';
  const contrato = PERFIS_[usuario.perfil] && PERFIS_[usuario.perfil].areas.indexOf('ana') >= 0;

  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = abaCadastro_(), linhas = cadastroLinhas_(sh), id = txt(d.id, 40);
    const iAtual = id ? linhas.findIndex(r => String(r[0]) === id) : -1;
    if (id && iAtual < 0) return { ok: false, erro: 'esse cliente não existe mais (alguém pode ter excluído). Atualize a lista.' };
    // repetido: mesma UC; ou, sem UC, mesmo documento e mesmo nome
    const nu = dig(novo.uc), nomeN = novo.nome.toUpperCase();
    const na = dig(ex.ucAntiga), at = iAtual >= 0 ? cadastroObj_(linhas[iAtual]) : null, cancelado = ligCanc_(ex.status);
    const jaDele = !!at && [nu, na].every(u => u.length < 7 || dig(at.uc) === u || dig(at.ucAntiga) === u);   // as UCs já eram deste cliente
    const daUc = cadastrosDaUc_(linhas, [nu, na]).filter(i => i !== iAtual), vivo = daUc.find(i => !ligCanc_(linhas[i][CAD_X_ + 3]));
    const igual = nu.length >= 7 || !nd ? -1 : linhas.findIndex((r, i) => i !== iAtual && String(r[0]).trim() && dig(r[4]) === nd && dig(r[11]).length < 7 && String(r[3]).trim().toUpperCase() === nomeN);
    // a UC é de outro cliente: só passa quem saiu dela e continua cancelado, ou quem entra no lugar de quem cancelou
    const rep = daUc.length && !(jaDele && cancelado) && (vivo != null || cancelado) ? (vivo != null ? vivo : daUc[0]) : igual;
    if (rep >= 0) return { ok: false, erro: (nu.length >= 7 ? 'essa UC já está cadastrada para ' : 'esse cliente já está cadastrado: ') + String(linhas[rep][3]) +
      (jaDele && vivo != null && ligCanc_(at.status) ? ' (ele entrou no lugar deste, que cancelou)' : ''), duplicado: String(linhas[rep][0]) };
    let exDono = null;
    if (daUc.length && !jaDele && !cancelado) {
      exDono = donoAntes_(linhas, [nu, na], id);
      const docs = [exDono.doc, novo.doc].map(x => cpfValido_(x) || cnpjValido_(x) ? ligDoc_(x) : ''), de = { id: exDono.id, nome: exDono.nome, status: exDono.status };
      if (docs[0] && docs[1] ? docs[0] === docs[1] : normAba_(limparNome(exDono.nome)) === normAba_(limparNome(novo.nome)))
        return { ok: false, erro: 'esse cliente já está no portal como ' + exDono.status + ': abra o cadastro dele e troque o status', duplicado: exDono.id, voltou: de };
      if (!d.trocaDono) return { ok: false, erro: 'essa UC era de ' + exDono.nome + ' (' + exDono.status + '): atualize a página e salve de novo para confirmar o cliente novo', duplicado: exDono.id, troca: de };
    }
    // a UC mudou da numeração velha da RGE (30… ou 40…) para a nova: a velha continua no cadastro (as faturas e a planilha antigas estão nela)
    const ucAntes = iAtual >= 0 ? dig(linhas[iAtual][11]) : '';
    if (!na && nu.length >= 7 && ucAntes !== nu && /^(30|40)\d{8}$/.test(ucAntes)) ex.ucAntiga = ucAntes;
    if (exDono) { const u = { uc: novo.uc, ucAntiga: ex.ucAntiga }; if (ucsDoAntigo_(u, exDono)) { novo.uc = u.uc; ex.ucAntiga = u.ucAntiga; } }
    // vendedor: só um nome da aba Usuários (não dá para digitar outro); o que já estava gravado pode continuar
    const vendAnt = iAtual >= 0 ? String(linhas[iAtual][3 + CAMPOS_CADASTRO.indexOf('vendedor')] || '').trim() : '';
    const nU = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
    if (novo.vendedor && novo.vendedor !== vendAnt && !nomesUsuarios_().some(u => nU(u.nome) === nU(novo.vendedor)))
      return { ok: false, erro: 'o vendedor precisa ser alguém da aba Usuários (escolha na lista)' };

    const agora = new Date(), quem = usuario.nome || usuario.email;
    // R$/kWh do investidor: quem não é TI/Admin não vê o campo, então o valor gravado continua
    if (!contrato) ex.vlKwh = iAtual >= 0 ? String(linhas[iAtual][CAD_X_ + CAMPOS_CADASTRO_EXTRA.indexOf('vlKwh')]) : '';
    // usina e entrada no rateio: quem não tem o Rateio (Administrativo) não vê nem muda; o que estava gravado continua
    if (!temRat_(usuario)) ['ug', 'usina', 'entrada'].forEach(c => {
      const v = iAtual >= 0 ? linhas[iAtual][CAD_X_ + CAMPOS_CADASTRO_EXTRA.indexOf(c)] : '';
      ex[c] = v instanceof Date ? Utilities.formatDate(v, 'America/Sao_Paulo', 'yyyy-MM-dd') : String(v == null ? '' : v).trim();
    });
    if (iAtual >= 0 && !ex.origem) ex.origem = String(linhas[iAtual][CAD_X_ + CAMPOS_CADASTRO_EXTRA.indexOf('origem')] || '');
    if (iAtual < 0 && !ex.origem) ex.origem = 'Portal';
    let jaSabia = [];
    if (iAtual < 0) { const c = Object.assign({}, novo, ex); jaSabia = cadastroJaSabe_(c, exDono); novo.doc = c.doc; ['fornecimento', 'consumo', 'ug', 'usina'].forEach(k => { ex[k] = String(c[k] == null ? '' : c[k]); }); }
    const valores = CAMPOS_CADASTRO.map(c => limpa(novo[c]));
    const extras = CAMPOS_CADASTRO_EXTRA.map(c => {
      const v = ex[c];
      if (c === 'entrada') return v ? new Date(Number(v.slice(0, 4)), Number(v.slice(5, 7)) - 1, Number(v.slice(8, 10)), 12) : '';
      if ((c === 'descPct' || c === 'vlKwh' || c === 'consumo') && v !== '') return Number(String(v).replace(',', '.'));
      return limpa(v);
    });
    let linha, saida;
    const antes = iAtual >= 0 ? cadastroObj_(linhas[iAtual]) : null;
    if (iAtual >= 0) {
      linha = iAtual + 2;
      sh.getRange(linha, 4, 1, 12).setNumberFormat('@').setValues([valores]);
      sh.getRange(linha, 16, 1, 2).setValues([[agora, quem]]);
      sh.getRange(linha, CAD_X_ + 1, 1, 1).setNumberFormat('@');
      sh.getRange(linha, CAD_X_ + 1, 1, extras.length).setValues([extras]);
      sh.getRange(linha, CAD_X_ + 1 + CAMPOS_CADASTRO_EXTRA.indexOf('entrada')).setNumberFormat('dd/MM/yyyy');
    } else {
      linha = sh.getLastRow() + 1;
      const novoId = 'C' + Utilities.getUuid().replace(/-/g, '').slice(0, 9).toUpperCase();
      sh.getRange(linha, 4, 1, 12).setNumberFormat('@');
      sh.getRange(linha, CAD_X_ + 1, 1, 1).setNumberFormat('@');
      sh.getRange(linha, 1, 1, COLS_CADASTRO.length).setValues([[novoId, agora, quem].concat(valores).concat(['', '']).concat(extras)]);
      sh.getRange(linha, CAD_X_ + 1 + CAMPOS_CADASTRO_EXTRA.indexOf('entrada')).setNumberFormat('dd/MM/yyyy');
    }
    saida = cadastroObj_(sh.getRange(linha, 1, 1, COLS_CADASTRO.length).getValues()[0]);
    // o que mudou vai para o Rateio e as Cobranças, e fica no histórico
    const mem = ligMem_(usuario, iAtual < 0 ? 'cliente cadastrado no portal' : 'cadastro do cliente'); mem.tambem = jaSabia; mem.exDono = exDono;
    if (exDono) { ligHist_(mem, saida, 'Cadastro', 'UC de outro cliente', exDono.nome + ' (' + exDono.status + ')', saida.nome); mem.tambem.unshift('Cadastro: ' + exDono.nome + ' continua na tabela, como ' + exDono.status); }
    const rateio = cadastroLigar_(antes, saida, mem);
    if (!contrato) delete saida.vlKwh;
    if (temRat_(usuario)) try { saida.noRateio = ratOndeEsta_([saida.uc, saida.ucAntiga]).map(x => ({ ug: x.ug, usina: x.usina || x.ug })); } catch (e) {}
    return { ok: true, cliente: saida, criado: iAtual < 0, rateio: rateio, tambem: ligAvisos_(mem, usuario) };
  } finally { lock.releaseLock(); }
}

/**
 * "Completar pela planilha de controle": usa a aba Cobranças Clientes (a cópia da planilha de controle que as Cobranças já fazem,
 * por isso é rápido) para completar os campos VAZIOS do cadastro e cadastrar os clientes que ainda não estão no portal
 * (menos os em cancelamento). Nunca apaga nem troca o que já está preenchido. aplicar = false só conta (prévia).
 * A usina vira UC geradora pelo nome do investidor (aba Rateio Usinas); o tipo de fornecimento vem da última fatura lida.
 */
function cadastroCompletar(aplicar, usuario) {
  const ss = SpreadsheetApp.getActive(), dig = v => String(v == null ? '' : v).replace(/\.0+$/, '').replace(/\D/g, '');
  const t = x => x instanceof Date ? x : String(x == null ? '' : x).trim();
  const fonte = lerAbaCob_(ss.getSheetByName(ABA_COB_CLI)).filter(o => dig(o['UC']).length >= 7 || dig(o['UC (chave)']).length >= 7);
  if (!fonte.length) return { ok: false, erro: 'a cópia da planilha de controle ainda não foi feita: abra Clientes → Cobranças e espere carregar (ou clique em Atualizar lá)' };
  const usinaDe = usinaPorNome_();   // usinas pelo nome do investidor
  // tipo de fornecimento: última fatura lida de cada UC
  const forn = {};
  lerAbaCob_(ss.getSheetByName('Faturas Lidas')).forEach(f => { if (String(f['Tipo Fornecimento'] || '').trim()) forn[dig(f['UC'])] = String(f['Tipo Fornecimento']).trim(); });
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, erro: 'a planilha está gravando outra coisa agora; tente de novo em 1 minuto' };
  try {
    const sh = abaCadastro_(), linhas = cadastroLinhas_(sh), larg = COLS_CADASTRO.length;
    const X = n => CAD_X_ + CAMPOS_CADASTRO_EXTRA.indexOf(n);
    const COL = { nome: 3, telefone: 5, cidade: 8, uc: 11, distribuidora: 12, vendedor: 14, ucAntiga: X('ucAntiga'), ug: X('ug'), usina: X('usina'),
      status: X('status'), entrada: X('entrada'), responsavel: X('responsavel'), fornecimento: X('fornecimento'), descPct: X('descPct'),
      descSobre: X('descSobre'), vlKwh: X('vlKwh') };
    const idx = {};   // as UCs que esta rodada vai cadastrar
    const res = { ok: true, aplicado: !!aplicar, completados: 0, campos: 0, novos: 0, cancelados: 0, exemplosNovos: [] }, mudou = {}, novas = [], antesDe = {};
    const agora = new Date(), quem = 'Planilha de controle (por ' + (usuario.nome || usuario.email || '?') + ')';
    fonte.forEach(o => {
      const uc = t(o['UC']) || t(o['UC (chave)']), ucA = t(o['UC antiga']), us0 = [uc, ucA, o['UC (chave)']], i = cadastroDe_(linhas, us0, o['Cliente']);
      const ex = i < 0 ? donoAntes_(linhas, us0) : null; if (ex) o = Object.assign({}, o, { 'Desconto % (ajuste manual)': '', 'Desconto sobre (ajuste manual)': '', 'R$/kWh investidor (ajuste manual)': '', 'Entrada no rateio (ajuste manual)': '' });   // eram de quem cancelou
      const n = x => typeof x === 'number' && isFinite(x) ? x : null;
      const pct = n(o['Desconto % (ajuste manual)']) != null ? n(o['Desconto % (ajuste manual)']) : n(o['Desconto % (ASSINATURA)']);
      const sob = t(o['Desconto sobre (ajuste manual)']) || t(o['Desconto sobre (ASSINATURA)']);
      const vl = n(o['R$/kWh investidor (ajuste manual)']) != null ? n(o['R$/kWh investidor (ajuste manual)']) : n(o['R$/kWh investidor (ASSINATURA)']);
      const ent = o['Entrada no rateio (ajuste manual)'] instanceof Date ? o['Entrada no rateio (ajuste manual)'] : (o['Anexo G (planilha de controle)'] instanceof Date ? o['Anexo G (planilha de controle)'] : '');
      const us = usinaDe(o['Investidor']);
      const val = { nome: t(o['Cliente']), telefone: t(o['Telefone']), cidade: t(o['Cidade']), uc: uc, distribuidora: 'RGE', vendedor: t(o['Vendedor']),
        ucAntiga: ucA, ug: us ? us.ug : '', usina: t(o['Investidor']), status: t(o['Status na CLIENTES']), entrada: ex && ent && Utilities.formatDate(ent, 'America/Sao_Paulo', 'yyyy-MM-dd') === ex.entrada ? '' : ent, responsavel: t(o['Responsável']),
        fornecimento: forn[dig(uc)] || forn[dig(ucA)] || '', descPct: pct == null ? '' : Math.round((pct > 1 ? pct : pct * 100) * 100) / 100,
        descSobre: /^(total|injetado)$/.test(sob) ? sob : '', vlKwh: vl == null ? '' : vl };
      if (us0.map(dig).some(u => u.length >= 7 && idx[u])) return;   // a mesma UC já vai ser cadastrada nesta rodada
      if (i >= 0) {
        const r = linhas[i]; let c = 0;
        if (!antesDe[i]) antesDe[i] = cadastroObj_(r);
        Object.keys(COL).forEach(f => { if ((r[COL[f]] === '' || r[COL[f]] == null) && val[f] !== '' && val[f] != null) { r[COL[f]] = val[f] instanceof Date ? val[f] : limpa(val[f]); c++; } });
        if (c) { res.completados++; res.campos += c; mudou[i] = true; }
        return;
      }
      if (/CANCEL/i.test(val.status)) { res.cancelados++; return; }
      const row = Array(larg).fill('');
      row[0] = 'C' + Utilities.getUuid().replace(/-/g, '').slice(0, 9).toUpperCase(); row[1] = agora; row[2] = quem;
      Object.keys(COL).forEach(f => { if (val[f] !== '' && val[f] != null) row[COL[f]] = val[f] instanceof Date ? val[f] : limpa(val[f]); });
      row[X('origem')] = 'Planilha de controle';
      novas.push(row); res.novos++; if (res.exemplosNovos.length < 6) res.exemplosNovos.push(val.nome);
      [uc, ucA].map(dig).filter(u => u.length >= 7).forEach(u => { idx[u] = true; });
    });
    if (aplicar) {
      const ii = Object.keys(mudou).map(Number);
      if (ii.length) {
        sh.getRange(2, CAD_X_ + 1, linhas.length, 1).setNumberFormat('@');
        ii.forEach(i => sh.getRange(i + 2, 1, 1, larg).setValues([linhas[i]]));
      }
      if (novas.length) {
        const l0 = sh.getLastRow() + 1;
        sh.getRange(l0, 4, novas.length, 12).setNumberFormat('@'); sh.getRange(l0, CAD_X_ + 1, novas.length, 1).setNumberFormat('@');
        sh.getRange(l0, 1, novas.length, larg).setValues(novas);
      }
      sh.getRange(2, X('entrada') + 1, Math.max(1, sh.getLastRow() - 1), 1).setNumberFormat('dd/MM/yyyy');
      // clientes com usina também vão para o Rateio (só quem não está em nenhuma: completar não tira nem troca ninguém de usina)
      let rat = 0;
      const mem = ligMem_({ nome: quem }, 'Completar pela planilha de controle'); mem.lote = mem.soCompleta = mem.curto = mem.semManual = true;
      cadastroLinhas_(sh).forEach((r, i) => {
        if (!String(r[0]).trim()) return;
        const c = cadastroObj_(r);
        if (i < linhas.length && !mudou[i]) { try { if (ligarRateio_(c, c, mem)) rat++; } catch (e) { console.error('Completar → rateio: ' + e.message); } }
        else { mem.exDono = i < linhas.length || ligCanc_(c.status) ? null : donoAntes_(linhas, [c.uc, c.ucAntiga]); if (cadastroLigar_(i < linhas.length ? antesDe[i] : null, c, mem)) rat++; }
      });
      ligFim_(mem);
      res.rateio = rat;
      console.log('Cadastro completado pela planilha de controle por ' + (usuario.email || '?') + ': ' + JSON.stringify(res));
    }
    return res;
  } finally { lock.releaseLock(); }
}

/**
 * Cadastro do portal × planilha de controle: onde os dois têm valores DIFERENTES para o mesmo cliente (a planilha pela cópia das Cobranças).
 * d.op: vazio = só ver · 'usar' = o valor da planilha vai para o cadastro (e dele para o Rateio e as Cobranças) ·
 *       'manter' = fica o do portal, e a diferença some da lista até a planilha mudar de novo. d.l = [{ id, campo }].
 * Quem não tem o Rateio não vê usina nem entrada; o R$/kWh do investidor, só TI e Admin.
 */
const CAD_DIF_ = { status: 'Status', usina: 'Usina / investidor', entrada: 'Entrada no rateio', uc: 'Unidade consumidora', ucAntiga: 'UC antiga', descPct: 'Desconto %', descSobre: 'Desconto sobre', vlKwh: 'R$/kWh investidor',
  telefone: 'Telefone', vendedor: 'Vendedor', responsavel: 'Responsável', cidade: 'Cidade', nome: 'Nome', contaDoc: 'CPF/CNPJ da conta da RGE', contaForn: 'Fornecimento da conta da RGE' };
/** As diferenças que alguém mandou manter: { 'id|campo': 'valor de lá|valor daqui' } (some da lista enquanto os dois continuarem os mesmos). */
function difMantidas_() {
  const m = {};
  lerAbaCob_(SpreadsheetApp.getActive().getSheetByName(ABA_CAD_HIST)).forEach(o => { const x = String(o['O que mudou']).match(/^Diferença mantida: (\w+)$/); if (x) m[String(o['ID do cadastro']).trim() + '|' + x[1]] = normAba_(o['De']) + '|' + normAba_(o['Para']); });
  return m;
}
function cadastroDif_(linhas, usuario) {
  const ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone(), dig = ligDig_, N = normAba_, NU = x => N(limparNome(x) || x), t = x => String(x == null ? '' : x).trim();
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : '', num = x => typeof x === 'number' && isFinite(x) ? x : null;
  const rat = temRat_(usuario), contrato = PERFIS_[usuario.perfil] && PERFIS_[usuario.perfil].areas.indexOf('ana') >= 0;
  const fonte = lerAbaCob_(ss.getSheetByName(ABA_COB_CLI)).filter(o => dig(o['UC (chave)']).length >= 7 || dig(o['UC']).length >= 7), usinaDe = usinaPorNome_(), mant = difMantidas_(), l = [], visto = {}, fora = [];
  fonte.forEach(o => {
    const us0 = [o['UC (chave)'], o['UC'], o['UC antiga']], i = cadastroAcha_(linhas, us0, o['Cliente']);
    if (i < 0 || (cadastroDe_(linhas, us0, o['Cliente']) < 0 && !ligCanc_(o['Status na CLIENTES']))) { if (!ligCanc_(o['Status na CLIENTES'])) fora.push(t(o['Cliente'])); return; }   // a de quem cancelou aqui e lá é de outra pessoa: falta cadastrar
    const c = cadastroObj_(linhas[i]); if (visto[c.id]) return; visto[c.id] = true;
    if (ligCanc_(c.status) && cadastroAcha_(linhas, us0) !== i) return;   // a planilha ainda tem o cliente antigo; aqui a UC já é de outro
    const pc = planoCadastro_(c) || {}, us = usinaDe(o['Investidor']), pct = num(o['Desconto % (ASSINATURA)']), vl = num(o['R$/kWh investidor (ASSINATURA)']), sob = t(o['Desconto sobre (ASSINATURA)']).toLowerCase();
    const poe = (campo, aqui, la, usar) => {   // usar = o valor que vai para o cadastro (false = não dá para usar)
      if (!t(aqui) || !t(la)) return; if (mant[c.id + '|' + campo] === N(la) + '|' + N(aqui)) return;
      l.push({ id: c.id, nome: c.nome, uc: c.uc || c.ucAntiga, campo: campo, rot: CAD_DIF_[campo], aqui: String(aqui), la: String(la), pode: usar !== false, v: usar === undefined || usar === false ? t(la) : usar });
    };
    const br = s => s.split('-').reverse().join('/'), virg = x => String(x).replace('.', ','), vend = [N(c.vendedor), N(o['Vendedor'])], tel = [dig(c.telefone).slice(-8), dig(o['Telefone']).slice(-8)];
    if (N(c.status) !== N(o['Status na CLIENTES'])) poe('status', c.status, t(o['Status na CLIENTES']));
    if (rat && (us ? dig(us.ug) !== dig(c.ug) && NU(us.nome) !== NU(c.usina) : NU(o['Investidor']) !== NU(c.usina))) poe('usina', c.usina || c.ug, t(o['Investidor']), us ? us : false);
    const ax = iso(o['Anexo G (planilha de controle)']); if (rat && ax && c.entrada && ax !== c.entrada) poe('entrada', br(c.entrada), br(ax), ax);
    // o número novo só na planilha: o do cadastro é o antigo
    if (dig(o['UC antiga']).length >= 7 && dig(o['UC']) !== dig(o['UC antiga']) && dig(c.uc) === dig(o['UC antiga'])) poe('uc', c.uc, t(o['UC']));
    else if (dig(c.ucAntiga) && dig(o['UC antiga']) && dig(c.ucAntiga) !== dig(o['UC antiga'])) poe('ucAntiga', c.ucAntiga, t(o['UC antiga']));
    if (pc.pct != null && pct != null && Math.abs(pc.pct - (pct > 1 ? pct / 100 : pct)) > 0.00005) poe('descPct', virg(Math.round(pc.pct * 10000) / 100) + '%', virg(Math.round((pct > 1 ? pct : pct * 100) * 100) / 100) + '%', String(Math.round((pct > 1 ? pct : pct * 100) * 100) / 100));
    if (pc.sobre && sob && pc.sobre !== sob) poe('descSobre', pc.sobre, sob);
    if (contrato && pc.vlKwh != null && vl != null && Math.abs(pc.vlKwh - vl) > 0.00005) poe('vlKwh', virg(pc.vlKwh), virg(vl), String(vl));
    if (tel[0] !== tel[1]) poe('telefone', c.telefone, t(o['Telefone']));
    if (vend[0].indexOf(vend[1]) !== 0 && vend[1].indexOf(vend[0]) !== 0) poe('vendedor', c.vendedor, t(o['Vendedor']));
    if (N(c.responsavel) !== N(o['Responsável'])) poe('responsavel', c.responsavel, t(o['Responsável']));
    if (N(c.cidade) !== N(o['Cidade'])) poe('cidade', c.cidade, t(o['Cidade']));
    if (N(c.nome) !== N(o['Cliente'])) poe('nome', c.nome, t(o['Cliente']));
  });
  const so = fonte.length ? linhas.filter(r => String(r[0]).trim()).map(cadastroObj_).filter(c => !visto[c.id] && /^CONECTAD/i.test(c.status)).map(c => ({ id: c.id, nome: c.nome, uc: c.uc || c.ucAntiga })) : [];
  return { l: l, fora: fora, so: so, fonte: fonte.length };
}
function cadastroDif(d, usuario) {
  const op = String(d.op || ''), pede = (Array.isArray(d.l) ? d.l : []).slice(0, 400), ver = extra => {
    const r = cadastroDif_(cadastroLinhas_(abaCadastro_()), usuario); let ult = null; try { ult = JSON.parse(PropertiesService.getScriptProperties().getProperty('CAD_PLANILHA') || 'null'); } catch (e) {}
    let sync = {}; try { sync = JSON.parse(PropertiesService.getScriptProperties().getProperty('COB_SYNC') || '{}'); } catch (e) {}
    r.l.forEach(x => { delete x.v; });
    return Object.assign({ ok: true, l: r.l, fora: r.fora.length, foraNomes: r.fora.slice(0, 12), so: r.so.slice(0, 60), copia: r.fonte ? sync.em || '' : '', semCopia: !r.fonte, ult: ult }, extra || {});
  };
  if (op !== 'usar' && op !== 'manter') return ver();
  if (!pede.length) return { ok: false, erro: 'escolha as diferenças' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'a planilha está gravando agora; tente de novo em 1 minuto' };
  try {
    const sh = abaCadastro_(), base = { sh: sh, linhas: cadastroLinhas_(sh) }, quer = {}, mem = ligMem_(usuario, op === 'usar' ? 'diferença com a planilha de controle' : 'conferiu a diferença com a planilha de controle'); let n = 0;
    pede.forEach(x => { quer[String(x.id) + '|' + String(x.campo)] = true; }); mem.lote = true;
    const por = {}; cadastroDif_(base.linhas, usuario).l.forEach(x => { if (quer[x.id + '|' + x.campo]) (por[x.id] = por[x.id] || []).push(x); });
    Object.keys(por).forEach(id => {
      const i = base.linhas.findIndex(r => String(r[0]) === id), campos = {};
      if (op === 'manter') { const c = cadastroObj_(base.linhas[i]); por[id].forEach(x => { ligHist_(mem, c, 'Cadastro', 'Diferença mantida: ' + x.campo, x.la, x.aqui); n++; }); return; }
      por[id].filter(x => x.pode).forEach(x => {
        n++;
        if (x.campo === 'usina') { campos.ug = x.v.ug; campos.usina = x.v.nome; }
        else if (x.campo === 'uc') { campos.uc = x.v; if (!ligDig_(base.linhas[i][CAD_X_])) campos.ucAntiga = ligDig_(x.aqui); }
        else campos[x.campo] = x.v;
      });
      if (campos.uc && cadastroAcha_(base.linhas.filter((r, k) => k !== i), campos.uc) >= 0) { delete campos.uc; delete campos.ucAntiga; n--; }
      cadastroMudar_(base, i, campos, mem);
    });
    ligFim_(mem);
    if (!n) return { ok: false, erro: 'nada para mudar: atualize a lista' };
    return ver({ n: n, tambem: ligAvisos_(mem, usuario), clientes: cadastroListar(usuario).clientes });
  } finally { lock.releaseLock(); }
}

/**
 * A última conta da RGE lida de cada cliente × o cadastro: o CPF/CNPJ e o tipo de fornecimento que estão diferentes nos dois. Só avisa: quem escolhe é
 * uma pessoa (cadastroConta). Devolve [{ id, mes, tit (titular na conta), doc, forn (o que a conta diz, só no que é diferente), docUsa (dá para usar o CPF/CNPJ
 * dela), antigo (a conta ainda está no nome de quem tinha a UC antes) }].
 *  - CPF escondido na conta (***.123.456-**): compara os números que aparecem; se não batem, avisa, mas não dá para usar o dela;
 *  - conta escaneada (números lidos da imagem), de usina ou de cliente cancelado não conta. so = só este cadastro (a ficha).
 */
function contaDif_(linhas, lidas, so) {
  const t = x => String(x == null ? '' : x).trim(), ult = {}, out = [], dns = donosUc_(linhas), por = cadastroPorUc_(linhas); let mant = null;
  (lidas || faturasLidas_()).forEach(o => {
    const u = ligDig_(o['UC']), m = Number(ligDig_(o['Mês Ref (AAAAMM)'])), d = t(o['CPF/CNPJ']), f = t(o['Tipo Fornecimento']);
    if (u.length < 7 || !(m > 200000) || (!d && !f) || /^usina/i.test(t(o['Tipo da UC'])) || /^\[escaneado\]/.test(t(o['Arquivo'])) || (ult[u] && ult[u].mes >= m)) return;
    ult[u] = { mes: m, doc: d, forn: f, tit: t(o['Titular']) };
  });
  linhas.forEach(r => {
    const c = cadastroObj_(r); if (!c.id || ligCanc_(c.status) || (so && c.id !== so)) return;
    const us = [c.uc, c.ucAntiga].map(ligDig_).filter(u => u.length >= 7), l = us.map(u => ult[u]).filter(Boolean).sort((a, b) => b.mes - a.mes)[0]; if (!l || !us.some(u => por[u].id === c.id)) return;
    const dn = us.map(u => dns[u]).filter(Boolean)[0]; if (dn && String(l.mes).replace(/^\d{4}/, '$&-') < dn.desde) return;   // a conta é de antes deste cliente
    const x = { id: c.id, mes: l.mes, tit: l.tit }, num = l.doc.replace(/^(CPF|CNPJ)\s*:?\s*/i, ''), meu = ligDig_(docInteiro_(c.doc)), ve = num.replace(/[^\d*]/g, '');
    const cheio = !/\*/.test(num), deLa = cheio ? docInteiro_(num) : num, vale = cheio && (cpfValido_(deLa) || cnpjValido_(deLa));
    if (meu && (cheio ? vale && ligDoc_(deLa) !== ligDoc_(meu) : /\d{3}/.test(ve) && (ve.length === 11 || ve.length === 14) && (ve.length !== meu.length || ve.split('').some((q, i) => q !== '*' && q !== meu[i])))) { x.doc = deLa; x.docUsa = vale; }
    if (ligForn_(l.forn) && ligForn_(c.fornecimento) && ligForn_(l.forn) !== ligForn_(c.fornecimento)) x.forn = l.forn;
    if (x.doc && dn && dn.antigos.some(a => (vale && ligDoc_(a.doc) === ligDoc_(deLa)) || nomeParece_(a.nome, l.tit) > nomeParece_(c.nome, l.tit))) { x.antigo = dn.antigos[0].nome; x.docUsa = false; }
    if (!x.doc && !x.forn) return;
    if (!mant) mant = difMantidas_();
    if (x.doc && mant[c.id + '|contaDoc'] === normAba_(x.doc) + '|' + normAba_(c.doc)) { delete x.doc; delete x.docUsa; delete x.antigo; }
    if (x.forn && mant[c.id + '|contaForn'] === normAba_(x.forn) + '|' + normAba_(c.fornecimento)) delete x.forn;
    if (x.doc || x.forn) out.push(x);
  });
  return out;
}
/**
 * A pessoa escolheu entre a conta da RGE e o cadastro. d = { ids, vale: 'conta' (o CPF/CNPJ e o fornecimento da conta vão para o cadastro e, dele, para o
 * Rateio) | 'cadastro' (fica o do cadastro e o aviso some até um dos dois mudar) }.
 */
function cadastroConta(d, usuario) {
  const ids = (Array.isArray(d.ids) ? d.ids : []).map(String).slice(0, 300), usar = d.vale === 'conta'; if (!ids.length) return { ok: false, erro: 'escolha o cliente' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'a planilha está gravando agora; tente de novo em 1 minuto' };
  try {
    const sh = abaCadastro_(), base = { sh: sh, linhas: cadastroLinhas_(sh) }, lidas = faturasLidas_(), mem = ligMem_(usuario, usar ? 'o que diz a conta da RGE' : 'conferiu a diferença com a conta da RGE'); let n = 0;
    mem.lote = true;
    contaDif_(base.linhas, lidas).filter(x => ids.indexOf(x.id) >= 0).forEach(x => {
      const i = base.linhas.findIndex(r => String(r[0]) === x.id), c = cadastroObj_(base.linhas[i]);
      if (usar) { const campos = {}; if (x.doc && x.docUsa) campos.doc = x.doc; if (x.forn) campos.fornecimento = x.forn; if (cadastroMudar_(base, i, campos, mem)) n++; return; }
      if (x.doc) ligHist_(mem, c, 'Cadastro', 'Diferença mantida: contaDoc', x.doc, c.doc);
      if (x.forn) ligHist_(mem, c, 'Cadastro', 'Diferença mantida: contaForn', x.forn, c.fornecimento);
      n++;
    });
    ligFim_(mem);
    if (!n) return { ok: false, erro: 'nada para mudar: atualize a página' };
    const out = { ok: true, n: n, tambem: ligAvisos_(mem, usuario), dif: contaDif_(base.linhas, lidas) };
    if (ids.length === 1) { out.cliente = cadastroObj_(base.linhas.find(r => String(r[0]) === ids[0])); if (!(PERFIS_[usuario.perfil] && PERFIS_[usuario.perfil].areas.indexOf('ana') >= 0)) delete out.cliente.vlKwh; }
    if (temRat_(usuario)) { out.benef = ratLer_('benef'); out.cad = ratCadastro_(base.linhas); }
    return out;
  } finally { lock.releaseLock(); }
}

function cadastroExcluir(id, usuario) {
  id = String(id || '').trim();
  if (!id) return { ok: false, erro: 'faltou dizer qual cliente' };
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    const sh = abaCadastro_(), linhas = cadastroLinhas_(sh), i = linhas.findIndex(r => String(r[0]) === id);
    if (i < 0) return { ok: true, jaNaoExistia: true };
    const c = cadastroObj_(linhas[i]), mem = ligMem_(usuario, 'cliente excluído do cadastro');
    console.log('Cliente excluído do cadastro: ' + id + ' por ' + (usuario.email || '?'));
    sh.deleteRow(i + 2);
    // o que estava escrito fica no histórico (dá para cadastrar de novo se foi engano)
    ligHist_(mem, c, 'Cadastro', 'Cliente excluído', CAMPOS_CADASTRO.concat(CAMPOS_CADASTRO_EXTRA).filter(k => c[k]).map(k => cadNome_(k) + ': ' + c[k]).join(' · '), '');
    ligFim_(mem);
    // continua recebendo crédito no Rateio? Não tiro sozinho: a tela avisa quem usa o Rateio (só a linha dele: a UC pode já ser de outro cliente)
    let noRateio = [];
    if (temRat_(usuario)) try { const dns = donosUc_(linhas), dele = soDele_([c.uc, c.ucAntiga].map(u => dns[ligDig_(u)]).filter(Boolean)[0], c.id); noRateio = ratOndeEsta_([c.uc, c.ucAntiga]).filter(x => dele(x.titular, '')); } catch (e) {}
    return { ok: true, noRateio: noRateio };
  } finally { lock.releaseLock(); }
}

/**
 * Ficha do cliente: o cadastro + o que a planilha de controle (aba CLIENTES) sabe dele + propostas e termos
 * gerados pelo portal + as contas da PROGRAMAÇÃO (estas só para quem tem acesso à Análise: TI e Admin).
 * Liga tudo pela UC (a nova e a antiga, que a aba CLIENTES relaciona) ou pelo CPF/CNPJ.
 */
function cadastroFicha(id, usuario) {
  id = String(id || '').trim();
  const linhas = cadastroLinhas_(abaCadastro_()), r = linhas.find(x => String(x[0]) === id);
  if (!r) return { ok: false, erro: 'cliente não encontrado (pode ter sido excluído)' };
  const c = cadastroObj_(r);
  const dns = donosUc_(linhas), dn = dns[ligDig_(c.uc)] || dns[ligDig_(c.ucAntiga)], dele = soDele_(dn, c.id), am = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, 'America/Sao_Paulo', 'yyyy-MM') : '';   // a UC trocou de dono: cada ficha só com o que é dele
  const dig = v => String(v == null ? '' : v).replace(/\D/g, '');
  const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const data = v => v instanceof Date ? Utilities.formatDate(v, 'America/Sao_Paulo', 'dd/MM/yyyy') : String(v || '').trim();
  const num = v => typeof v === 'number' ? v : (String(v || '').trim() ? Number(String(v).replace(/[^\d,.-]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')) || null : null);
  const ucs = {}; const addUc = u => { if (dig(u).length >= 7) ucs[dig(u)] = true; };
  addUc(c.uc); addUc(c.ucAntiga);
  const doc = dig(c.doc), nome = norm(c.nome);
  const out = { ok: true, cliente: c, controle: null, propostas: [], termos: [], contas: null, avisos: [] };

  // planilha de controle: a aba CLIENTES liga a UC nova à antiga
  try {
    const ext = lerClientesExternos_();
    let m = ext.find(x => [x.uc, x.uc_antiga].some(u => ucs[dig(u)]) && dele(x.titular, ''));
    if (!m && !Object.keys(ucs).length && nome) m = ext.find(x => norm(x.titular) === nome);
    if (m) {
      out.controle = { titular: m.titular, responsavel: m.responsavel, fantasia: m.fantasia, celular: m.celular, email: m.email,
        vendedor: m.consultor, uc: m.uc, ucAntiga: m.uc_antiga, cidade: m.cidade, uf: m.uf };
      addUc(m.uc); addUc(m.uc_antiga);
    }
  } catch (e) { out.avisos.push('não consegui ler a aba CLIENTES da planilha de controle'); console.error('Ficha/CLIENTES: ' + e.message); }

  const temUc = Object.keys(ucs).length > 0;
  // sem UC e sem documento, só o nome exato liga as coisas
  const bate = (uc, docs, nm) => (temUc && !!ucs[dig(uc)]) || (doc.length >= 11 && docs.some(d => dig(d) === doc)) || (!temUc && doc.length < 11 && !!nome && norm(nm) === nome);

  const ss = SpreadsheetApp.getActive();
  const sp = ss.getSheetByName(ABA_PROPOSTAS);
  if (sp && sp.getLastRow() > 1) {
    sp.getRange(2, 1, sp.getLastRow() - 1, 21).getValues().forEach(x => {
      if (!String(x[1]).trim() || !bate(x[6], [x[4], x[5]], x[3]) || !dele(x[3], am(x[0]))) return;
      out.propostas.push({ data: data(x[0]), numero: String(x[1]), consultor: String(x[2] || ''), plano: String(x[14] || ''),
        consumo: num(kwhLer_(x[13])), desconto: String(x[15] || ''), economiaMensal: num(x[18]), economiaAnual: num(x[19]), uc: String(x[6] || '') });
    });
  }
  const st = ss.getSheetByName(ABA_TERMOS);
  if (st && st.getLastRow() > 1) {
    st.getRange(2, 1, st.getLastRow() - 1, 16).getValues().forEach(x => {
      if (!String(x[0]).trim() || !bate(x[5], [x[4]], x[3]) || !dele(x[3], am(x[0]))) return;
      out.termos.push({ data: data(x[0]), numero: String(x[1] || ''), consultor: String(x[2] || ''), modalidade: String(x[11] || ''),
        assinatura: data(x[12]), consumo: num(x[10]), uc: String(x[5] || '') });
    });
  }
  // Vendedor vê só os termos dele: os que ele gerou e os das propostas que ele fez (a administradora gera por ele)
  if (usuario && usuario.perfil === 'vendedor') {
    const nV = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim(), eu = nV(usuario.nome);
    const minhas = {}; out.propostas.forEach(x => { if (nV(x.consultor) === eu) minhas[String(x.numero).trim()] = true; });
    const antes = out.termos.length;
    out.termos = out.termos.filter(x => nV(x.consultor) === eu || minhas[String(x.numero).trim()]);
    if (out.termos.length < antes) out.termosOcultos = antes - out.termos.length;
  }
  out.propostas.reverse(); out.termos.reverse();   // mais recentes primeiro

  // contas a pagar: só para quem vê a Análise (são valores da empresa)
  const perfil = PERFIS_[usuario.perfil] || PERFIS_.vendedor;
  if (perfil.areas.indexOf('ana') >= 0) {
    if (!temUc) out.contas = { hoje: '', lista: [], semUc: true };
    else {
      const p = programacaoComCache_(false);
      if (!p.ok) out.avisos.push('não consegui ler a PROGRAMAÇÃO: ' + p.erro);
      else out.contas = { hoje: p.hoje, lidoEm: p.lidoEm, lista: p.contas.filter(k => (ucs[dig(k.uc)] || ucs[dig(k.ucAntiga)]) && (!dn || !dn.antigos.some(x => x.id === c.id) || dele('', String(k.mes || '').replace(/^(\d{1,2})\/(\d{4})$/, (x, a, b) => b + '-' + a.padStart(2, '0')))))
        .sort((a, b) => (b.venc || '').localeCompare(a.venc || '')).slice(0, 36)
        .map(k => ({ linha: k.linha, nome: k.nome, mes: k.mes, venc: k.venc, valor: k.valor, situacao: k.situacao, pagoEm: k.pagoEm, usinaCod: k.usinaCod, usinaNome: k.usinaNome, link: k.link, doc4: k.link ? k.doc4 || '' : '', pix: k.pix, uc: k.uc })) };
    }
  }
  return out;
}

/** As 6 últimas cobranças de um cliente, com o mesmo valor, vencimento e situação da tela Cobranças (planilha de controle, cobrança do portal e o que foi marcado aqui).
 *  dele = f(nome na aba do mês, 'AAAA-MM'): só as dele, quando a UC trocou de dono (soDele_). */
function cadastroCobrancas_(k, dele) {
  const ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone(), t = x => String(x == null ? '' : x).trim(), n = x => typeof x === 'number' && isFinite(x) ? x : null;
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : '', hoje = Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
  const and = lerAndamento_(), pcs = {}, sitDe = {}, l = [], mesDele = {}; let ultAba = '';
  Object.keys(SIT_COB_).forEach(e => { sitDe[SIT_COB_[e]] = e; });
  cobPortalLer_().filter(p => p.k === ligDig_(k)).forEach(p => { p.valor = p.aj != null ? p.aj : p.calc; pcs[p.c] = p; });
  const poe = (c, v, venc, e) => {
    const a = and[k + '|' + c] || {}; if (a.valor != null) v = a.valor; if (a.venc) venc = a.venc;
    if (e === 'aguardando' && venc && venc < hoje) e = 'vencida';
    l.push({ c: c, v: v, venc: venc, e: e, sit: e === 'tem_fatura' ? 'Enviar cobrança' : SIT_COB_[e] });
  };
  lerAbaCob_(ss.getSheetByName(ABA_COB)).forEach(o => {
    const c = mesTxt_(o['Mês']); if (t(o['Aba']) === '(fora das abas)') return; if (c > ultAba) ultAba = c;
    if (t(o['UC (chave)']) !== k) return;
    mesDele[c] = dele(t(o['Cliente']), c); if (!mesDele[c]) return;
    const p = pcs[c]; let v = n(o['Fatura (R$)']), venc = iso(o['Cobrança']), e = sitDe[t(o['Situação'])] || 'outro';
    if (p) {
      p.usada = true;
      const doPortal = !(v > 0) && p.valor != null; if (doPortal) v = p.valor; if ((!venc || doPortal) && p.venc) venc = p.venc;
      if (p.valor != null && /^(nao_emitiu|sem_fatura|aguarda_1a)$/.test(e)) e = 'tem_fatura';
    }
    poe(c, v, venc, e);
  });
  // cobrança que só existe no portal: do último mês com aba em diante
  Object.keys(pcs).filter(c => !pcs[c].usada && c >= ultAba && (mesDele[c] !== undefined ? mesDele[c] : dele('', c))).forEach(c => {
    const p = pcs[c], a = and[k + '|' + c] || {};
    poe(c, p.valor, p.venc, a.paga ? 'pago' : a.enviada || p.planoDe === 'GDASH' ? 'aguardando' : a.emitida ? 'enviar' : p.valor != null ? 'tem_fatura' : 'nao_emitiu');
  });
  return l.sort((a, b) => a.c < b.c ? 1 : a.c > b.c ? -1 : 0).slice(0, 6);
}
/**
 * O que as outras telas sabem deste cliente, para a ficha (vem num pedido separado para a ficha abrir logo). Cada parte só para quem tem a área:
 *   faturas (Leitor ou Cobranças), cobrancas (Cobranças), rateio (Rateio de créditos) e hist (as últimas mudanças).
 * A UC trocou de dono: dono = { antes: [quem cancelou] } na ficha do cliente de hoje, { agora } na de quem cancelou; cada um só com o que é dele.
 */
function cadastroLigado(id, usuario) {
  const linhas = cadastroLinhas_(abaCadastro_()), r = linhas.find(x => String(x[0]) === String(id || '').trim());
  if (!r) return { ok: false, erro: 'cliente não encontrado (pode ter sido excluído)' };
  const c = cadastroObj_(r), ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone(), areas = (PERFIS_[usuario.perfil] || PERFIS_.vendedor).areas, tem = a => areas.indexOf(a) >= 0;
  const t = x => x instanceof Date ? Utilities.formatDate(x, tz, 'dd/MM/yyyy') : String(x == null ? '' : x).trim(), n = x => typeof x === 'number' && isFinite(x) ? x : null, iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : '';
  const ucs = [c.uc, c.ucAntiga].map(ligDig_).filter(u => u.length >= 7), out = { ok: true, faturas: null, cobrancas: null, k: '', rateio: null, hist: [] };
  // a planilha de controle pode saber o outro número da UC (antiga × nova)
  const cl = lerAbaCob_(ss.getSheetByName(ABA_COB_CLI)).find(o => [o['UC (chave)'], o['UC'], o['UC antiga']].map(ligDig_).some(u => u.length >= 7 && ucs.indexOf(u) >= 0));
  if (cl) [cl['UC'], cl['UC antiga']].map(ligDig_).forEach(u => { if (u.length >= 7 && ucs.indexOf(u) < 0) ucs.push(u); });
  const meu = u => ucs.indexOf(ligDig_(u)) >= 0;
  const dns = donosCob_(linhas, [ucs]), dn = ucs.map(u => dns[u]).filter(Boolean)[0], saiu = !!dn && dn.antigos.some(x => x.id === c.id), dele = soDele_(dn, c.id), am = n => String(n).replace(/^(\d{4})(\d{2})$/, '$1-$2');
  if (dn) { const quem = x => ({ id: x.id, nome: x.nome, status: x.status }); out.dono = saiu ? { agora: quem(dn.atual) } : { antes: dn.antigos.map(quem) }; }
  if (tem('lei') || tem('cob')) out.faturas = !ucs.length ? [] : lerAbaCob_(ss.getSheetByName('Faturas Lidas')).filter(o => meu(o['UC'])).map(o => ({ uc: t(o['UC']), mes: Number(ligDig_(o['Mês Ref (AAAAMM)'])), venc: t(o['Vencimento']),
    valor: n(o['Valor Total (R$)']), consumo: n(o['Consumo kWh']), injetada: n(o['Energia Injetada kWh']), saldo: n(o['Saldo kWh']), part: n(o['Participação na Geração %']), pdf: /\/d\//.test(String(o['PDF (Drive)'] || '')), plan: t(o['Planilha de controle']) }))
    .filter(f => !saiu || dele('', am(f.mes))).map(f => { const d = saiu ? null : donoAntigo_(dn, '', am(f.mes)); if (d) f.de = d.nome; return f; })   // na ficha do novo, a conta do tempo do antigo aparece com o nome dele
    .sort((a, b) => b.mes - a.mes).slice(0, 6);
  if (tem('cob') || tem('ana')) {
    // cliente sem linha na planilha de controle: a chave das Cobranças é a UC do cadastro
    out.k = cl ? t(cl['UC (chave)']) : ligDig_(c.uc).length >= 7 && !ligCanc_(c.status) && (/CONECTAD/i.test(c.status || '') || c.entrada) ? ligDig_(c.uc) : '';
    out.cobrancas = out.k ? cadastroCobrancas_(out.k, dele) : [];
    if (saiu && out.k) out.k += '~' + c.id;   // na tela Cobranças, o cliente antigo da UC
  }
  if (temRat_(usuario)) {
    const hoje = Number(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyyMM'));
    const ult = {}; ratLer_('gerados').forEach(g => { if (meu(g.uc) && !/^A CONFERIR/i.test(String(g.situacao || ''))) ult[ligDig_(g.ug)] = { mes: Number(g.mes) || 0, pct: n(g.pct), sit: t(g.situacao) }; });
    out.rateio = ratLer_('benef').filter(b => meu(b.uc) && dele(b.titular, am(Number(b.termino) || ''))).map(b => ({ ug: t(b.ug), usina: t(b.nomeUg) || t(b.ug), inicio: Number(b.inicio) || 0, termino: Number(b.termino) || 0, viva: !(Number(b.termino) && Number(b.termino) < hoje), ult: ult[ligDig_(b.ug)] || null }))
      .sort((a, b) => (b.viva ? 1 : 0) - (a.viva ? 1 : 0) || b.termino - a.termino).slice(0, 6);
  }
  // quem não usa o Rateio não vê usina nem entrada, e o R$/kWh do investidor é só de TI e Admin (também dentro do texto de um cliente excluído)
  const que = o => t(o['O que mudou']).replace(/^Diferença mantida: (\w+)$/, (x, k) => 'Diferença mantida: ' + (CAD_DIF_[k] || k));
  const veCampo = x => (temRat_(usuario) || !/usina|UC geradora|Entrada no rateio/i.test(x)) && (tem('ana') || !/investidor/i.test(x));
  if (tem('lei') || tem('cob')) try { out.dif = contaDif_(linhas, null, c.id)[0] || null; } catch (e) { console.error('Ficha × conta da RGE: ' + e.message); }
  const deles = {}; if (dn) dn.antigos.concat(dn.atual).forEach(x => { if (x.id !== c.id) deles[x.id] = true; });
  out.hist = lerAbaCob_(ss.getSheetByName(ABA_CAD_HIST)).filter(o => (String(o['ID do cadastro']).trim() === c.id || (meu(o['UC']) && !deles[String(o['ID do cadastro']).trim()])) && (temRat_(usuario) || !/^Rateio/.test(o['Onde'])) && veCampo(que(o)))
    .slice(-20).reverse().map(o => ({ em: o['Quando'] instanceof Date ? Utilities.formatDate(o['Quando'], 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') : t(o['Quando']), quem: t(o['Quem']), onde: t(o['Onde']), que: que(o),
      de: que(o) === 'Cliente excluído' ? t(o['De']).split(' · ').filter(p => veCampo(p.split(':')[0])).join(' · ') : t(o['De']), para: t(o['Para']), causa: t(o['Por causa de']) }));
  return out;
}

/**
 * Botão "Importar contas do e-mail": pede à planilha de controle (arquivo PortalImportar, publicado como App da Web)
 * para rodar o importador da CPFL. A chave fica em Config!B6 e nunca vai para o navegador.
 * A importação roda em segundo plano lá; o portal só pergunta como está.
 */
function importador_(acao, usuario) {
  const cfg = SpreadsheetApp.getActive().getSheetByName(ABA_CONFIG);
  const url = cfg ? String(cfg.getRange('B5').getValue() || '').trim() : '';
  const chave = cfg ? String(cfg.getRange('B6').getValue() || '').trim() : '';
  if (!/^https:\/\/script\.google\.com\/.+\/exec$/.test(url) || !chave)
    return { ok: false, naoConfigurado: true, erro: 'o botão ainda não foi ligado: falta o endereço (Config!B5) ou a chave (Config!B6) do importador na planilha do portal' };
  let r;
  try {
    const resp = UrlFetchApp.fetch(url, { method: 'post', contentType: 'text/plain', muteHttpExceptions: true, followRedirects: true,
      payload: JSON.stringify({ acao: acao, chave: chave, quem: usuario.nome || usuario.email }) });
    r = JSON.parse(resp.getContentText());
  } catch (e) {
    return { ok: false, erro: 'a planilha de controle não respondeu (confira se o App da Web está implantado com acesso "Qualquer pessoa")' };
  }
  if (!r || !r.ok) return { ok: false, erro: (r && r.erro) || 'resposta inválida da planilha de controle' };
  const est = r.estado || {};
  // terminou com contas novas: lê a PROGRAMAÇÃO de novo para Contas a pagar e a ficha já mostrarem
  if (est.estado === 'pronto' && est.importadas > 0) {
    const props = PropertiesService.getScriptProperties();
    if (String(props.getProperty('IMPORT_CACHE_FIM') || '') !== String(est.fimEm)) {
      props.setProperty('IMPORT_CACHE_FIM', String(est.fimEm));
      try { programacaoComCache_(true); } catch (e) { console.error('Cache após importar: ' + e.message); }
      try { CacheService.getScriptCache().remove(CACHE_FLUXO_ + '_n'); } catch (e) {}   // o Fluxo de caixa lê as contas novas quando abrir
    }
  }
  if (acao === 'importar') console.log('Importação de contas pedida pelo portal por ' + (usuario.email || '?'));
  return { ok: true, estado: est, jaEmAndamento: !!r.jaEmAndamento };
}

/** Tira do nome os números soltos de CPF/CNPJ ("60.897.570 FLAVIO" → "FLAVIO"). */
function limparNome(nome) {
  return String(nome == null ? '' : nome).replace(/(^|\s)[\d.\/\-]*\d[\d.\/\-]*(?=\s|$)/g, ' ')
    .replace(/\s+/g, ' ').replace(/^[\s\-–—:,.]+|[\s\-–—:,.]+$/g, '').trim();
}

/** ID da planilha de controle (Config!B4; sem a linha 4, a padrão). '' = não usar. */
/* ===================== AVISOS DE LEITURA DAS USINAS (versão 81, só o TI por enquanto) =====================
 * Usinas rurais: um mês a RGE lê o medidor e nos dois seguintes quem lê é o investidor. As datas (calendário da RGE) ficam na
 * aba LEITURA da planilha de controle: uma coluna por mês, com a data quando é o investidor que lê, ou "RGE". O portal monta a
 * agenda: aviso 2 dias antes e no dia, com a mensagem padrão pronta. "Avisei" pinta a célula de laranja (a legenda da aba). */
const ABA_LEITURA_EXT = 'LEITURA';
const LEIT_MESES_ = ['JANEIRO', 'FEVEREIRO', 'MARCO', 'ABRIL', 'MAIO', 'JUNHO', 'JULHO', 'AGOSTO', 'SETEMBRO', 'OUTUBRO', 'NOVEMBRO', 'DEZEMBRO'];
const LEIT_COR_ = { avisado: '#ff9900', feita: '#00ff00', naoachei: '#ff0000' };
const LEIT_MSG_PADRAO_ = {
  antes: 'Olá, {investidor}! 👋\nLembrete da OZZ Energia: a leitura do medidor da usina (UC {uc}) será na {diasemana}, dia {data}.\nNo dia, por favor, envie aqui no grupo os números do visor do medidor (pode ser uma foto). Obrigado! ☀️',
  dia: 'Bom dia, {investidor}! ☀️\nHoje, {data}, é o dia da leitura do medidor da usina (UC {uc}).\nPor favor, envie aqui no grupo os números do visor do medidor (pode ser uma foto) para lançarmos no site da RGE. Obrigado!'
};

function leitAvisos() {
  let ss;
  try { ss = SpreadsheetApp.openById(idPlanilhaControle_()); } catch (e) { return { ok: false, erro: 'não consegui abrir a planilha de controle' }; }
  const sh = ss.getSheetByName(ABA_LEITURA_EXT);
  if (!sh) return { ok: false, erro: 'aba ' + ABA_LEITURA_EXT + ' não encontrada na planilha de controle' };
  const tz = ss.getSpreadsheetTimeZone(), nl = sh.getLastRow(), nc = sh.getLastColumn();
  if (nl < 2) return { ok: true, linhas: [] };
  const rg = sh.getRange(1, 1, nl, nc), V = rg.getValues(), F = rg.getBackgrounds();
  const up = x => String(x == null ? '' : x).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9/ ]/g, ' ').replace(/\s+/g, ' ').trim();
  const lc = V.findIndex(r => r.some(x => up(x) === 'INVESTIDOR'));
  if (lc < 0) return { ok: false, erro: 'não achei o cabeçalho (INVESTIDOR) na aba ' + ABA_LEITURA_EXT };
  const cab = V[lc].map(up), col = n => cab.indexOf(n);
  const C = { nome: col('INVESTIDOR'), doc: col('CPF/CNPJ'), cont: col('CONTATO'), conc: col('CONCESSAO'), ucN: col('UC NOVA'), uc: col('UC GERADORA') };
  // colunas de mês: "DEZEMBRO", "JANEIRO/27", "JANEIRO 2027"…; o ano vem do cabeçalho ou das datas da própria coluna
  const meses = [];
  cab.forEach((h, j) => {
    const m = LEIT_MESES_.findIndex(x => h === x || h.indexOf(x + ' ') === 0 || h.indexOf(x + '/') === 0); if (m < 0) return;
    let ano = (h.match(/(\d{4}|\d{2})$/) || [])[1]; ano = ano ? (ano.length === 2 ? 2000 + Number(ano) : Number(ano)) : 0;
    if (!ano) { const anos = {}; V.slice(lc + 1).forEach(r => { const x = r[j]; if (x instanceof Date && x.getMonth() === m) anos[x.getFullYear()] = (anos[x.getFullYear()] || 0) + 1; });
      ano = Number(Object.keys(anos).sort((a, b) => anos[b] - anos[a])[0]) || 0; }
    meses.push({ j: j, m: m, ano: ano });
  });
  // sem ano conhecido: segue a sequência das colunas (depois de DEZEMBRO vem o ano seguinte)
  meses.forEach((x, i) => { if (!x.ano) { const ant = meses[i - 1]; x.ano = ant ? (x.m <= ant.m ? ant.ano + 1 : ant.ano) : new Date().getFullYear(); } });
  const p2 = n => ('0' + n).slice(-2), t = x => String(x == null ? '' : x).trim();
  const fmtTel = x => { let d = String(x == null ? '' : x).replace(/\.0+$/, '').replace(/\D/g, ''); return d.length >= 10 && d.length <= 11 ? d : ''; };
  const grupos = leitGrupos_(), enviados = leitEnviados_();
  const linhas = [];
  for (let i = lc + 1; i < V.length; i++) {
    const r = V[i], nome = t(r[C.nome]); if (!nome) continue;
    const uc = t(r[C.uc]).replace(/\.0+$/, ''), ucN = C.ucN >= 0 ? t(r[C.ucN]) : '';
    const L = { linha: i + 1, nome: nome, doc: C.doc >= 0 ? t(r[C.doc]) : '', contato: C.cont >= 0 ? t(r[C.cont]).replace(/\.0+$/, '') : '', tel: C.cont >= 0 ? fmtTel(r[C.cont]) : '',
      conc: C.conc >= 0 ? t(r[C.conc]) : '', uc: uc, ucNova: ucN, corLinha: String(F[i][C.nome] || '').toLowerCase(), grupo: '', grupoJid: '', grupoNome: '', leituras: [] };
    const gr = leitGrupoObj_(grupos[uc] || grupos[nome]); L.grupo = gr.link; L.grupoJid = gr.jid; L.grupoNome = gr.nome;
    meses.forEach(x => {
      const v = r[x.j], cor = String(F[i][x.j] || '').toLowerCase(), mes = x.ano + '-' + p2(x.m + 1);
      const o = { mes: mes, col: x.j + 1, cor: cor, est: cor === LEIT_COR_.avisado ? 'avisado' : cor === LEIT_COR_.feita ? 'feita' : cor === LEIT_COR_.naoachei ? 'naoachei' : '' };
      if (v instanceof Date && !isNaN(v)) o.data = Utilities.formatDate(v, tz, 'yyyy-MM-dd');
      else {
        const s = t(v); if (!s) return;
        let m;
        if ((m = s.match(/^(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?$/))) { const a = m[3] ? (m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3])) : x.ano; o.data = a + '-' + p2(m[2]) + '-' + p2(m[1]); o.incompleta = !m[3]; }
        else if ((m = s.replace(/\.0+$/, '').match(/^(\d{1,2})$/)) && Number(m[1]) <= 31) { o.data = mes + '-' + p2(m[1]); o.incompleta = true; }
        else o.txt = s;
      }
      if (o.data) o.txt = t(v instanceof Date ? '' : v);
      if (o.data) { const e = enviados[leitChaveEnv_(nome, o.data, 'antes')], d = enviados[leitChaveEnv_(nome, o.data, 'dia')]; if (e || d) o.env = { antes: e || '', dia: d || '' }; }
      L.leituras.push(o);
    });
    linhas.push(L);
  }
  const props = PropertiesService.getScriptProperties();
  return { ok: true, linhas: linhas, meses: meses.map(x => x.ano + '-' + p2(x.m + 1)),
    msg: { antes: props.getProperty('LEIT_MSG_ANTES') || LEIT_MSG_PADRAO_.antes, dia: props.getProperty('LEIT_MSG_DIA') || LEIT_MSG_PADRAO_.dia },
    hoje: Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyy-MM-dd'),
    wa: { configurado: !!waProv_(), provedor: waProv_() }, auto: leitAutoCfg_() };
}

/** Marca na aba LEITURA a situação da leitura (pinta a célula como na legenda da aba). est: avisado | feita | naoachei | limpar */
function leitMarcar(req, usuario) {
  const linha = Number(req.linha) || 0, coluna = Number(req.col) || 0, est = String(req.est || '');
  if (linha < 2 || coluna < 1 || ['avisado', 'feita', 'naoachei', 'limpar'].indexOf(est) < 0) return { ok: false, erro: 'pedido inválido' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'outra alteração está sendo gravada; tente de novo' };
  try { return leitMarcarSemLock_(linha, coluna, est, req, usuario); } finally { lock.releaseLock(); }
}
function leitMarcarSemLock_(linha, coluna, est, req, usuario) {
  {
    let ss;
    try { ss = SpreadsheetApp.openById(idPlanilhaControle_()); } catch (e) { return { ok: false, erro: 'não consegui abrir a planilha de controle' }; }
    const sh = ss.getSheetByName(ABA_LEITURA_EXT);
    if (!sh) return { ok: false, erro: 'aba ' + ABA_LEITURA_EXT + ' não encontrada' };
    const tz = ss.getSpreadsheetTimeZone(), cel = sh.getRange(linha, coluna), v = cel.getValue();
    const nome = String(sh.getRange(linha, Number(req.colNome) || 2).getValue() || '').trim();
    // confere que a linha ainda é a mesma (alguém pode ter inserido linhas na aba)
    if (req.nome && nome !== String(req.nome).trim()) return { ok: false, erro: 'a linha ' + linha + ' da aba LEITURA mudou (agora é "' + nome + '"). Clique em ↻ Atualizar.' };
    const iso = v instanceof Date ? Utilities.formatDate(v, tz, 'yyyy-MM-dd') : '';
    if (req.data && iso && iso !== req.data) return { ok: false, erro: 'a data dessa leitura mudou na planilha. Clique em ↻ Atualizar.' };
    // "limpar" volta para a cor da linha (a do nome do investidor)
    const cor = est === 'limpar' ? sh.getRange(linha, Number(req.colNome) || 2).getBackground() : LEIT_COR_[est];
    cel.setBackground(cor);
    try { cel.setNote(est === 'limpar' ? '' : ({ avisado: 'Avisado', feita: 'Leitura feita', naoachei: 'Não encontrei' })[est] + ' por ' + (usuario.nome || usuario.email || '') + ' em ' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') + ' (portal)'); } catch (e) {}
    return { ok: true, cor: cor };
  }
}

/** Mensagens padrão e link do grupo de WhatsApp de cada usina (ficam nas propriedades do script do portal). */
function leitGrupos_() { try { return JSON.parse(PropertiesService.getScriptProperties().getProperty('LEIT_GRUPOS') || '{}'); } catch (e) { return {}; } }
function leitConfig(req) {
  const props = PropertiesService.getScriptProperties();
  if (req.msg) {
    const a = String(req.msg.antes || '').slice(0, 2000), d = String(req.msg.dia || '').slice(0, 2000);
    if (!a.trim() || !d.trim()) return { ok: false, erro: 'as duas mensagens precisam de texto' };
    props.setProperty('LEIT_MSG_ANTES', a); props.setProperty('LEIT_MSG_DIA', d);
  }
  if (req.grupo) {
    const ch = String(req.grupo.chave || '').trim(), link = String(req.grupo.link || '').trim();
    const jid = String(req.grupo.jid || '').trim(), gnome = String(req.grupo.nome || '').trim().slice(0, 120);
    if (!ch) return { ok: false, erro: 'usina inválida' };
    if (link && !/^https:\/\/chat\.whatsapp\.com\/[A-Za-z0-9]+$/.test(link)) return { ok: false, erro: 'o link do grupo deve ser do tipo https://chat.whatsapp.com/…' };
    if (jid && !/^[0-9-]+@g\.us$/.test(jid)) return { ok: false, erro: 'grupo do WhatsApp inválido' };
    const g = leitGrupos_(), ant = leitGrupoObj_(g[ch]);
    const novo = { link: 'link' in req.grupo ? link : ant.link, jid: 'jid' in req.grupo ? jid : ant.jid, nome: 'jid' in req.grupo ? (jid ? gnome : '') : ant.nome };
    if (novo.link || novo.jid) g[ch] = novo; else delete g[ch];
    props.setProperty('LEIT_GRUPOS', JSON.stringify(g));
  }
  return { ok: true };
}

/** Grupo salvo: versões antigas guardavam só o link (texto); agora { link, jid, nome } (jid = id do grupo no WhatsApp). */
function leitGrupoObj_(v) {
  if (!v) return { link: '', jid: '', nome: '' };
  if (typeof v === 'string') return { link: v, jid: '', nome: '' };
  return { link: String(v.link || ''), jid: String(v.jid || ''), nome: String(v.nome || '') };
}

/* ===================== WHATSAPP PELA EVOLUTION API (versão 82) =====================
 * A Evolution API roda num computador do escritório, conectada ao WhatsApp da OZZ (QR Code), e fica acessível pela internet
 * por um túnel (ngrok). Propriedades do script: EVO_URL (endereço do túnel), EVO_KEY (a chave da Evolution, nunca no site
 * nem no GitHub) e EVO_INSTANCIA (nome da conexão; padrão "ozz"). Cada envio fica na aba "Avisos WhatsApp" do portal. */
const ABA_AVISOS_WA = 'Avisos WhatsApp';
const COLS_AVISOS_WA = ['Quando', 'Quem', 'Usina / investidor', 'Data da leitura', 'Aviso', 'Destino', 'Resultado', 'ID da mensagem', 'Linha', 'Coluna'];
const LEIT_SEM_ = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

function evoCfg_() {
  const p = PropertiesService.getScriptProperties();
  return { url: String(p.getProperty('EVO_URL') || '').trim().replace(/\/+$/, ''), key: String(p.getProperty('EVO_KEY') || '').trim(), inst: String(p.getProperty('EVO_INSTANCIA') || 'ozz').trim() };
}
function evoReq_(metodo, caminho, corpo) {
  const c = evoCfg_();
  if (!c.url || !c.key) return { ok: false, semCfg: true, erro: 'WhatsApp ainda não configurado: faltam EVO_URL e EVO_KEY nas propriedades do script' };
  const op = { method: metodo, muteHttpExceptions: true, headers: { apikey: c.key, 'ngrok-skip-browser-warning': '1' } };
  if (corpo) { op.contentType = 'application/json'; op.payload = JSON.stringify(corpo); }
  let r;
  try { r = UrlFetchApp.fetch(c.url + caminho.replace('{inst}', encodeURIComponent(c.inst)), op); }
  catch (e) { return { ok: false, erro: 'não consegui falar com o computador do WhatsApp (está ligado? o túnel está rodando?): ' + e.message }; }
  const cod = r.getResponseCode(), txt = r.getContentText();
  let j = null; try { j = JSON.parse(txt); } catch (e) {}
  if (cod >= 200 && cod < 300) return { ok: true, r: j };
  if (/ERR_NGROK/.test(txt)) return { ok: false, erro: 'o computador do WhatsApp está desligado ou o túnel (ngrok) parou' };
  if (cod === 401 || cod === 403) return { ok: false, erro: 'a Evolution API recusou a chave (confira EVO_KEY nas propriedades do script)' };
  const m = j && ((j.response && j.response.message) || j.message || j.error);
  return { ok: false, cod: cod, erro: 'a Evolution API respondeu ' + cod + (m ? ': ' + (typeof m === 'string' ? m : JSON.stringify(m)).slice(0, 300) : '') };
}

/* ===================== API OFICIAL DO WHATSAPP (Meta, versão 83) =====================
 * Propriedades do script: WA_TOKEN (token permanente do usuário do sistema; nunca no site nem no GitHub), WA_PHONE_ID
 * (Phone number ID), WA_WABA_ID (opcional: ID da conta do WhatsApp Business, para conferir os modelos), WA_MODELO_ANTES e
 * WA_MODELO_DIA (nomes dos modelos; padrão lembrete_leitura_antes / lembrete_leitura_dia), WA_IDIOMA (padrão pt_BR).
 * WA_PROVEDOR = meta | evolution escolhe à força; sem ele, vale a Meta se WA_TOKEN e WA_PHONE_ID existirem.
 * A API oficial só manda no privado (não nos grupos) e só com modelo aprovado pela Meta. */
function waProv_() {
  const p = PropertiesService.getScriptProperties(), f = String(p.getProperty('WA_PROVEDOR') || '').trim().toLowerCase();
  if (f === 'meta' || f === 'evolution') return f;
  if (p.getProperty('WA_TOKEN') && p.getProperty('WA_PHONE_ID')) return 'meta';
  if (p.getProperty('EVO_URL') && p.getProperty('EVO_KEY')) return 'evolution';
  return '';
}
function metaCfg_() {
  const p = PropertiesService.getScriptProperties(), g = k => String(p.getProperty(k) || '').trim();
  return { token: g('WA_TOKEN'), phone: g('WA_PHONE_ID'), waba: g('WA_WABA_ID'), versao: g('WA_GRAPH_VERSAO') || 'v23.0', idioma: g('WA_IDIOMA') || 'pt_BR',
    modelos: { antes: g('WA_MODELO_ANTES') || 'lembrete_leitura_antes', dia: g('WA_MODELO_DIA') || 'lembrete_leitura_dia' } };
}
function metaReq_(metodo, caminho, corpo) {
  const c = metaCfg_();
  if (!c.token || !c.phone) return { ok: false, semCfg: true, erro: 'API oficial não configurada: faltam WA_TOKEN e WA_PHONE_ID nas propriedades do script' };
  const op = { method: metodo, muteHttpExceptions: true, headers: { Authorization: 'Bearer ' + c.token } };
  if (corpo) { op.contentType = 'application/json'; op.payload = JSON.stringify(corpo); }
  let r;
  try { r = UrlFetchApp.fetch('https://graph.facebook.com/' + c.versao + '/' + caminho, op); }
  catch (e) { return { ok: false, erro: 'não consegui falar com a Meta: ' + e.message }; }
  const cod = r.getResponseCode(); let j = null; try { j = JSON.parse(r.getContentText()); } catch (e) {}
  if (cod >= 200 && cod < 300 && !(j && j.error)) return { ok: true, r: j };
  const e = (j && j.error) || {}, n = Number(e.code) || 0;
  const dica = { 190: 'o token (WA_TOKEN) é inválido ou expirou: gere um token permanente do usuário do sistema',
    132001: 'o modelo não existe ou ainda não foi aprovado nesse idioma', 132000: 'o número de campos ({{1}}, {{2}}…) não bate com o modelo',
    131030: 'este número não está na lista de destinatários do número de teste da Meta (cadastre-o no app, em Configuração da API)',
    131026: 'a mensagem não pôde ser entregue (o número tem WhatsApp?)', 131056: 'muitas mensagens para o mesmo número em pouco tempo',
    368: 'a Meta bloqueou temporariamente o envio deste número (qualidade)', 100: 'algum dado do pedido é inválido' }[n];
  return { ok: false, cod: cod, codMeta: n, erro: 'a Meta recusou' + (dica ? ': ' + dica : '') + (e.message ? ' (' + String(e.message).slice(0, 200) + ')' : ' (HTTP ' + cod + ')') };
}
/** Celular do Brasil no formato da API: 55 + DDD + número (celular de 8 dígitos ganha o 9 na frente). */
function waTelBR_(tel) {
  let d = String(tel || '').replace(/\D/g, '');
  if (d.length === 10 && /[6-9]/.test(d.charAt(2))) d = d.slice(0, 2) + '9' + d.slice(2);
  return d.length === 11 || d.length === 10 ? '55' + d : '';
}
/** Os campos dos modelos (a ordem precisa ser a mesma dos {{n}} aprovados na Meta). */
function leitParams_(tipo, L, data) {
  const uc = leitUc_(L) || 'não informada', br = data.slice(8, 10) + '/' + data.slice(5, 7) + '/' + data.slice(0, 4);
  return tipo === 'dia' ? [leitNome_(L.nome), br, uc] : [leitNome_(L.nome), uc, LEIT_SEM_[new Date(data + 'T12:00:00').getDay()], br];
}
function metaEnviar_(tipo, L, data) {
  const c = metaCfg_(), to = waTelBR_(L.tel);
  if (!to) return { ok: false, erro: 'sem telefone válido na coluna CONTATO' };
  const r = metaReq_('post', c.phone + '/messages', { messaging_product: 'whatsapp', to: to, type: 'template',
    template: { name: c.modelos[tipo], language: { code: c.idioma }, components: [{ type: 'body', parameters: leitParams_(tipo, L, data).map(t => ({ type: 'text', text: String(t) })) }] } });
  if (!r.ok) return r;
  return { ok: true, id: String((r.r.messages && r.r.messages[0] && r.r.messages[0].id) || ''), waId: String((r.r.contacts && r.r.contacts[0] && r.r.contacts[0].wa_id) || '') };
}

/** Situação da conexão. Meta: dados do número e dos modelos. Evolution: open = conectado (senão, ler o QR Code). */
function leitWaStatus() {
  const prov = waProv_();
  if (prov === 'meta') {
    const c = metaCfg_(), r = metaReq_('get', c.phone + '?fields=display_phone_number,verified_name,quality_rating,name_status');
    if (!r.ok) return { ok: true, configurado: true, provedor: 'meta', conectado: false, erro: r.erro };
    const o = { ok: true, configurado: true, provedor: 'meta', conectado: true, numero: r.r.display_phone_number || '', nome: r.r.verified_name || '',
      qualidade: r.r.quality_rating || '', nomeStatus: r.r.name_status || '', modelos: {} };
    if (c.waba) ['antes', 'dia'].forEach(t => {
      const m = metaReq_('get', c.waba + '/message_templates?name=' + encodeURIComponent(c.modelos[t]) + '&fields=name,status,language,components&limit=20');
      const l = m.ok && m.r && Array.isArray(m.r.data) ? m.r.data.filter(x => x.name === c.modelos[t]) : [];
      const x = l.filter(y => y.language === c.idioma)[0] || l[0];
      o.modelos[t] = x ? { nome: x.name, status: x.status, idioma: x.language, corpo: ((x.components || []).filter(k => k.type === 'BODY')[0] || {}).text || '' }
        : { nome: c.modelos[t], status: m.ok ? 'NÃO ENCONTRADO' : 'não consegui conferir', erro: m.ok ? '' : m.erro };
    });
    else ['antes', 'dia'].forEach(t => { o.modelos[t] = { nome: c.modelos[t], status: '' }; });
    return o;
  }
  if (!prov) return { ok: true, configurado: false, conectado: false };
  const r = evoReq_('get', '/instance/connectionState/{inst}');
  if (!r.ok) return { ok: true, configurado: !r.semCfg, provedor: 'evolution', conectado: false, erro: r.erro };
  const st = String((r.r && r.r.instance && r.r.instance.state) || (r.r && r.r.state) || '');
  return { ok: true, configurado: true, provedor: 'evolution', conectado: st === 'open', estado: st, instancia: evoCfg_().inst };
}

function leitWaGrupos() {
  if (waProv_() === 'meta') return { ok: false, erro: 'a API oficial do WhatsApp não manda nos grupos: os avisos vão no privado do CONTATO' };
  const r = evoReq_('get', '/group/fetchAllGroups/{inst}?getParticipants=false');
  if (!r.ok) return r;
  const l = (Array.isArray(r.r) ? r.r : []).map(g => ({ id: String(g.id || ''), nome: String(g.subject || ''), tam: Number(g.size) || 0 }))
    .filter(g => /@g\.us$/.test(g.id)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  return { ok: true, grupos: l };
}

function leitNome_(n) {
  n = String(n || '').replace(/^\s*\d{2}\.\d{3}\.\d{3}\s+/, '').replace(/\s+\d{7,}\s*$/, '').replace(/\s*\((AC|GD\d*)\)\s*$/i, '').trim();
  return n.toLowerCase().replace(/(^|[\s(\-\/])([a-zà-ú])/g, (m, a, b) => a + b.toUpperCase()).replace(/\b(Da|De|Do|Das|Dos|E)\b/g, w => w.toLowerCase())
    .replace(/\b(Ltda|Me|Epp|Sa)\b/gi, w => w.toUpperCase()).replace(/\bUs(\d)\b/g, 'US$1');
}
const leitUc_ = L => L.uc || L.ucNova || (String(L.nome).match(/\b\d{10}\b/) || [''])[0];
/** Mesma montagem da tela (index.html, ltMsg). No privado, "aqui no grupo" vira "aqui". */
function leitTexto_(msg, tipo, L, data, para) {
  const uc = leitUc_(L), d = new Date(data + 'T12:00:00');
  let t = String(msg[tipo] || '');
  if (!uc) t = t.replace(/\s*\(\s*UC\s*\{uc\}\s*\)/gi, '').replace(/\s*UC\s*\{uc\}/gi, '');
  t = t.replace(/\{investidor\}/g, leitNome_(L.nome)).replace(/\{data\}/g, data.slice(8, 10) + '/' + data.slice(5, 7) + '/' + data.slice(0, 4))
    .replace(/\{diasemana\}/g, LEIT_SEM_[d.getDay()]).replace(/\{uc\}/g, uc);
  if (para === 'pessoa') t = t.replace(/aqui no grupo/gi, 'aqui');
  return t;
}
const leitChaveEnv_ = (nome, data, tipo) => String(nome).trim() + '|' + data + '|' + tipo;
/** Envios que deram certo: chave nome|data|tipo → "dd/MM HH:mm". */
function leitEnviados_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_AVISOS_WA), o = {};
  if (!sh || sh.getLastRow() < 2) return o;
  sh.getRange(2, 1, sh.getLastRow() - 1, 7).getValues().forEach(r => {
    if (String(r[6]).indexOf('enviado') !== 0) return;
    const d = r[3] instanceof Date ? Utilities.formatDate(r[3], 'America/Sao_Paulo', 'yyyy-MM-dd') : String(r[3]);
    const q = r[0] instanceof Date ? Utilities.formatDate(r[0], 'America/Sao_Paulo', 'dd/MM HH:mm') : String(r[0]).slice(0, 5) + ' ' + String(r[0]).slice(11, 16);
    o[leitChaveEnv_(r[2], d, r[4] === 'no dia' ? 'dia' : 'antes')] = q;
  });
  return o;
}
function leitLog_(linhas) {
  if (!linhas.length) return;
  const sh = abaCob_(ABA_AVISOS_WA, COLS_AVISOS_WA);
  sh.getRange(sh.getLastRow() + 1, 1, linhas.length, COLS_AVISOS_WA.length).setNumberFormat('@').setValues(linhas);
}

/* ===================== AVISOS DOS PEDIDOS DE TERMO NO WHATSAPP (versão 87) =====================
 * Termo solicitado → quem faz o termo (Admin, Administrativo, TI) que tem WhatsApp na aba Usuários.
 * Termo devolvido (PDF para assinar) ou recusado → o vendedor do pedido, se tiver WhatsApp na aba Usuários.
 * Usa o mesmo WhatsApp dos avisos de leitura (API oficial ou Evolution). Na API oficial, cada aviso é um modelo aprovado:
 * WA_MODELO_TERMO_PEDIDO (padrão termo_solicitado), WA_MODELO_TERMO_DEVOLVIDO (termo_devolvido), WA_MODELO_TERMO_RECUSADO (termo_recusado).
 * Nunca atrapalha o pedido: sem WhatsApp configurado ou com erro, o portal segue e o resultado fica na aba Avisos WhatsApp. */
function waUsuarios_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_USUARIOS);
  if (!sh) return [];
  if (sh.getLastColumn() < COLS_USUARIOS.length) completaCabecalho_(sh, COLS_USUARIOS);
  return lerAbaCob_(sh).map(o => ({ email: String(o['E-mail'] || '').trim().toLowerCase(), nome: String(o['Nome'] || o['E-mail'] || '').trim(),
    perfil: perfil_(o['Perfil']), ativo: /^(sim|s|x|ativo|true)$/i.test(String(o['Ativo'] || '').trim()), tel: waTelBR_(String(o['WhatsApp'] || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '')) }))
    .filter(u => u.ativo && u.tel);
}
function waTermoTexto_(tipo, u, x, motivo) {
  const prim = String(u.nome || '').split(/\s+/)[0];
  if (tipo === 'pedido') return { p: [x.vend, x.cliente || '—', x.numero],
    t: (x.corrigido ? '🔁 *Pedido de Termo corrigido pelo vendedor* no portal OZZ' : '📝 *Novo pedido de Termo de Adesão* no portal OZZ') + '\nVendedor: ' + x.vend + '\nCliente: ' + (x.cliente || '—') + '\nProposta nº ' + x.numero + '\n\nAbra o portal em *Pedidos de termo* para fazer o termo.' };
  if (tipo === 'alteracao') return { p: [prim, x.cliente || '—', x.numero, motivo || '—'],
    t: '✏️ Olá, ' + prim + '! O termo de *' + (x.cliente || '—') + '* (proposta nº ' + x.numero + ') precisa de uma alteração.\nO que alterar: ' + (motivo || '—') + '\n\nNo portal, em *Pedidos de termo*, clique em *Corrigir e reenviar*: os dados e os documentos do pedido continuam lá.' };
  if (tipo === 'devolvido') return { p: [prim, x.cliente || '—', x.numero],
    t: '✅ Olá, ' + prim + '! O Termo de Adesão de *' + (x.cliente || '—') + '* (proposta nº ' + x.numero + ') está pronto para assinar.\n\nNo portal, em *Pedidos de termo*, ' + (x.multi ? 'baixe o PDF com os termos das UCs para o cliente assinar e devolva em *Assinado manualmente*.'
      : 'clique em *Enviar para assinar*: o cliente recebe um link só, por e-mail, e assina o termo e a proposta. Você também pode mandar o link pelo WhatsApp. Quando ele assinar, o pedido fica *Assinado* sozinho.') + (x.temSelfie === false ? '\n\n⚠️ Para baixar o termo em PDF, envie antes a selfie do cliente no pedido (botão *Enviar selfie*).' : '') + '' };
  return { p: [prim, x.cliente || '—', x.numero, motivo || '—'],
    t: '⚠️ Olá, ' + prim + '! O pedido de termo de *' + (x.cliente || '—') + '* (proposta nº ' + x.numero + ') foi recusado.\nMotivo: ' + (motivo || '—') + '\n\nVeja no portal em *Pedidos de termo*.' };
}
function waAvisoTermo_(tipo, x, motivo) {
  try {
    if (!x) return null;
    const prov = waProv_(); if (!prov) return null;   // WhatsApp não configurado: sem aviso
    const us = waUsuarios_();
    let para;
    if (tipo === 'pedido') para = us.filter(u => podeTermo_(u) && u.email !== String(x.email || '').toLowerCase());
    else { const e = String(x.email || '').toLowerCase(), n = normNome_(x.vend);
      para = us.filter(u => (e && u.email === e)); if (!para.length) para = us.filter(u => normNome_(u.nome) === n); para = para.slice(0, 1); }
    if (!para.length) return { enviados: 0, semNumero: true };
    const P = PropertiesService.getScriptProperties(), modelo = P.getProperty({ pedido: 'WA_MODELO_TERMO_PEDIDO', devolvido: 'WA_MODELO_TERMO_DEVOLVIDO', recusado: 'WA_MODELO_TERMO_RECUSADO', alteracao: 'WA_MODELO_TERMO_ALTERACAO' }[tipo])
      || { pedido: 'termo_solicitado', devolvido: 'termo_devolvido', recusado: 'termo_recusado', alteracao: '' }[tipo];
    if (prov === 'meta' && !modelo) return { enviados: 0, semModelo: true };   // WhatsApp oficial sem modelo aprovado para este aviso: fica só o sino
    const agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm:ss'), log = [];
    let ok = 0;
    para.forEach(u => {
      const m = waTermoTexto_(tipo, u, x, motivo);
      let r;
      if (prov === 'meta') {
        const c = metaCfg_();
        r = metaReq_('post', c.phone + '/messages', { messaging_product: 'whatsapp', to: u.tel, type: 'template',
          template: { name: modelo, language: { code: c.idioma }, components: [{ type: 'body', parameters: m.p.map(t => ({ type: 'text', text: String(t).replace(/\s+/g, ' ').slice(0, 300) })) }] } });
      } else r = evoReq_('post', '/message/sendText/{inst}', { number: u.tel, text: m.t });
      const id = r.ok ? String((r.r && ((r.r.messages && r.r.messages[0] && r.r.messages[0].id) || (r.r.key && r.r.key.id))) || '') : '';
      if (r.ok) ok++;
      log.push([agora, 'portal', 'Termo: ' + (x.cliente || '') + ' (proposta ' + x.numero + ')', '', { pedido: x.corrigido ? 'termo corrigido' : 'termo solicitado', devolvido: 'termo devolvido', recusado: 'termo recusado', alteracao: 'alteração pedida' }[tipo],
        u.nome + (prov === 'meta' ? ' (oficial)' : ''), r.ok ? 'enviado' : 'falhou: ' + r.erro, id, '', '']);
    });
    leitLog_(log);
    return { enviados: ok, falhas: para.length - ok };
  } catch (e) { return { erro: e.message }; }
}

/** Envia um aviso e, se der certo, pinta a célula de laranja (avisado). Monta o texto aqui no servidor. */
function leitEnviarUm_(A, L, x, tipo, para, quem) {
  const meta = waProv_() === 'meta';
  if (meta) para = 'pessoa';
  let r, dest;
  if (meta) {
    r = metaEnviar_(tipo, L, x.data); dest = L.contato + ' (oficial)';
    if (r.ok) r.r = { key: { id: r.id } };
  } else {
    const destino = para === 'grupo' ? L.grupoJid : (L.tel ? '55' + L.tel : '');
    if (!destino) return { ok: false, erro: para === 'grupo' ? 'esta usina ainda não tem grupo do WhatsApp ligado' : 'sem telefone válido na coluna CONTATO' };
    r = evoReq_('post', '/message/sendText/{inst}', { number: destino, text: leitTexto_(A.msg, tipo, L, x.data, para) });
    dest = para === 'grupo' ? 'grupo ' + (L.grupoNome || L.grupoJid) : L.contato;
  }
  if (!r.ok && /sem telefone/.test(r.erro || '')) return r;
  const agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm:ss');
  const id = r.ok ? String((r.r && r.r.key && r.r.key.id) || '') : '';
  leitLog_([[agora, quem, L.nome, x.data, tipo === 'dia' ? 'no dia' : '2 dias antes', dest, r.ok ? 'enviado' : 'falhou: ' + r.erro, id, String(L.linha), String(x.col)]]);
  if (!r.ok) return r;
  let marcado = false;
  if (!x.est) { const m = leitMarcarSemLock_(L.linha, x.col, 'avisado', { nome: L.nome, data: x.data }, { nome: quem }); marcado = !!m.ok; if (marcado) x.est = 'avisado'; }
  return { ok: true, enviadoEm: agora.slice(0, 5) + ' ' + agora.slice(11, 16), marcado: marcado, destino: dest };
}

function leitAchar_(A, linha, nome, col, data) {
  const L = A.linhas.filter(y => y.linha === Number(linha))[0];
  if (!L || L.nome !== String(nome || '').trim()) return { erro: 'a linha da aba LEITURA mudou. Clique em ↻ Atualizar.' };
  const x = L.leituras.filter(y => y.col === Number(col))[0];
  if (!x || x.data !== data) return { erro: 'a data dessa leitura mudou na planilha. Clique em ↻ Atualizar.' };
  return { L: L, x: x };
}

function leitEnviar(req, usuario) {
  const tipo = req.tipo === 'dia' ? 'dia' : 'antes', para = req.para === 'pessoa' ? 'pessoa' : 'grupo';
  const A = leitAvisos(); if (!A.ok) return A;
  const f = leitAchar_(A, req.linha, req.nome, req.col, req.data); if (f.erro) return { ok: false, erro: f.erro };
  if (f.x.env && f.x.env[tipo] && !req.forcar) return { ok: false, jaEnviado: f.x.env[tipo], erro: 'este aviso já foi enviado em ' + f.x.env[tipo] };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, erro: 'outro envio em andamento; tente de novo' };
  try { return leitEnviarUm_(A, f.L, f.x, tipo, para, usuario.nome || usuario.email || ''); } finally { lock.releaseLock(); }
}

/* ---------- envio automático: roda de hora em hora; manda nos dias úteis, a partir da hora escolhida até 18h ---------- */
function leitAutoCfg_() {
  let c = {}; try { c = JSON.parse(PropertiesService.getScriptProperties().getProperty('LEIT_AUTO') || '{}'); } catch (e) {}
  return { ativo: !!c.ativo, hora: Number(c.hora) || 9, ult: c.ult || '' };
}
function leitAuto(req) {
  const ativo = !!req.ativo, hora = Math.min(17, Math.max(7, Number(req.hora) || 9));
  const c = leitAutoCfg_(); c.ativo = ativo; c.hora = hora;
  PropertiesService.getScriptProperties().setProperty('LEIT_AUTO', JSON.stringify(c));
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'leitEnvioAutomatico').forEach(t => ScriptApp.deleteTrigger(t));
  if (ativo) ScriptApp.newTrigger('leitEnvioAutomatico').timeBased().everyHours(1).create();
  return { ok: true, auto: c };
}
/** O que o automático mandaria hoje. Aviso "2 dias antes" que cai no sábado/domingo vai na sexta; "no dia" no fim de semana não vai (só manual). */
function leitPendentesHoje_(A, hojeIso) {
  const dow = new Date(hojeIso + 'T12:00:00').getDay(), mais = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return Utilities.formatDate(d, 'America/Sao_Paulo', 'yyyy-MM-dd'); };
  const l = [];
  if (dow === 0 || dow === 6) return l;
  A.linhas.forEach(L => L.leituras.forEach(x => {
    if (!x.data || x.est === 'feita' || x.est === 'naoachei') return;
    const av = mais(x.data, -2), avDow = new Date(av + 'T12:00:00').getDay();
    const antesHoje = av === hojeIso || (dow === 5 && (avDow === 6 || avDow === 0) && av > hojeIso && av <= mais(hojeIso, 2));
    if (antesHoje && !(x.env && x.env.antes)) l.push({ L: L, x: x, tipo: 'antes' });
    if (x.data === hojeIso && !(x.env && x.env.dia)) l.push({ L: L, x: x, tipo: 'dia' });
  }));
  return l;
}
function leitEnvioAutomatico() {
  const c = leitAutoCfg_(); if (!c.ativo) return;
  const agora = new Date(), h = Number(Utilities.formatDate(agora, 'America/Sao_Paulo', 'H')), hoje = Utilities.formatDate(agora, 'America/Sao_Paulo', 'yyyy-MM-dd');
  if (h < c.hora || h > 18) return;
  const lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) return;
  try {
    const A = leitAvisos(); if (!A.ok) { leitAutoUlt_('erro: ' + A.erro); return; }
    let pend = leitPendentesHoje_(A, hoje); if (!pend.length) { leitAutoUlt_('nada para enviar'); return; }
    const st = leitWaStatus(); if (!st.conectado) { leitAutoUlt_('não enviei: ' + (st.erro || 'WhatsApp desconectado (' + st.estado + ')') + '. Tento de novo na próxima hora.'); return; }
    if (st.provedor === 'meta') {
      const ruim = ['antes', 'dia'].filter(t => pend.some(p => p.tipo === t) && st.modelos[t] && st.modelos[t].status && st.modelos[t].status !== 'APPROVED');
      if (ruim.length) { leitAutoUlt_('não enviei: ' + (ruim.length > 1 ? 'os modelos ' : 'o modelo ') + ruim.map(t => '"' + st.modelos[t].nome + '" (' + st.modelos[t].status + ')').join(' e ') + (ruim.length > 1 ? ' não estão aprovados' : ' não está aprovado') + ' na Meta.'); return; }
    }
    // o que já falhou 2 vezes hoje não tenta de novo (número errado, sem WhatsApp…): fica para o envio manual
    const hojeBR = Utilities.formatDate(agora, 'America/Sao_Paulo', 'dd/MM/yyyy'), falhas = {}, shL = SpreadsheetApp.getActive().getSheetByName(ABA_AVISOS_WA);
    if (shL && shL.getLastRow() > 1) shL.getRange(2, 1, shL.getLastRow() - 1, 7).getValues().forEach(r => {
      if (String(r[0]).indexOf(hojeBR) === 0 && String(r[6]).indexOf('falhou') === 0) { const k = leitChaveEnv_(r[2], String(r[3]), r[4] === 'no dia' ? 'dia' : 'antes'); falhas[k] = (falhas[k] || 0) + 1; } });
    const antesFiltro = pend.length;
    pend = pend.filter(p => (falhas[leitChaveEnv_(p.L.nome, p.x.data, p.tipo)] || 0) < 2);
    if (!pend.length) { leitAutoUlt_('nada novo: ' + antesFiltro + ' aviso(s) falharam 2 vezes hoje (veja a aba Avisos WhatsApp)'); return; }
    let ok = 0, falha = 0, sem = 0;
    pend.forEach((p, i) => {
      const meta = waProv_() === 'meta', para = !meta && p.L.grupoJid ? 'grupo' : 'pessoa';
      if (para === 'pessoa' && !p.L.tel) { sem++; return; }
      if (i) Utilities.sleep(2000 + Math.floor(Math.random() * 3000));   // intervalo entre mensagens
      const r = leitEnviarUm_(A, p.L, p.x, p.tipo, para, 'automático');
      if (r.ok) ok++; else falha++;
    });
    leitAutoUlt_(ok + ' enviado(s)' + (falha ? ', ' + falha + ' com falha' : '') + (sem ? ', ' + sem + (waProv_() === 'meta' ? ' sem telefone' : ' sem grupo nem telefone') : ''));
  } finally { lock.releaseLock(); }
}
function leitAutoUlt_(txt) {
  const c = leitAutoCfg_(); c.ult = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM HH:mm') + ' · ' + txt;
  PropertiesService.getScriptProperties().setProperty('LEIT_AUTO', JSON.stringify(c));
}

function idPlanilhaControle_() {
  const cfg = SpreadsheetApp.getActive().getSheetByName(ABA_CONFIG);
  let ref = PLANILHA_CLIENTES_PADRAO;
  if (cfg && String(cfg.getRange('A4').getValue() || '').trim()) ref = String(cfg.getRange('B4').getValue() || '').trim();
  const m = ref.match(/\/d\/([a-zA-Z0-9_-]{20,})/);
  return m ? m[1] : ref;
}

/* A planilha de controle é grande e abrir ela leva vários segundos. A leitura fica guardada (em pedaços,
   porque o cache aceita até 100 KB por item) e é renovada a cada 10 minutos por um acionador. */
const CACHE_PROG_ = 'prog_v1';

function programacaoComCache_(forcar) {
  if (!forcar) {
    const c = lerCacheGrande_(CACHE_PROG_);
    if (c) { c.doCache = true; return c; }
  }
  const r = lerProgramacao();
  if (r.ok) gravarCacheGrande_(CACHE_PROG_, r);
  return r;
}

/** Acionador de 10 em 10 minutos (criado pelo "Configurar planilha"): deixa a leitura pronta. */
/* Atualização automática (acionador): lê a planilha de controle e deixa tudo pronto no cache.
   A leitura inteira passa de 6 minutos (o limite do Google), por isso ela é feita em ETAPAS: cada execução roda as
   etapas que couberem em ~4 min e a próxima continua de onde parou. Roda de hora em hora, das 7h às 20h
   (contas Gmail têm 90 min/dia de acionadores; de 10 em 10 min estourava). O tempo de cada etapa vai para o registro. */
const ATUALIZA_ETAPAS_ = ['clientes', 'cobrancas', 'programacao', 'fluxo'];
const ATUALIZA_HORAS_ = [7, 20];
function ligarAtualizacaoAutomatica_() {
  ScriptApp.getProjectTriggers().filter(t => t.getHandlerFunction() === 'atualizarCacheProgramacao').forEach(t => ScriptApp.deleteTrigger(t));
  ScriptApp.newTrigger('atualizarCacheProgramacao').timeBased().everyHours(1).create();
}
function atualizarCacheProgramacao(e) {
  const h = Number(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'H'));
  if (e && e.triggerUid && (h < ATUALIZA_HORAS_[0] || h > ATUALIZA_HORAS_[1])) return;   // fora do horário (só no acionador)
  const cache = CacheService.getScriptCache();   // (não usa o LockService: as etapas já usam o lock do script por dentro)
  if (cache.get('ATUALIZANDO')) { Logger.log('Outra atualização já está rodando.'); return; }
  cache.put('ATUALIZANDO', '1', 360);
  try {
    const props = PropertiesService.getScriptProperties(), t0 = Date.now(), LIMITE = 4 * 60000;
    let i = Number(props.getProperty('ATUALIZA_PROX') || 0) % ATUALIZA_ETAPAS_.length;
    for (let feitas = 0; feitas < ATUALIZA_ETAPAS_.length; feitas++) {
      if (feitas && Date.now() - t0 > LIMITE * 0.55) break;   // deixa a próxima etapa para a próxima execução
      const et = ATUALIZA_ETAPAS_[i], t1 = Date.now();
      try { atualizaEtapa_(et); } catch (err) { Logger.log(et + ': ' + err.message); }
      Logger.log('Etapa ' + et + ': ' + ((Date.now() - t1) / 1000).toFixed(1) + ' s');
      i = (i + 1) % ATUALIZA_ETAPAS_.length;
      props.setProperty('ATUALIZA_PROX', String(i));
    }
    // faturas de propostas vencidas: lixeira
    try { const n = pedFaturasPendentes_(); if (n) Logger.log('Pedidos de termo: ' + n + ' fatura(s) copiada(s) para a pasta do pedido'); } catch (err) { Logger.log('Faturas nos pedidos: ' + err.message); }
    try { const n = propFaturasLimpar_(); if (n) Logger.log('Faturas das propostas: ' + n + ' fatura(s) organizada(s) na pasta do cliente'); } catch (err) { Logger.log('Faturas das propostas: ' + err.message); }
    // Asaas: pagamentos novos dos clientes (rápido: só os dos últimos dias)
    if (asaasChave_()) { try { const r = asaasSincronizar_(false); Logger.log('Asaas: ' + (r.ok ? r.lidos + ' lido(s), ' + JSON.stringify(r.res) : r.erro)); } catch (err) { Logger.log('Asaas: ' + err.message); } }
    // Pix para a RGE feitos no Asaas: a conta paga fica PAGO na PROGRAMAÇÃO e "RGE paga" na cobrança do cliente
    if (asaasChaveTransf_() && Date.now() - t0 < 3 * 60000) { try { const r = rgePixSincronizar_(false); Logger.log('Pix para a RGE: ' + (r.ok ? JSON.stringify(r.res) : r.erro)); } catch (err) { Logger.log('Pix para a RGE: ' + err.message); } }
    // ZapSign: envios esperando assinatura → quando todos assinaram, guarda os PDFs assinados no Drive e marca o pedido (caso o aviso dela não tenha chegado)
    try { const r = zapConferirPendentes_(); if (r) Logger.log('ZapSign: ' + r); } catch (err) { Logger.log('ZapSign: ' + err.message); }
    // GDASH: faturas novas da distribuidora entram sozinhas na Faturas Lidas (no máximo a cada 3 h; leva 1 a 2 min)
    if (Date.now() - t0 < 2.5 * 60000) try { const r = gdashFaturasAuto_(); if (r) Logger.log('Faturas do GDASH: ' + r); } catch (err) { Logger.log('Faturas do GDASH: ' + err.message); }
    // relatórios dos investidores pagos × PGTO do Controle do mês (em dia, só lê)
    try { const r = relPgtoConfere_(); if (r.pagos || r.orfas || r.nomes) Logger.log('PGTO dos relatórios pagos: ' + JSON.stringify(r)); } catch (err) { Logger.log('PGTO dos relatórios pagos: ' + err.message); }
    // Quadro da equipe: fecha as tarefas resolvidas e abre as novas (assim a hora do "feito" fica certa mesmo sem ninguém abrir o quadro)
    try { const r = tarefasSincronizar_(); Logger.log('Tarefas: ' + JSON.stringify(r)); } catch (err) { Logger.log('Tarefas: ' + err.message); }
  } finally { cache.remove('ATUALIZANDO'); }
}
function atualizaEtapa_(et) {
  if (et === 'clientes') { lerClientesExternos_(true); return; }   // a busca do pós-venda também fica pronta
  if (et === 'cobrancas') {
    // as abas dos meses: o PAGO da coluna RGE vai para a PROGRAMAÇÃO
    const c = lerCobrancas();
    if (!c.ok) { Logger.log('Cobranças: ' + c.erro); return; }
    cobGravarAbas_(c); cobPortalComLock_();
    try { const n = progSincronizarPagos_(c); if (n) Logger.log('PROGRAMAÇÃO: ' + n + ' conta(s) marcada(s) PAGO pelas abas dos meses'); } catch (e) { Logger.log('PROGRAMAÇÃO (PAGO): ' + e.message); }
    return;
  }
  if (et === 'programacao') { const r = lerProgramacao(); if (r.ok) gravarCacheGrande_(CACHE_PROG_, r); else Logger.log('Programação: ' + r.erro); return; }
  if (et === 'fluxo') { const f = lerFluxo(); if (f.ok) gravarCacheGrande_(CACHE_FLUXO_, f); else Logger.log('Fluxo: ' + f.erro); }
}

/** A equipe marca o pagamento da conta da RGE na coluna RGE das abas dos meses (PAGO), mas a PROGRAMAÇÃO ficava para trás.
    Aqui a conta da PROGRAMAÇÃO com a mesma UC (nova ou antiga) e a mesma DATA DE VENCIMENTO vira PAGO, com uma nota na célula.
    Só marca PAGO: nunca desfaz nem mexe em outra situação. Desliga com NÃO em Config!B9. c = resultado de lerCobrancas(). */
function progSincronizarPagos_(c) {
  const cfg = SpreadsheetApp.getActive().getSheetByName(ABA_CONFIG);
  if (cfg) {
    if (!String(cfg.getRange('A9').getValue())) {
      cfg.getRange('A9').setValue('PROGRAMAÇÃO: PAGO pelas abas').setFontWeight('bold');
      cfg.getRange('B9').setValue('SIM');
      cfg.getRange('C9').setValue('← SIM: a cada 10 min, a conta da RGE marcada PAGO na coluna RGE da aba do mês também fica PAGO na PROGRAMAÇÃO (mesma UC e vencimento). NÃO desliga');
    }
    if (/^N/i.test(String(cfg.getRange('B9').getValue()).trim())) return 0;
  }
  const dig = x => String(x == null ? '' : x).replace(/\.0+$/, '').replace(/\D/g, '');
  const ucsDe = {}; (c.clientes || []).forEach(cl => { ucsDe[cl.k] = [cl.k, cl.uc, cl.ucA].map(dig).filter(u => u.length >= 7); });
  const abaDe = {}; (c.meses || []).forEach(m => { abaDe[m.comp] = m.aba; });
  const pagos = {};
  (c.cobrancas || []).forEach(x => {
    if (!/^PAGO/i.test(String(x.rge || '').trim()) || !/^\d{4}-\d{2}-\d{2}$/.test(String(x.vr || ''))) return;
    (ucsDe[x.k] || [dig(x.k)]).forEach(u => { pagos[u + '|' + x.vr] = abaDe[x.c] || x.c; });
  });
  if (!Object.keys(pagos).length) return 0;
  return progAplicarPagos_(pagos, 'Marcado PAGO pelo portal', true);
}

/** pagos = { 'UC|AAAA-MM-DD': origem }: as contas da PROGRAMAÇÃO (UC nova ou antiga + vencimento) que ainda não estão PAGO viram PAGO. */
function progAplicarPagos_(pagos, texto, deAba) {
  const dig = x => String(x == null ? '' : x).replace(/\.0+$/, '').replace(/\D/g, '');
  const ss = SpreadsheetApp.openById(idPlanilhaControle_()), sh = ss.getSheetByName(ABA_PROGRAMACAO_EXT);
  if (!sh || sh.getLastRow() < 2) return 0;
  const tz = ss.getSpreadsheetTimeZone();
  const up = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const larg = sh.getLastColumn(), cab = sh.getRange(1, 1, 1, larg).getValues()[0].map(up);
  const C = { uc: cab.indexOf('NUMERO DA UC'), ant: cab.indexOf('UC ANTIGA'), venc: cab.indexOf('DATA DE VENCIMENTO'), sit: cab.indexOf('SITUACAO') };
  if (C.sit < 0 || C.venc < 0 || C.uc < 0) return 0;
  const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : String(x || '').trim().replace(/^(\d{2})\/(\d{2})\/(\d{4}).*/, '$3-$2-$1');
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, larg).getValues();
  const quando = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  let n = 0; const mudou = [];
  v.forEach((r, i) => {
    if (up(r[C.sit]) === 'PAGO') return;
    const vc = iso(r[C.venc]); if (!/^\d{4}-\d{2}-\d{2}$/.test(vc)) return;
    const aba = [r[C.uc], C.ant >= 0 ? r[C.ant] : ''].map(dig).filter(u => u.length >= 7).map(u => pagos[u + '|' + vc]).find(Boolean);
    if (!aba) return;
    const cel = sh.getRange(i + 2, C.sit + 1);
    cel.setValue('PAGO');
    cel.setNote(texto + ' em ' + quando + ': ' + (deAba ? 'a coluna RGE da aba ' + aba + ' está PAGO' : aba) + (r[C.sit] ? ' (antes: ' + r[C.sit] + ')' : ''));
    n++; mudou.push({ ucs: [r[C.uc], C.ant >= 0 ? r[C.ant] : ''], venc: vc, sit: 'PAGO' });
  });
  if (n) { try { CacheService.getScriptCache().remove(CACHE_PROG_ + '_n'); } catch (e) {} fluxoSituacao_(mudou); }
  return n;
}

/** Guarda um objeto grande no cache, em pedaços de 90 KB (25 min: sobra tempo entre uma renovação e outra). */
function gravarCacheGrande_(base, obj) {
  try {
    const txt = JSON.stringify(obj), cache = CacheService.getScriptCache(), TAM = 90000, partes = {};
    const n = Math.max(1, Math.ceil(txt.length / TAM));
    for (let i = 0; i < n; i++) partes[base + '_' + i] = txt.slice(i * TAM, (i + 1) * TAM);
    partes[base + '_n'] = String(n);
    cache.putAll(partes, 7200);   // 2 h: a atualização automática roda de hora em hora
  } catch (e) { Logger.log('Cache ' + base + ': ' + e.message); }
}

function lerCacheGrande_(base) {
  try {
    const cache = CacheService.getScriptCache(), n = Number(cache.get(base + '_n') || 0);
    if (!n) return null;
    const chaves = []; for (let i = 0; i < n; i++) chaves.push(base + '_' + i);
    const got = cache.getAll(chaves);
    if (chaves.some(k => !got[k])) return null;
    return JSON.parse(chaves.map(k => got[k]).join(''));
  } catch (e) { return null; }
}

/**
 * Contas da aba PROGRAMAÇÃO da planilha de controle, para a tela Análise do portal (só TI e Admin).
 * Lê as colunas pelo nome do cabeçalho; não devolve CPF/CNPJ.
 */
function lerProgramacao(ssAberta) {
  let ss = ssAberta, sh;
  if (!ss) {
    const id = idPlanilhaControle_();
    if (!id) return { ok: false, erro: 'a planilha de controle não está configurada (Config!B4)' };
    try { ss = SpreadsheetApp.openById(id); } catch (e) { return { ok: false, erro: 'não consegui abrir a planilha de controle: ' + e.message }; }
  }
  sh = ss.getSheetByName(ABA_PROGRAMACAO_EXT);
  if (!sh) return { ok: false, erro: 'aba ' + ABA_PROGRAMACAO_EXT + ' não encontrada na planilha de controle' };
  const ult = sh.getLastRow(), cols = sh.getLastColumn();
  const tz = ss.getSpreadsheetTimeZone();
  const agora = new Date();
  const base = { ok: true, hoje: Utilities.formatDate(agora, 'America/Sao_Paulo', 'yyyy-MM-dd'),
    lidoEm: Utilities.formatDate(agora, 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'), contas: [] };
  if (ult < 2) return base;
  const v = sh.getRange(1, 1, ult, cols).getValues();
  const up = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const cab = v[0].map(up), col = n => cab.indexOf(n);
  const C = { nome: col('NOME DO TITULAR'), uc: col('NUMERO DA UC'), ucAnt: col('UC ANTIGA'), cidade: col('CIDADE'), mes: col('MES DE REFERENCIA'),
    venc: col('DATA DE VENCIMENTO'), valor: col('VALOR DA CONTA'), email: col('DATA DO E MAIL'), link: col('LINK DE ACESSO A CONTA'),
    pix: col('PIX COPIA E COLA'), sit: col('SITUACAO'), usCod: col('CODIGO USINA'), usNome: col('NOME USINA'), pago: col('DATA DE PAGAMENTO'),
    d4: cab.findIndex(h => /PRIMEIROS DIGITOS/.test(h)) };
  if (C.nome < 0 || C.venc < 0) return { ok: false, erro: 'não achei as colunas NOME DO TITULAR e DATA DE VENCIMENTO na aba ' + ABA_PROGRAMACAO_EXT };
  const txt = (r, i) => i < 0 ? '' : (r[i] instanceof Date ? Utilities.formatDate(r[i], tz, 'dd/MM/yyyy') : String(r[i] == null ? '' : r[i]).trim());
  const dataISO = x => x instanceof Date ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : (String(x || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/) ? String(x).replace(/^(\d{2})\/(\d{2})\/(\d{4}).*/, '$3-$2-$1') : '');
  // 4 primeiros dígitos do CPF/CNPJ do titular: o site da RGE pede para abrir a conta. Se a célula virou número, o zero da frente some (0123 → 123).
  const doc4 = x => { const d = typeof x === 'number' ? (x > 0 ? String(Math.round(x)).padStart(4, '0') : '') : String(x == null ? '' : x).replace(/\D/g, ''); return d.length >= 4 ? d.slice(0, 4) : ''; };
  for (let i = 1; i < v.length; i++) {
    const r = v[i], nome = txt(r, C.nome);
    if (!nome || up(txt(r, C.sit)) === 'SUBSTITUIDA') continue;   // a RGE corrigiu e mandou outra conta: só a nova conta a pagar
    const mes = C.mes < 0 ? '' : (r[C.mes] instanceof Date ? Utilities.formatDate(r[C.mes], tz, 'MM/yyyy') : String(r[C.mes] || '').trim());
    const link = txt(r, C.link);
    base.contas.push({ linha: i + 1, nome: nome, uc: txt(r, C.uc), ucAntiga: txt(r, C.ucAnt), cidade: txt(r, C.cidade), mes: mes,
      venc: dataISO(r[C.venc]), valor: C.valor >= 0 && typeof r[C.valor] === 'number' ? r[C.valor] : null,
      link: /^https:\/\//i.test(link) ? link : '', pix: txt(r, C.pix),
      situacao: (txt(r, C.sit) || 'AGENDADO').toUpperCase(), usinaCod: txt(r, C.usCod).replace(/\.0+$/, ''), usinaNome: txt(r, C.usNome), pagoEm: txt(r, C.pago),
      doc4: C.d4 < 0 ? '' : doc4(r[C.d4]) });
  }
  return base;
}

/** A conta da RGE foi paga (ou voltou a AGENDADO): a "última conta RGE" que as Cobranças mostram acompanha na hora, sem esperar a próxima cópia da planilha. */
function cobRgeSituacao_(ucs, venc, sit) {
  try {
    const ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone(), sh = ss.getSheetByName(ABA_COB_CLI), meus = ucs.map(ligDig_).filter(u => u.length >= 7);
    if (!sh || !meus.length || !/^\d{4}-\d{2}-\d{2}$/.test(venc)) return;
    const j = sh.getRange(1, 1, 1, Math.max(1, sh.getLastColumn())).getValues()[0].map(x => String(x).trim()).indexOf('Última conta RGE: situação');
    if (j >= 0) lerAbaCob_(sh).forEach(o => {
      const v = o['Última conta RGE: vencimento'];
      if ([o['UC (chave)'], o['UC'], o['UC antiga']].map(ligDig_).some(u => meus.indexOf(u) >= 0) && v instanceof Date && Utilities.formatDate(v, tz, 'yyyy-MM-dd') === venc && String(o['Última conta RGE: situação']) !== sit) sh.getRange(o._linha, j + 1).setValue(sit);
    });
  } catch (e) { console.error('Conta da RGE → Cobranças: ' + e.message); }
}

/**
 * Marca uma conta da PROGRAMAÇÃO como PAGO (ou volta para AGENDADO) pelo site — é a ÚNICA escrita na planilha de controle.
 * Grava a SITUAÇÃO daquela conta (com uma nota de quem marcou e quando) e a DATA DE PAGAMENTO
 * (dia em que pagamos a RGE = dia em que marcou PAGO; desmarcar apaga). Se a coluna DATA DE PAGAMENTO
 * não existir, ela é criada no fim da aba.
 * Confere se a linha ainda é a mesma conta (alguém pode ter ordenado a aba); se não for, procura a conta pelo nome/vencimento/link/PIX.
 * A conta que implantou o script do portal precisa ter permissão de EDIÇÃO na planilha de controle.
 */
function programacaoSituacao(req, usuario) {
  const sit = String(req.situacao || '').toUpperCase();
  if (sit !== 'PAGO' && sit !== 'AGENDADO') return { ok: false, erro: 'situação inválida' };
  const k = req.conta || {};
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'outra alteração está sendo gravada; tente de novo' };
  try {
    let ss;
    try { ss = SpreadsheetApp.openById(idPlanilhaControle_()); } catch (e) { return { ok: false, erro: 'não consegui abrir a planilha de controle' }; }
    const sh = ss.getSheetByName(ABA_PROGRAMACAO_EXT);
    if (!sh) return { ok: false, erro: 'aba ' + ABA_PROGRAMACAO_EXT + ' não encontrada' };
    const tz = ss.getSpreadsheetTimeZone();
    const up = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    const larg = sh.getLastColumn();
    const cab = sh.getRange(1, 1, 1, larg).getValues()[0].map(up);
    const C = { nome: cab.indexOf('NOME DO TITULAR'), venc: cab.indexOf('DATA DE VENCIMENTO'), link: cab.indexOf('LINK DE ACESSO A CONTA'),
      pix: cab.indexOf('PIX COPIA E COLA'), sit: cab.indexOf('SITUACAO') };
    if (C.sit < 0 || C.nome < 0) return { ok: false, erro: 'não achei as colunas SITUAÇÃO e NOME DO TITULAR na PROGRAMAÇÃO' };
    const iso = x => x instanceof Date ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : String(x || '').trim().replace(/^(\d{2})\/(\d{2})\/(\d{4}).*/, '$3-$2-$1');
    const mesma = r => up(r[C.nome]) === up(k.nome) && (C.venc < 0 || iso(r[C.venc]) === String(k.venc || '')) &&
      (!k.link || C.link < 0 || String(r[C.link]).trim() === k.link) && (!k.pix || C.pix < 0 || String(r[C.pix]).trim() === k.pix);
    let linha = Number(req.linha) || 0;
    if (!(linha >= 2 && linha <= sh.getLastRow() && mesma(sh.getRange(linha, 1, 1, larg).getValues()[0]))) {
      linha = 0;
      if (sh.getLastRow() >= 2) {
        const v = sh.getRange(2, 1, sh.getLastRow() - 1, larg).getValues();
        for (let i = 0; i < v.length; i++) if (mesma(v[i])) { linha = i + 2; break; }
      }
    }
    if (!linha) return { ok: false, erro: 'não achei esta conta na PROGRAMAÇÃO (pode ter sido apagada ou alterada). Clique em Atualizar.' };
    const cel = sh.getRange(linha, C.sit + 1);
    const agora = new Date();
    const pagoEm = sit === 'PAGO' ? Utilities.formatDate(agora, 'America/Sao_Paulo', 'dd/MM/yyyy') : '';
    try {
      cel.setValue(sit);
      const quando = Utilities.formatDate(agora, 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
      cel.setNote((sit === 'PAGO' ? 'Marcado PAGO' : 'Voltou para AGENDADO') + ' pelo portal por ' + (usuario.nome || usuario.email) + ' em ' + quando);
      let cPago = cab.indexOf('DATA DE PAGAMENTO');
      if (cPago < 0) {   // primeira vez: cria a coluna no fim, sem mexer nas outras
        cPago = larg;
        sh.getRange(1, cPago + 1).setValue('DATA DE PAGAMENTO').setFontWeight('bold');
        sh.getRange(2, cPago + 1, Math.max(sh.getMaxRows() - 1, 1), 1).setNumberFormat('dd/MM/yyyy');
      }
      const cd = sh.getRange(linha, cPago + 1);
      if (sit === 'PAGO') cd.setValue(Utilities.parseDate(pagoEm + ' 12:00', 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm')).setNumberFormat('dd/MM/yyyy');
      else cd.clearContent();
    } catch (e) {
      return { ok: false, erro: 'sem permissão para editar a planilha de controle: compartilhe ela como Editor com a conta que implantou o script do portal' };
    }
    // atualiza a leitura guardada, sem precisar ler a planilha toda de novo
    try {
      const c = lerCacheGrande_(CACHE_PROG_);
      if (c && c.contas) {
        const it = c.contas.find(x => x.linha === linha && up(x.nome) === up(k.nome)) || c.contas.find(x => up(x.nome) === up(k.nome) && x.venc === k.venc);
        if (it) { it.situacao = sit; it.pagoEm = pagoEm; delete c.doCache; gravarCacheGrande_(CACHE_PROG_, c); }
      }
    } catch (e) {}
    const cu = cab.indexOf('NUMERO DA UC'), ca = cab.indexOf('UC ANTIGA'), rowU = sh.getRange(linha, 1, 1, larg).getValues()[0];
    const ucsDela = [cu, ca].filter(j => j >= 0).map(j => rowU[j]);
    cobRgeSituacao_(ucsDela, String(k.venc || ''), sit);
    fluxoSituacao_([{ ucs: ucsDela, venc: String(k.venc || ''), nome: k.nome, sit: sit }]);
    console.log('Situação ' + sit + ' na linha ' + linha + ' da PROGRAMAÇÃO por ' + usuario.email);
    return { ok: true, linha: linha, situacao: sit, pagoEm: pagoEm };
  } finally { lock.releaseLock(); }
}

/** Primeiro telefone de um campo de contato ("55 9116-5376 / email…", 55981440018 …) no formato (55) 98144-0018. */
function telefone_(x) {
  const t = typeof x === 'number' ? String(Math.round(x)) : String(x || '');
  const m = t.match(/\(?\d{2}\)?[\s.-]*9?\s?\d{4}[\s.-]?\d{4}/);
  if (!m) return '';
  const d = m[0].replace(/\D/g, '');
  if (d.length === 11) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
  if (d.length === 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
  return m[0].trim();
}

/* =========================================================
 * CONTATOS PARA O CELULAR (lista de transmissão do WhatsApp)
 *   Só LÊ a planilha de controle: nome, telefone (coluna CONTATO/TELEFONE/CELULAR/WHATSAPP) e STATUS
 *   das abas CLIENTES (e a UC) e INVESTIDORES, e o CONTATO dos investidores na aba LEITURA.
 *   Os clientes do cadastro do portal entram junto (12/2026, contatosPortal_).
 *   Nunca lê CPF/CNPJ, e-mail, login, senha ou CNH da planilha de controle. O site monta o arquivo .vcf.
 * ========================================================= */
/** Todos os telefones de uma célula ("(51) 99999-0000 / 51 3333-0000"): +55 e DDD; celular de 8 dígitos ganha o 9. */
function telefonesWa_(x) {
  const s = typeof x === 'number' ? String(Math.round(x)) : String(x == null ? '' : x).replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, ' ');
  const ok = [], ruins = [];
  (s.match(/(?:\+?\s*55[\s.-]*)?(?:\(?0?\d{2}\)?[\s.-]*)?9?[\s.-]?\d{4}[\s.-]?\d{4}/g) || []).forEach(p => {
    let d = p.replace(/\D/g, '');
    if (d.length >= 12 && d.indexOf('55') === 0) d = d.slice(2);
    if (d[0] === '0') d = d.replace(/^0+/, '');   // (051) 99999-0000
    if (d.length === 10 && /[6-9]/.test(d[2])) d = d.slice(0, 2) + '9' + d.slice(2);
    if (d.length === 11 && d[2] === '9' && Number(d.slice(0, 2)) >= 11) ok.push({ n: '+55' + d, fixo: false });
    else if (d.length === 10 && /[2-5]/.test(d[2]) && Number(d.slice(0, 2)) >= 11) ok.push({ n: '+55' + d, fixo: true });
    else ruins.push(d.length <= 9 ? d + ' (sem DDD)' : d);
  });
  const vistos = {};
  return { tels: ok.filter(t => !vistos[t.n] && (vistos[t.n] = 1)), ruins: ruins };
}

function contatosWa() {
  const id = idPlanilhaControle_();
  let ss = null, erro = id ? '' : 'a planilha de controle não está configurada (Config!B4)';
  if (id) try { ss = SpreadsheetApp.openById(id); } catch (e) { erro = 'não consegui abrir a planilha de controle: ' + e.message; }
  const N = x => String(x == null ? '' : x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const abas = {}; if (ss) ss.getSheets().forEach(a => { abas[N(a.getName())] = a; });
  const TEL = /^(CONTATO|TELEFONE|CELULAR|FONE|WHATSAPP)(?!.*MAIL)/;
  const t = x => String(x == null ? '' : x).replace(/\s+/g, ' ').trim();
  const lista = [], avisos = [];
  const ler = (tipo, aba, chaves, cols) => {
    const tb = relColunas_(abas[aba], chaves, cols);
    if (!tb) { avisos.push('aba ' + aba + ' não encontrada (ou sem as colunas ' + chaves.join(' e ') + ')'); return; }
    if (!tb.tel) { avisos.push('a aba ' + aba + ' não tem coluna de telefone (CONTATO)'); return; }
    for (let i = 0; i < tb._n; i++) {
      const g = k => tb[k] ? tb[k][i] : '', nome = t(g('nome'));
      if (!nome || !/[A-Z]{2}/.test(N(nome)) || N(nome) === N(chaves[0])) continue;
      const tl = telefonesWa_(g('tel'));
      lista.push({ tipo: tipo, aba: aba, linha: tb._ini + i, nome: nome, resp: t(g('resp')), fan: t(g('fan')), st: t(g('st')).toUpperCase(),
        tels: tl.tels, ruins: tl.ruins, ucs: [g('uc'), g('ucA')].map(ligDig_).filter(u => u.length >= 7) });
    }
  };
  if (ss) {
    ler('cliente', 'CLIENTES', ['CLIENTE', 'STATUS'], { nome: 'CLIENTE', resp: /^(RESPONSAVEL|SOCIO)/, fan: /FANTASIA/, tel: TEL, st: 'STATUS', uc: /^(NOV[AO] )?UC$/, ucA: /^ANTIG[AO] UC$/ });
    ler('investidor', 'INVESTIDORES', ['INVESTIDOR'], { nome: 'INVESTIDOR', tel: TEL, st: 'STATUS' });
  }
  // aba LEITURA: o contato do investidor que a INVESTIDORES não tiver (o site junta pelo número e pelo nome)
  if (abas['LEITURA']) ler('investidor', 'LEITURA', ['INVESTIDOR'], { nome: 'INVESTIDOR', tel: TEL });
  try { contatosPortal_(lista); } catch (e) { avisos.push('não consegui juntar os clientes do cadastro do portal: ' + e.message); }
  if (erro && !lista.length) return { ok: false, erro: erro };
  if (erro) avisos.push(erro + ' (aqui só estão os clientes do cadastro do portal)');
  lista.forEach(x => { delete x.ucs; });
  return { ok: true, lista: lista, avisos: avisos };
}
/** Junta os clientes do cadastro do portal aos da aba CLIENTES (lista: muda ela mesma). Quem só está no portal entra com o telefone e o status dele.
 *  Quem está nos dois lugares (a mesma UC, nova ou antiga) aparece uma vez só, com o nome e o status do portal e, se o telefone for diferente, o do portal
 *  (telPla e stPla = o que está na planilha). A linha de quem cancelou e passou a UC para outra pessoa continua sendo dele. */
function contatosPortal_(lista) {
  const N = normAba_, t = x => String(x == null ? '' : x).replace(/\s+/g, ' ').trim(), cli = lista.filter(x => x.tipo === 'cliente'), porUc = {}, feito = {};
  const cad = cadLidas_().filter(r => String(r[0]).trim()).map(cadastroObj_).filter(c => /[A-Z]{2}/.test(N(c.nome))).map(c => {
    const o = { id: c.id, nome: t(c.nome), resp: t(c.responsavel), st: t(c.status).toUpperCase(), tl: telefonesWa_(c.telefone), ucs: [c.uc, c.ucAntiga].map(ligDig_).filter(u => u.length >= 7) };
    o.ucs.forEach(u => { const l = porUc[u] = porUc[u] || []; if (l.indexOf(o) < 0) l.push(o); });
    return o;
  });
  // o telefone do portal vale quando não é nenhum dos que estão na planilha (mas um fixo não tira o celular, que é o que serve para o WhatsApp)
  const fone = (x, c) => {
    const v = c.tl.tels, novos = v.filter(n => !x.tels.some(m => m.n === n.n)); x.id = c.id; if (!x.resp) x.resp = c.resp;
    if (!v.length) { if (!x.tels.length && !x.ruins.length) x.ruins = c.tl.ruins; return; }
    if (!novos.length) return;
    if (v.every(n => n.fixo) && x.tels.some(m => !m.fixo)) { x.tels = x.tels.concat(novos); return; }
    if (x.tels.length) x.telPla = x.tels.map(m => m.n);
    x.tels = v; x.ruins = [];
  };
  const outroSt = (a, b) => { const p = statusNivel_(a), q = statusNivel_(b); return p < 0 || q < 0 ? N(a) !== N(b) : p !== q; };   // "CONECTADA" e "CONECTADO" são o mesmo
  const junta = (x, c) => { feito[c.id] = true; x.nome = c.nome; if (c.st) { if (outroSt(c.st, x.st)) x.stPla = x.st; x.st = c.st; } fone(x, c); };
  const sobra = cli.filter(x => {
    const l = x.ucs.reduce((a, u) => a.concat(porUc[u] || []), []); if (!l.length) return true;
    const c = l.reduce((a, b) => nomeParece_(b.nome, x.nome) > nomeParece_(a.nome, x.nome) || (nomeParece_(b.nome, x.nome) === nomeParece_(a.nome, x.nome) && ligCanc_(a.st)) ? b : a);
    if (ligCanc_(x.st) && !ligCanc_(c.st) && outraPessoa_(c, x.nome)) return true;   // é de quem saiu; o cliente de hoje entra na lista dele
    junta(x, c); return false;
  });
  cad.filter(c => !feito[c.id]).forEach(c => {
    const l = sobra.filter(x => N(x.nome) === N(c.nome)), mesmo = l.filter(x => !x.ucs.length || !c.ucs.length)[0];
    if (mesmo) { junta(mesmo, c); return; }   // sem a UC de um dos lados, o nome igual basta
    l.forEach(x => fone(x, c));   // outra UC do mesmo cliente: o contato é o mesmo
    lista.push({ tipo: 'cliente', aba: 'CADASTRO', linha: 0, id: c.id, nome: c.nome, resp: c.resp, fan: '', st: c.st, tels: c.tl.tels, ruins: c.tl.ruins, ucs: c.ucs });
  });
}

/** Evita que um texto começando com = + - @ vire fórmula na planilha. */
/** kWh vindo do site no formato brasileiro ("7.680"): vai como número (7680). Texto com ponto de milhar
 *  a planilha lê como decimal (7.680 → 7,68). */
function kwhGravar_(x) {
  const s = String(x == null ? '' : x).trim();
  if (/^\d{1,3}(\.\d{3})+$/.test(s)) return Number(s.replace(/\./g, ''));
  if (/^\d+$/.test(s)) return Number(s);
  return x;
}
/** kWh lido da aba Propostas: o consumo é sempre inteiro; um decimal como 7,68 é o "7.680" que a planilha
 *  leu errado em propostas antigas → 7680. */
function kwhLer_(x) {
  if (typeof x === 'number' && isFinite(x) && x > 0 && x < 1000 && !Number.isInteger(x)) return String(Math.round(x * 1000));
  return x == null ? '' : String(x).trim();
}
function limpa(x) {
  if (x === null || x === undefined) return '';
  if (x instanceof Date || typeof x === 'number') return x;
  const s = String(x);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

/* ======================================================================
 * RATEIO DE CRÉDITOS (TI e Admin)
 * Divide a geração estimada de uma usina no mês entre as UCs beneficiárias. O CÁLCULO é feito no site
 * (igual ao Excel Fluxo_Rateio.xlsx); aqui ficam só os cadastros e o histórico, em abas da planilha do portal.
 * As abas são criadas sozinhas na primeira vez que o TI abre a tela. Preencha direto nelas (uma linha por item).
 * ====================================================================== */
const RAT_ABAS_ = {
  usinas:  { nome: 'Rateio Usinas', cols: ['Unidade Geradora UC', 'Nome da UG', 'Geração Anual (kWh)', 'Concessionária', 'Início Operação (AAAAMM)', 'Inativar (X)',
             'Titular da UG (Anexo G)', 'CPF/CNPJ do titular', 'E-mail do titular', 'Responsável (quando PJ)', 'CPF do responsável', 'UC âncora'],
             chaves: ['ug', 'nome', 'geracaoAnual', 'concessionaria', 'inicio', 'inativa', 'titular', 'docTitular', 'emailTitular', 'resp', 'respCpf', 'ancora'] },
  benef:   { nome: 'Rateio Beneficiárias', cols: ['Número da UC', 'CNPJ/CPF', 'Favorecido', 'Unidade Geradora', 'Nome da UG', 'Titular da UC',
             'Tipo Fornecimento', 'Consumo Referência kWh', 'Desconto', 'Grupo Tarifário', 'Início Titularidade (AAAAMM)', 'Término Titularidade (AAAAMM)', 'Observações', 'Fator Ajuste'],
             chaves: ['uc', 'doc', 'favorecido', 'ug', 'nomeUg', 'titular', 'fornecimento', 'consumoRef', 'desconto', 'grupo', 'inicio', 'termino', 'obs', 'fator'] },
  geracao: { nome: 'Rateio Geração', cols: ['Unidade Geradora', 'Ano', 'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'],
             chaves: ['ug', 'ano', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'm8', 'm9', 'm10', 'm11', 'm12'] },
  consumo: { nome: 'Rateio Consumo', cols: ['Número da UC', 'Mês Referência (AAAAMM)', 'Consumo kWh', 'Energia Compensada kWh', 'Saldo Acumulado kWh',
             'Custo Mínimo kWh', 'Data Leitura', 'Data Emissão', 'Data Leitura Anterior', 'Origem'],
             chaves: ['uc', 'mes', 'consumo', 'compensada', 'saldo', 'minimo', 'leitura', 'emissao', 'leituraAnt', 'origem'] },
  gerados: { nome: 'Rateios Gerados', cols: ['ID', 'Gerado em', 'Gerado por', 'Unidade Geradora', 'Nome da UG', 'Ano Mês Ref', 'Geração Estimada kWh', 'Base',
             'Número da UC', 'Titular', 'Rateio %', 'Injeção kWh', 'Rateio Manual', 'Fator Ajuste', 'Situação'],
             chaves: ['id', 'geradoEm', 'geradoPor', 'ug', 'nomeUg', 'mes', 'geracao', 'base', 'uc', 'titular', 'pct', 'kwh', 'manual', 'fator', 'situacao'] }
};

function ratAba_(k) {
  const ss = SpreadsheetApp.getActive(), def = RAT_ABAS_[k];
  let sh = ss.getSheetByName(def.nome);
  if (!sh) {
    sh = ss.insertSheet(def.nome);
    sh.getRange(1, 1, 1, def.cols.length).setValues([def.cols]).setFontWeight('bold').setBackground('#ede7f6');
    sh.setFrozenRows(1);
  } else if (sh.getLastColumn() < def.cols.length) {   // aba criada numa versão anterior: acrescenta as colunas novas
    sh.getRange(1, sh.getLastColumn() + 1, 1, def.cols.length - sh.getLastColumn()).setValues([def.cols.slice(sh.getLastColumn())])
      .setFontWeight('bold').setBackground('#ede7f6');
  }
  return sh;
}

/** AAAAMM de uma célula: 202612, "12/2026" ou uma data que a planilha converteu. Vazio = ''; outro texto volta como está. */
function ratMes_(v, tz) {
  if (v instanceof Date) return Number(Utilities.formatDate(v, tz, 'yyyyMM'));
  const t = String(v == null ? '' : v).trim(), m = t.match(/^(\d{1,2})\/(\d{4})$/);
  if (m) return Number(m[2]) * 100 + Number(m[1]);
  const d = t.replace(/\D/g, '');
  return d.length === 6 ? Number(d) : (t ? t : '');
}

/** Lê uma aba de rateio como lista de objetos (datas viram dd/MM/aaaa; AAAAMM vira número de 6 dígitos). */
function ratLer_(k) {
  const sh = ratAba_(k), def = RAT_ABAS_[k];
  const n = sh.getLastRow() - 1;
  if (n < 1) return [];
  const tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
  return sh.getRange(2, 1, n, def.cols.length).getValues()
    .map((r, k0) => { r._l = k0 + 2; return r; })
    .filter(r => String(r[0]).trim() !== '')
    .map(r => {
      const o = {};
      if (k === 'benef') o.l = r._l;   // linha da aba: a tela manda de volta para mudar a beneficiária certa
      def.chaves.forEach((c, i) => {
        let v = r[i];
        if (/^(inicio|termino|mes)$/.test(c)) v = ratMes_(v, tz);
        else if (v instanceof Date) v = Utilities.formatDate(v, tz, c === 'geradoEm' ? 'dd/MM/yyyy HH:mm' : 'dd/MM/yyyy');
        else if (/^(ug|uc|doc|id)$/.test(c)) v = String(v).trim().replace(/\.0+$/, '');
        o[c] = v;
      });
      return o;
    });
}

/**
 * Cadastra ou altera uma usina do rateio (abas Rateio Usinas e Rateio Geração da planilha do portal).
 * A usina é achada pela UC geradora (só os números): se já existe, a linha é atualizada; senão, entra uma nova.
 * A geração estimada vai numa linha por ano (Jan a Dez); meses deixados em branco não apagam o que já estava lá.
 */
function ratUsinaSalvar(u, usuario) {
  const dig = x => String(x == null ? '' : x).replace(/\.0+$/, '').replace(/\D/g, '');
  const ug = String(u.ug || '').trim(), nome = String(u.nome || '').trim();
  if (dig(ug).length < 7) return { ok: false, erro: 'informe a UC geradora (pelo menos 7 números)' };
  if (!nome) return { ok: false, erro: 'informe o nome da usina' };
  const ano = Number(u.ano) || 0;
  const meses = Array.isArray(u.meses) ? u.meses.slice(0, 12).map(v => v === '' || v == null || !isFinite(Number(v)) || Number(v) < 0 ? '' : Math.round(Number(v))) : [];
  const inicio = String(u.inicio || '').replace(/\D/g, '');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'outra gravação em andamento; tente de novo' };
  try {
    // usinas
    const shU = ratAba_('usinas'), lu = RAT_ABAS_.usinas.cols.length;
    const vU = shU.getLastRow() > 1 ? shU.getRange(2, 1, shU.getLastRow() - 1, lu).getValues() : [];
    let iU = vU.findIndex(r => dig(r[0]) === dig(ug));
    const criada = iU < 0;
    if (criada && u.novo === false) return { ok: false, erro: 'usina não encontrada (pode ter sido apagada da planilha)' };
    if (!criada && u.novo === true) return { ok: false, erro: 'já existe uma usina com essa UC geradora: use Editar', existe: true };
    // geração
    const shG = ratAba_('geracao'), lg = RAT_ABAS_.geracao.cols.length;
    const vG = shG.getLastRow() > 1 ? shG.getRange(2, 1, shG.getLastRow() - 1, lg).getValues() : [];
    let linhaG = null;
    if (ano > 2000 && meses.some(v => v !== '')) {
      let iG = vG.findIndex(r => dig(r[0]) === dig(ug) && Number(r[1]) === ano);
      if (iG < 0) { linhaG = [ug, ano].concat(Array(12).fill('')); vG.push(linhaG); iG = vG.length - 1; }
      else linhaG = vG[iG];
      meses.forEach((v, k) => { if (v !== '') linhaG[2 + k] = v; });
      shG.getRange(2 + iG, 1, 1, lg).setValues([linhaG]);
    }
    const somaAno = linhaG ? linhaG.slice(2).reduce((t, v) => t + (Number(v) || 0), 0) : 0;
    // "Geração Anual" = soma do ano atual (outro ano só preenche se ainda estiver vazio)
    const anoHoje = Number(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyyMM').slice(0, 4));
    const anualAntes = criada ? '' : vU[iU][2];
    const anual = somaAno && (ano === anoHoje || anualAntes === '' || anualAntes == null) ? somaAno : (anualAntes !== '' && anualAntes != null ? anualAntes : (Number(u.geracaoAnual) || ''));
    const linhaU = [ug, nome, anual, String(u.concessionaria || 'RGE').trim(),
      inicio.length === 6 ? Number(inicio) : (criada ? '' : vU[iU][4]), u.inativa ? 'X' : ''];
    for (let j = 6; j < lu; j++) linhaU.push(criada ? '' : vU[iU][j]);   // dados do titular (Anexo G): ficam como estão
    const nomeAntes = criada ? '' : String(vU[iU][1] || '').trim(), mem = ligMem_(usuario, 'usina alterada no Rateio');
    if (criada) shU.getRange(shU.getLastRow() + 1, 1, 1, lu).setValues([linhaU]);
    else shU.getRange(2 + iU, 1, 1, lu).setValues([linhaU]);
    // o nome mudou: as beneficiárias e o cadastro dos clientes dela também (só onde estava o nome antigo)
    let nomes = 0;
    if (nomeAntes && nomeAntes !== nome) {
      const B = ligBenef_(mem), era = x => !normAba_(x) || normAba_(x) === normAba_(nomeAntes);
      B.v.forEach((r, i) => { if (dig(r[3]) === dig(ug) && era(r[4])) ligPut_(mem, { nome: r[5], uc: r[0] }, i, 4, nome); });
      const shC = abaCadastro_(), base = { sh: shC, linhas: cadastroLinhas_(shC) }; mem.lote = mem.semRateio = true;
      base.linhas.forEach((r, i) => {
        if (!String(r[0]).trim()) return; const o = cadastroObj_(r);
        if (era(o.usina) && (dig(o.ug) === dig(ug) || (!dig(o.ug) && o.usina)) && cadastroMudar_(base, i, { usina: nome }, mem)) nomes++;
      });
    }
    ligFim_(mem);
    const ativas = linhaU[5] ? ligBenef_(mem).v.filter(r => dig(r[3]) === dig(ug) && !(Number(ratMes_(r[11], mem.benef.tz)) && Number(ratMes_(r[11], mem.benef.tz)) < mem.hoje)).length : 0;   // inativa com gente recebendo: a tela avisa
    console.log('Rateio: usina ' + ug + (criada ? ' cadastrada' : ' alterada') + ' por ' + usuario.email);
    return { ok: true, criada: criada, nomes: nomes, ativas: ativas, usina: { ug: ug, nome: nome, geracaoAnual: linhaU[2], concessionaria: linhaU[3], inicio: linhaU[4], inativa: linhaU[5] },
      geracao: linhaG ? { ug: ug, ano: ano, m: linhaG.slice(2) } : null };
  } finally { lock.releaseLock(); }
}

/** Anexo G: grava os dados do titular da usina (nome, CPF/CNPJ, e-mail, responsável, UC âncora) na aba Rateio Usinas. */
function ratTitularSalvar(d, usuario) {
  const dig = x => String(x == null ? '' : x).replace(/\.0+$/, '').replace(/\D/g, '');
  const ug = dig(d && d.ug);
  if (ug.length < 7) return { ok: false, erro: 'usina não informada' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'outra gravação em andamento; tente de novo' };
  try {
    const sh = ratAba_('usinas'), lu = RAT_ABAS_.usinas.cols.length;
    const v = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, lu).getValues() : [];
    const i = v.findIndex(r => dig(r[0]) === ug);
    if (i < 0) return { ok: false, erro: 'usina não encontrada na aba Rateio Usinas' };
    const t = x => limpa(String(x == null ? '' : x).trim().slice(0, 200));
    const vals = [t(d.titular), t(d.docTitular), t(d.emailTitular), t(d.resp), t(d.respCpf), t(d.ancora)];
    sh.getRange(2 + i, 7, 1, 6).setNumberFormat('@').setValues([vals]);
    console.log('Anexo G: titular da usina ' + ug + ' salvo por ' + (usuario.email || '?'));
    return { ok: true };
  } finally { lock.releaseLock(); }
}

/** Faturas lidas, resumidas: { uc (dígitos), mes AAAAMM, valor, gerMed (energia injetada no medidor), auto (injetada usada na própria UC), pdf, tipo } */
function fatResumo_(lidas) {
  return (lidas || faturasLidas_()).map(o => {
    const uc = String(o['UC'] == null ? '' : o['UC']).replace(/\.0+$/, '').replace(/\D/g, ''), m = String(o['Mês Ref (AAAAMM)'] || '').replace(/\D/g, '');
    if (uc.length < 7 || m.length !== 6) return null;
    const n = x => typeof x === 'number' && isFinite(x) ? x : null;
    return { uc: uc, mes: Number(m), valor: n(o['Valor Total (R$)']), gerMed: n(o['Geração injetada kWh (medidor)']), auto: n(o['Injetada (TE) kWh']),
      pdf: /\/d\//.test(String(o['PDF (Drive)'] || '')), tipo: /usina/i.test(String(o['Tipo da UC'] || '')) ? 'usina' : '' };
  }).filter(Boolean);
}

/** Contas da RGE dos últimos 3 meses que já foram lidas no portal e não estão na PROGRAMAÇÃO (ninguém vai pagar se não entrarem lá).
 *  De cliente, só as que a OZZ paga: a conta já veio com energia injetada ou o cadastro diz CONECTADO (antes disso, quem paga é o próprio cliente).
 *  De quem cancelou, até o último mês em que recebe no Rateio. */
function fatForaDaProg_(contas) {
  const tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone(), tem = {}, t = x => String(x == null ? '' : x).trim();
  const desde = mesSoma_(Number(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyyMM')), -2);
  contas.forEach(c => { const m = t(c.mes).match(/^(\d{1,2})\/(\d{4})$/); if (!m) return; const am = Number(m[2]) * 100 + Number(m[1]);
    [c.uc, c.ucAntiga].map(ligDig_).forEach(u => { if (u.length >= 7) tem[u + '|' + am] = true; });
    if (c.valor > 0) tem['R$' + Number(c.valor).toFixed(2) + '|' + am] = true; });   // a mesma conta com a UC escrita de outro jeito: mesmo valor no mesmo mês
  const cad = cadastroPorUc_(); let ate = null;
  const recebia = (ucs, mes) => {   // só lê o Rateio se aparecer alguém cancelado
    if (!ate) { ate = {}; try { ratLer_('benef').forEach(b => { const u = ligDig_(b.uc); ate[u] = Math.max(ate[u] || 0, Number(b.termino) || 999999); }); } catch (e) {} }
    return ucs.some(u => ate[ligDig_(u)] >= mes);
  };
  return lerAbaCob_(SpreadsheetApp.getActive().getSheetByName('Faturas Lidas')).map(o => {
    const uc = ligDig_(o['UC']), mes = Number(ligDig_(o['Mês Ref (AAAAMM)'])), v = o['Valor Total (R$)'], vc = o['Vencimento'];
    if (uc.length < 7 || !(mes >= desde) || !(v > 0) || o['Lido por'] === GDASH_LIDO_POR) return null;
    const c = cad[uc], usina = /usina/i.test(t(o['Tipo da UC']));
    if (!usina && !(o['Energia Injetada kWh'] > 0 || o['Injetada (TE) kWh'] > 0 || c && /^CONECTADO/i.test(t(c.status)))) return null;
    if (!usina && c && ligCanc_(c.status) && !recebia([uc, c.uc, c.ucAntiga], mes)) return null;
    if ([uc, c && ligDig_(c.uc), c && ligDig_(c.ucAntiga), 'R$' + v.toFixed(2)].some(u => u && tem[u + '|' + mes])) return null;
    return { uc: t(o['UC']), tit: t(o['Titular']), mes: mes, valor: v, venc: vc instanceof Date ? Utilities.formatDate(vc, tz, 'yyyy-MM-dd') : t(vc).replace(/^'?(\d{2})\/(\d{2})\/(\d{4}).*/, '$3-$2-$1'), pdf: /\/d\//.test(t(o['PDF (Drive)'])) };
  }).filter(Boolean).sort((a, b) => a.venc < b.venc ? -1 : 1);
}

/** O que o Rateio mostra do cadastro de cada cliente (e usa para ligar a UC nova à antiga). */
function ratCadastro_(linhas) {
  return linhas.filter(r => String(r[0]).trim()).map(r => { const o = cadastroObj_(r);
    return { id: o.id, nome: o.nome, doc: o.doc, uc: o.uc, ucA: o.ucAntiga, ug: o.ug, usina: o.usina, st: o.status, ent: o.entrada, cons: o.consumo, forn: o.fornecimento }; });
}
/** As contas da RGE para o Rateio, por UC (só dígitos), as 3 mais novas primeiro: a participação na geração (%) é o rateio que está valendo na RGE.
 *  Vem das faturas lidas; o mês que ninguém leu vem da aba do mês da planilha de controle (colunas SALDO, RATEIO e INJETADO, na cópia da aba Cobranças: pl = true). */
function ratContas_(lidas) {
  const ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone(), m = {}, n = x => typeof x === 'number' && isFinite(x) ? x : null;
  const dt = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : String(x == null ? '' : x).trim().replace(/^(\d{2})\/(\d{2})\/(\d{4}).*/, '$3-$2-$1');
  const poe = (uc, x) => { Object.keys(x).forEach(k => { if (x[k] === null || x[k] === '' || x[k] === false) delete x[k]; }); (m[uc] = m[uc] || []).push(x); }, tem = {};
  lidas.forEach(o => {
    const uc = ligDig_(o['UC']), mes = Number(ligDig_(o['Mês Ref (AAAAMM)'])); if (uc.length < 7 || !(mes > 200000)) return;
    const p = proxLeitura_(o, tz); tem[uc + '|' + mes] = n(o['Participação na Geração %']) !== null;
    poe(uc, { mes: mes, part: n(o['Participação na Geração %']), saldo: n(o['Saldo kWh']), exp: n(o['Saldo a Expirar kWh']), inj: n(o['Energia Injetada kWh']), cons: n(o['Consumo kWh']), venc: dt(o['Vencimento']),
      leit: dt(o['Leitura Atual']), prox: p ? p.d : '', est: !!(p && p.est), pdf: /\/d\//.test(String(o['PDF (Drive)'] || '')), us: /usina/i.test(String(o['Tipo da UC'] || '')) });
  });
  lerAbaCob_(ss.getSheetByName(ABA_COB)).forEach(o => {
    const uc = ligDig_(o['UC (chave)']), c = mesTxt_(o['Mês ref. RGE']) || '', rat = n(o['Rateio na RGE (planilha)']), sal = n(o['Saldo kWh (planilha)']); if (uc.length < 7 || (rat === null && sal === null)) return;
    let mes = /^\d{4}-\d{2}$/.test(c) ? Number(c.replace('-', '')) : 0;
    if (!mes) { const a = mesTxt_(o['Mês']); if (!/^\d{4}-\d{2}$/.test(a)) return; mes = mesSoma_(Number(a.replace('-', '')), -1); }   // sem REF*: a conta é do mês anterior ao da aba
    if (tem[uc + '|' + mes]) return;
    poe(uc, { mes: mes, part: rat === null ? null : Math.round((rat > 1 ? rat : rat * 100) * 10000) / 10000, saldo: sal, inj: n(o['Injetado kWh (planilha)']), pl: true });
  });
  Object.keys(m).forEach(uc => { m[uc] = m[uc].sort((a, b) => b.mes - a.mes || (a.pl ? 1 : 0) - (b.pl ? 1 : 0)).slice(0, 4); });
  return m;
}
/** As duas numerações de cada UC (antiga e nova), nos dois sentidos: { dígitos: dígitos }. */
function ucPares_(linhasCad) {
  const m = {}, liga = (a, b) => { a = ligDig_(a); b = ligDig_(b); if (a.length < 7 || b.length < 7 || a === b) return; if (!m[a]) m[a] = b; if (!m[b]) m[b] = a; };
  const ss = SpreadsheetApp.getActive();
  linhasCad.forEach(r => { if (String(r[0]).trim()) liga(r[11], r[CAD_X_]); });
  lerAbaCob_(ss.getSheetByName(ABA_COB_CLI)).forEach(o => liga(o['UC'], o['UC antiga']));
  lerAbaCob_(ss.getSheetByName(ABA_COB_US)).forEach(o => liga(o['UC'], o['UC antiga']));
  return m;
}

function faturasLidas_() { return lerAbaCob_(SpreadsheetApp.getActive().getSheetByName('Faturas Lidas')); }

function ratDados() {
  const out = { ok: true }, lidas = faturasLidas_();
  Object.keys(RAT_ABAS_).forEach(k => { out[k] = ratLer_(k); });
  // o cadastro, as contas da RGE e as duas numerações da UC: a tela liga tudo na linha da beneficiária
  try { const l = cadastroLinhas_(abaCadastro_()); out.cad = ratCadastro_(l); out.par = ucPares_(l); try { out.dif = contaDif_(l, lidas); } catch (e) { console.error('Rateio × contas: ' + e.message); } } catch (e) { delete out.cad; out.par = {}; console.error('Rateio × cadastro: ' + e.message); }   // sem o cadastro a tela não mostra as ligações (não é "ninguém cadastrado")
  try { out.contas = ratContas_(lidas); } catch (e) { out.contas = {}; console.error('Rateio × faturas: ' + e.message); }
  // geração real das usinas: o que o medidor da fatura registrou como energia injetada
  try {
    // a usina pode estar no Rateio pela UC antiga e a fatura pela nova (ou o contrário): a aba Cobranças Usinas liga as duas
    const par = {}, d = v => String(v == null ? '' : v).replace(/\.0+$/, '').replace(/\D/g, '');
    lerAbaCob_(SpreadsheetApp.getActive().getSheetByName(ABA_COB_US)).forEach(o => { const a = d(o['UC']), b = d(o['UC antiga']); if (a && b) { par[a] = b; par[b] = a; } });
    out.reais = fatResumo_(lidas).filter(f => f.gerMed > 0).map(f => Object.assign(f, { alt: par[f.uc] || '' }));
  } catch (e) { out.reais = []; }
  out.gerados = out.gerados.slice(-3000);
  out.planilha = SpreadsheetApp.getActive().getUrl();
  return out;
}

/**
 * Quem entrou e quem saiu de cada usina depois do último rateio dela: { k, nome, entrou: [nomes], saiu: [nomes], por }. A mesma conta da tela (ratMudou).
 * O rateio importado da planilha de controle pode não ter todo mundo: nele só conta quem tem data de entrada ou de saída depois dele.
 */
function ratMudou_() {
  const dig = ligDig_, hoje = Number(Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'yyyyMM')), par = ucPares_(cadastroLinhas_(abaCadastro_())), K = u => { u = dig(u); return par[u] && par[u] < u ? par[u] : u; };
  const ben = {}, ult = {}, out = [];
  ratLer_('benef').forEach(b => { (ben[dig(b.ug)] = ben[dig(b.ug)] || []).push(b); });
  ratLer_('gerados').forEach(g => { if (/^A CONFERIR/i.test(String(g.situacao || ''))) return; const k = dig(g.ug), u = ult[k]; if (!u || u.id !== g.id) ult[k] = { id: g.id, mes: Number(g.mes) || 0, por: g.geradoPor, imp: /^RAT-IMPORT-/.test(String(g.id)), l: {} }; if (Number(g.pct) > 0) ult[k].l[K(g.uc)] = g.titular || g.uc; });
  ratLer_('usinas').forEach(us => {
    const k = dig(us.ug), u = ult[k], bs = ben[k] || []; if (!u || !bs.length || String(us.inativa || '').trim()) return;
    const viva = b => (!Number(b.inicio) || Number(b.inicio) <= hoje) && (!Number(b.termino) || Number(b.termino) >= hoje), agora = {}; bs.filter(viva).forEach(b => { agora[K(b.uc)] = b; });
    out.push({ k: k, nome: String(us.nome || us.ug), por: u.por,
      entrou: Object.keys(agora).filter(x => !u.l[x] && (!u.imp || Number(agora[x].inicio) >= u.mes)).map(x => String(agora[x].titular || agora[x].uc)),
      saiu: Object.keys(u.l).filter(x => !agora[x] && (!u.imp || bs.some(b => K(b.uc) === x && Number(b.termino) >= mesSoma_(u.mes, -1)))).map(x => String(u.l[x])) });
  });
  return out;
}

/**
 * Beneficiárias do Rateio pela tela (12/2026): incluir, mudar, encerrar, reabrir e trocar de usina, sem abrir a planilha.
 * O que muda aqui vai para o cadastro do cliente (e dele para as Cobranças), com histórico. d.op:
 *   incluir  { ug, uc, titular, doc, fornecimento, consumoRef, inicio, obs } · já recebe de outra usina: { tirar: true } sai de lá, { duas: true } fica nas duas
 *            UC de quem cancelou com outro titular: a tela confirma ({ troca }) e manda { trocaDono: true }: entra como cliente novo
 *   salvar   { l, uc, ug, campos: { uc, titular, doc, fornecimento, consumoRef, inicio, termino, fator, obs } }   (só os que vierem)
 *   encerrar { l, uc, ug, ultimo (último mês em que recebe), motivo, cancelou } · reabrir { l, uc, ug } · mover { l, uc, ug, para, desde }
 *   cadastro { ids } põe no Rateio quem tem usina no cadastro e não está em nenhuma
 *   acertar  { ids, vale: 'cadastro' | 'rateio' } a usina do cadastro é uma e a do Rateio é outra · esvaziar { ids } tira do cadastro a usina em que já não recebe
 *   dados    { ids, vale: 'cadastro' | 'rateio' } o CPF/CNPJ ou o tipo de fornecimento está diferente nos dois (o Anexo G usa o do Rateio)
 *   conectar { ids } status CONECTADO em quem já recebe crédito · cadastrar { ucs } põe no cadastro as beneficiárias que não estão nele
 *   cancelados { ids } encerra (último mês = o anterior) quem está cancelado no cadastro e ainda recebe
 *   dono     { ids } a UC já é destes clientes e a linha ainda está no nome de quem cancelou: continua no nome deles (ligPassa_)
 * l = linha da aba, conferida pela UC e pela usina (se alguém mexeu na planilha, acha pela UC). Meses: AAAAMM, "AAAA-MM" ou "MM/AAAA".
 */
function ratBenef(d, usuario) {
  const dig = ligDig_, t = (x, n) => String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, n || 200), op = t(d.op, 20), erro = (msg, mais) => Object.assign({ ok: false, erro: msg }, mais || {});
  const mesDe = x => { if (t(x) === '') return ''; const n = Number(ratMes_(t(x).replace(/^(\d{4})-(\d{2})$/, '$1$2'), 'America/Sao_Paulo')); return n > 200000 && n < 210000 && n % 100 >= 1 && n % 100 <= 12 ? n : null; };
  const numDe = x => { if (t(x) === '') return ''; const n = Number(t(x).replace(',', '.')); return isFinite(n) && n >= 0 ? n : null; };
  if (['incluir', 'salvar', 'encerrar', 'reabrir', 'mover', 'cadastro', 'acertar', 'dados', 'esvaziar', 'conectar', 'cadastrar', 'cancelados', 'dono'].indexOf(op) < 0) return erro('ação inválida');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return erro('a planilha está gravando agora; tente de novo em 1 minuto');
  try {
    const mem = ligMem_(usuario, 'beneficiárias, na tela do Rateio'), B = ligBenef_(mem), usinas = {}, sh = abaCadastro_(), base = { sh: sh, linhas: cadastroLinhas_(sh) };
    mem.lote = mem.contaCadastro = true;
    ratLer_('usinas').forEach(u => { if (dig(u.ug)) usinas[dig(u.ug)] = { ug: String(u.ug).trim(), nome: t(u.nome) }; });
    const fim = i => Number(ratMes_(B.v[i][11], B.tz)) || 0, viva = i => !(fim(i) && fim(i) < mem.hoje), nomeU = i => t(B.v[i][4]) || (usinas[dig(B.v[i][3])] || {}).nome || t(B.v[i][3]) || 'sem nome';
    // o cliente (no cadastro) e todas as numerações da UC dele
    const quem = (uc, nome, doc) => { const us = ligUcs_(mem, [uc]), i = nome ? cadastroDe_(base.linhas, us, nome, doc) : cadastroAcha_(base.linhas, us), o = i >= 0 ? cadastroObj_(base.linhas[i]) : null;
      return { i: i, o: o, ucs: ligUcs_(mem, [uc, o && o.uc, o && o.ucAntiga]) }; };
    const vivasDe = ucs => B.v.map((r, i) => i).filter(i => ucs.indexOf(dig(B.v[i][0])) >= 0 && viva(i));
    // o cadastro diz de qual usina o cliente recebe: acompanha quem entrou, saiu ou voltou (a que não tem a ver com esta mudança fica)
    const usinaDele = (q, ugMexida) => {
      if (!q.o) return {};
      const l = vivasDe(q.ucs), ugC = dig(q.o.ug);
      if (l.some(i => dig(B.v[i][3]) === ugC) || (ugC && ugC !== dig(ugMexida))) return {};
      return l.length === 1 ? { ug: t(B.v[l[0]][3]), usina: nomeU(l[0]) } : l.length || !ugC ? {} : { ug: '', usina: '' };
    };
    const noCadastro = (q, campos) => { if (q.i < 0 || !Object.keys(campos).length) return; mem.semRateio = true; cadastroMudar_(base, q.i, campos, mem); };
    const docOk = x => [11, 14].indexOf(dig(x).length) >= 0;

    if (op === 'incluir') {
      const us = usinas[dig(d.ug)], uc = t(d.uc, 40), ini = mesDe(d.inicio), cons = numDe(d.consumoRef);
      if (!us) return erro('usina não encontrada: atualize a página');
      if (dig(uc).length < 7) return erro('informe o número da UC (pelo menos 7 números)');
      if (ini === null) return erro('o início precisa ser um mês (ex.: 01/2027)');
      if (cons === null) return erro('o consumo precisa ser um número');
      if (t(d.doc) && !docOk(d.doc)) return erro('o CPF precisa ter 11 dígitos e o CNPJ, 14');
      let q = quem(uc), onde = vivasDe(q.ucs);
      const ant = q.o && ligCanc_(q.o.status) && outraPessoa_(q.o, t(d.titular), t(d.doc)) ? q.o : null;   // a UC era de quem cancelou: este é um cliente novo
      const dns = donosUc_(base.linhas), saiu = q.o && !ligCanc_(q.o.status) ? donoAntigo_(q.ucs.map(u => dns[u]).filter(Boolean)[0], t(d.titular), '') : null;
      if (saiu) return erro('esta UC agora é de ' + q.o.nome + ' e ' + saiu.nome + ' está como ' + saiu.status + ' no cadastro: inclua ' + q.o.nome);
      if (ant) {
        if (!d.trocaDono) return erro('essa UC era de ' + ant.nome + ' (' + ant.status + '): atualize a página e inclua de novo para confirmar o cliente novo', { troca: { id: ant.id, nome: ant.nome, status: ant.status } });
        onde.forEach(i => ligEncerra_(mem, ant, i, mesSoma_(ini || mem.hoje, -1), 'a UC passou para ' + t(d.titular)));
        mem.tambem.push('Cadastro: ' + t(d.titular) + ' entrou como cliente novo; ' + ant.nome + ' continua como ' + ant.status);
        q = { i: -1, o: null, ucs: q.ucs }; onde = [];
      }
      if (onde.some(i => dig(B.v[i][3]) === dig(us.ug))) return erro('esta UC já está na usina ' + us.nome);
      if (onde.length && !d.tirar && !d.duas) return erro('esta UC já recebe da usina ' + onde.map(nomeU).join(' e '), { emOutra: onde.map(i => ({ ug: t(B.v[i][3]), usina: nomeU(i) })) });
      const o = q.o || {}, c = { id: o.id, nome: t(d.titular) || o.nome || uc, uc: uc, ucAntiga: o.ucAntiga || '', doc: t(d.doc, 20) || o.doc || '', fornecimento: t(d.fornecimento, 40) || o.fornecimento || '', consumo: cons === '' ? o.consumo || '' : String(cons) };
      mem.obsNova = t(d.obs, 300) || 'Incluída pela tela do Rateio';
      const r = ligEntra_(mem, c, q.ucs, d.tirar ? onde : [], us.ug, us.nome, ini || (d.tirar && onde.length ? mem.hoje : ''));
      mem.tambem.push(r.txt);
      const ex = { doc: docOk(c.doc) ? c.doc : '', fornecimento: c.fornecimento, consumo: c.consumo };
      if (q.i < 0) { mem.semRateio = true; cadastroMudar_(base, -1, Object.assign({ nome: c.nome, uc: uc, distribuidora: 'RGE', ug: us.ug, usina: us.nome, origem: 'Rateio (beneficiária)' }, ex), mem); }
      else {
        const campos = {}; Object.keys(ex).forEach(k => { if (!o[k] && ex[k]) campos[k] = ex[k]; });
        if (!dig(o.ug) || (d.tirar && onde.length)) { campos.ug = us.ug; campos.usina = us.nome; }
        if (ligCanc_(o.status)) mem.tambem.push('⚠️ No cadastro este cliente está como ' + o.status + ': confira o status');
        noCadastro(q, campos);
      }
    } else if (op === 'cadastrar') {
      let n = 0; mem.semRateio = true;
      (Array.isArray(d.ucs) ? d.ucs : []).slice(0, 300).forEach(uc => {
        const q = quem(uc), l = vivasDe(q.ucs).filter(k => !q.o || (ligCanc_(q.o.status) && outraPessoa_(q.o, B.v[k][5], B.v[k][1]))); if (!l.length) return;   // só o de quem cancelou está no cadastro e a linha é de outro: cliente novo
        const r = B.v[l[0]], doc = docInteiro_(r[1]), cons = ligNum_(r[7]);
        cadastroMudar_(base, -1, { nome: t(r[5]) || t(r[0]), doc: docOk(doc) ? doc : '', uc: t(r[0]), distribuidora: 'RGE', ug: t(r[3]), usina: nomeU(l[0]), fornecimento: t(r[6], 40), consumo: cons ? String(cons) : '', origem: 'Rateio (beneficiária)' }, mem); n++;
      });
      if (!n) return erro('nada para cadastrar: atualize a página');
      mem.n = n;
    } else if (['cadastro', 'acertar', 'dados', 'esvaziar', 'conectar', 'cancelados', 'dono'].indexOf(op) >= 0) {
      let n = 0;
      (Array.isArray(d.ids) ? d.ids : []).slice(0, 300).forEach(id => {
        const i = base.linhas.findIndex(r => String(r[0]) === String(id)); if (i < 0) return;
        const o = cadastroObj_(base.linhas[i]), q = quem(o.uc || o.ucAntiga), l = vivasDe(q.ucs);
        if (op === 'cancelados') {
          const dele = ligCanc_(o.status) && q.i === i ? l.filter(k => !outraPessoa_(o, B.v[k][5], B.v[k][1])) : [];   // q.i !== i ou outro nome na linha: a UC já é de outro cliente
          if (dele.length) { dele.forEach(k => ligEncerra_(mem, o, k, mesSoma_(mem.hoje, -1), 'cliente cancelado')); n++; } return; }
        if (op === 'dono') {
          const x = q.i === i && !ligCanc_(o.status) ? donoAntes_(base.linhas, [o.uc, o.ucAntiga], o.id) : null, dele = x ? l.filter(k => outraPessoa_(o, B.v[k][5], B.v[k][1]) && !outraPessoa_(x, B.v[k][5], B.v[k][1])) : [];
          if (dele.length) { ligPassa_(mem, x, o, dele); n++; } return; }
        if (op === 'conectar') { if (!ligCanc_(o.status) && !/^CONECTAD/i.test(o.status) && l.length) { noCadastro(q, { status: 'CONECTADO' }); n++; } return; }
        if (op === 'esvaziar') { if (dig(o.ug) && !l.some(k => dig(B.v[k][3]) === dig(o.ug))) { noCadastro(q, l.length === 1 ? { ug: t(B.v[l[0]][3]), usina: nomeU(l[0]) } : { ug: '', usina: '' }); n++; } return; }
        if (op === 'dados') {   // passa a valer um só; o que falta num dos dois não é diferença
          if (q.i !== i || ligCanc_(o.status)) return;
          const campos = {}; let foi = false;
          [[1, 'doc', ligDoc_, docOk], [6, 'fornecimento', ligForn_, ligForn_]].forEach(x => {
            const ele = x[2](o[x[1]]), dif = l.filter(k => ele && x[2](B.v[k][x[0]]) && x[2](B.v[k][x[0]]) !== ele); if (!dif.length) return;
            const v = d.vale === 'rateio' ? t(x[0] === 1 ? docInteiro_(B.v[dif[0]][1]) : B.v[dif[0]][x[0]], 40) : o[x[1]]; if (!x[3](v)) return;
            if (d.vale === 'rateio') campos[x[1]] = v; else dif.forEach(k => { if (ligPut_(mem, o, k, x[0], v)) foi = true; });
          });
          if (Object.keys(campos).length) { noCadastro(q, campos); foi = true; }
          if (foi) n++;
          return;
        }
        if (op === 'cadastro') {
          if (l.length || dig(o.ug).length < 7 || ligCanc_(o.status)) return;
          if (ligarRateio_(Object.assign({}, o, { ug: '', usina: '' }), o, mem)) n++;
          return;
        }
        if (l.length !== 1 || dig(B.v[l[0]][3]) === dig(o.ug)) return;   // em duas usinas: acerte uma por uma, na lista de cada usina
        if (d.vale === 'rateio') { noCadastro(q, { ug: t(B.v[l[0]][3]), usina: nomeU(l[0]) }); n++; }
        else if (dig(o.ug).length >= 7 && ligarRateio_(Object.assign({}, o, { ug: t(B.v[l[0]][3]), usina: nomeU(l[0]) }), o, mem)) n++;
      });
      if (!n) return erro('nada para acertar: atualize a página');
      mem.n = n;
    } else {
      // a linha pedida: pelo número e, se a planilha mudou de lugar, pela UC e usina
      const bate = i => !!B.v[i] && dig(B.v[i][0]) === dig(d.uc) && dig(B.v[i][3]) === dig(d.ug), todas = B.v.map((r, i) => i).filter(bate);
      const i = bate(Number(d.l) - 2) ? Number(d.l) - 2 : todas.length === 1 ? todas[0] : -1;
      if (i < 0) return erro('não achei esta beneficiária (alguém pode ter mexido na planilha): atualize a página');
      const r = B.v[i], ugAntes = r[3], f = d.campos || {}, hoje = quem(r[0]); let q = quem(r[0], t(r[5]), r[1]);
      if (q.o && ligCanc_(q.o.status) && op !== 'reabrir' && !d.cancelou) {   // a linha está no nome de quem cancelou
        const outro = op === 'salvar' && f.titular !== undefined && outraPessoa_(q.o, t(f.titular), f.doc);
        if (hoje.o && !ligCanc_(hoje.o.status) && (outro || viva(i))) q = hoje;   // a UC já é de outro cliente: o que muda na linha que ainda recebe é dele
        else if (outro) q = { i: -1, o: null, ucs: q.ucs };   // a linha ficou no nome de quem ainda não está no cadastro
      }
      const c = q.o || { nome: t(r[5]), uc: t(r[0]) };
      if (op === 'salvar') {
        const nv = {}, veio = k => f[k] !== undefined;
        if (veio('uc')) { nv[0] = t(f.uc, 40); if (dig(nv[0]).length < 7) return erro('informe o número da UC (pelo menos 7 números)');
          if (dig(nv[0]) !== dig(r[0]) && B.v.some((x, k) => k !== i && dig(x[0]) === dig(nv[0]) && dig(x[3]) === dig(r[3]) && viva(k))) return erro('esta UC já está nesta usina'); }
        if (veio('doc')) { nv[1] = t(f.doc, 20); if (nv[1] && !docOk(nv[1]) && nv[1] !== t(r[1])) return erro('o CPF precisa ter 11 dígitos e o CNPJ, 14'); }
        if (veio('titular')) nv[5] = t(f.titular); if (veio('fornecimento')) nv[6] = t(f.fornecimento, 40); if (veio('obs')) nv[12] = t(f.obs, 600);
        if (veio('consumoRef')) { nv[7] = numDe(f.consumoRef); if (nv[7] === null) return erro('o consumo precisa ser um número'); }
        if (veio('fator')) { nv[13] = numDe(f.fator); if (nv[13] === null || nv[13] > 10) return erro('o fator de ajuste precisa ser um número (o normal é 1)'); }
        if (veio('inicio')) { nv[10] = mesDe(f.inicio); if (nv[10] === null) return erro('o início precisa ser um mês (ex.: 01/2027)'); }
        if (veio('termino')) { nv[11] = mesDe(f.termino); if (nv[11] === null) return erro('o término precisa ser um mês (ex.: 01/2027)'); }
        const ini = nv[10] !== undefined ? nv[10] : Number(ratMes_(r[10], B.tz)) || '', ter = nv[11] !== undefined ? nv[11] : fim(i) || '';
        if (ini && ter && ter < ini && (nv[10] !== undefined || nv[11] !== undefined)) return erro('o término não pode ser antes do início');
        const antes = r.slice();
        // mês e número: compara pelo valor (a planilha pode ter guardado como data ou texto)
        Object.keys(nv).map(Number).forEach(k => { const era = k === 10 || k === 11 ? ratMes_(r[k], B.tz) : r[k]; if (String(era == null ? '' : era).trim() !== String(nv[k])) ligPut_(mem, c, i, k, nv[k]); });
        const campos = {};
        if (q.o) {   // o cadastro acompanha o que estava vazio ou igual
          [[1, 'doc', ligDoc_], [5, 'nome', normAba_], [6, 'fornecimento', normAba_], [7, 'consumo', ligNum_]].forEach(x => { const v = ligSegue_(q.o[x[1]], antes[x[0]], r[x[0]], x[2]); if (v !== null && (x[1] !== 'doc' || docOk(v))) campos[x[1]] = String(v); });
          if (dig(antes[0]) !== dig(r[0]) && dig(q.o.uc) === dig(antes[0])) { campos.uc = t(r[0]); if (!dig(q.o.ucAntiga) && /^(30|40)\d{8}$/.test(dig(antes[0]))) campos.ucAntiga = dig(antes[0]); }
          if (fim(i) !== (Number(ratMes_(antes[11], B.tz)) || 0)) Object.assign(campos, usinaDele(q, ugAntes));
        }
        noCadastro(q, campos);
      } else if (op === 'encerrar') {
        const ultimo = mesDe(d.ultimo); if (!ultimo) return erro('informe o último mês em que esta UC ainda recebe');
        const porque = t(d.motivo, 200) || (d.cancelou ? 'cliente cancelado' : 'encerrada na tela do Rateio');
        const meu = k => k === i || !hoje.o || !q.o || hoje.o.id === q.o.id || !outraPessoa_(q.o, B.v[k][5], B.v[k][1]);   // a linha do cliente de hoje desta UC não é de quem cancelou
        (d.cancelou ? vivasDe(q.ucs).filter(meu).concat(viva(i) ? [] : [i]) : [i]).forEach(k => ligEncerra_(mem, c, k, ultimo, porque));
        if (d.cancelou) { if (!q.o) mem.tambem.push('Esta UC não está no cadastro de clientes'); else if (!ligCanc_(q.o.status)) noCadastro(q, { status: 'CANCELAMENTO' }); }
        else noCadastro(q, usinaDele(q, ugAntes));
      } else if (op === 'reabrir') {
        const de = hoje.o; if (de && !ligCanc_(de.status) && (!q.o || q.o.id !== de.id)) return erro('esta UC agora é de ' + de.nome + ': a linha de ' + (t(r[5]) || 'antes') + ' não volta (inclua ' + de.nome + ' na usina)');
        if (vivasDe(q.ucs).some(k => k !== i && dig(B.v[k][3]) === dig(r[3]))) return erro('esta UC já está ativa nesta usina, em outra linha');
        ligPut_(mem, c, i, 11, ''); ligObs_(mem, i, 'voltou em ' + mesBR_(mem.hoje));
        const outras = vivasDe(q.ucs).filter(k => k !== i); if (outras.length) mem.tambem.push('⚠️ Rateio: a UC também está na usina ' + outras.map(nomeU).join(' e '));
        if (q.o && ligCanc_(q.o.status)) mem.tambem.push('⚠️ No cadastro este cliente está como ' + q.o.status + ': confira o status');
        noCadastro(q, usinaDele(q, ugAntes));
      } else {   // mover
        const us = usinas[dig(d.para)], desde = mesDe(d.desde); if (!us) return erro('escolha a usina nova');
        if (desde === null) return erro('o mês da troca está inválido (ex.: 01/2027)');
        if (dig(us.ug) === dig(r[3])) return erro('ela já está nesta usina');
        if (vivasDe(q.ucs).some(k => dig(B.v[k][3]) === dig(us.ug))) return erro('esta UC já está também na usina ' + us.nome + ': encerre aqui');
        const x = ligEntra_(mem, Object.assign({ consumo: '', fornecimento: '', doc: '' }, c, { uc: t(r[0]) }), q.ucs, [i], us.ug, us.nome, desde || mem.hoje);
        mem.tambem.push(x.txt);
        if (q.o) { if (!dig(q.o.ug) || dig(q.o.ug) === dig(ugAntes)) noCadastro(q, { ug: us.ug, usina: us.nome }); else mem.tambem.push('⚠️ No cadastro a usina deste cliente é ' + (q.o.usina || q.o.ug) + ': confira'); }
      }
    }
    ligFim_(mem);
    console.log('Rateio: beneficiária (' + op + ') por ' + (usuario.email || '?'));
    return { ok: true, n: mem.n || 1, tambem: ligAvisos_(mem, usuario), benef: ratLer_('benef'), cad: ratCadastro_(base.linhas), dif: contaDif_(base.linhas) };
  } finally { lock.releaseLock(); }
}

/**
 * Rateio enviado à RGE (Anexo G): marca a situação do rateio salvo e grava a data como "Entrada no rateio" no cadastro
 * das UCs NOVAS (as que nunca estiveram num rateio enviado e ainda não têm data de entrada). Quem já tinha data não muda.
 * UC que não está no cadastro é cadastrada (com a usina). O status de quem ainda estava antes disso no caminho (vazio, negociação, assinatura) vira
 * ANDAMENTO; CONECTADO, cancelado e outro texto ficam. d = { id, data: AAAA-MM-DD, simular }
 */
function ratEnviado(d, usuario) {
  const id = String(d && d.id || '').trim(), data = String(d && d.data || '').trim();
  if (!id) return { ok: false, erro: 'rateio não informado' };
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return { ok: false, erro: 'data do envio inválida' };
  const dig = v => String(v == null ? '' : v).replace(/\.0+$/, '').replace(/\D/g, '');
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'outra gravação em andamento; tente de novo' };
  try {
    const sh = ratAba_('gerados'), larg = RAT_ABAS_.gerados.cols.length, cSit = RAT_ABAS_.gerados.chaves.indexOf('situacao');
    const v = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, larg).getValues() : [];
    const minhas = v.map((r, i) => ({ r, i })).filter(x => String(x.r[0]) === id);
    if (!minhas.length) return { ok: false, erro: 'não achei este rateio (atualize a página)' };
    // UCs que já estiveram num rateio ENVIADO (qualquer usina), com o número antigo ou o novo
    const jaEnviadas = {}, shC = abaCadastro_(), base = { sh: shC, linhas: cadastroLinhas_(shC) }, mem = ligMem_(usuario, 'Anexo G enviado à RGE em ' + data.split('-').reverse().join('/')), num = uc => ligUcs_(mem, [uc]);
    v.forEach(r => { if (String(r[0]) !== id && /^(ENVIADO|NA RGE)/i.test(String(r[cSit]))) num(r[8]).forEach(u => { (jaEnviadas[u] = jaEnviadas[u] || []).push(String(r[9])); }); });
    const ug = String(minhas[0].r[3]), nomeUg = String(minhas[0].r[4] || ''), anda = {};
    const res = { ok: true, simulado: !!d.simular, novas: [], jaTinham: [], criadas: 0, andamento: 0 };
    minhas.forEach(({ r }) => {
      const uc = String(r[8]), us = num(uc), i = cadastroAcha_(base.linhas, us), o = i >= 0 ? cadastroObj_(base.linhas[i]) : null, ex = o && !ligCanc_(o.status) ? donoAntes_(base.linhas, us, o.id) : null;
      // a UC trocou de dono: o rateio enviado no tempo do antigo não conta para o cliente novo
      const ja = us.some(u => (jaEnviadas[u] || []).some(n => !ex || nomeParece_(o.nome, n) > nomeParece_(ex.nome, n)));
      if (ja || (o && o.entrada)) res.jaTinham.push(String(r[9] || uc)); else res.novas.push({ uc: uc, titular: String(r[9] || ''), cadastro: !!o });
      const n = o ? statusNivel_(o.status) : 0; if (o && n >= 0 && n < statusNivel_(STATUS_ANDAMENTO)) anda[o.id] = true;
    });
    res.andamento = Object.keys(anda).length + res.novas.filter(n => !n.cadastro).length;
    if (d.simular) return res;
    const dataBR = data.slice(8, 10) + '/' + data.slice(5, 7) + '/' + data.slice(0, 4);
    minhas.forEach(({ i }) => sh.getRange(i + 2, cSit + 1).setValue('ENVIADO À RGE ' + dataBR + ' (' + (usuario.nome || usuario.email || '') + ')'));
    // cadastro: entrada no rateio das UCs novas (e a usina, se estiver vazia) e o status. O Início delas no Rateio, se vazio, é o mês deste rateio
    mem.lote = mem.soCompleta = true; mem.inicio = Number(ratMes_(minhas[0].r[5], SpreadsheetApp.getActive().getSpreadsheetTimeZone())) || '';
    res.novas.forEach(n => {
      const i = cadastroAcha_(base.linhas, num(n.uc)), campos = { entrada: data };
      if (i < 0) { Object.assign(campos, { nome: n.titular || n.uc, uc: n.uc, distribuidora: 'RGE', ug: ug, usina: nomeUg, status: STATUS_ANDAMENTO, origem: 'Rateio (Anexo G)' }); res.criadas++; }
      else { const at = cadastroObj_(base.linhas[i]); if (!at.ug) campos.ug = ug; if (!at.usina && nomeUg) campos.usina = nomeUg; if (anda[at.id]) { campos.status = STATUS_ANDAMENTO; delete anda[at.id]; } }
      cadastroMudar_(base, i, campos, mem);
    });
    Object.keys(anda).forEach(k => { cadastroMudar_(base, base.linhas.findIndex(r => String(r[0]) === k), { status: STATUS_ANDAMENTO }, mem); });
    ligFim_(mem);
    // a Situação das cobranças dessas UCs (aguardando 1ª fatura) é recalculada
    res.novas.forEach(n => { try { cobRecalc_(dig(n.uc)); } catch (e) {} });
    console.log('Rateio ' + id + ' enviado à RGE em ' + dataBR + ' por ' + (usuario.email || '?') + ': ' + res.novas.length + ' UCs novas');
    res.situacao = 'ENVIADO À RGE ' + dataBR + ' (' + (usuario.nome || usuario.email || '') + ')';
    return res;
  } finally { lock.releaseLock(); }
}

/** Guarda um rateio calculado no site: uma linha por UC na aba Rateios Gerados. d.daRge = os % vieram das faturas (é o que já vale na RGE: não precisa de Anexo G). */
function ratSalvar(d, usuario) {
  const linhas = Array.isArray(d.linhas) ? d.linhas : [];
  const ug = String(d.ug || '').trim(), mes = Number(d.mes) || 0, ger = Number(d.geracao) || 0;
  if (!ug || !(mes > 200000) || !(ger > 0) || !linhas.length) return { ok: false, erro: 'rateio incompleto (usina, mês, geração e UCs)' };
  const soma = linhas.reduce((t, l) => t + (Number(l.pct) || 0), 0);
  if (Math.abs(soma - 1) > 0.00005) return { ok: false, erro: 'a soma do rateio não fecha 100% (' + (soma * 100).toFixed(2) + '%)' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'outra gravação em andamento; tente de novo' };
  try {
    const sh = ratAba_('gerados');
    const agora = new Date();
    const id = 'RAT-' + ug + '-' + mes + '-' + Utilities.formatDate(agora, 'America/Sao_Paulo', 'yyMMddHHmmss');
    const quem = usuario.nome || usuario.email, sit = d.daRge ? 'NA RGE (pelas faturas de ' + mesBR_(mes) + ')' : 'GERADO';
    const rows = linhas.map(l => [id, agora, quem, ug, String(d.nomeUg || ''), mes, ger, String(d.base || ''),
      String(l.uc || ''), String(l.titular || ''), Number(l.pct) || 0, Math.round((Number(l.kwh) || 0) * 100) / 100,
      l.manual == null || l.manual === '' ? '' : Number(l.manual), l.fator == null ? '' : Number(l.fator), sit]);
    sh.getRange(sh.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
    sh.getRange(sh.getLastRow() - rows.length + 1, 11, rows.length, 1).setNumberFormat('0.00%');
    sh.getRange(sh.getLastRow() - rows.length + 1, 13, rows.length, 1).setNumberFormat('0.00%');
    console.log('Rateio ' + id + ' salvo por ' + usuario.email + ' (' + rows.length + ' UCs)');
    return { ok: true, id: id, geradoEm: Utilities.formatDate(agora, 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'), situacao: sit };
  } finally { lock.releaseLock(); }
}

/**
 * A UC já é cliente da OZZ? Usado pelo gerador quando a fatura tem energia injetada: se a UC já recebe
 * créditos da OZZ, a energia injetada é da OZZ (não é placa do cliente) e o consumo segue pela média.
 * Procura no cadastro do portal, na aba CLIENTES e na PROGRAMAÇÃO (UC nova ou antiga). Devolve só sim/não e onde.
 */
function ucDaOzz(uc) {
  const u = String(uc || '').replace(/\D/g, '');
  if (u.length < 7) return { ok: true, ozz: false };
  const d = v => String(v == null ? '' : v).replace(/\D/g, '');
  try {
    const tp = tipoUc_(u);
    if (tp && tp[0] === 'usina') return { ok: true, ozz: true, tipo: 'usina', nome: tp[1], onde: 'como USINA geradora' + (tp[1] ? ' (' + tp[1] + ')' : '') };
    if (tp) return { ok: true, ozz: true, tipo: 'beneficiaria', nome: tp[1], usina: tp[2], onde: 'como beneficiária' + (tp[2] ? ' da usina ' + tp[2] : '') };
  } catch (e) {}
  try { if (cadastroLinhas_(abaCadastro_()).some(r => d(cadastroObj_(r).uc) === u)) return { ok: true, ozz: true, onde: 'no cadastro do portal' }; } catch (e) {}
  try { if (lerClientesExternos_().some(x => d(x.uc) === u || d(x.uc_antiga) === u)) return { ok: true, ozz: true, onde: 'na aba CLIENTES' }; } catch (e) {}
  try { const p = programacaoComCache_(false); if (p.ok && p.contas.some(k => d(k.uc) === u || d(k.ucAntiga) === u)) return { ok: true, ozz: true, onde: 'na PROGRAMAÇÃO' }; } catch (e) {}
  return { ok: true, ozz: false };
}

/**
 * RATEIO · "Puxar da planilha de controle" (só LÊ a planilha de controle; escreve só nas abas de rateio do portal).
 *  - INVESTIDORES  → Rateio Usinas (UC geradora nova ou antiga) e Rateio Geração (GERAÇÃO MENSAL nos 12 meses do ano, como estimativa)
 *  - CLIENTES      → Rateio Beneficiárias (só CONECTADO / CONECTADA…; a usina vem pelo nome do INVESTIDOR; MÉDIA = consumo de referência)
 *  - abas dos meses (JUNHO…NOVEMBRO, DEZEMBRO.26…) → Rateio Consumo: INJETADO e SALDO, no mês da coluna REF* (vazia: o mês anterior ao da aba,
 *    que é o de PAGAMENTO: a aba OUTUBRO é a fatura ref. SETEMBRO).
 *  - RATEIOS, blocos "NOVO RATEIO" (de baixo) → último rateio enviado de cada usina (Rateios Gerados, situação IMPORTADO).
 *    Usina que não está nos blocos de baixo: usa o bloco de cima só se a soma der 100%.
 * Nunca apaga nem muda o que já foi lançado: só acrescenta linhas novas e completa células vazias.
 */
/**
 * Roda o "Puxar da planilha de controle" direto aqui no editor (sem depender da conexão do site).
 * Escolha esta função na barra de cima e clique em Executar; o resultado e o tempo de cada etapa aparecem no Registro.
 */
function puxarRateioPeloEditor() {
  const quem = { email: Session.getActiveUser().getEmail() || 'editor', nome: 'Apps Script (editor)' };
  ['usinas', 'benef', 'consumo', 'rateios'].forEach(etapa => {
    const t0 = Date.now();
    const r = ratImportarControle(quem, etapa);
    Logger.log(etapa + ': ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s → ' + JSON.stringify(r).slice(0, 500));
  });
}

// etapa: 'usinas' | 'benef' | 'consumo' | 'rateios' (o site chama uma por vez: cada chamada fica curta). Sem etapa = tudo.
function ratImportarControle(usuario, etapa) {
  const faz = x => !etapa || etapa === x;
  const cache = CacheService.getScriptCache();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) {
    // quase sempre é um "Puxar" anterior que ainda está rodando (leva de 30 s a 2 min)
    const em = cache.get('RAT_IMPORTANDO');
    if (em && Date.now() - Number(em.split('|')[2] || 0) < 6 * 60000) {
      const [quando, quem] = em.split('|');
      return { ok: false, emAndamento: true, erro: 'a importação que ' + (quem || 'alguém') + ' começou às ' + quando + ' ainda está rodando. Espere 1 ou 2 minutos e clique em Atualizar: não precisa puxar de novo.' };
    }
    return { ok: false, erro: 'a planilha está gravando outra coisa agora (outra pessoa salvando). Tente de novo em 1 minuto.' };
  }
  cache.put('RAT_IMPORTANDO', Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'HH:mm') + '|' + (usuario.nome || usuario.email) + '|' + Date.now(), 400);
  try {
    let ss;
    try { ss = SpreadsheetApp.openById(idPlanilhaControle_()); } catch (e) { return { ok: false, erro: 'não consegui abrir a planilha de controle' }; }
    const tz = ss.getSpreadsheetTimeZone();
    const up = x => String(x == null ? '' : x).normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
    const dig = x => String(x == null ? '' : x).replace(/\.0+$/, '').replace(/\D/g, '');
    const num = x => typeof x === 'number' ? x : (String(x || '').trim() && isFinite(Number(String(x).replace(/\./g, '').replace(',', '.'))) ? Number(String(x).replace(/\./g, '').replace(',', '.')) : null);
    const txt = x => x instanceof Date ? Utilities.formatDate(x, tz, 'dd/MM/yyyy') : String(x == null ? '' : x).trim().replace(/\.0+$/, '');
    const avisos = [];
    const hojeAM = Number(Utilities.formatDate(new Date(), tz, 'yyyyMM')), anoAtual = Math.floor(hojeAM / 100), mesAtual = hojeAM % 100;
    // acha a linha de cabeçalho que tem todas as colunas pedidas e devolve {linha, col(nome) -> índice}
    const tabela = (nome, precisa) => {
      const sh = ss.getSheetByName(nome);
      if (!sh || sh.getLastRow() < 2) { avisos.push('aba ' + nome + ' não encontrada'); return null; }
      const v = sh.getDataRange().getValues();
      for (let i = 0; i < Math.min(v.length, 15); i++) {
        const cab = v[i].map(up);
        if (precisa.every(n => cab.indexOf(n) >= 0)) return { v: v, i: i, col: n => cab.indexOf(n) };
      }
      avisos.push('aba ' + nome + ': não achei o cabeçalho (' + precisa.join(', ') + ')');
      return null;
    };
    const res = { usinas: 0, geracao: 0, benef: 0, consumo: 0, rateios: 0, ucNovas: 0, semUsina: [], conferir: [], divergentes: [] };

    /* ---------- usinas e geração (INVESTIDORES) ---------- */
    const invPorNome = {};
    const ti = etapa === 'consumo' ? null : tabela('INVESTIDORES', ['INVESTIDOR', 'UC GERADORA']);
    if (ti) {
      const cNova = ti.col('NOVA UC GERADORA'), cUg = ti.col('UC GERADORA'), cNome = ti.col('INVESTIDOR'), cGer = ti.col('GERACAO MENSAL'),
        cConc = ti.col('CONCESSAO'), cSt = ti.col('STATUS');
      const shU = ratAba_('usinas'), jaU = {};
      if (faz('usinas')) ratLer_('usinas').forEach(u => { jaU[dig(u.ug)] = true; });
      const shG = ratAba_('geracao'), ano = anoAtual, jaG = {};
      if (faz('usinas')) ratLer_('geracao').forEach(g => { if (Number(g.ano) === ano) jaG[dig(g.ug)] = true; });
      const novasU = [], novasG = [];
      ti.v.slice(ti.i + 1).forEach(r => {
        const nome = String(r[cNome] || '').trim(); if (!nome) return;
        const ugTxt = cNova >= 0 && r[cNova] ? txt(r[cNova]) : txt(r[cUg]), ug = dig(ugTxt); if (ug.length < 7) return;
        const ger = cGer >= 0 ? num(r[cGer]) : null;
        invPorNome[up(nome)] = { ug: ugTxt, nome: nome };   // a UC fica escrita igual em todas as abas de rateio
        if (faz('usinas') && !jaU[ug]) {
          jaU[ug] = true;
          novasU.push([ugTxt, nome, ger ? Math.round(ger * 12) : '', cConc >= 0 ? txt(r[cConc]) : '', '',
            cSt >= 0 && /CANCEL|INATIV/i.test(String(r[cSt])) ? 'X' : '']);
        }
        if (faz('usinas') && ger && !jaG[ug]) { jaG[ug] = true; novasG.push([ugTxt, ano].concat(Array(12).fill(Math.round(ger)))); }
      });
      if (novasU.length) shU.getRange(shU.getLastRow() + 1, 1, novasU.length, novasU[0].length).setValues(novasU);
      if (novasG.length) shG.getRange(shG.getLastRow() + 1, 1, novasG.length, novasG[0].length).setValues(novasG);
      res.usinas = novasU.length; res.geracao = novasG.length;
    }
    const usinaDe = nome => {
      const k = up(nome); if (!k) return null;
      if (invPorNome[k]) return invPorNome[k];
      const ks = Object.keys(invPorNome).filter(n => n.indexOf(k) === 0 || k.indexOf(n) === 0);   // "NELSON ANTONIO ARNHOLD" x "NELSON ANTONIO ARNHO…"
      return ks.length === 1 ? invPorNome[ks[0]] : null;
    };

    /* ---------- beneficiárias (CLIENTES) ---------- */
    const tc = etapa === 'usinas' ? null : tabela('CLIENTES', ['CLIENTE', 'NOVA UC', 'INVESTIDOR']);
    const ucNova = {};   // UC antiga → nova, para ligar as outras abas
    if (tc) {
      const C = { nome: tc.col('CLIENTE'), nova: tc.col('NOVA UC'), antiga: tc.col('ANTIGA UC'), doc: tc.col('CPF/CNPJ') >= 0 ? tc.col('CPF/CNPJ') : tc.col('CPF CNPJ'),
        inv: tc.col('INVESTIDOR'), media: tc.col('MEDIA'), st: tc.col('STATUS'), resp: tc.col('RESPONSAVEL') };
      const lista = [], naPlan = {}, vista = {};   // naPlan: em que usina(s) a planilha põe cada UC (a mesma UC pode receber de mais de uma)
      tc.v.slice(tc.i + 1).forEach(r => {
        const nome = String(r[C.nome] || '').trim(); if (!nome || up(nome) === 'CLIENTE') return;
        const nova = C.nova >= 0 ? txt(r[C.nova]) : '', antiga = C.antiga >= 0 ? txt(r[C.antiga]) : '';
        if (dig(antiga) && dig(nova)) ucNova[dig(antiga)] = nova;
        if (!faz('benef')) return;
        const st = C.st >= 0 ? up(r[C.st]) : '';
        if (st && st.indexOf('CONECTAD') !== 0) return;          // só quem já recebe crédito
        const uc = dig(nova) ? nova : antiga; if (dig(uc).length < 7) return;
        const us = usinaDe(r[C.inv]);
        if (!us) { if (String(r[C.inv] || '').trim()) res.semUsina.push(nome + ' (' + String(r[C.inv]).trim() + ')'); return; }
        if (vista[dig(uc) + '|' + dig(us.ug)]) return;
        vista[dig(uc) + '|' + dig(us.ug)] = true;
        (naPlan[dig(uc)] = naPlan[dig(uc)] || {})[dig(us.ug)] = true;
        const media = C.media >= 0 ? num(r[C.media]) : null;
        lista.push({ uc: uc, ks: [nova, antiga].map(dig).filter(u => u.length >= 7), us: us, nome: nome, nova: dig(nova).length >= 7 ? nova : '',
          linha: [uc, C.doc >= 0 ? docInteiro_(r[C.doc]) : '', 'CONSÓRCIO', us.ug, us.nome, nome, '', media ? Math.round(media) : '', '', '', '', '',
            'Importado da planilha de controle' + (antiga && dig(nova) ? ' · UC antiga ' + antiga : ''), ''] });
      });
      if (faz('benef')) {
        const mem = ligMem_(usuario, 'Puxar da planilha de controle'), B = ligBenef_(mem), cadL = cadLidas_(), cadUc = cadastroPorUc_(cadL), donos = donosUc_(cadL); mem.curto = true;
        const fim = i => Number(ratMes_(B.v[i][11], B.tz)) || 0, viva = i => !(fim(i) && fim(i) < mem.hoje), nomeU = i => String(B.v[i][4] || '').trim() || String(B.v[i][3] || '').trim();
        lista.forEach(x => {
          const dn = x.ks.map(u => donos[u]).filter(Boolean)[0];   // a UC trocou de dono: a linha encerrada do antigo não é a deste cliente
          const minhas = B.v.map((r, i) => i).filter(i => x.ks.indexOf(dig(B.v[i][0])) >= 0 && (viva(i) || !donoAntigo_(dn, B.v[i][5], ''))), nesta = minhas.filter(i => dig(B.v[i][3]) === dig(x.us.ug));
          if (nesta.length) {   // já está nesta usina (ou saiu dela pelo portal): no máximo o número novo da UC
            if (x.nova && !nesta.some(i => dig(B.v[i][0]) === dig(x.nova))) nesta.filter(viva).forEach(i => { if (ligPut_(mem, { nome: x.nome, uc: x.nova }, i, 0, x.nova)) res.ucNovas++; });
            return;
          }
          const fora = minhas.filter(viva), cad = x.ks.map(u => cadUc[u]).filter(Boolean)[0];
          if (fora.some(i => !naPlan[dig(x.uc)][dig(B.v[i][3])])) { res.divergentes.push(x.nome + ': na planilha de controle a usina é ' + x.us.nome + '; aqui, ' + fora.map(nomeU).join(' e ')); return; }
          if (cad && ligCanc_(cad.status)) { res.divergentes.push(x.nome + ': CONECTADO na planilha de controle e ' + cad.status + ' no portal'); return; }
          B.v.push(x.linha); res.benef++;
        });
        ligFim_(mem);
      }
    }
    const ucCerta = (nova, antiga) => dig(nova).length >= 7 ? txt(nova) : (ucNova[dig(antiga)] || txt(antiga));

    /* ---------- saldo e injetado (abas dos meses) ---------- */
    if (faz('consumo')) {
    const shC = ratAba_('consumo'), larg = RAT_ABAS_.consumo.cols.length;
    const vC = shC.getLastRow() > 1 ? shC.getRange(2, 1, shC.getLastRow() - 1, larg).getValues() : [];
    const idxC = {};
    vC.forEach((r, i) => { idxC[dig(r[0]) + '|' + dig(r[1])] = i; });
    const novasC = [];
    let mudouC = false;
    // abas de meses que já entraram antes (pela coluna Origem) e o limite dos "últimos 3 meses"
    const jaTemAba = {};
    vC.forEach(r => { const m = String(r[larg - 1] || '').match(/aba ([^)]+)\)/); if (m) jaTemAba[up(m[1])] = true; });
    const recentes = (() => { let y = anoAtual, m = mesAtual - 3; if (m < 1) { m += 12; y--; } return y * 100 + m; })();
    abasDosMeses_(ss).forEach(({ sh, mi, anoAba }) => {   // "NOVEMBRO", "DEZEMBRO.26", "JANEIRO.27"
      // aba = mês de pagamento. Sem o ano no nome: abas de meses depois do atual são do ano passado.
      const comp = (anoAba || (mi + 1 > mesAtual ? anoAtual - 1 : anoAtual)) * 100 + mi + 1, am0 = mesSoma_(comp, -1);
      // abas antigas que já foram puxadas não mudam mais: só relê os últimos 3 meses (cada leitura na planilha de controle custa caro)
      if (am0 < recentes && jaTemAba[up(sh.getName())]) return;
      const nl = sh.getLastRow(), nc = sh.getLastColumn(); if (nl < 2 || nc < 1) return;
      const topo = sh.getRange(1, 1, Math.min(6, nl), nc).getValues();
      let hi = -1, cab = [];
      for (let i = 0; i < topo.length; i++) { const c = topo[i].map(up); if (c.indexOf('CLIENTE') >= 0 && c.indexOf('INJETADO') >= 0) { hi = i; cab = c; break; } }
      if (hi < 0 || nl <= hi + 1) return;
      const cUc = cab.indexOf('UC'), cNova = cab.indexOf('NOVA UC'), cInj = cab.indexOf('INJETADO'), cSaldo = cab.indexOf('SALDO'), cRef = cab.indexOf('REF');
      if (cSaldo < 0) return;   // só as abas que têm SALDO servem para o rateio
      // uma leitura só, do pedaço entre a primeira e a última coluna usada
      const usadas = [cUc, cNova, cInj, cSaldo, cRef].filter(c => c >= 0), c0 = Math.min.apply(null, usadas), c1 = Math.max.apply(null, usadas);
      const bloco = sh.getRange(hi + 2, c0 + 1, nl - hi - 1, c1 - c0 + 1).getValues();
      const col = c => c < 0 ? null : bloco.map(r => [r[c - c0]]);
      const kUc = col(cUc), kNova = col(cNova), kInj = col(cInj), kSaldo = col(cSaldo), kRef = col(cRef);
      kInj.forEach((_, j) => {
        const uc = ucCerta(kNova ? kNova[j][0] : '', kUc ? kUc[j][0] : ''); if (dig(uc).length < 7) return;
        const inj = num(kInj[j][0]), saldo = num(kSaldo[j][0]);
        if (inj == null && saldo == null) return;
        // o mês da conta é o da coluna REF* (na aba de janeiro, DEZEMBRO é do ano anterior); vazio = o mês anterior ao da aba
        const mr = kRef ? MESES_.indexOf(up(kRef[j][0])) : -1, am = mr < 0 ? am0 : (mr > mi ? Math.floor(comp / 100) - 1 : Math.floor(comp / 100)) * 100 + mr + 1;
        const k = dig(uc) + '|' + am;
        if (idxC[k] != null) {   // já existe (ex.: veio da proposta): só completa o que está vazio
          const row = idxC[k] >= 0 ? vC[idxC[k]] : null; if (!row) return;
          let mexeu = false;
          if (row[3] === '' && inj != null) { row[3] = inj; mexeu = true; }
          if (row[4] === '' && saldo != null) { row[4] = saldo; mexeu = true; }
          if (mexeu) { mudouC = true; row[larg - 1] = String(row[larg - 1] || '') + (row[larg - 1] ? ' + ' : '') + 'controle (aba ' + sh.getName() + ')'; }
          return;
        }
        const n = Array(larg).fill('');
        n[0] = uc; n[1] = am; n[3] = inj == null ? '' : inj; n[4] = saldo == null ? '' : saldo; n[larg - 1] = 'Planilha de controle (aba ' + sh.getName() + ')';
        idxC[k] = -1; novasC.push(n);
      });
    });
    if (mudouC && vC.length) shC.getRange(2, 1, vC.length, larg).setValues(vC);
    if (novasC.length) shC.getRange(shC.getLastRow() + 1, 1, novasC.length, larg).setValues(novasC);
    res.consumo = novasC.length;
    }

    /* ---------- último rateio enviado (RATEIOS) ---------- */
    const sr = ss.getSheetByName('RATEIOS');
    if (faz('rateios') && sr && sr.getLastRow() > 2) {
      const v = sr.getDataRange().getValues();
      let cab = null, baixo = false;
      const grupos = { cima: {}, baixo: {} };
      v.forEach(r => {
        const c0 = up(r[1]);
        if (c0.indexOf('NOVO RATEIO') === 0) { baixo = true; return; }
        if (c0 === 'CLIENTE') { cab = r.map(up); return; }
        if (!cab || !c0) return;
        const cInv = cab.indexOf('INVESTIDOR'), cPct = baixo ? cab.indexOf('NOVO RATEIO') : cab.indexOf('RATEIO');
        const pct = num(r[cPct]); if (pct == null) return;
        const us = usinaDe(r[cInv]); if (!us) return;
        const uc = ucCerta(r[cab.indexOf('NOVA UC')], r[cab.indexOf('UC')]); if (dig(uc).length < 7) return;
        const g = grupos[baixo ? 'baixo' : 'cima'];
        (g[dig(us.ug)] = g[dig(us.ug)] || { us: us, linhas: {} }).linhas[dig(uc)] = { uc: uc, titular: String(r[1]).trim(), pct: pct };
      });
      const jaR = {};
      ratLer_('gerados').forEach(x => { jaR[dig(x.ug)] = true; });
      const shR = ratAba_('gerados'), agora = new Date(), mesImp = anoAtual * 100 + mesAtual, novasR = [];
      Object.keys(grupos.cima).concat(Object.keys(grupos.baixo)).filter((x, i, a) => a.indexOf(x) === i).forEach(ug => {
        if (jaR[ug]) return;
        let g = grupos.baixo[ug], origem = 'IMPORTADO (último enviado)';
        if (!g) {
          g = grupos.cima[ug]; origem = 'IMPORTADO (bloco de cima — conferir)';
          const soma = Object.keys(g.linhas).reduce((t, k) => t + g.linhas[k].pct, 0);
          // não fecha 100%: entra mesmo assim, marcado "A CONFERIR" (o site não usa como rateio atual e lista em "Ver problemas")
          if (Math.abs(soma - 1) > 0.02) { res.conferir.push(g.us.nome + ' (soma ' + Math.round(soma * 100) + '%)'); origem = 'A CONFERIR (soma ' + Math.round(soma * 100) + '%)'; }
        }
        const id = 'RAT-IMPORT-' + ug;
        Object.keys(g.linhas).forEach(k => {
          const l = g.linhas[k];
          novasR.push([id, agora, 'Planilha de controle', g.us.ug, g.us.nome, mesImp, '', 'importado', l.uc, l.titular, l.pct, '', '', '', origem]);
        });
      });
      if (novasR.length) {
        shR.getRange(shR.getLastRow() + 1, 1, novasR.length, novasR[0].length).setValues(novasR);
        shR.getRange(shR.getLastRow() - novasR.length + 1, 11, novasR.length, 1).setNumberFormat('0.00%');
      }
      res.rateios = novasR.length;
    }
    res.avisos = avisos;
    res.semUsina = res.semUsina.slice(0, 30); res.divergentes = res.divergentes.slice(0, 40);
    console.log('Rateio: importação da planilha de controle por ' + usuario.email + ' → ' + JSON.stringify(res).slice(0, 400));
    return Object.assign({ ok: true }, res);
  } finally { cache.remove('RAT_IMPORTANDO'); lock.releaseLock(); }
}

/* ======================================================================
 * LEITOR DE FATURAS (TI e Admin): o site lê os PDFs da CPFL/RGE e manda os dados para cá.
 *  - aba "Faturas Lidas": tudo o que a fatura traz (uma linha por UC e mês; ler de novo a mesma fatura atualiza a linha)
 *  - aba "Rateio Consumo": consumo, energia injetada, saldo, mínimo e datas do mês da fatura (a fatura vale mais que
 *    a planilha de controle e a proposta, então sobrescreve esses campos) + os 12 meses do histórico (só os que faltam)
 *  - aba "Rateio Beneficiárias": completa o Tipo Fornecimento quando estiver vazio
 * ====================================================================== */
const COLS_FATURAS = ['Lido em', 'Lido por', 'Arquivo', 'UC', 'Titular', 'CPF/CNPJ', 'Distribuidora', 'Classe', 'Tipo Fornecimento', 'Tensão (V)',
  'Mês Ref (AAAAMM)', 'Vencimento', 'Valor Total (R$)', 'Consumo kWh', 'Energia Injetada kWh', 'Injetada por mês', 'Saldo kWh', 'Saldo a Expirar kWh',
  'Participação na Geração %', 'Custo Mínimo kWh', 'Leitura Anterior', 'Leitura Atual', 'Dias', 'Data Emissão', 'Nota Fiscal', 'Histórico 12 meses (kWh)',
  // a partir da versão 34: as linhas da conta, para o cálculo da cobrança
  'TUSD R$/kWh', 'TE R$/kWh', 'TUSD R$', 'TE R$', 'Bandeira R$', 'Crédito bandeira R$', 'Iluminação pública R$', 'Injetada (TE) kWh', 'Outros débitos e créditos',
  // a partir da versão 35: o PDF guardado no Drive de quem implantou o script
  'PDF (Drive)',
  // a partir da versão 39: usina geradora ou unidade consumidora (beneficiária)
  'Tipo da UC',
  // a partir da versão 43: o que o medidor registrou como energia injetada na rede (na usina, é a geração do mês)
  'Geração injetada kWh (medidor)',
  // a partir da versão 51: data da próxima leitura (o prazo da conta do mês seguinte, nas Cobranças)
  'Próxima Leitura',
  // a partir da versão 72: energia que veio de outra UC ("oUC") e, para quem tem geração própria externa, os kWh da OZZ informados à mão
  'Injetada de outra UC kWh', 'Injetada de outra UC R$', 'kWh da OZZ (informado)', 'kWh da OZZ informado por',
  // a partir da versão 90: o upload preenche SALDO, RATEIO e VENCIMENTO RGE na aba do mês da planilha de controle; quem confere marca aqui
  'Planilha de controle', 'Planilha (detalhe)', 'Conferido em', 'Conferido por'];

/** Colunas de data (dd/MM/aaaa, lidas do PDF) da aba Faturas Lidas. */
const FAT_COLS_DATA_ = ['Vencimento', 'Leitura Anterior', 'Leitura Atual', 'Data Emissão', 'Próxima Leitura'];

/** Nas linhas a gravar, põe um apóstrofo antes das datas "dd/MM/aaaa" (texto) para a planilha não convertê-las em data no padrão dos EUA. */
function datasComoTexto_(linhas, idx) {
  idx = idx.filter(i => i >= 0);
  linhas.forEach(r => idx.forEach(i => { const v = r[i]; if (typeof v === 'string' && /^\d{1,2}\/\d{1,2}\/\d{4}/.test(v)) r[i] = "'" + v; }));
}

/** Menu: conserta as datas da aba Faturas Lidas com dia e mês trocados ("03/07/2026" lido como 7 de março).
 *  Não depende do padrão da planilha: quando dia e mês podem ser trocados (os dois até 12), fica a leitura mais perto do
 *  esperado para o mês de referência da fatura (vencimento e emissão no mês seguinte, leituras perto do fim do mês).
 *  Tudo é gravado como texto dd/MM/aaaa. Só mexe na planilha do portal. */
function corrigirDatasFaturas() {
  const ss = SpreadsheetApp.getActive(), ui = SpreadsheetApp.getUi(), r = datasFaturasCorrigir_(false);
  if (r.erro) { ui.alert(r.erro); return; }
  if (!r.trocar) { ui.alert('Nenhuma data trocada na aba Faturas Lidas (' + r.vistas + ' conferidas).' + (r.texto ? '\n\n' + r.texto + ' data(s) foram só guardadas como texto, para não trocarem depois.' : '')); if (r.texto) datasFaturasCorrigir_(true); return; }
  const ok = ui.alert('Corrigir datas da aba Faturas Lidas', r.trocar + ' data(s) estão com dia e mês trocados (de ' + r.vistas + ' conferidas). Exemplos:\n\n'
    + r.ex.join('\n') + '\n\nCorrigir? (só a aba Faturas Lidas da planilha do portal)', ui.ButtonSet.YES_NO);
  if (ok !== ui.Button.YES) return;
  datasFaturasCorrigir_(true);
  ui.alert('Pronto: ' + r.trocar + ' data(s) corrigida(s). Rode de novo o teste das faturas do GDASH para conferir.');
}

function datasFaturasCorrigir_(gravar) {
  const ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone(), sh = ss.getSheetByName('Faturas Lidas');
  if (!sh || sh.getLastRow() < 2) return { erro: 'A aba Faturas Lidas está vazia.' };
  const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), n = sh.getLastRow() - 1;
  const col = nome => cab.indexOf(nome), iMes = col('Mês Ref (AAAAMM)');
  if (iMes < 0) return { erro: 'Não achei a coluna "Mês Ref (AAAAMM)".' };
  const ler = i => i < 0 ? null : sh.getRange(2, i + 1, n, 1).getValues();
  const meses = ler(iMes).map(([x]) => x instanceof Date ? Utilities.formatDate(x, tz, 'yyyyMM') : String(x).replace(/\D/g, ''));
  const ucs = (ler(col('UC')) || []).map(([x]) => String(x)), dias = (ler(col('Dias')) || []).map(([x]) => Number(x) || 0);
  const C = {}; FAT_COLS_DATA_.forEach(nome => { const i = col(nome); if (i >= 0) C[nome] = { i: i, v: ler(i), mudou: false }; });
  const DIA = 864e5, dd = x => ('0' + x).slice(-2), r = { vistas: 0, trocar: 0, texto: 0, ex: [] };
  // as duas leituras possíveis de uma célula (a segunda só quando dia e mês podem ser trocados)
  const opcoes = x => {
    let d, m, a;
    if (x instanceof Date && !isNaN(x)) { d = +Utilities.formatDate(x, tz, 'd'); m = +Utilities.formatDate(x, tz, 'M'); a = +Utilities.formatDate(x, tz, 'yyyy'); }
    else { const t = String(x == null ? '' : x).trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/); if (!t) return null; d = +t[1]; m = +t[2]; a = +t[3]; }
    const o = [{ d: d, m: m, a: a, t: new Date(a, m - 1, d).getTime() }];
    if (d <= 12 && m <= 12 && d !== m) o.push({ d: m, m: d, a: a, t: new Date(a, d - 1, m).getTime() });
    return o;
  };
  const perto = (os, alvo) => os.reduce((b, o) => Math.abs(o.t - alvo) + 5 * DIA < Math.abs(b.t - alvo) ? o : b, os[0]);
  for (let i = 0; i < n; i++) {
    const ref = meses[i]; if (!/^\d{6}$/.test(ref)) continue;
    const fimRef = new Date(+ref.slice(0, 4), +ref.slice(4), 0).getTime(), O = {}, E = {};
    Object.keys(C).forEach(k => { const o = opcoes(C[k].v[i][0]); if (o) { O[k] = o; r.vistas++; } });
    // vencimento: no mês seguinte ao de referência
    if (O['Vencimento']) E['Vencimento'] = perto(O['Vencimento'], fimRef + 15 * DIA);
    // leituras: a diferença entre as duas tem de dar a coluna Dias; senão, a atual perto do fim do mês de referência
    const oa = O['Leitura Anterior'], ob = O['Leitura Atual'];
    if (ob) {
      let melhor = null, nota = Infinity;
      ob.forEach(b => (oa || [null]).forEach(a => {
        let s = Math.abs(b.t - fimRef) / DIA / 100;
        if (a) s += dias[i] ? Math.abs((b.t - a.t) / DIA - dias[i]) : Math.abs((b.t - a.t) / DIA - 30) / 10;
        if (b === ob[0]) s -= 0.01; if (a && a === oa[0]) s -= 0.01;   // empate: fica como está
        if (s < nota) { nota = s; melhor = [a, b]; }
      }));
      if (melhor[0]) E['Leitura Anterior'] = melhor[0]; E['Leitura Atual'] = melhor[1];
    } else if (oa) E['Leitura Anterior'] = perto(oa, fimRef - 30 * DIA);
    const base = E['Leitura Atual'] ? E['Leitura Atual'].t : fimRef;
    if (O['Data Emissão']) E['Data Emissão'] = perto(O['Data Emissão'], base + 3 * DIA);
    if (O['Próxima Leitura']) E['Próxima Leitura'] = perto(O['Próxima Leitura'], base + 30 * DIA);
    Object.keys(E).forEach(k => {
      const x = C[k].v[i][0], o = E[k], txt = dd(o.d) + '/' + dd(o.m) + '/' + o.a, trocou = o !== O[k][0];
      if (trocou) { r.trocar++; if (r.ex.length < 6) r.ex.push('UC ' + (ucs[i] || '?') + ' · ' + k + ' · ref. ' + ref.slice(4) + '/' + ref.slice(0, 4) + ': ' + dd(O[k][0].d) + '/' + dd(O[k][0].m) + '/' + o.a + ' → ' + txt); }
      else if (x instanceof Date) r.texto++;
      else if (String(x).trim() === txt) return;
      C[k].v[i][0] = "'" + txt; C[k].mudou = true;
    });
  }
  if (gravar) Object.keys(C).forEach(k => { if (C[k].mudou) sh.getRange(2, C[k].i + 1, n, 1).setValues(C[k].v); });
  return r;
}

/* ===================== TABELA DE FATURAS (versão 75) =====================
 * Aba simples para a secretaria: cliente, UC, mês de referência, vencimento, total a pagar, CNPJ/CPF, o consumo dos 12 meses
 * (uma coluna por mês do ano, JAN a DEZ: o histórico da fatura cobre os últimos 12 meses) e a energia injetada.
 * Uma linha por UC e mês de referência: ler a mesma fatura de novo atualiza a linha. */
const ABA_SEC = 'Tabela de Faturas';
const SEC_MESES_ = ['JAN', 'FEV', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OUT', 'NOV', 'DEZ'];
const COLS_SEC = ['Cliente', 'UC', 'Ref. (mês/ano)', 'Vencimento', 'Total a pagar (R$)', 'CNPJ/CPF']
  .concat(SEC_MESES_.map(m => 'Consumo ' + m + ' (kWh)'), ['Média 12 meses (kWh)', 'Energia injetada (kWh)', 'Lido em', 'Lido por', 'Arquivo']);
function secSalvar(lista, usuario, quemDe, soConta) {   // quemDe: quem trouxe cada fatura (pastas da equipe) · soConta: não devolve a tabela inteira
  if (!Array.isArray(lista) || !lista.length) return { ok: false, erro: 'nenhuma fatura' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, erro: 'a planilha está gravando agora; tente de novo em 1 minuto' };
  try {
    const sh = abaCob_(ABA_SEC, COLS_SEC), larg = COLS_SEC.length, dig = v => String(v == null ? '' : v).replace(/\D/g, '');
    const v = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, larg).getValues() : [];
    const idx = {}; v.forEach((r, i) => { idx[dig(r[1]) + '|' + String(r[2]).trim()] = i; });
    const num = x => { const n = Number(x); return x === '' || x == null || !isFinite(n) ? '' : n; };
    const agora = new Date(), quem = usuario.nome || usuario.email, novas = []; let novos = 0, atual = 0;
    lista.slice(0, 300).forEach((f, iF) => {
      const uc = String(f.uc || '').trim(), ref = String(f.ref || '').trim();
      if (dig(uc).length < 7 || !/^\d{2}\/\d{4}$/.test(ref)) return;
      const cons = SEC_MESES_.map(m => num((f.consumo || {})[m]));
      const ok = cons.filter(x => x !== '' && x > 0);
      const linha = [limpa(String(f.cliente || '')), "'" + uc, "'" + ref, String(f.venc || ''), num(f.total), "'" + String(f.doc || '')]
        .concat(cons, [ok.length ? Math.round(ok.reduce((a, b) => a + b, 0) / ok.length) : '', num(f.injetada), agora, (quemDe && quemDe[iF]) || quem, limpa(String(f.arquivo || '').slice(0, 120))]);
      const k = dig(uc) + '|' + ref, i = idx[k];
      if (i == null) { idx[k] = -1 - novas.length; novas.push(linha); novos++; }
      else if (i >= 0) { v[i] = linha; atual++; } else novas[-1 - i] = linha;   // a mesma fatura duas vezes no lote: fica a última
    });
    const fora = secFora_(); if (fora.some(k => idx[k] != null)) secFora_(fora.filter(k => idx[k] == null));   // tinham tirado e a fatura foi lida de novo: volta a valer
    datasComoTexto_(v, [3]); datasComoTexto_(novas, [3]);   // vencimento como texto: com a planilha no padrão dos EUA, "05/01/2027" virava 1º de maio
    if (v.length) sh.getRange(2, 1, v.length, larg).setValues(v.map(r => r.map((x, j) => (j === 1 || j === 2 || j === 5) && x !== '' && String(x)[0] !== "'" ? "'" + x : x)));
    if (novas.length) sh.getRange(sh.getLastRow() + 1, 1, novas.length, larg).setValues(novas);
    const n = sh.getLastRow() - 1;
    if (n > 0) { sh.getRange(2, COLS_SEC.indexOf('Lido em') + 1, n, 1).setNumberFormat('dd/MM/yyyy HH:mm'); sh.getRange(2, 5, n, 1).setNumberFormat('#,##0.00'); }
    return soConta ? { ok: true, novos: novos, atualizados: atual } : Object.assign(secListar(), { novos: novos, atualizados: atual });
  } finally { lock.releaseLock(); }
}
/** Uma fatura do Leitor (o que o site manda para fat_salvar) no formato desta tabela. */
function secDaFatura_(f) {
  const mes = ligDig_(f.mes), cons = {}; historicoValido_(f.historico).slice(-12).forEach(h => { cons[SEC_MESES_[h.mes % 100 - 1]] = h.kwh; });
  return { cliente: String(f.titular || ''), uc: String(f.uc || ''), ref: mes.slice(4) + '/' + mes.slice(0, 4), venc: String(f.vencimento || ''), total: f.valor, doc: String(f.doc || '').replace(/^(CPF|CNPJ)\s*/i, ''),
    consumo: cons, injetada: Number(f.injetada) > 0 ? Math.round(Number(f.injetada)) : Number(f.geracaoMed) || 0, arquivo: f.arquivo };   // usina: a energia que o medidor registrou
}
function secDoLeitor_(faturas, usuario) {
  try { const r = secSalvar((Array.isArray(faturas) ? faturas : []).map(secDaFatura_), usuario, null, true); return r.ok ? { novos: r.novos, atualizados: r.atualizados } : { erro: r.erro }; }
  catch (e) { console.error('Leitor → Tabela de faturas: ' + e.message); return { erro: e.message }; }
}
/** As que a equipe tirou da tabela ('UC|MM/AAAA', só dígitos na UC): "Trazer as do Leitor" não traz de volta. Com lista: grava (as 300 últimas). */
function secFora_(lista) {
  const p = PropertiesService.getScriptProperties();
  if (lista) { lista = lista.slice(-300); if (lista.length) p.setProperty('SEC_FORA', JSON.stringify(lista)); else p.deleteProperty('SEC_FORA'); return lista; }
  try { const l = JSON.parse(p.getProperty('SEC_FORA') || '[]'); return Array.isArray(l) ? l : []; } catch (e) { return []; }
}
/** As faturas em PDF que o Leitor já guardou (aba Faturas Lidas) e não estão nesta tabela: [{ f, quem }]. tab e lidas: as duas abas, se já foram lidas. */
function secFaltam_(tab, lidas) {
  const ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone(), tem = {}, t = x => x instanceof Date ? Utilities.formatDate(x, tz, 'dd/MM/yyyy') : String(x == null ? '' : x).trim();
  secFora_().forEach(k => { tem[k] = true; });
  (tab || lerAbaCob_(ss.getSheetByName(ABA_SEC))).forEach(o => { tem[ligDig_(o['UC']) + '|' + String(o['Ref. (mês/ano)']).trim()] = true; });
  return (lidas || lerAbaCob_(ss.getSheetByName('Faturas Lidas'))).map(o => {
    const mes = ligDig_(o['Mês Ref (AAAAMM)']), uc = ligDig_(o['UC']); if (uc.length < 7 || mes.length !== 6 || o['Lido por'] === GDASH_LIDO_POR || tem[uc + '|' + mes.slice(4) + '/' + mes.slice(0, 4)]) return null;
    const hist = []; String(o['Histórico 12 meses (kWh)'] || '').replace(/(\d{2})\/(\d{4}): ([\d.]+)/g, (x, m, a, k) => { hist.push({ mes: Number(a + m), kwh: Number(k) }); });
    return { quem: t(o['Lido por']), f: secDaFatura_({ titular: t(o['Titular']), uc: t(o['UC']), mes: mes, vencimento: t(o['Vencimento']), valor: o['Valor Total (R$)'], doc: t(o['CPF/CNPJ']), historico: hist,
      injetada: o['Energia Injetada kWh'], geracaoMed: o['Geração injetada kWh (medidor)'], arquivo: t(o['Arquivo']) }) };
  }).filter(Boolean);
}
/** Botão "Trazer as do Leitor": põe na tabela as faturas que o Leitor já tinha antes de as duas telas serem ligadas. */
function secTrazer(usuario) {
  const l = secFaltam_(); let novos = 0;
  if (!l.length) return Object.assign(secListar(), { novos: 0, atualizados: 0 });
  for (let i = 0; i < l.length; i += 300) { const p = l.slice(i, i + 300), r = secSalvar(p.map(x => x.f), usuario, p.map(x => x.quem), true); if (!r.ok) return r; novos += r.novos; }
  return Object.assign(secListar(), { novos: novos, atualizados: 0 });
}
function secListar() {
  const ss = SpreadsheetApp.getActive(), sh = ss.getSheetByName(ABA_SEC), tab = lerAbaCob_(sh), pdf = {}; let faltam = 0;
  try {
    const lidas = lerAbaCob_(ss.getSheetByName('Faturas Lidas')); faltam = secFaltam_(tab, lidas).length;
    lidas.forEach(o => { const m = ligDig_(o['Mês Ref (AAAAMM)']); if (/\/d\//.test(String(o['PDF (Drive)'] || ''))) pdf[ligDig_(o['UC']) + '|' + m.slice(4) + '/' + m.slice(0, 4)] = true; });
  } catch (e) { console.error('Tabela de faturas × Leitor: ' + e.message); }
  if (!sh || sh.getLastRow() < 2) return { ok: true, linhas: [], meses: SEC_MESES_, faltam: faltam };
  const tz = 'America/Sao_Paulo', t = x => x instanceof Date ? Utilities.formatDate(x, tz, 'dd/MM/yyyy HH:mm') : String(x == null ? '' : x).trim();
  return { ok: true, meses: SEC_MESES_, faltam: faltam, linhas: tab.filter(o => t(o['UC'])).map(o => ({
    cliente: t(o['Cliente']), uc: t(o['UC']), ref: t(o['Ref. (mês/ano)']), venc: t(o['Vencimento']), total: typeof o['Total a pagar (R$)'] === 'number' ? o['Total a pagar (R$)'] : null,
    doc: t(o['CNPJ/CPF']), consumo: SEC_MESES_.reduce((a, m) => { const x = o['Consumo ' + m + ' (kWh)']; a[m] = typeof x === 'number' ? x : null; return a; }, {}),
    media: typeof o['Média 12 meses (kWh)'] === 'number' ? o['Média 12 meses (kWh)'] : null, injetada: typeof o['Energia injetada (kWh)'] === 'number' ? o['Energia injetada (kWh)'] : null,
    lido: t(o['Lido em']), por: t(o['Lido por']), arquivo: t(o['Arquivo']), pdf: !!pdf[ligDig_(o['UC']) + '|' + t(o['Ref. (mês/ano)'])] })) };
}
function secExcluir(d, usuario) {
  const dig = v => String(v == null ? '' : v).replace(/\D/g, ''), uc = dig(d.uc), ref = String(d.ref || '').trim();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'a planilha está gravando agora; tente de novo em 1 minuto' };
  try {
    const sh = SpreadsheetApp.getActive().getSheetByName(ABA_SEC); if (!sh) return { ok: false, erro: 'tabela vazia' };
    const o = lerAbaCob_(sh).find(x => dig(x['UC']) === uc && String(x['Ref. (mês/ano)']).trim() === ref);
    if (!o) return { ok: false, erro: 'linha não encontrada' };
    sh.deleteRow(o._linha);
    secFora_(secFora_().filter(k => k !== uc + '|' + ref).concat(uc + '|' + ref));
    return secListar();
  } finally { lock.releaseLock(); }
}

/* ---------- PDFs das faturas: pasta "Faturas RGE (portal OZZ)" no Drive de quem implantou o script ----------
   Uma subpasta por mês de referência (AAAA-MM); o arquivo se chama "UC - Titular.pdf". Ler a mesma fatura de novo
   substitui o arquivo (o antigo vai para a lixeira). A pasta fica privada: o portal abre o PDF pelo próprio script. */
const PASTA_FATURAS_NOME = 'Faturas RGE (portal OZZ)';
function pastaFaturas_() {
  const props = PropertiesService.getScriptProperties(), id = props.getProperty('PASTA_FATURAS');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  const f = DriveApp.createFolder(PASTA_FATURAS_NOME);
  props.setProperty('PASTA_FATURAS', f.getId());
  return f;
}
/* Usinas geradoras e unidades consumidoras ficam separadas: "Faturas RGE (portal OZZ)/Usinas geradoras/AAAA-MM" e
   ".../Unidades consumidoras/AAAA-MM" (UC que o portal não reconhece vai para Unidades consumidoras). */
const PASTA_USINAS = 'Usinas geradoras', PASTA_CONSUMIDORAS = 'Unidades consumidoras';
function subpasta_(pai, nome) { const it = pai.getFoldersByName(nome); while (it.hasNext()) { const f = it.next(); if (!f.isTrashed()) return f; } return pai.createFolder(nome); }
function pastaFaturaMes_(uc, mesAAAA_MM, memo) {   // memo (opcional): as pastas já achadas neste pedido, para não procurar a cada PDF
  const tp = tipoUc_(uc), tipo = tp && tp[0] === 'usina' ? PASTA_USINAS : PASTA_CONSUMIDORAS, k = tipo + '/' + mesAAAA_MM;
  const p = memo && memo[k] || subpasta_(subpasta_(pastaFaturas_(), tipo), mesAAAA_MM);
  if (memo) memo[k] = p;
  return p;
}
/** Organiza os PDFs já guardados: move os que estão nas pastas de mês antigas (ou na pasta errada) para Usinas geradoras /
    Unidades consumidoras. Mover não muda o link do arquivo. Pastas de mês que ficarem vazias vão para a lixeira. */
function fatPdfOrganizar(usuario) {
  const raiz = pastaFaturas_(), res = { ok: true, movidos: 0, usinas: 0, consumidoras: 0, iguais: 0 };
  const mover = (pastaMes, mesNome, deTipo) => {
    const fs = pastaMes.getFiles();
    while (fs.hasNext()) {
      const f = fs.next(), uc = f.getName().split(' - ')[0], tp = tipoUc_(uc), ehUsina = !!(tp && tp[0] === 'usina');
      if (deTipo && (deTipo === PASTA_USINAS) === ehUsina) { res.iguais++; continue; }
      const destino = pastaFaturaMes_(uc, mesNome);
      // já existe um PDF mais novo desta UC neste mês no lugar certo (é para ele que o link da planilha aponta): o antigo vai para a lixeira
      if (destino.searchFiles('title contains "' + uc.replace(/"/g, '') + ' - "').hasNext()) { f.setTrashed(true); res.duplicados = (res.duplicados || 0) + 1; continue; }
      f.moveTo(destino); res.movidos++; ehUsina ? res.usinas++ : res.consumidoras++;
    }
    if (!pastaMes.getFiles().hasNext() && !pastaMes.getFolders().hasNext() && deTipo !== undefined) pastaMes.setTrashed(true);
  };
  const ps = raiz.getFolders();
  const lista = []; while (ps.hasNext()) lista.push(ps.next());
  lista.forEach(p => {
    const n = p.getName();
    if (/^\d{4}-\d{2}$/.test(n)) mover(p, n, null);            // estrutura antiga: raiz/AAAA-MM
    else if (n === PASTA_USINAS || n === PASTA_CONSUMIDORAS) {   // já separada: confere se cada um está no lugar certo
      const ms = p.getFolders(); while (ms.hasNext()) { const pm = ms.next(); if (/^\d{4}-\d{2}$/.test(pm.getName())) mover(pm, pm.getName(), n); }
    }
  });
  // estrutura antiga: a pasta do mês ficou vazia
  const ps2 = raiz.getFolders(); while (ps2.hasNext()) { const p = ps2.next(); if (/^\d{4}-\d{2}$/.test(p.getName()) && !p.getFiles().hasNext() && !p.getFolders().hasNext()) p.setTrashed(true); }
  console.log('PDFs organizados por ' + (usuario.email || '?') + ': ' + JSON.stringify(res));
  return res;
}
function linhaFatura_(sh, uc, mes) {   // linha (1-based) da UC e mês AAAAMM na aba Faturas Lidas; 0 = não tem
  const dig = x => String(x == null ? '' : x).replace(/\.0+$/, '').replace(/\D/g, '');
  if (!sh || sh.getLastRow() < 2) return 0;
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, 11).getValues();
  for (let i = v.length - 1; i >= 0; i--) if (dig(v[i][3]) === dig(uc) && dig(v[i][10]) === String(mes)) return i + 2;
  return 0;
}
/** Guarda o PDF de uma fatura já gravada pelo Leitor (d = { uc, mes: AAAAMM, titular, b64 }).
 *  daPasta (só o script usa, nas pastas da equipe): { arq: File, p: de quem é a pasta, res: o que anotar, memo }. */
function faturaPdfSalvar(d, usuario, daPasta) {
  const uc = String(d && d.uc || '').trim(), mes = String(d && d.mes || '').replace(/\D/g, '');
  if (uc.replace(/\D/g, '').length < 7 || !/^20\d{2}(0[1-9]|1[0-2])$/.test(mes)) return { ok: false, erro: 'fatura sem UC ou mês' };
  // veio de uma pasta do Drive (importação): copia o arquivo, sem mandar os bytes de novo
  let origem = daPasta ? daPasta.arq : null, equipe = daPasta ? daPasta.p : null;
  if (!origem && d.driveId) {
    try { origem = DriveApp.getFileById(String(d.driveId)); } catch (e) { return { ok: false, erro: 'não achei o arquivo no Drive' }; }
    if (!dentroDaPasta_(origem, idDrive_(d.pasta))) return { ok: false, erro: 'o arquivo não está na pasta escolhida' };
    equipe = pastaDe_(origem, pastasLer_());   // estava em "Não lidas" de alguém da equipe ("Tentar de novo"): sai de lá depois de guardado
  }
  const b64 = String(d.b64 || '');
  let bytes = null;
  if (!origem) {
    if (!b64 || b64.length > 20 * 1024 * 1024) return { ok: false, erro: 'PDF vazio ou grande demais (máx. 15 MB)' };
    try { bytes = Utilities.base64Decode(b64); } catch (e) { return { ok: false, erro: 'PDF inválido' }; }
    if (String.fromCharCode.apply(null, bytes.slice(0, 4).map(b => (b + 256) % 256)) !== '%PDF') return { ok: false, erro: 'o arquivo não é um PDF' };
  }
  const sh = SpreadsheetApp.getActive().getSheetByName('Faturas Lidas');
  if (!linhaFatura_(sh, uc, mes)) return { ok: false, erro: 'guarde os dados da fatura antes do PDF' };
  const nome = (uc + ' - ' + String(d.titular || '').replace(/[\\/:*?"<>|]+/g, ' ').trim()).slice(0, 120) + '.pdf';
  let url;
  // o portal manda vários PDFs ao mesmo tempo: achar/criar a pasta do mês e trocar o PDF antigo fica numa fila,
  // senão dois pedidos criam a mesma pasta "2026-10" duas vezes
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(60000)) return { ok: false, ocupado: true, erro: 'a planilha está ocupada agora; tente de novo' };
  try {
    const sub = mes.slice(0, 4) + '-' + mes.slice(4), pasta = pastaFaturaMes_(uc, sub, daPasta && daPasta.memo);
    // substitui o PDF anterior da mesma UC neste mês (o nome pode ter mudado se o titular mudou); o antigo só sai depois que o novo foi guardado
    const velhos = [], it = pasta.searchFiles('title contains "' + uc.replace(/"/g, '') + ' - " and trashed = false');
    while (it.hasNext()) { const f = it.next(); if (f.getName().indexOf(uc + ' - ') === 0) velhos.push(f); }
    const arq = origem ? origem.makeCopy(nome, pasta) : pasta.createFile(Utilities.newBlob(bytes, 'application/pdf', nome));
    if (origem) fatImportadaMarcar_(origem, d, uc, mes, usuario, equipe ? (daPasta ? daPasta.res : 'Nova (lida no Leitor)') : '', equipe ? equipe.nome : '');
    arq.setDescription((equipe ? 'Trazido por ' + equipe.nome + ' (pasta do Google Drive), lido no portal' : 'Lido no portal') + ' por ' + (usuario.nome || usuario.email || '?') + ' em ' + Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'));
    url = arq.getUrl();
    velhos.forEach(f => f.setTrashed(true));
    // o link entra ainda na fila: outra gravação de faturas ao mesmo tempo regrava a aba inteira e apagaria o link
    const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), c = cab.indexOf('PDF (Drive)') + 1, linha = linhaFatura_(sh, uc, mes);
    if (c > 0 && linha) sh.getRange(linha, c).setValue(url);
    SpreadsheetApp.flush();
  } catch (e) {
    return { ok: false, drive: true, erro: 'não consegui gravar no Google Drive (' + e.message + '). Rode a função "configurar" no editor do Apps Script uma vez para autorizar o Drive.' };
  } finally { lock.releaseLock(); }
  if (equipe) pastaRetirar_(origem, daPasta && daPasta.memo);
  return { ok: true, url: url, v: 48 };
}
/* ---------- Importar faturas de uma pasta do Google Drive ----------
   A pasta precisa estar acessível para a conta que implantou o script (dona ou compartilhada com ela). O portal lista os PDFs
   (com as subpastas), baixa um por um, lê no navegador com o mesmo Leitor e, ao guardar, o script COPIA o arquivo para a pasta
   "Faturas RGE (portal OZZ)". Os arquivos já importados ficam na aba "Faturas Importadas" e são pulados da próxima vez. */
const ABA_FAT_IMP = 'Faturas Importadas';
const COLS_FAT_IMP = ['ID do arquivo', 'Nome do arquivo', 'Pasta de origem', 'Importado em', 'Importado por', 'UC', 'Mês Ref (AAAAMM)',
  'Resultado', 'Trazida por'];   // 12/2026: só nas pastas da equipe (nova, repetida, zip aberto…) e quem pôs o arquivo na pasta
function idDrive_(x) {
  const t = String(x || '').trim(), m = t.match(/\/folders\/([\w-]{20,})/) || t.match(/[?&]id=([\w-]{20,})/) || t.match(/\/d\/([\w-]{20,})/) || t.match(/^([\w-]{20,})$/);
  return m ? m[1] : '';
}
function dentroDaPasta_(arq, pastaId) {   // o arquivo está na pasta ou em alguma subpasta dela (até 8 níveis)?
  if (!pastaId) return false;
  let nivel = [arq];
  for (let n = 0; n < 8 && nivel.length; n++) {
    const prox = [];
    for (const x of nivel) { const it = x.getParents(); while (it.hasNext()) { const p = it.next(); if (p.getId() === pastaId) return true; prox.push(p); } }
    nivel = prox;
  }
  return false;
}
function fatImportadas_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_FAT_IMP), m = {};
  if (sh && sh.getLastRow() > 1) sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().forEach(r => { if (r[0]) m[String(r[0])] = true; });
  return m;
}
function fatImportadaMarcar_(arq, d, uc, mes, usuario, res, trouxe) {   // res e trouxe: pastas da equipe
  const sh = abaCob_(ABA_FAT_IMP, COLS_FAT_IMP), id = arq.getId(), linha = [id, limpa(arq.getName()), String(d.pastaNome || ''), new Date(), usuario.nome || usuario.email || '', uc ? "'" + uc : '', mes || '', res || '', trouxe || ''];
  if (!fatImportadas_()[id]) { sh.appendRow(linha); return; }
  if (!res) return;
  const k = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().findIndex(r => String(r[0]) === id);   // já estava anotado (não tinha dado para ler): vale o resultado novo
  if (k >= 0) sh.getRange(k + 2, 1, 1, linha.length).setValues([linha]);
}
/** Lista os PDFs da pasta (e subpastas). d = { pasta: link ou ID } */
function fatPastaListar(d) {
  const id = idDrive_(d && d.pasta);
  if (!id) return { ok: false, erro: 'cole o link da pasta do Google Drive (ex.: https://drive.google.com/drive/folders/…)' };
  let raiz;
  try { raiz = DriveApp.getFolderById(id); raiz.getName(); }
  catch (e) {
    let quem = ''; try { quem = Session.getEffectiveUser().getEmail(); } catch (x) {}
    return { ok: false, erro: 'não consegui abrir a pasta. Confira o link e se ela está compartilhada com a conta do script' + (quem ? ' (' + quem + ')' : '') };
  }
  const ja = fatImportadas_(), arquivos = [], fila = [{ p: raiz, cam: '' }];
  let pastas = 0;
  while (fila.length && arquivos.length < 1500 && pastas < 200) {
    const { p, cam } = fila.shift(); pastas++;
    const fs = p.getFiles();
    while (fs.hasNext() && arquivos.length < 1500) {
      const f = fs.next();
      if (f.getMimeType() !== 'application/pdf' && !/\.pdf$/i.test(f.getName())) continue;
      arquivos.push({ id: f.getId(), nome: f.getName(), pasta: cam, tam: f.getSize(), ja: !!ja[f.getId()] });
    }
    const sub = p.getFolders();
    while (sub.hasNext()) { const s2 = sub.next(); if (s2.getName() !== PASTA_FATURAS_NOME) fila.push({ p: s2, cam: (cam ? cam + '/' : '') + s2.getName() }); }
  }
  arquivos.sort((a, b) => (a.pasta + '/' + a.nome).localeCompare(b.pasta + '/' + b.nome));
  return { ok: true, id: id, nome: raiz.getName(), arquivos: arquivos, limite: arquivos.length >= 1500 };
}
/** Um PDF da pasta, em base64, para o Leitor ler no navegador. d = { pasta, id } */
function fatPastaBaixar(d) {
  const pid = idDrive_(d && d.pasta);
  let f; try { f = DriveApp.getFileById(String(d && d.id || '')); } catch (e) { return { ok: false, erro: 'arquivo não encontrado' }; }
  if (!dentroDaPasta_(f, pid)) return { ok: false, erro: 'o arquivo não está na pasta escolhida' };
  if (f.getSize() > 15 * 1024 * 1024) return { ok: false, erro: 'arquivo grande demais (máx. 15 MB)' };
  return { ok: true, nome: f.getName(), b64: Utilities.base64Encode(f.getBlob().getBytes()) };
}

/* ---------- Faturas não lidas: o Leitor registra aqui o que não conseguiu ler, para não se perder quando a página fecha ----------
   Chave = ID do arquivo no Drive (importação pela pasta) ou "arq:nome|tamanho" (arquivo do computador).
   Quando a fatura é lida e guardada depois, a linha ganha "Resolvida em" e sai da lista do portal. */
const ABA_FAT_NL = 'Faturas não lidas';
const COLS_FAT_NL = ['Chave', 'Arquivo', 'Origem', 'ID no Drive', 'Pasta (ID)', 'Motivo', 'Tentativas', 'Primeira vez', 'Última tentativa', 'Por', 'Resolvida em'];
function fatNaoLidas(d, usuario) {
  const op = String(d && d.op || ''), sh = abaCob_(ABA_FAT_NL, COLS_FAT_NL);
  const lin = lerAbaCob_(sh), cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), c = n => cab.indexOf(n) + 1;
  const t = x => String(x == null ? '' : x).trim(), quem = usuario.nome || usuario.email || '';
  const fmt = x => x instanceof Date ? Utilities.formatDate(x, 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') : t(x);
  const porChave = {}; lin.forEach(o => { if (t(o['Chave'])) porChave[t(o['Chave'])] = o; });
  if (op === 'listar') {
    return { ok: true, lista: lin.filter(o => t(o['Chave']) && !t(o['Resolvida em'])).map(o => ({ chave: t(o['Chave']), arquivo: t(o['Arquivo']), origem: t(o['Origem']),
      driveId: t(o['ID no Drive']), pasta: t(o['Pasta (ID)']), motivo: t(o['Motivo']), tentativas: Number(o['Tentativas']) || 1, primeira: fmt(o['Primeira vez']), ultima: fmt(o['Última tentativa']) })) };
  }
  const lock = LockService.getScriptLock(), tirados = [];
  if (!lock.tryLock(20000)) return { ok: false, erro: 'a planilha está gravando outra coisa agora; tente de novo' };
  try {
    const agora = new Date();
    if (op === 'reg') {   // registra (ou soma uma tentativa)
      const novas = [];
      (Array.isArray(d.lista) ? d.lista.slice(0, 500) : []).forEach(x => {
        const ch = t(x.chave).slice(0, 300); if (!ch) return;
        const o = porChave[ch];
        if (o) {
          sh.getRange(o._linha, c('Motivo')).setValue(limpa(t(x.motivo).slice(0, 300)));
          sh.getRange(o._linha, c('Tentativas')).setValue((Number(o['Tentativas']) || 1) + 1);
          sh.getRange(o._linha, c('Última tentativa')).setValue(agora);
          sh.getRange(o._linha, c('Por')).setValue(quem);
          sh.getRange(o._linha, c('Resolvida em')).setValue('');
        } else {
          const row = COLS_FAT_NL.map(n => ({ 'Chave': ch, 'Arquivo': limpa(t(x.arquivo).slice(0, 200)), 'Origem': limpa(t(x.origem).slice(0, 200)), 'ID no Drive': t(x.driveId),
            'Pasta (ID)': t(x.pasta), 'Motivo': limpa(t(x.motivo).slice(0, 300)), 'Tentativas': 1, 'Primeira vez': agora, 'Última tentativa': agora, 'Por': quem, 'Resolvida em': '' })[n]);
          novas.push(row); porChave[ch] = { _linha: -1 };
        }
      });
      if (novas.length) sh.getRange(sh.getLastRow() + 1, 1, novas.length, COLS_FAT_NL.length).setValues(novas);
      return { ok: true, registradas: novas.length };
    }
    if (op === 'ok' || op === 'tirar' || op === 'sumiu') {   // ok = foi lida e guardada; tirar = alguém tirou da lista; sumiu = apagaram o arquivo da pasta
      let n = 0;
      (Array.isArray(d.chaves) ? d.chaves : [d.chave]).forEach(ch => {
        const o = porChave[t(ch)]; if (!o || o._linha < 0 || t(o['Resolvida em'])) return;
        if (op === 'tirar' && t(o['ID no Drive'])) tirados.push(t(o['ID no Drive']));
        sh.getRange(o._linha, c('Resolvida em')).setValue(op !== 'tirar' ? Utilities.formatDate(agora, 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') + (op === 'ok' ? ' (lida e guardada)' : ' (o arquivo saiu da pasta)')
          : 'tirada da lista por ' + quem + ' em ' + Utilities.formatDate(agora, 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'));
        n++;
      });
      return { ok: true, resolvidas: n };
    }
    return { ok: false, erro: 'operação inválida' };
  } finally {
    lock.releaseLock();
    // o arquivo estava em "Não lidas" na pasta de alguém da equipe: sai de lá também
    const ps = tirados.length ? pastasLer_() : [], memo = {};
    if (ps.length) tirados.slice(0, 40).forEach(id => {
      try { const f = DriveApp.getFileById(id), p = pastaDe_(f, ps); if (p) { fatImportadaMarcar_(f, { pastaNome: 'Pasta de ' + p.nome }, '', '', usuario, 'Tirada da lista', p.nome); pastaRetirar_(f, memo); } } catch (e) {}
    });
  }
}

/** Devolve o PDF guardado de uma fatura (d = { uc, ref: AAAA-MM }) em base64, para o portal abrir sem compartilhar a pasta. */
function faturaPdfLer(d) {
  const uc = String(d && d.uc || ''), mes = String(d && d.ref || '').replace(/\D/g, '');
  const sh = SpreadsheetApp.getActive().getSheetByName('Faturas Lidas'), linha = linhaFatura_(sh, uc, mes);
  if (!linha) return { ok: false, erro: 'fatura não encontrada' };
  const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), c = cab.indexOf('PDF (Drive)') + 1;
  const url = c > 0 ? String(sh.getRange(linha, c).getValue() || '') : '', m = url.match(/\/d\/([\w-]{20,})/);
  if (!m) return { ok: false, erro: 'o PDF desta fatura não foi guardado (leia de novo no Leitor)' };
  try {
    const b = DriveApp.getFileById(m[1]).getBlob();
    return { ok: true, nome: b.getName(), b64: Utilities.base64Encode(b.getBytes()) };
  } catch (e) { return { ok: false, erro: 'não consegui abrir o PDF no Drive: ' + e.message }; }
}

/* ===================== PASTAS DA EQUIPE (12/2026): as faturas chegam pelo Google Drive =====================
 * Cada pessoa que usa o Leitor tem uma pasta no Google Drive da conta que implantou o script, compartilhada com o e-mail com que ela
 * entra no portal. Ela baixa as faturas da RGE nessa pasta. Quando alguém do Leitor abre o portal, o navegador pega as faturas de
 * todas as pastas, lê com o mesmo Leitor e devolve para cá (fat_pastas: pegar → guardar), e o script decide:
 *   - o portal não tinha a fatura (UC + mês de referência): grava como o Leitor (Faturas Lidas, rateio, cobranças, Tabela de Faturas
 *     e a aba do mês) e guarda uma cópia do PDF no arquivo único, a pasta "Faturas RGE (portal OZZ)";
 *   - já tinha: descarta a repetida;
 *   - não deu para ler, ou já tinha com outro valor ou vencimento: vai para "Não lidas", dentro da pasta da pessoa, com o motivo na
 *     aba Faturas não lidas (no Leitor: "Tentar de novo" ou "Tirar"). Apagar o arquivo de lá também tira da lista.
 * Pasta vazia = tudo entrou. O original sai da pasta para a lixeira; quando o arquivo é da pessoa e o Google não deixa (só o dono
 * manda para a lixeira), ele vai para "Já lidas", uma pasta interna que a equipe não vê. Se a página fechar no meio, o arquivo que
 * sobrou na pasta é lido na próxima vez. A aba Faturas Importadas guarda o que aconteceu com cada arquivo e quem trouxe. */
const ABA_PASTAS = 'Pastas de Faturas';
const COLS_PASTAS = ['E-mail', 'Nome', 'Pasta (ID)', 'Link da pasta', 'Não lidas (ID)', 'Acesso', 'Criada em', 'Criada por'];   // Acesso: ok · retirado · erro: …
const PASTA_ENTRADA_NOME = 'Entrada de faturas (portal OZZ)', PASTA_NL_NOME = 'Não lidas', PASTA_LIDAS_NOME = 'Já lidas (originais da equipe)';
const PASTA_LOTE_ = 8, PASTA_LOTE_BYTES_ = 12 * 1024 * 1024, PASTA_RESERVA_S_ = 600;   // por pedido: até 8 PDFs ou 12 MB, reservados por 10 min
const PASTA_ESPERA_S_ = 90;   // o que foi para "Não lidas" espera isto para poder ser lido de novo: a busca do Google demora a notar que ele mudou de pasta
const PASTA_LIMITE_MS_ = 230000;   // o Google encerra a execução em 6 min: perto de 4 o resto fica para o próximo pedido
const ARQ_TEMP_ = /^(?:~\$|\.)|\.(?:crdownload|part|partial|download|tmp)$|^(?:desktop\.ini|thumbs\.db)$/i;   // download no meio e arquivos do Windows

/** Rota do site (fat_pastas). d = { op: painel | criar | pegar | guardar | soltar, … } */
function fatPastas(d, usuario) {
  const op = String(d && d.op || '');
  if (op === 'painel') return pastasPainel_(usuario);
  if (op === 'pegar') return pastasPegar_(usuario);
  if (op === 'guardar') return pastasGuardar_(d, usuario);
  if (op === 'soltar') { const ids = (Array.isArray(d.ids) ? d.ids : []).slice(0, 50).map(i => 'pfat_' + i); if (ids.length) CacheService.getScriptCache().removeAll(ids); return { ok: true }; }
  if (op === 'criar') return tqGestor_(usuario) ? pastasCriar_(usuario, d) : { ok: false, erro: 'só TI e Admin criam as pastas da equipe', perfil: true };
  return { ok: false, erro: 'operação inválida' };
}

/** Quem usa o Leitor hoje: ativo na aba Usuários e com perfil que tem o Leitor. [{ email, nome }] */
function pastasGente_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_USUARIOS), vistos = {};
  if (!sh || sh.getLastRow() < 2) return [];
  return sh.getRange(2, 1, sh.getLastRow() - 1, 4).getValues()
    .filter(r => /^(sim|s|x|ativo|true)$/i.test(String(r[3]).trim()) && temLei_({ perfil: perfil_(r[2]) }))
    .map(r => ({ email: String(r[0]).trim().toLowerCase(), nome: String(r[1] || r[0]).trim() }))
    .filter(u => /@/.test(u.email) && !vistos[u.email] && (vistos[u.email] = true));
}
/** As pastas já criadas (também a de quem saiu: o que ficou nela ainda é lido). */
function pastasLer_() {
  const t = x => String(x == null ? '' : x).trim();
  return lerAbaCob_(SpreadsheetApp.getActive().getSheetByName(ABA_PASTAS)).filter(o => t(o['Pasta (ID)'])).map(o => ({ email: t(o['E-mail']).toLowerCase(), nome: t(o['Nome']),
    id: t(o['Pasta (ID)']), url: t(o['Link da pasta']), nl: t(o['Não lidas (ID)']), acesso: t(o['Acesso']), _linha: o._linha }));
}
/** Como estão as pastas: quem usa o Leitor e não tem (nunca teve, ou foi retirada), quem tem, quem tem com o acesso por acertar e quem saiu e
 *  continua com acesso. Quem tem pasta é escolhido por TI ou Admin, no Leitor. */
function pastasPlano_(ps) {
  const gente = pastasGente_(), tem = {}; ps.forEach(p => { tem[p.email] = p; });
  return { novas: gente.filter(g => !tem[g.email] || tem[g.email].acesso === 'retirado'), com: ps.filter(p => p.acesso !== 'retirado' && gente.some(g => g.email === p.email)),
    acertar: ps.filter(p => p.acesso !== 'ok' && p.acesso !== 'retirado' && gente.some(g => g.email === p.email)),
    sairam: ps.filter(p => p.acesso !== 'retirado' && !gente.some(g => g.email === p.email)) };
}
function donoScript_() { try { return String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (e) { return ''; } }
/** A pasta que guarda as pastas da equipe (na conta do script). criar = false devolve null se ela ainda não existe. */
function pastaEntrada_(criar) {
  const props = PropertiesService.getScriptProperties(), id = props.getProperty('PASTA_ENTRADA');
  if (id) { try { const f = DriveApp.getFolderById(id); if (!f.isTrashed()) return f; } catch (e) {} }
  if (!criar) return null;
  const f = DriveApp.createFolder(PASTA_ENTRADA_NOME);
  props.setProperty('PASTA_ENTRADA', f.getId());
  return f;
}

/** Cria a pasta de quem foi escolhido e compartilha (o Google avisa a pessoa por e-mail); quem saiu perde o acesso.
 *  d.criar = e-mails que passam a ter pasta; d.tirar = e-mails que deixam de ter (a pasta e o que está nela continuam no Drive). Todas as faturas
 *  guardadas (o arquivo único) ficam abertas só para ver às mesmas pessoas. Pode rodar de novo: continua de onde parou. */
function pastasCriar_(usuario, d) {
  const cache = CacheService.getScriptCache(), lock = LockService.getScriptLock(), t0 = Date.now();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'outra gravação em andamento; tente de novo' };
  try {
    if (cache.get('pastas_criando')) return { ok: false, erro: 'as pastas já estão sendo criadas agora; espere 1 minuto e abra esta tela de novo' };
    cache.put('pastas_criando', '1', 300);
  } finally { lock.releaseLock(); }
  const out = { ok: true, criadas: 0, compartilhadas: 0, retiradas: 0, erros: [] };
  const mails = l => { const m = {}; l.forEach(x => { m[String(x).trim().toLowerCase()] = true; }); return m; };
  const criar = d && Array.isArray(d.criar) ? mails(d.criar) : null, tirar = mails(d && Array.isArray(d.tirar) ? d.tirar : []);   // sem a lista (site antigo aberto): todos
  try {
    const raiz = pastaEntrada_(true), arquivo = pastaFaturas_(), dono = donoScript_(), sh = abaCob_(ABA_PASTAS, COLS_PASTAS);
    const acesso = (linha, v) => sh.getRange(linha, COLS_PASTAS.indexOf('Acesso') + 1).setValue(v);
    const tarde = () => Date.now() - t0 > PASTA_LIMITE_MS_ && (out.resta = true);
    let ps = pastasLer_();
    // pasta apagada do Google Drive: a linha dela sai, e a pessoa ganha outra (confere duas vezes: o Google às vezes falha num instante)
    const viva = id => { try { return !DriveApp.getFolderById(id).isTrashed(); } catch (e) { return false; } };
    ps.slice().reverse().forEach(p => { if (viva(p.id)) return; Utilities.sleep(1500); if (viva(p.id)) return; sh.deleteRow(p._linha); if (criar && p.acesso !== 'retirado') criar[p.email] = true; });
    ps = pastasLer_();
    pastasPlano_(ps).novas.forEach(g => {
      if (criar && !criar[g.email] || tirar[g.email] || tarde()) return;
      const velha = ps.filter(p => p.email === g.email)[0];
      if (velha) { acesso(velha._linha, ''); return; }   // já teve: volta a mesma pasta (o acesso é dado logo abaixo)
      const nome = g.nome.replace(/[\\/:*?"<>|]+/g, ' ').trim(), repete = ps.some(p => normNome_(p.nome) === normNome_(g.nome));
      const pasta = subpasta_(raiz, 'Faturas para o portal - ' + nome + (repete ? ' (' + g.email.split('@')[0] + ')' : '')), nl = subpasta_(pasta, PASTA_NL_NOME);
      sh.appendRow([g.email, g.nome, pasta.getId(), pasta.getUrl(), nl.getId(), '', new Date(), usuario.nome || usuario.email || '']);
      ps.push({ nome: g.nome }); out.criadas++;
    });
    const plano = pastasPlano_(pastasLer_());
    plano.acertar.forEach(p => {
      if (tirar[p.email] || tarde()) return;
      if (p.email === dono) { acesso(p._linha, 'ok'); return; }   // a conta do script já é a dona de tudo
      try { DriveApp.getFolderById(p.id).addEditor(p.email); arquivo.addViewer(p.email); acesso(p._linha, 'ok'); out.compartilhadas++; }
      catch (e) { acesso(p._linha, 'erro: ' + String(e.message).slice(0, 150)); out.erros.push({ nome: p.nome, email: p.email, erro: e.message }); }
    });
    plano.sairam.concat(plano.com.filter(p => tirar[p.email])).forEach(p => {
      if (tarde()) return;
      if (p.email !== dono) [() => DriveApp.getFolderById(p.id).removeEditor(p.email), () => arquivo.removeViewer(p.email)].forEach(f => { try { f(); } catch (e) {} });   // já não tinha acesso: segue
      acesso(p._linha, 'retirado'); out.retiradas++;
    });
  } catch (e) { out.ok = false; out.erro = 'não consegui mexer nas pastas do Google Drive: ' + e.message; }
  finally { cache.remove('pastas_criando'); }
  console.log('Pastas da equipe por ' + (usuario.email || '?') + ': ' + JSON.stringify(out).slice(0, 300));
  return out;
}

/** O que há nas pastas (e subpastas), menos "Não lidas": [{ f: File, id, p: de quem, pai: pasta em que está }].
 *  Uma pasta que não abre fica com p.sumiu. */
function pastasVarrer_(ps, max) {
  const out = [], fora = {}, q = ids => '(' + ids.map(i => "'" + i + "' in parents").join(' or ') + ') and trashed = false';
  ps.forEach(p => { if (p.nl) fora[p.nl] = true; });
  let nivel = ps.map(p => ({ id: p.id, p: p }));
  for (let n = 0; n < 5 && nivel.length && out.length < max; n++) {
    const abertas = nivel.filter(x => {
      try { const it = DriveApp.searchFiles(q([x.id])); while (it.hasNext() && out.length < max) { const f = it.next(); out.push({ f: f, id: f.getId(), p: x.p, pai: x.id }); } return true; }
      catch (e) { if (!n) x.p.sumiu = true; return false; }
    }), de = {}, prox = [];
    abertas.forEach(x => { de[x.id] = x.p; });
    for (let k = 0; k < abertas.length; k += 20) {
      const it = DriveApp.searchFolders(q(abertas.slice(k, k + 20).map(x => x.id)));
      while (it.hasNext()) {
        const s = it.next(); if (fora[s.getId()] || s.getName() === PASTA_NL_NOME) continue;
        const pais = s.getParents(); while (pais.hasNext()) { const p = de[pais.next().getId()]; if (p) { prox.push({ id: s.getId(), p: p }); break; } }
      }
    }
    nivel = prox;
  }
  return out;
}
/** A pasta "Não lidas" de cada um × a aba Faturas não lidas: o arquivo que a pessoa pôs lá dentro por conta própria também é lido, e o
 *  que ela apagou de lá sai da lista. todos = o que pastasVarrer_ achou fora dela. → os que faltam ler, no mesmo formato */
function pastasNaoLidas_(ps, ja, todos, usuario) {
  const t = x => String(x == null ? '' : x).trim(), de = {}, nls = ps.filter(p => p.nl).map(p => { de[p.nl] = p; return p.nl; }), la = [];
  const busca = ids => { const l = [], it = DriveApp.searchFiles('(' + ids.map(i => "'" + i + "' in parents").join(' or ') + ') and trashed = false'); while (it.hasNext() && l.length < 400) l.push(it.next()); return l; };
  let falhou = false;
  for (let k = 0; k < nls.length; k += 20) {
    const g = nls.slice(k, k + 20);
    try { la.push.apply(la, busca(g)); }
    catch (e) { g.forEach(id => { try { la.push.apply(la, busca([id])); } catch (x) { falhou = true; } }); }   // uma delas foi apagada: as outras valem
  }
  const daEquipe = {}; ps.forEach(p => { daEquipe[p.id] = true; });
  const pend = lerAbaCob_(SpreadsheetApp.getActive().getSheetByName(ABA_FAT_NL)).filter(o => t(o['Chave']) && !t(o['Resolvida em']) && daEquipe[t(o['Pasta (ID)'])]), naLista = {}, visto = {};
  pend.forEach(o => { naLista[t(o['ID no Drive'])] = true; });
  la.forEach(f => { visto[f.getId()] = true; }); todos.forEach(x => { visto[x.id] = true; });
  // apagado de "Não lidas": confere um por um, porque a busca do Google demora a mostrar o que acabou de ser movido
  const foi = falhou ? [] : pend.filter(o => !visto[t(o['ID no Drive'])]).slice(0, 10).filter(o => { try { const f = DriveApp.getFileById(t(o['ID no Drive'])); return f.isTrashed() || !pastaDe_(f, ps); } catch (e) { return true; } });
  if (foi.length) fatNaoLidas({ op: 'sumiu', chaves: foi.map(o => o['Chave']) }, usuario);
  return la.filter(f => !naLista[f.getId()] && !ja[f.getId()] && !ARQ_TEMP_.test(f.getName())).map(f => {
    let p = null, pai = ''; const it = f.getParents(); while (it.hasNext() && !p) { pai = it.next().getId(); p = de[pai] || null; }
    return { f: f, id: f.getId(), p: p, pai: pai };
  }).filter(x => x.p);
}
/** De quem é a pasta em que o arquivo está (ele pode estar numa subpasta ou em "Não lidas"). null = em nenhuma pasta da equipe. */
function pastaDe_(arq, ps) {
  const por = {}; ps.forEach(p => { por[p.id] = p; });
  let nivel = ps.length ? [arq] : [];
  for (let n = 0; n < 6 && nivel.length; n++) {
    const prox = [];
    for (const x of nivel) { const it = x.getParents(); while (it.hasNext()) { const p = it.next(); if (por[p.getId()]) return por[p.getId()]; prox.push(p); } }
    nivel = prox;
  }
  return null;
}
/** Tira o arquivo da pasta da pessoa, depois que ele já foi anotado em Faturas Importadas. false = continua lá (o portal pula e tenta tirar de novo). */
function pastaRetirar_(arq, memo) {
  try { arq.setTrashed(true); if (arq.isTrashed()) return true; } catch (e) {}   // só o dono do arquivo manda para a lixeira
  memo = memo || {};
  try { arq.moveTo(memo.lidas = memo.lidas || subpasta_(pastaEntrada_(true), PASTA_LIDAS_NOME)); return true; }
  catch (e) { console.warn('Pastas: não consegui tirar "' + arq.getName() + '": ' + e.message); return false; }
}

/** O painel das pastas, no Leitor. */
function pastasPainel_(usuario) {
  const ps = pastasLer_(), gestor = tqGestor_(usuario), eu = String(usuario.email || '').toLowerCase(), t = x => String(x == null ? '' : x).trim();
  const ss = SpreadsheetApp.getActive(), tz = 'America/Sao_Paulo', dh = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'dd/MM/yyyy HH:mm') : t(x);
  const out = { ok: true, gestor: gestor, criadas: ps.length > 0, pastas: [], ultimas: [], hoje: { novas: 0, repetidas: 0 } }, dono = donoScript_();
  if (gestor) {
    const pl = pastasPlano_(ps), so = l => l.map(x => ({ nome: x.nome, email: x.email, erro: /^erro/.test(x.acesso || '') ? x.acesso.replace(/^erro: /, '') : '' }));
    out.plano = { escolhe: true, novas: so(pl.novas), com: so(pl.com), acertar: so(pl.acertar), sairam: so(pl.sairam), dono: dono };
  }
  if (!ps.length) return out;
  const ja = fatImportadas_(), espera = {}, nl = {};
  pastasVarrer_(ps, 1000).forEach(x => { if (!ja[x.id] && !ARQ_TEMP_.test(x.f.getName())) espera[x.p.id] = (espera[x.p.id] || 0) + 1; });
  lerAbaCob_(ss.getSheetByName(ABA_FAT_NL)).forEach(o => { if (t(o['Chave']) && !t(o['Resolvida em'])) { const k = t(o['Pasta (ID)']); nl[k] = (nl[k] || 0) + 1; } });
  out.pastas = ps.filter(p => p.acesso !== 'retirado' || espera[p.id] || nl[p.id]).map(p => ({ nome: p.nome, url: p.email === eu || eu === dono ? p.url : '', minha: p.email === eu,   // cada um só abre a dele; a conta do script abre todas
    espera: espera[p.id] || 0, naoLidas: nl[p.id] || 0,
    saiu: p.acesso === 'retirado', erro: p.sumiu ? 'a pasta não foi encontrada no Google Drive' : /^erro/.test(p.acesso) ? 'o Google não aceitou compartilhar com o e-mail desta pessoa' : '' }))
    .sort((a, b) => (b.minha ? 1 : 0) - (a.minha ? 1 : 0) || a.nome.localeCompare(b.nome, 'pt-BR'));
  try { out.arquivo = pastaFaturas_().getUrl(); } catch (e) {}
  try { const u = JSON.parse(CacheService.getScriptCache().get('pastas_ultima') || 'null'); if (u) out.verificado = { em: dh(new Date(u.t)), por: u.por }; } catch (e) {}
  // as últimas que chegaram pelas pastas
  const sh = ss.getSheetByName(ABA_FAT_IMP), dia = Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy');
  if (sh && sh.getLastRow() > 1 && sh.getLastColumn() >= COLS_FAT_IMP.length) {
    const n = Math.min(sh.getLastRow() - 1, 500), v = sh.getRange(sh.getLastRow() - n + 1, 1, n, COLS_FAT_IMP.length).getValues(), c = nome => COLS_FAT_IMP.indexOf(nome);
    v.reverse().forEach(r => {
      const res = t(r[c('Resultado')]); if (!res) return;
      const em = dh(r[c('Importado em')]);
      if (em.slice(0, 10) === dia) { if (/^(Nova|Completou)/.test(res)) out.hoje.novas++; else if (/^Repetida/.test(res)) out.hoje.repetidas++; }
      if (out.ultimas.length < 30) out.ultimas.push({ arq: t(r[c('Nome do arquivo')]).slice(0, 90), quem: t(r[c('Trazida por')]), em: em, uc: t(r[c('UC')]).replace(/^'/, ''), mes: t(r[c('Mês Ref (AAAAMM)')]), res: res });
    });
  }
  return out;
}

/** Reserva e entrega o próximo lote de PDFs das pastas, para o navegador ler. O que não é PDF já sai daqui: .zip é aberto na própria
 *  pasta e o resto vai para "Não lidas". → { itens: [{ id, nome, quem, b64 }], resta, naoLidas } */
function pastasPegar_(usuario) {
  const ps = pastasLer_(), t0 = Date.now(), cache = CacheService.getScriptCache(), eu = String(usuario.email || '').toLowerCase();
  if (!ps.length) return { ok: true, semPastas: true, itens: [], resta: 0 };
  ps.sort((a, b) => (b.email === eu ? 1 : 0) - (a.email === eu ? 1 : 0));   // a pasta de quem abriu o portal primeiro
  const ja = fatImportadas_(), out = { ok: true, itens: [], resta: 0, naoLidas: 0 };
  const todos = pastasVarrer_(ps, 400).filter(x => !ARQ_TEMP_.test(x.f.getName()));
  const memo = {}; todos.filter(x => ja[x.id]).slice(0, 5).forEach(x => pastaRetirar_(x.f, memo));   // já tratados que não tinham saído da pasta
  const livres = todos.filter(x => !ja[x.id]).concat(pastasNaoLidas_(ps, ja, todos, usuario)), ch = x => 'pfat_' + x.id, lote = [];
  cache.put('pastas_ultima', JSON.stringify({ t: Date.now(), por: usuario.nome || '' }), 21600);
  if (!livres.length) return out;
  // reserva: duas pessoas com o portal aberto ao mesmo tempo não leem o mesmo arquivo
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return Object.assign(out, { ocupado: true, resta: livres.length });
  try {
    const tem = cache.getAll(livres.map(ch)), soltos = livres.filter(x => !tem[ch(x)]), pega = {};
    let bytes = 0;
    for (const x of soltos) {
      const tam = x.f.getSize();
      if (lote.length >= PASTA_LOTE_ || (lote.length && bytes + tam > PASTA_LOTE_BYTES_)) break;
      x.tam = tam; bytes += tam; lote.push(x); pega[ch(x)] = eu || '1';
    }
    if (lote.length) cache.putAll(pega, PASTA_RESERVA_S_);
    out.resta = soltos.length - lote.length; out.outros = livres.length - soltos.length;   // outros = já estão sendo lidos em outro computador
  } finally { lock.releaseLock(); }
  const falhas = [], solta = [];
  lote.forEach(x => {
    const nome = x.f.getName(), ext = (nome.match(/\.([a-z0-9]{1,5})$/i) || [])[1] || '', pdf = /^pdf$/i.test(ext) || x.f.getMimeType() === 'application/pdf';
    try {
      if (/^application\/vnd\.google-apps/.test(x.f.getMimeType())) falhas.push({ x: x, motivo: /shortcut/.test(x.f.getMimeType()) ? 'é um atalho do Google Drive: coloque o próprio PDF na pasta' : 'não é um PDF (arquivo do Google): baixe a fatura em PDF' });
      else if (!x.tam) { if (Date.now() - x.f.getDateCreated().getTime() > 600000) falhas.push({ x: x, motivo: 'o arquivo está vazio (0 bytes): baixe a fatura de novo' }); }   // recém-criado pode ainda estar subindo: espera
      else if (x.tam > 15 * 1024 * 1024) falhas.push({ x: x, motivo: 'arquivo grande demais (máx. 15 MB)' });
      else if (pdf) { if (Date.now() - t0 > PASTA_LIMITE_MS_) solta.push(ch(x)); else out.itens.push({ id: x.id, nome: nome, quem: x.p.nome, b64: Utilities.base64Encode(x.f.getBlob().getBytes()) }); }
      else if (/^zip$/i.test(ext)) { const z = pastaAbrirZip_(x, t0, usuario); if (z.motivo) falhas.push({ x: x, motivo: z.motivo }); else { out.resta += z.n; if (z.falta) solta.push(ch(x)); } }
      else falhas.push({ x: x, motivo: 'não é um PDF' + (ext ? ' (arquivo .' + ext.toLowerCase() + ')' : '') + ': baixe a fatura em PDF' + (/^(rar|7z)$/i.test(ext) ? ', fora do arquivo compactado' : '') });
    } catch (e) { console.warn('Pastas: ' + nome + ': ' + e.message); out.aviso = 'não consegui abrir ' + nome + ' no Google Drive'; }   // fica reservado 10 min e é tentado de novo
  });
  if (falhas.length) {
    const foi = {}; pastaParaNaoLidas_(falhas, usuario).forEach((ok, k) => { if (ok) { foi[ch(falhas[k].x)] = '1'; out.naoLidas++; } else solta.push(ch(falhas[k].x)); });
    if (out.naoLidas) cache.putAll(foi, PASTA_ESPERA_S_);
    if (out.naoLidas < falhas.length && !out.itens.length) out.ocupado = true;
  }
  if (solta.length) cache.removeAll(solta);
  return out;
}
/** Abre um .zip na própria pasta: cada PDF de dentro vira um arquivo (lido no próximo pedido) e o .zip sai. */
function pastaAbrirZip_(x, t0, usuario) {
  let dentro;
  try { dentro = Utilities.unzip(x.f.getBlob().setContentType('application/zip')); } catch (e) { return { motivo: 'não consegui abrir o .zip: extraia e coloque os PDFs na pasta' }; }
  const pdfs = dentro.filter(b => /\.pdf$/i.test(b.getName()) && !/(?:^|\/)(?:__MACOSX|\.)/.test(b.getName()));
  if (!pdfs.length) return { motivo: 'o .zip não tem nenhum PDF dentro' };
  // zip grande: anota até onde foi e continua no próximo pedido
  const cache = CacheService.getScriptCache(), k0 = 'pzip_' + x.id, pai = DriveApp.getFolderById(x.pai), zip = x.f.getName(), ini = Number(cache.get(k0)) || 0;
  let k = ini;
  try { for (; k < pdfs.length && Date.now() - t0 < PASTA_LIMITE_MS_; k++) pai.createFile(pdfs[k].setContentType('application/pdf').setName(zip + ' › ' + pdfs[k].getName().split('/').pop())); }
  finally { if (k < pdfs.length) cache.put(k0, String(k), 21600); }
  if (k < pdfs.length) return { n: k - ini, falta: true };
  fatImportadaMarcar_(x.f, { pastaNome: 'Pasta de ' + x.p.nome }, '', '', usuario, 'Zip aberto: ' + pdfs.length + ' PDF' + (pdfs.length > 1 ? 's' : ''), x.p.nome);
  pastaRetirar_(x.f);
  return { n: k - ini };
}
/** Anota em Faturas não lidas (com o motivo) e põe os arquivos em "Não lidas", dentro da pasta da pessoa. → [deu certo?] */
function pastaParaNaoLidas_(falhas, usuario) {
  const r = fatNaoLidas({ op: 'reg', lista: falhas.map(({ x, motivo }) => ({ chave: x.id, arquivo: x.f.getName(), origem: 'Pasta de ' + x.p.nome, driveId: x.id, pasta: x.p.id, motivo: motivo })) }, usuario);
  if (!r || !r.ok) return falhas.map(() => false);   // a planilha está ocupada: o arquivo fica na pasta e volta no próximo pedido
  const nls = {};
  return falhas.map(({ x }) => {
    try {
      if (!nls[x.p.id]) { let nl = null; try { nl = x.p.nl ? DriveApp.getFolderById(x.p.nl) : null; if (nl && nl.isTrashed()) nl = null; } catch (e) {} nls[x.p.id] = nl || subpasta_(DriveApp.getFolderById(x.p.id), PASTA_NL_NOME); }
      x.f.moveTo(nls[x.p.id]);
    } catch (e) {   // não saiu do lugar: anota para não ler de novo a cada verificação (o "Tentar de novo" do Leitor continua valendo)
      console.warn('Pastas: não consegui mover "' + x.f.getName() + '" para Não lidas: ' + e.message);
      fatImportadaMarcar_(x.f, { pastaNome: 'Pasta de ' + x.p.nome }, '', '', usuario, 'Não lida (continua na pasta)', x.p.nome);
    }
    return true;
  });
}

/** Guarda o que o navegador leu. d.itens = [{ id, fatura (como no Leitor), tabela (como na Tabela de faturas) } ou { id, motivo }]
 *  → itens: [{ id, nome, quem, uc, mes, st: nova | completada | repetida | naolida | erro | depois | saiu, msg }]. Repetir o pedido não duplica nada. */
function pastasGuardar_(d, usuario) {
  const t0 = Date.now(), ps = pastasLer_(), ja = fatImportadas_(), cache = CacheService.getScriptCache();
  const dig = x => String(x == null ? '' : x).replace(/\.0+$/, '').replace(/\D/g, ''), out = { ok: true, itens: [] };
  const dinheiro = v => v == null || v === '' ? 'sem valor' : 'R$ ' + Number(v).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const falhas = [], repetidas = [], novas = [], tem = faturasIndice_();
  (Array.isArray(d.itens) ? d.itens : []).slice(0, 30).forEach(i => {
    const r = { id: String(i.id || ''), nome: '', quem: '', uc: '', mes: '', st: 'saiu', msg: '' }, f = i.fatura; out.itens.push(r);
    let arq; try { arq = DriveApp.getFileById(r.id); r.nome = arq.getName(); } catch (e) { return; }
    const p = ja[r.id] ? null : pastaDe_(arq, ps); if (!p) return;   // outra pessoa já guardou, ou tiraram da pasta enquanto lia
    const x = { f: arq, id: r.id, p: p, r: r, i: i }; r.quem = p.nome;
    const mes = Number(dig(f && f.mes)), uc = String(f && f.uc || '').trim();
    if (!f || dig(uc).length < 7 || !(mes > 200001 && mes % 100 >= 1 && mes % 100 <= 12)) { falhas.push({ x: x, motivo: String(i.motivo || 'não achei a UC ou o mês de referência') }); return; }
    r.uc = uc; r.mes = mes; x.k = dig(uc) + '|' + mes;
    const a = tem[x.k];
    if (!a) { novas.push(x); tem[x.k] = { valor: f.valor === '' || f.valor == null ? null : Number(f.valor), venc: String(f.vencimento || ''), pdf: true }; return; }   // a 2ª cópia do mesmo lote cai na regra da repetida
    const igual = (a.valor == null || f.valor === '' || f.valor == null || Math.abs(a.valor - Number(f.valor)) < 0.006) && (!a.venc || !f.vencimento || a.venc === String(f.vencimento));
    if (a.fraca || (igual && !a.pdf)) { x.completa = true; novas.push(x); tem[x.k] = { valor: Number(f.valor), venc: String(f.vencimento || ''), pdf: true }; }   // o que havia veio do GDASH, de imagem ou sem o PDF: o PDF completa
    else if (igual) repetidas.push(x);
    else falhas.push({ x: x, motivo: 'já está no portal com outro valor: lá ' + dinheiro(a.valor) + ', venc. ' + (a.venc || '?') + '; neste PDF ' + dinheiro(f.valor) + ', venc. ' + (f.vencimento || '?') + '. Se a certa é esta, use "Tentar de novo" e guarde; se não, "Tirar".' });
  });
  const erro = (l, msg) => l.forEach(x => { x.r.st = 'erro'; x.r.msg = msg; });
  let vale = novas;
  if (novas.length) {
    const grava = l => { try { return faturasSalvar(l.map(x => Object.assign({}, x.i.fatura, { arquivo: 'Pasta de ' + x.p.nome + ' › ' + x.f.getName() })), usuario, l.map(x => x.p.nome)); } catch (e) { return { ok: false, quebrou: true, erro: e.message }; } };
    const r = grava(novas);
    if (r.ok) ['planilha', 'planilhaErro', 'cobrancas', 'usinas', 'cadastro', 'semCadastro', 'conectou'].forEach(k => { if (r[k] !== undefined) out[k] = r[k]; });
    else if (!r.quebrou) { erro(novas, r.erro); vale = []; }   // planilha ocupada
    else {   // alguma fatura do lote quebra a gravação: grava uma por uma, e só a que quebra vai para "Não lidas" (senão ela segurava a fila inteira)
      console.error('Pastas: o lote não gravou (' + r.erro + '); gravando uma por uma');
      vale = novas.filter(x => {
        const u = grava([x]); if (u.ok) return true;
        if (u.quebrou) falhas.push({ x: x, motivo: 'li a fatura, mas o portal não conseguiu guardar (' + String(u.erro).slice(0, 120) + ')' }); else erro([x], u.erro);
        return false;
      });
    }
  }
  // Tabela de faturas: as novas e as repetidas que ainda não estavam nela
  const naTab = {}; lerAbaCob_(SpreadsheetApp.getActive().getSheetByName(ABA_SEC)).forEach(o => { naTab[dig(o['UC']) + '|' + String(o['Ref. (mês/ano)']).trim()] = true; });
  vale.forEach(x => { if (x.i.tabela) naTab[dig(x.i.tabela.uc) + '|' + x.i.tabela.ref] = true; });   // a repetida do mesmo lote não troca quem trouxe a primeira
  const lt = vale.concat(repetidas).filter(x => x.i.tabela && (vale.indexOf(x) >= 0 || !naTab[dig(x.i.tabela.uc) + '|' + x.i.tabela.ref]));
  if (lt.length) {
    let r; try { r = secSalvar(lt.map(x => Object.assign({}, x.i.tabela, { arquivo: x.f.getName() })), usuario, lt.map(x => x.p.nome), true); }
    catch (e) { r = { ok: true }; console.error('Pastas: Tabela de faturas: ' + e.message); }   // os dados e o PDF valem mais: segue sem a linha na tabela
    if (!r.ok) { erro(lt, r.erro); vale = vale.filter(x => lt.indexOf(x) < 0); }   // ocupada: os arquivos ficam na pasta e o pedido é repetido
  }
  // o PDF vai para o arquivo único e o original sai da pasta da pessoa
  const memo = {}; let parou = '';
  vale.forEach(x => {
    if (parou) { x.r.st = 'erro'; x.r.msg = parou; return; }
    if (Date.now() - t0 > PASTA_LIMITE_MS_) { x.r.st = 'depois'; return; }
    const r = faturaPdfSalvar({ uc: x.r.uc, mes: x.r.mes, titular: x.i.fatura.titular, pastaNome: 'Pasta de ' + x.p.nome }, usuario, { arq: x.f, p: x.p, memo: memo, res: x.completa ? 'Completou a que já estava' : 'Nova' });
    if (r.ok) x.r.st = x.completa ? 'completada' : 'nova';
    else { x.r.st = 'erro'; x.r.msg = r.erro; if (r.drive) parou = r.erro; }
  });
  repetidas.filter(x => !x.r.msg).forEach(x => {
    fatImportadaMarcar_(x.f, { pastaNome: 'Pasta de ' + x.p.nome }, x.r.uc, x.r.mes, usuario, 'Repetida: o portal já tinha', x.p.nome);
    pastaRetirar_(x.f, memo); x.r.st = 'repetida';
  });
  if (falhas.length) pastaParaNaoLidas_(falhas, usuario).forEach((ok, k) => { const { x, motivo } = falhas[k]; x.r.st = ok ? 'naolida' : 'erro'; x.r.msg = ok ? motivo : 'a planilha está gravando outra coisa agora'; });
  // o que não terminou volta para a fila
  const solta = out.itens.filter(r => r.st === 'erro' || r.st === 'depois').map(r => 'pfat_' + r.id);
  if (solta.length) cache.removeAll(solta);
  const foi = {}; out.itens.forEach(r => { if (r.st === 'naolida') foi['pfat_' + r.id] = '1'; });
  if (Object.keys(foi).length) cache.putAll(foi, PASTA_ESPERA_S_);
  if (parou) out.drive = parou;
  console.log('Pastas da equipe (' + (usuario.email || '?') + '): ' + out.itens.map(r => r.st).join(', '));
  return out;
}
/** As faturas que o portal já tem: { 'UC|AAAAMM': { valor, venc, pdf, fraca } }. fraca = veio do GDASH ou de uma imagem: o PDF vale mais. */
function faturasIndice_() {
  const m = {}, ss = SpreadsheetApp.getActive(), tz = ss.getSpreadsheetTimeZone(), dig = x => String(x == null ? '' : x).replace(/\.0+$/, '').replace(/\D/g, '');
  lerAbaCob_(ss.getSheetByName('Faturas Lidas')).forEach(o => {
    const v = o['Valor Total (R$)'], d = o['Vencimento'];
    m[dig(o['UC']) + '|' + dig(o['Mês Ref (AAAAMM)'])] = { valor: typeof v === 'number' ? v : null, venc: d instanceof Date && !isNaN(d) ? Utilities.formatDate(d, tz, 'dd/MM/yyyy') : String(d == null ? '' : d).replace(/^'/, '').trim(),
      pdf: /\/d\//.test(String(o['PDF (Drive)'] || '')), fraca: o['Lido por'] === GDASH_LIDO_POR || /^\[escaneado\]/.test(String(o['Arquivo'] || '')) };
  });
  return m;
}

/** quemDe (opcional): o nome de quem trouxe cada fatura, na ordem da lista (pastas da equipe). Sem ele, vale quem está logado. */
function faturasSalvar(lista, usuario, quemDe) {
  const r = faturasGravar_(lista, usuario, quemDe);
  // depois de guardar (fora do lock): SALDO, RATEIO e VENCIMENTO RGE na aba do mês (a cópia do portal ou a JANEIRO.27 da planilha principal: fatDestino_)
  if (r && r.ok && r._ctl && r._ctl.length) {
    try { r.planilha = ctlPreencherFaturas_(r._ctl, usuario); }
    catch (e) { r.planilhaErro = e.message; console.error('Fatura → aba do mês: ' + e.message); }
  }
  if (r) delete r._ctl;
  return r;
}
function faturasGravar_(lista, usuario, quemDe) {
  lista = Array.isArray(lista) ? lista.slice(0, 200) : [];
  if (!lista.length) return { ok: false, erro: 'nenhuma fatura para guardar' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'outra gravação em andamento; tente de novo' };
  try {
    const ss = SpreadsheetApp.getActive();
    let sh = ss.getSheetByName('Faturas Lidas');
    if (!sh) { sh = ss.insertSheet('Faturas Lidas'); sh.getRange(1, 1, 1, COLS_FATURAS.length).setValues([COLS_FATURAS]).setFontWeight('bold').setBackground('#ede7f6'); sh.setFrozenRows(1); }
    else completaCabecalho_(sh, COLS_FATURAS);
    const dig = x => String(x == null ? '' : x).replace(/\.0+$/, '').replace(/\D/g, '');
    const nv = x => (x === '' || x == null || !isFinite(Number(x))) ? '' : Number(x);
    const am = x => { const n = Number(x); return n > 200001 && n < 210001 && n % 100 >= 1 && n % 100 <= 12 ? n : 0; };
    const larg = COLS_FATURAS.length;
    const vF = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, larg).getValues() : [];
    const idxF = {};
    vF.forEach((r, i) => { idxF[dig(r[3]) + '|' + dig(r[10])] = i; });
    // Rateio Consumo (uma linha por UC e mês)
    const shC = ratAba_('consumo'), lc = RAT_ABAS_.consumo.cols.length;
    const vC = shC.getLastRow() > 1 ? shC.getRange(2, 1, shC.getLastRow() - 1, lc).getValues() : [];
    const idxC = {};
    vC.forEach((r, i) => { const m = r[1] instanceof Date ? Number(Utilities.formatDate(r[1], 'America/Sao_Paulo', 'yyyyMM')) : dig(r[1]); idxC[dig(r[0]) + '|' + m] = i; });
    const novasF = [], novasC = [], forn = {}, res = { faturas: 0, atualizadas: 0, mesesConsumo: 0, historico: 0, ignoradas: [], _ctl: [] };
    const agora = new Date(), quem = usuario.nome || usuario.email;
    const ultima = {}; lista.forEach((f, i) => { ultima[dig(f.uc) + '|' + am(f.mes)] = i; });
    lista.forEach((f, iF) => {
      const uc = String(f.uc || '').trim(), mes = am(f.mes);
      if (dig(uc).length < 7 || !mes) { res.ignoradas.push((f.arquivo || '?') + ' (sem UC ou mês de referência)'); return; }
      if (ultima[dig(uc) + '|' + mes] !== iF) return;   // a mesma UC e mês duas vezes no mesmo lote: fica a última
      const hist = historicoValido_(f.historico);
      const linha = [agora, (quemDe && quemDe[iF]) || quem, String(f.arquivo || '').slice(0, 120), uc, String(f.titular || ''), String(f.doc || ''), String(f.distribuidora || ''),
        String(f.classe || ''), String(f.fornecimento || ''), nv(f.tensao), mes, String(f.vencimento || ''), nv(f.valor), nv(f.consumo), nv(f.injetada),
        String(f.injetadaMeses || ''), nv(f.saldo), nv(f.saldoExpirar), nv(f.participacao), nv(f.minimo), String(f.leituraAnt || ''), String(f.leitura || ''),
        nv(f.dias), String(f.emissao || ''), String(f.nf || ''),
        hist.map(h => String(h.mes).slice(4) + '/' + String(h.mes).slice(0, 4) + ': ' + h.kwh).join(' · '),
        nv(f.tusdTarifa), nv(f.teTarifa), nv(f.tusdValor), nv(f.teValor), nv(f.bandeira), nv(f.bandeiraCred), nv(f.cip), nv(f.injKwh), String(f.outros || '').slice(0, 1000)].map(limpa);
      const iPdf = COLS_FATURAS.indexOf('PDF (Drive)'), tp = tipoUc_(uc);
      linha.push('');   // coluna PDF (Drive): o link é gravado depois, por faturaPdfSalvar
      linha.push(tp ? (tp[0] === 'usina' ? 'Usina geradora' : 'Unidade consumidora') : '');
      linha.push(nv(f.geracaoMed));
      linha.push(String(f.proxLeitura || ''));
      linha.push(nv(f.injOuc), nv(f.injOucValor), '', '');
      linha.push('', '', '', '');   // Planilha de controle, detalhe, Conferido em/por (preenchidos depois, por ctlPreencherFaturas_)
      const kF = dig(uc) + '|' + mes, iOzz = COLS_FATURAS.indexOf('kWh da OZZ (informado)');
      if (idxF[kF] != null) { const ant = vF[idxF[kF]], pdfAntes = ant[iPdf]; linha[iOzz] = ant[iOzz] === undefined ? '' : ant[iOzz]; linha[iOzz + 1] = ant[iOzz + 1] === undefined ? '' : ant[iOzz + 1];
        const iPl = COLS_FATURAS.indexOf('Planilha de controle'); for (let k = iPl; k < iPl + 4; k++) linha[k] = ant[k] === undefined ? '' : ant[k];
        vF[idxF[kF]] = linha; vF[idxF[kF]][iPdf] = pdfAntes; res.atualizadas++; }   // ler de novo não apaga o PDF nem os kWh da OZZ informados
      else { idxF[kF] = -1; novasF.push(linha); res.faturas++; }
      if (tp && tp[0] === 'usina') res.usinas = (res.usinas || 0) + 1;
      else res._ctl.push({ uc: uc, mes: mes, venc: String(f.vencimento || ''), saldo: nv(f.saldo), part: nv(f.participacao), ocr: /^\[escaneado\]/.test(String(f.arquivo || '')) || f.ocr === true || f.ocr === 'true', quem: (quemDe && quemDe[iF]) || '' });
      // mês da fatura → Rateio Consumo (a fatura sobrescreve consumo, injetada, saldo, mínimo e datas)
      const dados = { 2: nv(f.consumo), 3: nv(f.injetada), 4: nv(f.saldo), 5: nv(f.minimo), 6: String(f.leitura || ''), 7: String(f.emissao || ''), 8: String(f.leituraAnt || '') };
      const origem = 'Fatura PDF (' + Utilities.formatDate(agora, 'America/Sao_Paulo', 'dd/MM/yyyy') + ')';
      const kC = dig(uc) + '|' + mes;
      if (idxC[kC] != null && idxC[kC] >= 0) {
        const r = vC[idxC[kC]];
        Object.keys(dados).forEach(c => { if (dados[c] !== '') r[c] = dados[c]; });
        r[lc - 1] = origem;
      } else if (idxC[kC] == null) {
        const r = Array(lc).fill(''); r[0] = uc; r[1] = mes;
        Object.keys(dados).forEach(c => { r[c] = dados[c]; }); r[lc - 1] = origem;
        idxC[kC] = -1; novasC.push(r);
      }
      res.mesesConsumo++;
      // histórico: só o consumo dos meses que ainda não estão lá (ou estão sem consumo)
      hist.forEach(h => {
        if (h.mes === mes) return;
        const k = dig(uc) + '|' + h.mes;
        if (idxC[k] != null) { if (idxC[k] >= 0 && vC[idxC[k]][2] === '') { vC[idxC[k]][2] = h.kwh; res.historico++; } return; }
        const r = Array(lc).fill(''); r[0] = uc; r[1] = h.mes; r[2] = h.kwh; r[lc - 1] = 'Histórico da fatura ' + String(mes).slice(4) + '/' + String(mes).slice(0, 4);
        idxC[k] = -1; novasC.push(r); res.historico++;
      });
      if (f.fornecimento) forn[dig(uc)] = String(f.fornecimento);
    });
    // datas dd/MM/aaaa vão como texto: com a planilha no padrão dos EUA, "03/07/2026" virava 7 de março
    datasComoTexto_(vF, FAT_COLS_DATA_.map(c => COLS_FATURAS.indexOf(c))); datasComoTexto_(novasF, FAT_COLS_DATA_.map(c => COLS_FATURAS.indexOf(c)));
    datasComoTexto_(vC, [6, 7, 8]); datasComoTexto_(novasC, [6, 7, 8]);
    if (vF.length) sh.getRange(2, 1, vF.length, larg).setValues(vF);
    if (novasF.length) sh.getRange(sh.getLastRow() + 1, 1, novasF.length, larg).setValues(novasF);
    if (vC.length) shC.getRange(2, 1, vC.length, lc).setValues(vC);
    if (novasC.length) shC.getRange(shC.getLastRow() + 1, 1, novasC.length, lc).setValues(novasC);
    // tipo de fornecimento nas beneficiárias (só onde está vazio)
    if (Object.keys(forn).length) {
      const shB = ratAba_('benef');
      if (shB.getLastRow() > 1) {
        const vB = shB.getRange(2, 1, shB.getLastRow() - 1, 7).getValues();
        let mudou = false;
        vB.forEach(r => { const f = forn[dig(r[0])]; if (f && !String(r[6]).trim()) { r[6] = f; mudou = true; res.fornecimento = (res.fornecimento || 0) + 1; } });
        if (mudou) shB.getRange(2, 7, vB.length, 1).setValues(vB.map(r => [r[6]]));
      }
    }
    // o cadastro do cliente ganha o que ainda não tinha (CPF/CNPJ, fornecimento, consumo médio), e a tela fica sabendo de quem não está nele
    try { const c = cadastroDaFatura_(lista, usuario); res.cadastro = c.completou; res.semCadastro = c.sem; res.conectou = c.conectou; } catch (e) { console.error('Fatura → cadastro: ' + e.message); }
    // a fatura lida vira a cobrança do mês (aba Cobranças Portal)
    try { res.cobrancas = cobPortalGerar_(); } catch (e) { console.error('Cobranças do portal: ' + e.message); res.cobrancasErro = e.message; }
    console.log('Leitor de faturas: ' + lista.length + ' por ' + usuario.email + ' → ' + JSON.stringify(res).slice(0, 300));
    return Object.assign({ ok: true }, res);
  } finally { lock.releaseLock(); }
}

/* ===================== UPLOAD DA FATURA → ABA DO MÊS (versão 90) =====================
 * ONDE PREENCHE (12/2026): por enquanto numa CÓPIA da aba do mês dentro desta planilha (a do portal), para testar sem mexer na
 * planilha de controle. A cópia é feita por abaMesCopiar_ (Leitor de faturas ou menu OZZ Gerador).
 * TESTE NA PLANILHA PRINCIPAL (12/2026): TI ou Admin troca no Leitor → Aba do mês, depois de ver a prévia (propriedade FAT_DESTINO).
 * Travado numa aba só, a ABA_PRINCIPAL_: nenhuma outra aba da planilha de controle recebe dado de fatura. Cada linha é lida de novo na hora
 * de gravar, célula com fórmula não é tocada, e a aba Preenchidas na Principal guarda o que entrou, para o botão Desfazer.
 * Quando a fatura da RGE de uma UC beneficiária é guardada no Leitor (ou chega pela pasta de alguém da equipe), o portal procura
 * a linha dela na aba do mês (mesma UC, pela UC antiga ou pela NOVA UC; REF* = mês de referência da conta; das abas do mês da
 * conta e dos dois seguintes, a mais nova primeiro) e preenche:
 *   SALDO          = "Saldo em Energia da Instalação" (kWh)
 *   RATEIO         = "Participação na geração" (53% → 0,53)
 *   VENCIMENTO RGE = o vencimento da conta
 * Só preenche célula VAZIA. Se a célula já tem outro valor, não troca: fica "Diferente" para conferir.
 * Fatura escaneada (OCR) não grava sozinha. A usina não entra (a linha dela não está nas abas dos meses).
 * O resultado fica na aba Faturas Lidas (Planilha de controle / Planilha (detalhe)); quem confere marca "Conferido"
 * no Leitor → Histórico de faturas. Cada célula preenchida ganha uma nota com a data e quem subiu a fatura. */
const FAT_PLAN_ = { ok: 'Preenchida', igual: 'Já estava', dif: 'Diferente', sem: 'Linha não achada', ocr: 'Escaneada: confira', usina: 'Usina' };

const ABA_PRINCIPAL_ = 'JANEIRO.27';   // a única aba da planilha de controle que as faturas podem preencher
const ABA_PREENCHIDAS = 'Preenchidas na Principal', COLS_PREENCHIDAS = ['Quando', 'Por', 'Aba', 'UC', 'Mês Ref (AAAAMM)', 'Cliente', 'VENCIMENTO RGE', 'SALDO', 'RATEIO', 'Desfeito em'];
const FAT_NOTA_ = 'Preenchido pelo portal com a fatura de ';
/** 'portal' = a cópia da aba do mês nesta planilha (padrão) · 'controle' = a aba ABA_PRINCIPAL_ da planilha de controle.
 *  O valor antigo 'controle', sem a aba, não vale mais: ele liberava todas as abas. */
function fatDestino_() { return PropertiesService.getScriptProperties().getProperty('FAT_DESTINO') === 'controle:' + ABA_PRINCIPAL_ ? 'controle' : 'portal'; }
/** A planilha e as abas de mês que as faturas podem preencher. → { ss, L: itens de abasDosMeses_ } */
function abaMesAlvo_(destino) {
  if (destino !== 'controle') { const ss = SpreadsheetApp.getActive(); return { ss: ss, L: abasDosMeses_(ss, true) }; }
  const id = idPlanilhaControle_(); if (!id) throw new Error('a planilha de controle não está configurada (Config!B4)');
  const ss = SpreadsheetApp.openById(id), L = abasDosMeses_(ss).filter(o => normAba_(o.sh.getName()) === normAba_(ABA_PRINCIPAL_));
  if (!L.length) throw new Error('a planilha principal não tem a aba ' + ABA_PRINCIPAL_);
  return { ss: ss, L: L };
}
const normAba_ = x => String(x == null ? '' : x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

/** Lê uma aba de mês (item de abasDosMeses_) e acha as colunas que as faturas preenchem. null = não é uma aba dessas.
 *  → { sh, nome, comp (AAAAMM), ano, mi, v (valores), h (linha do cabeçalho, base 0), C: { cli, uc, nova, ref, saldo, rat, venc } } */
function abaMesLer_(o, agora) {
  const N = normAba_, v = o.sh.getDataRange().getValues();
  const h = v.slice(0, 6).findIndex(r => r.map(N).indexOf('CLIENTE') >= 0);
  if (h < 0) return null;
  const cab = v[h].map(N), c = n => cab.indexOf(n);
  const cCob = c('COBRANCA') >= 0 ? c('COBRANCA') : cab.findIndex(x => /^COBRANCA\b/.test(x));
  const ano = o.anoAba || anoDaAbaMes_(v, h, cCob, o.mi, agora || new Date());
  const C = { cli: c('CLIENTE'), uc: c('UC'), nova: c('NOVA UC'), ref: c('REF'), saldo: c('SALDO'), rat: c('RATEIO'), venc: c('VENCIMENTO RGE') };
  if ((C.uc < 0 && C.nova < 0) || C.ref < 0) return null;
  return { sh: o.sh, nome: o.sh.getName(), comp: ano * 100 + o.mi + 1, ano: ano, mi: o.mi, v: v, h: h, C: C };
}
/** Mês de referência (AAAAMM) de uma linha da aba do mês, pela coluna REF*: na aba de janeiro, DEZEMBRO é do ano anterior. 0 = vazio. */
function abaMesRef_(a, row) {
  const mr = MESES_.indexOf(normAba_(row[a.C.ref]));
  return mr < 0 ? 0 : (mr > a.mi ? a.ano - 1 : a.ano) * 100 + mr + 1;
}
/** As linhas de clientes da aba terminam no TOTAL (ou na tabela dos investidores). */
const abaMesFim_ = cli => /^(TOTAL|INVESTIDOR)$/.test(normAba_(cli));

/** o = { destino: 'portal' | 'controle' (senão, o que está valendo), simula: true só diz o que faria }
 *  itens = [{ uc, mes (AAAAMM), venc ('dd/mm/aaaa'), saldo, part (%), ocr, quem }] → { destino, preenchidas, iguais, diferentes, semLinha, ocr, itens: [{ uc, mes, st, det }] } */
function ctlPreencherFaturas_(itens, usuario, o) {
  itens = (itens || []).filter(x => x && x.uc && Number(x.mes) > 200001);
  const op = o || {}, simula = !!op.simula, noPortal = (op.destino || fatDestino_()) === 'portal', t0 = Date.now(), out = { destino: noPortal ? 'portal' : 'controle', preenchidas: 0, iguais: 0, diferentes: 0, semLinha: 0, ocr: 0, itens: [] };
  if (!itens.length) return out;
  const alvo = abaMesAlvo_(noPortal ? 'portal' : 'controle'), ss = alvo.ss, tz = ss.getSpreadsheetTimeZone(), agora = new Date();
  const dig = x => String(x == null ? '' : x).replace(/\.0+$/, '').replace(/\D/g, '');
  const mAdd = (m, k) => { const d = new Date(Math.floor(m / 100), m % 100 - 1 + k, 1, 12); return d.getFullYear() * 100 + d.getMonth() + 1; };
  const nomeMes = m => { const n = MESES_[m % 100 - 1] || ''; return (n === 'MARCO' ? 'MARÇO' : n) + '/' + Math.floor(m / 100); };
  // abas que podem ter a linha: a do mês da conta e as dos dois meses seguintes
  const quer = {}, mis = {};
  itens.forEach(x => { x.mes = Number(x.mes); for (let k = 0; k <= 2; k++) { const m = mAdd(x.mes, k); quer[m] = true; mis[m % 100 - 1] = true; } });
  const abas = [];
  alvo.L.forEach(o => {
    if (!mis[o.mi]) return;
    const a = abaMesLer_(o, agora);
    if (a && quer[a.comp]) abas.push(a);
  });
  abas.sort((a, b) => b.comp - a.comp);   // a aba mais nova primeiro
  if (noPortal && !abas.length) out.semAba = true;   // a aba do mês ainda não foi copiada para cá
  const quem = usuario && (usuario.nome || usuario.email) || '', quando = Utilities.formatDate(agora, 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
  const br = (n, c) => Number(n).toLocaleString('pt-BR', { minimumFractionDigits: c || 0, maximumFractionDigits: c || 0 });
  const dataTxt = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'dd/MM/yyyy') : String(x == null ? '' : x).trim();
  const MOSTRA = {
    saldo: x => typeof x === 'number' ? br(x) + ' kWh' : String(x),
    rat: x => typeof x === 'number' ? br(x > 1 ? x : x * 100, 2).replace(/,00$/, '') + '%' : String(x),
    venc: dataTxt
  };
  const IGUAL = {
    saldo: (a, b) => typeof a === 'number' && Math.abs(a - b) < 1,
    rat: (a, b) => typeof a === 'number' && (Math.abs(a - b) < 0.0051 || Math.abs(a - b * 100) < 0.51),
    venc: (a, b) => dataTxt(a) === dataTxt(b)
  };
  itens.forEach(x => {
    if (Date.now() - t0 > PASTA_LIMITE_MS_) { out.resta = (out.resta || 0) + 1; return; }   // o Google encerra em 6 min: o resto fica para "Preencher com as já lidas"
    const r = { uc: x.uc, mes: x.mes, st: '', det: '' };
    out.itens.push(r);
    if (x.ocr) { r.st = FAT_PLAN_.ocr; r.det = 'fatura escaneada: os números vieram da imagem. Confira com o PDF e clique em "Preencher a planilha"'; out.ocr++; return; }
    const u = dig(x.uc);
    let achou = null, dup = 0, vista = null;
    for (const a of abas) {
      for (let i = a.h + 1; i < a.v.length; i++) {
        const row = a.v[i], cli = String(row[a.C.cli] == null ? '' : row[a.C.cli]).trim();
        if (abaMesFim_(cli)) break;
        if (!cli || ![a.C.uc, a.C.nova].some(j => j >= 0 && dig(row[j]) === u)) continue;
        if (abaMesRef_(a, row) !== x.mes) { if (!vista) vista = { aba: a.nome, l: i + 1, ref: String(row[a.C.ref] == null ? '' : row[a.C.ref]).trim() }; continue; }
        if (achou) dup++; else achou = { a: a, i: i };
      }
      if (achou) break;
    }
    if (!achou) {
      r.st = FAT_PLAN_.sem; out.semLinha++;
      r.det = vista ? 'a UC está na aba ' + vista.aba + ' (linha ' + vista.l + ') com REF* ' + (vista.ref || 'vazio') + ', e a fatura é de ' + nomeMes(x.mes)
        : abas.length ? 'a UC não está na' + (abas.length > 1 ? 's abas ' : ' aba ') + abas.map(a => a.nome).join(', ') + (noPortal ? ' da planilha do portal' : '')
          : (noPortal ? 'a planilha do portal não tem uma aba de mês' : 'não há uma aba de mês') + ' de ' + nomeMes(x.mes).toLowerCase() + ' a ' + nomeMes(mAdd(x.mes, 2)).toLowerCase() + (noPortal ? ': copie a aba do mês no Leitor de faturas' : '');
      return;
    }
    const a = achou.a, lin = achou.i + 1; let row = a.v[achou.i];
    r.cli = String(row[a.C.cli]).trim().slice(0, 80);
    if (!noPortal && !simula) {   // a equipe está com a planilha aberta: lê a linha de novo na hora de gravar
      const j = a.v[achou.i] = a.sh.getRange(lin, 1, 1, row.length).getValues()[0];
      if (![a.C.uc, a.C.nova].some(k => k >= 0 && dig(j[k]) === u) || abaMesRef_(a, j) !== x.mes) {
        a.v[achou.i] = row; r.st = FAT_PLAN_.sem; r.det = 'a linha mudou de lugar na planilha enquanto o portal preenchia: tente de novo'; out.semLinha++; return;
      }
      row = j;
    }
    if (!a.F) a.F = a.sh.getRange(1, 1, a.v.length, row.length).getFormulas();
    const vm = String(x.venc || '').match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    const novo = {
      saldo: typeof x.saldo === 'number' && isFinite(x.saldo) ? Math.round(x.saldo) : (x.saldo !== '' && x.saldo != null && isFinite(Number(x.saldo)) ? Math.round(Number(x.saldo)) : null),
      rat: Number(x.part) > 0 && Number(x.part) <= 100 ? Math.round(Number(x.part) * 100) / 10000 : null,
      venc: vm ? Utilities.parseDate(vm[3] + '-' + vm[2] + '-' + vm[1], tz, 'yyyy-MM-dd') : null   // no fuso da planilha de destino, senão vira o dia anterior
    };
    const NOME = { saldo: 'SALDO', rat: 'RATEIO', venc: 'VENCIMENTO RGE' }, fez = [], iguais = [], difs = [], semCol = [], comF = [], poe = [];
    ['venc', 'saldo', 'rat'].forEach(k => {
      const val = novo[k], j = a.C[k];
      if (val == null) return;
      if (j < 0) { semCol.push(NOME[k]); return; }
      const atual = row[j];
      if (atual === '' || atual == null) {
        if (a.F[achou.i][j]) { comF.push(NOME[k]); return; }   // fórmula que hoje mostra vazio: não apaga
        poe.push([k, j, val]); fez.push(NOME[k] + ' ' + MOSTRA[k](val));
      } else if (IGUAL[k](atual, val)) iguais.push(NOME[k]);
      else difs.push(NOME[k] + ': planilha ' + MOSTRA[k](atual) + ' × fatura ' + MOSTRA[k](val));
    });
    if (poe.length && !simula) {
      const de = k => (poe.filter(p => p[0] === k)[0] || [])[2];
      if (!noPortal) abaCob_(ABA_PREENCHIDAS, COLS_PREENCHIDAS).appendRow([agora, limpa(quem), a.nome, "'" + dig(x.uc), "'" + x.mes, limpa(r.cli), de('venc') === undefined ? '' : "'" + dataTxt(de('venc')),
        de('saldo') === undefined ? '' : de('saldo'), de('rat') === undefined ? '' : de('rat'), '']);   // antes de gravar: se cair no meio, dá para desfazer
      poe.forEach(([k, j, val]) => {
        const cel = a.sh.getRange(lin, j + 1);
        cel.setValue(val);
        if (k === 'venc') cel.setNumberFormat('dd/MM/yyyy');
        cel.setNote(FAT_NOTA_ + nomeMes(x.mes).toLowerCase() + ' (upload em ' + quando + (x.quem || quem ? ' por ' + (x.quem || quem) : '') + ')');
        row[j] = val;
      });
    }
    const onde = a.nome + (noPortal ? ' (planilha do portal)' : ' (planilha principal)') + ', linha ' + lin + (dup ? ' (há mais ' + dup + ' linha' + (dup > 1 ? 's' : '') + ' com a mesma UC e REF*: confira)' : '');
    const partes = [];
    if (fez.length) partes.push((simula ? 'vai preencher ' : 'preenchi ') + fez.join(', '));
    if (difs.length) partes.push((simula ? 'não vai trocar ' : 'não troquei ') + difs.join('; '));
    if (iguais.length) partes.push(iguais.join(', ') + ' já estava' + (iguais.length > 1 ? 'm' : '') + ' igual');
    if (semCol.length) partes.push('a aba não tem a coluna ' + semCol.join(', '));
    if (comF.length) partes.push(comF.join(', ') + ' tem fórmula e não foi tocad' + (comF.length > 1 ? 'os' : 'o'));
    if (!fez.length && !difs.length && !iguais.length && !comF.length) partes.push('a fatura não trouxe saldo, participação nem vencimento');
    r.det = onde + ': ' + partes.join(' · ');
    r.aba = a.nome; r.l = lin;
    if (difs.length) { r.st = FAT_PLAN_.dif; out.diferentes++; }
    else if (fez.length) { r.st = FAT_PLAN_.ok; out.preenchidas++; }
    else { r.st = FAT_PLAN_.igual; out.iguais++; }
  });
  if (!simula) fatPlanGravar_(out.itens);
  return out;
}

/** Guarda o resultado na aba Faturas Lidas (por UC e mês). Mudou o resultado: a conferência anterior deixa de valer. */
function fatPlanGravar_(res) {
  if (!res || !res.length) return;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return;
  try {
    const sh = SpreadsheetApp.getActive().getSheetByName('Faturas Lidas');
    if (!sh || sh.getLastRow() < 2) return;
    completaCabecalho_(sh, COLS_FATURAS);
    const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), col = n => cab.indexOf(n);
    const cU = col('UC'), cM = col('Mês Ref (AAAAMM)'), cP = col('Planilha de controle');
    if (cU < 0 || cM < 0 || cP < 0) return;
    const n = sh.getLastRow() - 1, dig = x => String(x == null ? '' : x).replace(/\.0+$/, '').replace(/\D/g, '');
    const chaves = sh.getRange(2, 1, n, Math.max(cU, cM) + 1).getValues().map(r => dig(r[cU]) + '|' + dig(r[cM]));
    const bloco = sh.getRange(2, cP + 1, n, 4).getValues();
    let mudou = false;
    res.forEach(x => {
      const i = chaves.lastIndexOf(dig(x.uc) + '|' + dig(x.mes));
      if (i < 0) return;
      const b = bloco[i];
      if (x.st === FAT_PLAN_.igual && (b[0] === FAT_PLAN_.ok || b[0] === FAT_PLAN_.igual)) return;   // a fatura subiu de novo e a planilha já tem os números dela
      if (b[0] !== x.st || b[1] !== x.det) { b[0] = x.st; b[1] = limpa(String(x.det).slice(0, 900)); b[2] = ''; b[3] = ''; mudou = true; }
    });
    if (mudou) sh.getRange(2, cP + 1, n, 4).setValues(bloco);
  } finally { lock.releaseLock(); }
}

/** Histórico de faturas (Leitor): as últimas lidas das UCs beneficiárias, com o que o upload fez na planilha. d = { max } */
function fatHist(d) {
  const sh = SpreadsheetApp.getActive().getSheetByName('Faturas Lidas');
  if (!sh || sh.getLastRow() < 2) return { ok: true, linhas: [] };
  const tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
  const txt = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'dd/MM/yyyy HH:mm') : String(x == null ? '' : x).replace(/^'/, '').trim();
  const num = x => typeof x === 'number' && isFinite(x) ? x : (x !== '' && x != null && isFinite(Number(x)) ? Number(x) : null);
  const max = Math.min(Math.max(Number(d && d.max) || 600, 50), 3000);
  const linhas = lerAbaCob_(sh).filter(o => !/^Usina/i.test(String(o['Tipo da UC'] || ''))).map(o => ({
    lido: txt(o['Lido em']), por: txt(o['Lido por']), arq: txt(o['Arquivo']).slice(0, 120), uc: txt(o['UC']), tit: txt(o['Titular']).slice(0, 80),
    mes: String(o['Mês Ref (AAAAMM)'] || '').replace(/\.0+$/, ''), venc: txt(o['Vencimento']).slice(0, 10), valor: num(o['Valor Total (R$)']),
    saldo: num(o['Saldo kWh']), part: num(o['Participação na Geração %']), pdf: /\/d\//.test(String(o['PDF (Drive)'] || '')),
    plan: txt(o['Planilha de controle']), det: txt(o['Planilha (detalhe)']), confEm: txt(o['Conferido em']), confPor: txt(o['Conferido por']),
    _t: o['Lido em'] instanceof Date ? o['Lido em'].getTime() : 0, _l: o._linha }));
  linhas.sort((a, b) => (b._t - a._t) || (b._l - a._l));
  return { ok: true, total: linhas.length, linhas: linhas.slice(0, max).map(x => { delete x._t; delete x._l; return x; }) };
}

/** Marca (ou desmarca) "Conferido" numa fatura do histórico. d = { uc, mes, desfazer } */
function fatConferir(d, usuario) {
  const dig = x => String(x == null ? '' : x).replace(/\.0+$/, '').replace(/\D/g, '');
  const uc = dig(d && d.uc), mes = dig(d && d.mes);
  if (uc.length < 7 || mes.length !== 6) return { ok: false, erro: 'fatura não informada' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'outra gravação em andamento; tente de novo' };
  try {
    const sh = SpreadsheetApp.getActive().getSheetByName('Faturas Lidas');
    if (!sh || sh.getLastRow() < 2) return { ok: false, erro: 'a aba Faturas Lidas está vazia' };
    completaCabecalho_(sh, COLS_FATURAS);
    const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), col = n => cab.indexOf(n);
    const cU = col('UC'), cM = col('Mês Ref (AAAAMM)'), cE = col('Conferido em');
    const v = sh.getRange(2, 1, sh.getLastRow() - 1, Math.max(cU, cM) + 1).getValues();
    let i = -1; v.forEach((r, k) => { if (dig(r[cU]) === uc && dig(r[cM]) === mes) i = k; });
    if (i < 0) return { ok: false, erro: 'não achei essa fatura na aba Faturas Lidas' };
    const quando = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'), quem = usuario.nome || usuario.email || '';
    sh.getRange(i + 2, cE + 1, 1, 2).setValues([d.desfazer ? ['', ''] : ["'" + quando, quem]]);
    return { ok: true, confEm: d.desfazer ? '' : quando, confPor: d.desfazer ? '' : quem };
  } finally { lock.releaseLock(); }
}

/** "Preencher a planilha" de novo para faturas já guardadas (a aba do mês foi criada depois, o REF* foi corrigido,
 *  ou a escaneada foi conferida). d = { itens: [{ uc, mes }], escaneada: true libera as escaneadas } */
function fatCtlDeNovo(d, usuario) {
  const dig = x => String(x == null ? '' : x).replace(/\.0+$/, '').replace(/\D/g, '');
  const pedidos = (Array.isArray(d && d.itens) ? d.itens : []).slice(0, 200).map(x => dig(x.uc) + '|' + dig(x.mes));
  if (!pedidos.length) return { ok: false, erro: 'nenhuma fatura escolhida' };
  const sh = SpreadsheetApp.getActive().getSheetByName('Faturas Lidas');
  if (!sh || sh.getLastRow() < 2) return { ok: false, erro: 'a aba Faturas Lidas está vazia' };
  const vistos = {};
  lerAbaCob_(sh).forEach(o => {
    const k = dig(o['UC']) + '|' + dig(o['Mês Ref (AAAAMM)']);
    if (pedidos.indexOf(k) < 0 || /^Usina/i.test(String(o['Tipo da UC'] || ''))) return;
    const ven = o['Vencimento'] instanceof Date ? Utilities.formatDate(o['Vencimento'], SpreadsheetApp.getActive().getSpreadsheetTimeZone(), 'dd/MM/yyyy') : String(o['Vencimento'] || '').replace(/^'/, '');
    vistos[k] = { uc: String(o['UC']), mes: Number(dig(o['Mês Ref (AAAAMM)'])), venc: ven, saldo: o['Saldo kWh'], part: o['Participação na Geração %'],
      ocr: !(d && d.escaneada) && /^\[escaneado\]/.test(String(o['Arquivo'] || '')) };
  });
  const itens = Object.keys(vistos).map(k => vistos[k]);
  if (!itens.length) return { ok: false, erro: 'não achei essas faturas na aba Faturas Lidas' };
  try { return Object.assign({ ok: true }, ctlPreencherFaturas_(itens, usuario)); }
  catch (e) { return { ok: false, erro: e.message }; }
}

/* ---------- A cópia da aba do mês dentro da planilha do portal ---------- */
/** A fórmula busca outra aba ou outra planilha? (Na cópia ela daria erro, ou pior: CLIENTES!… acharia a aba "Clientes" do portal, que é outra coisa.) */
function formulaDeFora_(f, nomeAba) {
  const s = String(f || '').replace(/"(?:[^"]|"")*"/g, '""');   // sem os textos entre aspas
  if (/\b(IMPORTRANGE|IMPORTDATA|IMPORTHTML|IMPORTXML|IMPORTFEED|INDIRECT|INDIRETO)\s*\(/i.test(s)) return true;
  return (s.match(/'(?:[^']|'')+'!|[^\s'"!=(),;:+\-*\/&<>^{}]+!/g) || []).some(r => r.slice(0, -1).replace(/^'|'$/g, '').replace(/''/g, "'").toLowerCase() !== String(nomeAba).toLowerCase());
}
/** As abas de mês visíveis da planilha de controle que dá para copiar, a mais nova primeiro (as sem o ano no nome ficam depois). */
function abaMesOpcoes_() {
  const id = idPlanilhaControle_();
  if (!id) return { ok: false, erro: 'a planilha de controle não está configurada (Config!B4)' };
  let ss; try { ss = SpreadsheetApp.openById(id); } catch (e) { return { ok: false, erro: 'não consegui abrir a planilha de controle: ' + e.message }; }
  const L = abasDosMeses_(ss).filter(o => !o.sh.isSheetHidden()).map(o => ({ nome: o.sh.getName(), k: (o.anoAba || 0) * 100 + o.mi + 1 })).sort((a, b) => b.k - a.k);
  return { ok: true, planilha: ss.getName(), abas: L.map(x => x.nome) };
}
/** Copia uma aba de mês da planilha de controle para esta planilha, para as faturas preencherem aqui. A planilha de controle só é lida.
 *  Formato, notas, colunas escondidas e as fórmulas da própria aba (INVESTIDOR = INJETADO × VL KWH, STATUS, totais) vêm iguais; fórmula
 *  que busca outra aba (PROCV em CLIENTES e ASSINATURA) vira o valor que mostrava lá. Se já havia uma cópia, ela fica guardada com o
 *  nome "JANEIRO.27 antiga 28-12 10h05". */
function abaMesCopiar_(nome, usuario) {
  nome = String(nome || '').trim();
  const id = idPlanilhaControle_(), ss = SpreadsheetApp.getActive();
  if (!id) return { ok: false, erro: 'a planilha de controle não está configurada (Config!B4)' };
  let de; try { de = SpreadsheetApp.openById(id); } catch (e) { return { ok: false, erro: 'não consegui abrir a planilha de controle: ' + e.message }; }
  if (de.getId() === ss.getId()) return { ok: false, erro: 'a planilha de controle da Config!B4 é esta mesma planilha' };
  const o = abasDosMeses_(de).filter(x => x.sh.getName() === nome)[0], agora = new Date(), a0 = o && abaMesLer_(o, agora);
  if (!a0) return { ok: false, erro: 'não achei na planilha de controle a aba de mês "' + nome + '" com as colunas CLIENTE, UC e REF*' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) return { ok: false, erro: 'outra gravação em andamento; tente de novo' };
  let nova = null, viraram = 0, mantidas = 0, antiga = '';
  try {
    const rg = o.sh.getDataRange(), V = rg.getValues(), F = rg.getFormulas(), tzDe = de.getSpreadsheetTimeZone(), tz = ss.getSpreadsheetTimeZone();
    const erroCel = x => typeof x === 'string' && /^#(?:[A-ZÀ-Ú]+[!?]|N\/[AD]|DIV\/0!)$/i.test(x.trim());
    // texto que a planilha converteria em número ou data ganha apóstrofo; erro (#N/D) vira vazio
    const valor = x => x instanceof Date ? (isNaN(x) ? '' : Utilities.parseDate(Utilities.formatDate(x, tzDe, 'yyyy-MM-dd HH:mm'), tz, 'yyyy-MM-dd HH:mm'))
      : erroCel(x) ? '' : typeof x === 'string' && (/^\s*[=+\-@.,\d$]/.test(x) || /^\s*[a-zç]{3,9}[\s\/.-]*\d/i.test(x)) ? "'" + x : x;
    nova = o.sh.copyTo(ss);
    // grava os valores por coluna, em blocos de linhas seguidas (não toca nas outras células)
    const gravar = cel => Object.keys(cel).forEach(j => {
      const ls = cel[j];
      for (let k = 0; k < ls.length;) {
        let n = 1; while (k + n < ls.length && ls[k + n] === ls[k] + n) n++;
        nova.getRange(ls[k] + 1, Number(j) + 1, n, 1).setValues(ls.slice(k, k + n).map(i => [valor(V[i][j])]));
        k += n;
      }
    });
    const fora = {}, dentro = [];
    F.forEach((l, i) => l.forEach((f, j) => { if (!f) return; if (formulaDeFora_(f, nome)) { (fora[j] = fora[j] || []).push(i); viraram++; } else dentro.push([i, j]); }));
    gravar(fora);
    // se já havia uma cópia desta aba, ela muda de nome (não se perde o que foi testado nela)
    const semCopia = x => normAba_(x).replace(/^(?:COPIA DE|COPY OF) /, ''), hora = f => Utilities.formatDate(agora, 'America/Sao_Paulo', f);
    ss.getSheets().filter(s => s.getSheetId() !== nova.getSheetId() && semCopia(s.getName()) === semCopia(nome)).forEach((s, k) => {
      antiga = nome + ' antiga ' + hora('dd-MM HH') + 'h' + hora('mm') + (k ? ' (' + (k + 1) + ')' : '');
      if (ss.getSheetByName(antiga)) antiga += 'm' + hora('ss');
      s.setName(antiga);
    });
    nova.setName(nome);
    // conferência: fórmula da própria aba que aqui deu erro e lá não dava também fica com o valor
    SpreadsheetApp.flush();
    const V2 = nova.getRange(1, 1, V.length, V[0].length).getValues(), quebrou = {};
    dentro.forEach(([i, j]) => { if (erroCel(V2[i][j]) && !erroCel(V[i][j])) { (quebrou[j] = quebrou[j] || []).push(i); viraram++; } else mantidas++; });
    gravar(quebrou);
    nova.showSheet(); nova.setTabColor('#7c3aed');
    nova.getRange(a0.h + 1, a0.C.cli + 1).setNote('Cópia feita pelo portal em ' + hora('dd/MM/yyyy HH:mm') + (usuario && usuario.nome ? ' por ' + usuario.nome : '')
      + ', a partir da aba ' + nome + ' da planilha de controle. As faturas preenchem SALDO, RATEIO e VENCIMENTO RGE aqui; a planilha de controle não é alterada.');
  } catch (e) {
    if (nova) { try { ss.deleteSheet(nova); } catch (x) {} }   // não deixa uma cópia pela metade
    return { ok: false, erro: 'não consegui copiar a aba: ' + e.message };
  } finally { lock.releaseLock(); }
  const out = { ok: true, nome: nome, formulas: mantidas, valores: viraram, antiga: antiga };
  // as faturas que o portal já leu entram na cópia nova
  if (fatDestino_() === 'portal') { try { out.preenchido = abaMesPreencher_(usuario, nome); } catch (e) { out.preenchidoErro = e.message; } }
  console.log('Aba do mês copiada por ' + (usuario && (usuario.nome || usuario.email) || 'menu') + ': ' + JSON.stringify(out).slice(0, 300));
  return out;
}
/** Preenche a aba do mês (a cópia desta planilha ou a da principal, a que estiver valendo; o: ver ctlPreencherFaturas_) com as faturas que o portal já tinha lido (UC + REF*). Escaneada que ninguém conferiu fica de fora. */
function abaMesPreencher_(usuario, nome, o) {
  const dest = o && o.destino || fatDestino_();
  const ss = SpreadsheetApp.getActive(), agora = new Date(), dig = x => String(x == null ? '' : x).replace(/\.0+$/, '').replace(/\D/g, '');
  const a = abaMesAlvo_(dest).L.filter(o => dest === 'controle' || !nome || o.sh.getName() === nome).map(o => abaMesLer_(o, agora)).filter(Boolean).sort((x, y) => y.comp - x.comp)[0];
  if (!a) return { ok: false, erro: 'a planilha do portal ainda não tem a aba do mês' };
  const quer = {}, linhas = []; let semRef = 0;
  for (let i = a.h + 1; i < a.v.length; i++) {
    const row = a.v[i]; if (abaMesFim_(row[a.C.cli])) break;
    const ref = abaMesRef_(a, row); if (!String(row[a.C.cli]).trim()) continue;
    if (!ref) { semRef++; continue; }
    const ks = [a.C.uc, a.C.nova].map(j => j >= 0 ? dig(row[j]) : '').filter(u => u.length >= 7).map(u => u + '|' + ref);
    ks.forEach(k => { quer[k] = true; }); linhas.push({ n: String(row[a.C.cli]).trim().slice(0, 80), ks: ks });
  }
  const tz = ss.getSpreadsheetTimeZone(), ja = [FAT_PLAN_.ok, FAT_PLAN_.igual, FAT_PLAN_.dif];
  const itens = lerAbaCob_(ss.getSheetByName('Faturas Lidas')).filter(o => !/^Usina/i.test(String(o['Tipo da UC'] || '')) && quer[dig(o['UC']) + '|' + dig(o['Mês Ref (AAAAMM)'])]).map(o => ({
    uc: String(o['UC']), mes: Number(dig(o['Mês Ref (AAAAMM)'])),
    venc: o['Vencimento'] instanceof Date ? Utilities.formatDate(o['Vencimento'], tz, 'dd/MM/yyyy') : String(o['Vencimento'] || '').replace(/^'/, ''),
    saldo: o['Saldo kWh'], part: o['Participação na Geração %'], quem: String(o['Lido por'] || ''),
    ocr: /^\[escaneado\]/.test(String(o['Arquivo'] || '')) && ja.indexOf(String(o['Planilha de controle'] || '')) < 0 }));
  const tem = {}; itens.forEach(x => { tem[dig(x.uc) + '|' + x.mes] = true; });
  return Object.assign({ ok: true, aba: a.nome, faturas: itens.length, semRef: semRef, semFatura: linhas.filter(l => !l.ks.some(k => tem[k])).map(l => l.n) }, ctlPreencherFaturas_(itens, usuario, Object.assign({}, o, { destino: dest })));
}
/** Quantas linhas da aba do mês (a que as faturas estão preenchendo) já têm os dados da fatura, por mês de referência, e quais faltam. */
function abaMesSituacao_(nome) {
  const alvo = abaMesAlvo_(fatDestino_()), ss = alvo.ss, agora = new Date(), t = x => String(x == null ? '' : x).trim();
  const L = alvo.L.map(o => abaMesLer_(o, agora)).filter(Boolean).sort((x, y) => y.comp - x.comp);
  const out = { ok: true, destino: fatDestino_(), principal: ABA_PRINCIPAL_, abas: L.map(a => a.nome), aba: null }, a = L.filter(x => x.nome === nome)[0] || L[0];
  if (!a) return out;
  const r = { nome: a.nome, url: ss.getUrl() + '#gid=' + a.sh.getSheetId(), linhas: 0, completas: 0, refs: [], faltam: [] }, refs = {};
  const NOME = { venc: 'VENCIMENTO RGE', saldo: 'SALDO', rat: 'RATEIO' };
  for (let i = a.h + 1; i < a.v.length; i++) {
    const row = a.v[i], cli = t(row[a.C.cli]); if (abaMesFim_(cli)) break; if (!cli) continue;
    const mes = abaMesRef_(a, row), g = refs[mes] = refs[mes] || { ref: mes ? t(row[a.C.ref]) : '', mes: mes, linhas: 0, completas: 0 };
    const falta = ['venc', 'saldo', 'rat'].filter(k => a.C[k] >= 0 && (row[a.C[k]] === '' || row[a.C[k]] == null)).map(k => NOME[k]);
    r.linhas++; g.linhas++;
    if (!falta.length) { r.completas++; g.completas++; }
    else r.faltam.push({ l: i + 1, n: cli.slice(0, 80), uc: t(a.C.nova >= 0 && row[a.C.nova] !== '' ? row[a.C.nova] : a.C.uc >= 0 ? row[a.C.uc] : ''), ref: g.ref, mes: mes, falta: falta });
  }
  r.refs = Object.keys(refs).map(k => refs[k]).sort((x, y) => (x.mes ? 0 : 1) - (y.mes ? 0 : 1) || x.mes - y.mes);
  out.aba = r;
  return out;
}
/** Limpa da aba ABA_PRINCIPAL_ o que o portal preencheu e ninguém mexeu depois (mesmo valor e com a nota do portal), e volta a preencher só a cópia. */
function abaMesDesfazer_(usuario) {
  const props = PropertiesService.getScriptProperties(); props.setProperty('FAT_DESTINO', 'portal');   // primeiro: fatura que chegar agora já não entra lá
  const out = { ok: true, limpas: 0, mantidas: 0, sumiram: 0 }, sh = SpreadsheetApp.getActive().getSheetByName(ABA_PREENCHIDAS), dig = x => String(x == null ? '' : x).replace(/\.0+$/, '').replace(/\D/g, '');
  const reg = lerAbaCob_(sh).filter(o => !String(o['Desfeito em']).trim() && String(o['UC']).trim()); if (!reg.length) return out;
  const lock = LockService.getScriptLock(), t0 = Date.now(), tocou = [];
  if (!lock.tryLock(20000)) return { ok: false, erro: 'outra gravação em andamento; tente de novo' };
  try {
    const alvo = abaMesAlvo_('controle'), a = abaMesLer_(alvo.L[0], new Date()), tz = alvo.ss.getSpreadsheetTimeZone(); if (!a) throw new Error('não achei as colunas da aba ' + ABA_PRINCIPAL_);
    const txt = (x, z) => x instanceof Date ? Utilities.formatDate(x, z, 'dd/MM/yyyy') : String(x == null ? '' : x).replace(/^'/, '').trim(), quando = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm');
    let fim = a.h + 1; while (fim < a.v.length && !abaMesFim_(a.v[fim][a.C.cli])) fim++;
    const minha = (row, o) => [a.C.uc, a.C.nova].some(j => j >= 0 && dig(row[j]) === dig(o['UC'])) && abaMesRef_(a, row) === Number(dig(o['Mês Ref (AAAAMM)']));
    reg.forEach(o => {
      if (Date.now() - t0 > PASTA_LIMITE_MS_) { out.resta = (out.resta || 0) + 1; return; }
      const ls = []; for (let i = a.h + 1; i < fim; i++) if (minha(a.v[i], o)) ls.push(i);
      if (!ls.length) out.sumiram++;
      ls.slice(0, 1).forEach(i => {
        const row = a.sh.getRange(i + 1, 1, 1, a.v[i].length).getValues()[0]; if (!minha(row, o)) { out.sumiram++; return; }   // mudou de lugar agora
        [['VENCIMENTO RGE', 'venc'], ['SALDO', 'saldo'], ['RATEIO', 'rat']].forEach(([n, k]) => {
          const j = a.C[k]; if (j < 0 || o[n] === '' || o[n] == null || row[j] === '') return;
          const cel = a.sh.getRange(i + 1, j + 1);
          if (txt(row[j], tz) !== txt(o[n], SpreadsheetApp.getActive().getSpreadsheetTimeZone()) || cel.getFormula() || String(cel.getNote()).indexOf(FAT_NOTA_) !== 0) { out.mantidas++; return; }
          cel.clearContent(); cel.setNote(''); out.limpas++;
        });
      });
      sh.getRange(o._linha, COLS_PREENCHIDAS.indexOf('Desfeito em') + 1).setValue("'" + quando + ' · ' + (usuario.nome || usuario.email || ''));
      tocou.push({ uc: dig(o['UC']), mes: Number(dig(o['Mês Ref (AAAAMM)'])), st: '', det: '' });
    });
  } finally { lock.releaseLock(); }
  fatPlanGravar_(tocou);   // o Histórico de faturas não diz mais que está na planilha principal
  if (abasDosMeses_(SpreadsheetApp.getActive(), true).length) abaMesPreencher_(usuario, '', { destino: 'portal' });   // e a cópia recebe as que chegaram enquanto isso
  console.log('Preenchimento da planilha principal desfeito por ' + (usuario.email || '?') + ': ' + JSON.stringify(out));
  return out;
}
/** Rota do site (aba_mes). d = { op: situacao | opcoes | copiar | preencher | previa | usar | voltar | desfazer, nome } */
function abaMes(d, usuario) {
  try { return abaMesRota_(d, usuario); } catch (e) { return { ok: false, erro: e.message, destino: fatDestino_(), principal: ABA_PRINCIPAL_, podeCopiar: tqGestor_(usuario) }; }
}
function abaMesRota_(d, usuario) {
  const op = String(d && d.op || 'situacao');
  if (op === 'situacao') return Object.assign(abaMesSituacao_(String(d && d.nome || '')), { podeCopiar: tqGestor_(usuario) });
  if (op === 'preencher') return abaMesPreencher_(usuario, String(d.nome || ''));
  if (['previa', 'usar', 'voltar', 'desfazer'].indexOf(op) >= 0) {   // a planilha principal
    if (!tqGestor_(usuario)) return { ok: false, erro: 'só TI e Admin mudam onde as faturas preenchem', perfil: true };
    if (op === 'previa') return abaMesPreencher_(usuario, '', { destino: 'controle', simula: true });
    if (op === 'desfazer') return abaMesDesfazer_(usuario);
    const props = PropertiesService.getScriptProperties();
    if (op === 'voltar') { props.setProperty('FAT_DESTINO', 'portal'); return { ok: true }; }
    abaMesAlvo_('controle');   // se a aba não existir, para aqui
    props.setProperty('FAT_DESTINO', 'controle:' + ABA_PRINCIPAL_);
    console.log('As faturas passam a preencher ' + ABA_PRINCIPAL_ + ' da planilha principal, por ' + (usuario.email || '?'));
    return abaMesPreencher_(usuario, '');
  }
  if (op !== 'opcoes' && op !== 'copiar') return { ok: false, erro: 'operação inválida' };
  if (!tqGestor_(usuario)) return { ok: false, erro: 'só TI e Admin copiam a aba do mês', perfil: true };
  return op === 'opcoes' ? abaMesOpcoes_() : abaMesCopiar_(d.nome, usuario);
}
/** Menu: copia a aba de mês mais nova da planilha de controle para cá (pergunta antes). */
function abaMesCopiarMenu() {
  const ui = SpreadsheetApp.getUi(), l = abaMesOpcoes_();
  if (!l.ok || !l.abas.length) { ui.alert(l.erro || 'Não achei nenhuma aba de mês na planilha de controle.'); return; }
  if (ui.alert('Copiar a aba ' + l.abas[0], 'Copiar a aba ' + l.abas[0] + ' da planilha de controle para esta planilha?\n\nA planilha de controle não é alterada. As faturas passam a preencher SALDO, RATEIO e VENCIMENTO RGE na cópia.', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  const r = abaMesCopiar_(l.abas[0], { nome: '' }), p = r.preenchido || {};
  ui.alert(r.ok ? 'Aba ' + r.nome + ' copiada.' + (r.antiga ? ' A cópia anterior ficou guardada como "' + r.antiga + '".' : '') + '\n\n' + (p.faturas ? 'Faturas que o portal já tinha para ela: ' + p.faturas + ' (' + (p.preenchidas || 0) + ' preenchidas, ' + (p.diferentes || 0) + ' com valor diferente).' : 'O portal ainda não tinha lido nenhuma fatura das linhas dela.') : r.erro);
}
/** Menu: onde as faturas preenchem SALDO, RATEIO e VENCIMENTO RGE (nesta planilha ou na planilha de controle). */
function fatDestinoMenu() {
  const ui = SpreadsheetApp.getUi();
  if (fatDestino_() === 'portal') { ui.alert('Hoje as faturas preenchem a cópia da aba do mês DESTA planilha.\n\nPara preencher a aba ' + ABA_PRINCIPAL_ + ' da planilha principal, abra o portal: Análise → Leitor → Aba do mês. Lá aparece a prévia antes.'); return; }
  if (ui.alert('Onde as faturas preenchem', 'Hoje: na aba ' + ABA_PRINCIPAL_ + ' da planilha principal.\n\nVoltar a preencher só na cópia desta planilha?', ui.ButtonSet.YES_NO) !== ui.Button.YES) return;
  PropertiesService.getScriptProperties().setProperty('FAT_DESTINO', 'portal');
  ui.alert('Pronto. As próximas faturas preenchem na cópia desta planilha.');
}

/* ===================== Quadro da equipe (versão 89) =====================
   Ninguém cria tarefa à mão: o portal gera cada uma a partir do que está pendente nas abas daqui (pedidos de termo,
   assinaturas, cobranças, Asaas, faturas, rateio) e ela fecha sozinha quando o trabalho é feito no portal.
   Cada categoria tem um código (T1, A2…), quem faz, o prazo em dias úteis e a tela do portal onde se resolve.
   A aba Tarefas guarda o histórico (aberta em, fechada em, por quem) e o que a equipe mexe no quadro (dono, coluna, dia).
   Categoria nova: acrescente em TAREFA_CATS_ e escreva a regra em tarefasGerar_().
   Tarefas criadas à mão no quadro têm "Criada por" preenchido: o portal não fecha nem reabre essas, quem é dono marca como feita.
   Tarefa do portal excluída pelo gestor fica com "Excluída em" e some do quadro até a pendência acabar (se voltar depois, reaparece). */
const ABA_TAREFAS = 'Tarefas';
const COLS_TAREFAS = ['ID', 'Categoria', 'Título', 'Detalhe', 'Responsável', 'Coluna', 'Planejada para', 'Prazo', 'Aberta em', 'Assumida em',
  'Fechada em', 'Fechada por', 'Movida em', 'Movida por', 'Dono automático', 'Criada por', 'Nota', 'Excluída em', 'Excluída por'];
const TAREFA_CATS_ = [
  { id: 'T1', linha: 'T', nome: 'Fazer o termo', papel: 'termo', prazo: 1, tela: 'ger/pedidos', faz: 'Abrir o pedido em Pedidos de termo, fazer o Termo de Adesão e devolver o PDF ao vendedor.' },
  { id: 'T2', linha: 'T', nome: 'Corrigir o pedido', papel: 'vendas', prazo: 1, tela: 'ger/pedidos', faz: 'Quem faz o termo pediu alteração: corrigir no mesmo pedido e reenviar.' },
  { id: 'T3', linha: 'T', nome: 'Devolver o termo em PDF', papel: 'termo', prazo: 1, tela: 'ger/pedidos', faz: 'O termo foi feito: conferir e devolver o PDF ao pedido para ir à assinatura.' },
  { id: 'A1', linha: 'A', nome: 'Enviar a selfie do cliente', papel: 'vendas', prazo: 2, tela: 'ger/pedidos', faz: 'O vendedor só baixa o PDF do termo depois de enviar a selfie do cliente no pedido. No termo assinado manualmente, a selfie pode vir depois da assinatura, mas continua pendente até ser enviada.' },
  { id: 'A2', linha: 'A', nome: 'Enviar para assinar', papel: 'vendas', prazo: 1, tela: 'ger/pedidos', faz: 'O termo está pronto: o vendedor manda ao cliente o link para assinar o termo e a proposta.' },
  { id: 'A3', linha: 'A', nome: 'Acompanhar a assinatura', papel: 'vendas', prazo: 3, tela: 'ger/pedidos', espera: true, faz: 'O link de assinatura foi para o cliente. Se não assinar no prazo, cobrar pelo WhatsApp.' },
  { id: 'C1', linha: 'C', nome: 'Emitir e enviar a cobrança', papel: 'financeiro', prazo: 2, tela: 'cli/cobrancas', faz: 'A fatura da RGE chegou (ou o portal já calculou): emitir no Asaas e mandar ao cliente.' },
  { id: 'C2', linha: 'C', nome: 'Enviar a cobrança emitida', papel: 'financeiro', prazo: 1, tela: 'cli/cobrancas', faz: 'A cobrança foi emitida, mas ainda não foi marcada como enviada ao cliente.' },
  { id: 'C3', linha: 'C', nome: 'Cobrar cliente em atraso', papel: 'financeiro', prazo: 3, tela: 'cli/cobrancas', faz: 'Cobrança vencida: falar com o cliente e acompanhar até o pagamento.' },
  { id: 'C4', linha: 'C', nome: 'Conferir pagamento do Asaas', papel: 'financeiro', prazo: 2, tela: 'cli/cobrancas', faz: 'O portal não conseguiu ligar este pagamento a uma cobrança sozinho.' },
  { id: 'F1', linha: 'F', nome: 'Ler a fatura da RGE', papel: 'leitor', prazo: 2, tela: 'ana/leitor', faz: 'A conta chegou no e-mail e ainda não passou pelo Leitor de faturas.' },
  { id: 'F2', linha: 'F', nome: 'Resolver fatura não lida', papel: 'leitor', prazo: 3, tela: 'ana/leitor', faz: 'O Leitor não conseguiu ler este PDF: tentar de novo ou tirar da lista.' },
  { id: 'R1', linha: 'R', nome: 'Enviar o Anexo G', papel: 'rateio', prazo: 3, tela: 'ana/rateio', faz: 'Rateio salvo e ainda não marcado como enviado à RGE.' },
  { id: 'R2', linha: 'R', nome: 'Refazer o rateio', papel: 'rateio', prazo: 3, tela: 'ana/rateio', faz: 'Alguém entrou ou saiu da usina depois do último rateio (cancelou, trocou de usina, cliente novo): calcular de novo, salvar e enviar o Anexo G.' },
  { id: 'X1', linha: 'X', nome: 'Tarefa avulsa', papel: '', prazo: 2, tela: '', soManual: true, faz: 'Tarefa criada à mão no quadro: quem é dono marca como feita.' }
];
const TAREFA_LINHAS_ = { T: 'Termo', A: 'Assinatura', C: 'Cobrança', F: 'Faturas', R: 'Rateio', X: 'Avulsas' };
const TAREFA_PAPEIS_ = { termo: ['ter', 'Termo'], vendas: ['ger', 'Vendas'], financeiro: ['cob', 'Financeiro'], leitor: ['lei', 'Leitor de faturas'], rateio: ['rat', 'Rateio'] };
const TAREFA_COLS_MOVER_ = ['fazer', 'fazendo', 'esperando'];   // "feito" só o portal coloca
const TQ_TZ_ = 'America/Sao_Paulo';
const tqGestor_ = u => !!u && (u.perfil === 'ti' || u.perfil === 'admin');
const tqCat_ = id => TAREFA_CATS_.filter(c => c.id === id)[0] || null;
/** Papéis (fila de tarefas) que a pessoa pode pegar, pelo perfil dela. */
function tqPapeisDe_(perfil) {
  const p = PERFIS_[perfil]; if (!p) return [];
  return Object.keys(TAREFA_PAPEIS_).filter(k => k !== 'vendas' ? p.areas.indexOf(TAREFA_PAPEIS_[k][0]) >= 0 : perfil === 'vendedor' || perfil === 'admin');
}
/** Data de várias formas (Date, "dd/MM/aaaa HH:mm", "aaaa-MM-dd") → Date, ou null. */
function tqData_(v) {
  if (v instanceof Date) return isNaN(v) ? null : v;
  const s = String(v == null ? '' : v).trim(); let m;
  if ((m = s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\D+(\d{1,2}):(\d{2}))?/))) return new Date(+m[3], +m[2] - 1, +m[1], m[4] ? +m[4] : 12, m[5] ? +m[5] : 0);
  if ((m = s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/))) return new Date(+m[1], +m[2] - 1, +m[3], m[4] ? +m[4] : 12, m[5] ? +m[5] : 0);
  return null;
}
const tqIso_ = d => d ? Utilities.formatDate(d, TQ_TZ_, 'yyyy-MM-dd') : '';
const tqIsoHora_ = d => d ? Utilities.formatDate(d, TQ_TZ_, "yyyy-MM-dd'T'HH:mm") : '';
/** Soma dias úteis (sem sábado e domingo). */
function tqDiasUteis_(d, n) {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12);
  let k = 0; while (k < n) { r.setDate(r.getDate() + 1); if (r.getDay() !== 0 && r.getDay() !== 6) k++; }
  return r;
}
/** Segunda-feira da semana (aaaa-MM-dd). */
function tqSemana_(d) { const r = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12); r.setDate(r.getDate() - ((r.getDay() + 6) % 7)); return tqIso_(r); }

/** Gera as tarefas abertas agora. Devolve { L: [tarefas], ok: {categoria: true se a fonte foi lida}, dica: {id: quem resolveu} }. */
function tarefasGerar_() {
  const L = [], ok = {}, dica = {}, t = x => String(x == null ? '' : x).trim();
  const add = (cat, ref, tit, det, o) => L.push(Object.assign({ id: cat + ':' + ref, cat: cat, tit: t(tit).slice(0, 120) || '(sem nome)', det: t(det).slice(0, 220), resp: '', desde: null, col: '' }, o || {}));
  const marca = cats => cats.forEach(c => { ok[c] = true; });
  // 1) pedidos de termo e envios para assinar
  try {
    const peds = pedLer_(), envDe = {};
    zapLer_().forEach(e => { if (!e.teste) envDe[e.pedido] = e; });   // a aba é cronológica: fica o último envio de cada pedido
    const antigos = {}; assinAntigos_().forEach(e => { antigos[e.pedido] = e; });
    peds.forEach(p => {
      const det = 'proposta nº ' + p.numero + (p.multi ? ' · ' + p.ucs.length + ' UCs' : p.uc ? ' · UC ' + p.uc : ''), e = envDe[p.id], ativo = e && zapAberto_(e), an = e ? null : antigos[p.id];
      dica['T1:' + p.id] = p.por; dica['T2:' + p.id] = p.vend; dica['T3:' + p.id] = p.por; dica['A1:' + p.id] = p.vend; dica['A2:' + p.id] = e ? e.por : p.vend; dica['A3:' + p.id] = p.vend;
      if (p.sit === 'Aberto' || p.sit === 'Em andamento') add('T1', p.id, p.cliente, det + ' · pedido por ' + p.vend, { resp: p.sit === 'Em andamento' ? p.por : '', desde: tqData_(p.em), col: p.sit === 'Em andamento' ? 'fazendo' : '' });
      else if (p.sit === 'Alteração pedida') add('T2', p.id, p.cliente, det + (p.resp ? ' · alterar: ' + p.resp : ''), { resp: p.vend, desde: tqData_(p.atual) });
      else if (p.sit === 'Termo feito') add('T3', p.id, p.cliente, det, { resp: p.por, desde: tqData_(p.atual) });
      else if (p.sit === 'Aguardando assinatura') {
        if (p.multi) add('A3', p.id, p.cliente, det + ' · várias UCs: assinatura à mão ou pelo gov.br', { resp: p.vend, desde: tqData_(p.atual), col: 'esperando' });
        else if (ativo) add('A3', p.id, p.cliente, det + (e.dados.voltou ? ' · ⚠️ o e-mail do cliente voltou' : e.quem ? ' · ' + e.quem : ''), { resp: p.vend, desde: tqData_(e.em), col: 'esperando' });
        else if (an) add('A3', p.id, p.cliente, det + ' · enviado pela Asten em ' + an.em + ': se o cliente assinou lá, baixe o PDF e devolva em Assinado manualmente', { resp: p.vend, desde: tqData_(an.em), col: 'esperando' });
        else add('A2', p.id, p.cliente, det + (e ? ' · último envio: ' + e.sit.toLowerCase() : ''), { resp: p.vend, desde: tqData_(p.atual) });
        if (!p.temSelfie) add('A1', p.id, p.cliente, det, { resp: p.vend, desde: tqData_(p.atual) });
      } else if (p.sit === 'Assinado' && !p.temSelfie) add('A1', p.id, p.cliente, det + ' · assinado manualmente, falta a selfie', { resp: p.vend, desde: tqData_(p.atual) });
    });
    marca(['T1', 'T2', 'T3', 'A1', 'A2', 'A3']);
  } catch (e) { console.error('Tarefas (pedidos): ' + e.message); }
  // 2) cobranças: as mesmas abas da tela Cobranças (copiadas da planilha de controle) + o que o portal marcou
  try { tarefasCobranca_(add, dica); marca(['C1', 'C2', 'C3', 'F1']); } catch (e) { console.error('Tarefas (cobranças): ' + e.message); }
  // 3) pagamentos do Asaas que o portal não ligou sozinho
  try {
    lerAbaCob_(SpreadsheetApp.getActive().getSheetByName(ABA_ASAAS)).forEach(o => {
      const id = t(o['ID Asaas']); if (!id) return;
      dica['C4:' + id] = t(o['Resolvido por']);
      if (t(o['Resultado']) !== 'Conferir') return;
      const v = typeof o['Valor pago (R$)'] === 'number' ? o['Valor pago (R$)'] : o['Valor (R$)'];
      add('C4', id, t(o['Cliente (Asaas)']) || t(o['Cliente (portal)']), [typeof v === 'number' ? 'R$ ' + v.toFixed(2).replace('.', ',') : '', tqData_(o['Pago em']) ? 'pago em ' + Utilities.formatDate(tqData_(o['Pago em']), TQ_TZ_, 'dd/MM') : '', t(o['Motivo'])].filter(Boolean).join(' · '),
        { desde: tqData_(o['Lido em']) || tqData_(o['Pago em']) });
    });
    marca(['C4']);
  } catch (e) { console.error('Tarefas (Asaas): ' + e.message); }
  // 4) faturas que o Leitor não leu
  try {
    lerAbaCob_(SpreadsheetApp.getActive().getSheetByName(ABA_FAT_NL)).forEach(o => {
      const ch = t(o['Chave']); if (!ch || t(o['Resolvida em'])) return;
      add('F2', ch.slice(0, 100), t(o['Arquivo']) || ch, [t(o['Motivo']), (Number(o['Tentativas']) || 1) + ' tentativa(s)'].filter(Boolean).join(' · '), { desde: tqData_(o['Primeira vez']) });
    });
    marca(['F2']);
  } catch (e) { console.error('Tarefas (faturas não lidas): ' + e.message); }
  // 5) rateios salvos e ainda não enviados à RGE (o último de cada usina e mês, dos últimos 60 dias)
  try {
    const porId = {}, limite = new Date(Date.now() - 60 * 864e5);
    ratLer_('gerados').forEach(r => {
      const id = t(r.id); if (!id) return;
      // os rateios importados da planilha de controle já foram enviados à RGE: não viram tarefa
      if (/^RAT-IMPORT-/.test(id) || /planilha de controle/i.test(t(r.geradoPor))) return;
      const o = porId[id] || (porId[id] = { id: id, em: tqData_(r.geradoEm), por: t(r.geradoPor), nome: t(r.nomeUg) || t(r.ug), ug: t(r.ug), mes: String(r.mes), sit: '', n: 0 });
      o.n++; if (/^(ENVIADO|NA RGE)/i.test(t(r.situacao))) o.sit = t(r.situacao);
      const m = t(r.situacao).match(/^ENVIADO.*\(([^)]+)\)\s*$/i); if (m) dica['R1:' + id] = m[1];
    });
    const ult = {}, enviado = {};
    Object.keys(porId).forEach(id => { const o = porId[id], k = o.ug + '|' + o.mes;
      if (o.sit) enviado[k] = true;
      if (!ult[k] || (o.em && (!ult[k].em || o.em >= ult[k].em))) ult[k] = o; });
    Object.keys(ult).forEach(k => {
      const g = ult[k]; if (enviado[k] || !g.em || g.em < limite) return;
      add('R1', g.id, g.nome, 'rateio de ' + (g.mes.length === 6 ? g.mes.slice(4) + '/' + g.mes.slice(0, 4) : g.mes) + ' · ' + g.n + ' UC(s)', { resp: g.por, desde: g.em });
    });
    marca(['R1']);
  } catch (e) { console.error('Tarefas (rateio): ' + e.message); }
  // 6) usinas em que alguém entrou ou saiu depois do último rateio
  try {
    ratMudou_().forEach(u => {
      dica['R2:' + u.k] = u.por;
      if (!u.entrou.length && !u.saiu.length) return;
      const q = (l, um, varios) => l.length ? (l.length === 1 ? um : varios + ' ' + l.length) + ': ' + l.slice(0, 3).join(', ') + (l.length > 3 ? '…' : '') : '';
      add('R2', u.k, u.nome, [q(u.entrou, 'entrou', 'entraram'), q(u.saiu, 'saiu', 'saíram')].filter(Boolean).join(' · '), {});
    });
    marca(['R2']);
  } catch (e) { console.error('Tarefas (refazer rateio): ' + e.message); }
  return { L: L, ok: ok, dica: dica };
}

/** Cobranças: a mesma regra das telas Cobranças e "O que fazer hoje" (situação de cada mês, cobrança do portal, conta que chegou). */
function tarefasCobranca_(add, dica) {
  const d = cobDados_(true); if (!d || !d.ok) throw new Error('as abas de cobranças ainda não foram preenchidas');
  const hoje = d.hoje, cli = {}, dig = v => String(v == null ? '' : v).replace(/\.0+$/, '').replace(/\D/g, '');
  d.clientes.forEach(c => { if (!/CANCEL/i.test(c.stCli || '')) cli[c.k] = c; });
  const pcs = {}; (d.portal || []).forEach(p => { p.valor = p.aj != null ? p.aj : p.calc; pcs[p.k + '|' + p.c] = p; });
  const linhas = d.cobrancas.filter(x => cli[x.k] && !x.dn).map(x => Object.assign({}, x));   // x.dn: do cliente antigo da UC, que cancelou
  linhas.forEach(x => { const p = pcs[x.k + '|' + x.c]; if (!p) return; p.usada = true; x.pc = p; if (!(x.v > 0) && p.valor != null) x.v = p.valor; if (!x.cob && p.venc) x.cob = p.venc; if (!x.ref) x.ref = p.ref; });
  const ultAba = d.meses.length ? d.meses[d.meses.length - 1].comp : '';
  Object.keys(pcs).forEach(ch => { const p = pcs[ch]; if (p.usada || p.dn || !cli[p.k] || (ultAba && p.c < ultAba)) return;
    linhas.push({ k: p.k, c: p.c, l: 0, v: p.valor, s: p.planoDe === 'GDASH' ? 'aguardando' : 'nao_emitiu', ref: p.ref, cob: p.venc, and: p.and || null, pc: p }); });
  linhas.forEach(x => { const a = x.and || {}; if (a.valor != null) x.v = a.valor; if (a.venc) x.cob = a.venc; });
  // faturas lidas no Leitor, por cliente (UC nova ou antiga)
  const fatsDe = {}, porDig = {};
  Object.keys(cli).forEach(k => { const c = cli[k]; [c.k, c.uc, c.ucA].map(dig).filter(u => u.length >= 7).forEach(u => { porDig[u] = k; }); });
  (d.faturas || []).forEach(f => { if (f.tipo === 'usina' || f.dn) return; const k = porDig[f.uc]; if (k) (fatsDe[k] = fatsDe[k] || []).push(f); });
  const grupos = {}; linhas.forEach(x => { (grupos[x.k] = grupos[x.k] || []).push(x); });
  const recente = mesesAntes_(hoje, 3).slice(0, 7), atrasos = {};
  const brl = v => 'R$ ' + Number(v).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const mesTxt = c => { const M = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez']; return M[Number(c.slice(5, 7)) - 1] + '/' + c.slice(2, 4); };
  Object.keys(grupos).forEach(k => {
    const c = cli[k], lista = grupos[k].sort((a, b) => a.c < b.c ? -1 : a.c > b.c ? 1 : (a.l || 0) - (b.l || 0));
    const es = cobSituacoes_(lista, c.anexo || '', hoje), fats = (fatsDe[k] || []).sort((a, b) => a.ref < b.ref ? -1 : 1), fl = fats[fats.length - 1];
    lista.forEach((x, i) => { x.e = es[i]; });
    lista.forEach(x => {
      const a = x.and || {}; dica['C1:' + k + '|' + x.c] = a.enviadaPor || a.emitidaPor; dica['C2:' + k + '|' + x.c] = a.enviadaPor;
      if (x.c < recente) return;
      if (['nao_emitiu', 'sem_fatura', 'sem_status', 'outro'].indexOf(x.e) >= 0) {
        let chegou = !!(x.pc && x.pc.valor != null);
        if (!chegou) {
          const ant = lista.filter(o => o.c < x.c && o.v > 0 && o.e !== 'nao_emitiu' && o.e !== 'sem_fatura');
          const ultRef = ant.map(o => o.ref).filter(Boolean).sort().pop() || '';
          if (fl && ((ultRef && fl.ref > ultRef) || !ant.length)) chegou = true;
          else if (c.rge && c.rge.ref && ((ultRef && c.rge.ref > ultRef) || (!ultRef && !ant.length))) chegou = true;
        }
        if (chegou) add('C1', k + '|' + x.c, c.n, 'cobrança de ' + mesTxt(x.c) + (x.v > 0 ? ' · ' + brl(x.v) : '') + (x.pc ? ' · calculada pelo portal' : ''), { desde: tqData_(x.pc && x.pc.em) });
      } else if (x.e === 'enviar') add('C2', k + '|' + x.c, c.n, 'cobrança de ' + mesTxt(x.c) + (x.v > 0 ? ' · ' + brl(x.v) : '') + (a.emitidaPor ? ' · emitida por ' + a.emitidaPor : ''), { desde: tqData_(a.emitida) });
    });
    // cliente em atraso: uma tarefa por cliente, com as cobranças vencidas somadas
    const venc = lista.filter(x => x.e === 'vencida' || x.e === 'atrasado');
    if (venc.length) {
      const tot = venc.reduce((s, x) => s + (x.v > 0 ? x.v : 0), 0), mais = venc.map(x => x.cob).filter(Boolean).sort()[0] || '';
      atrasos[k] = true;
      add('C3', k, c.n, venc.length + (venc.length === 1 ? ' cobrança vencida' : ' cobranças vencidas') + (tot > 0 ? ' · ' + brl(tot) : '') + (mais ? ' · a mais antiga venceu ' + mais.slice(8, 10) + '/' + mais.slice(5, 7) : ''), { desde: tqData_(mais) });
    }
    // conta da RGE que chegou no e-mail e ainda não passou pelo Leitor (últimos 75 dias)
    const lim = Utilities.formatDate(new Date(Date.now() - 75 * 864e5), TQ_TZ_, 'yyyy-MM');
    if (c.rge && c.rge.ref && c.rge.ref >= lim && !fats.some(f => f.ref >= c.rge.ref))
      add('F1', k + '|' + c.rge.ref, c.n, 'conta ref. ' + c.rge.ref.slice(5, 7) + '/' + c.rge.ref.slice(0, 4) + (c.rge.venc ? ' · vence ' + c.rge.venc.slice(8, 10) + '/' + c.rge.venc.slice(5, 7) : '') + (c.rge.valor != null ? ' · ' + brl(c.rge.valor) : ''), {});
  });
}

/** Lê a aba Tarefas e acerta com o que está aberto agora: entra o que é novo, fecha o que foi resolvido, reabre o que voltou. */
function tarefasSincronizar_() {
  const g = tarefasGerar_(), agora = new Date();
  // dono automático só se for alguém da aba Usuários (ex.: "Planilha de controle" não é pessoa: a tarefa vai para a fila)
  let gente = null; try { gente = {}; pessoasUsuarios_().filter(p => p.ativo).forEach(p => { gente[normNome_(p.nome)] = true; }); if (!Object.keys(gente).length) gente = null; } catch (e) { gente = null; }
  g.L.forEach(x => { if (x.resp && gente && !gente[normNome_(x.resp)]) x.resp = ''; });
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, erro: 'ocupado' };
  try {
    const sh = abaCob_(ABA_TAREFAS, COLS_TAREFAS), cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim());
    const C = n => cab.indexOf(n), larg = cab.length, t = x => String(x == null ? '' : x).trim();
    const v = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, larg).getValues() : [];
    const porId = {}; v.forEach((r, i) => { const id = t(r[C('ID')]); if (id) porId[id] = i; });
    const vistos = {}, novas = [], mudou = {};
    const igual = (a, b) => (a instanceof Date || b instanceof Date) ? (a instanceof Date && b instanceof Date && a.getTime() === b.getTime()) : t(a).replace(/^'/, '') === t(b).replace(/^'/, '');
    const put = (i, n, x) => { const c = C(n); if (c < 0 || igual(v[i][c], x)) return; v[i][c] = x; mudou[i] = true; };
    g.L.forEach(x => {
      vistos[x.id] = true;
      const cat = tqCat_(x.cat), desde = x.desde || agora, prazo = tqIso_(tqDiasUteis_(desde, cat ? cat.prazo : 2));
      const i = porId[x.id];
      if (i == null) {
        const r = Array(larg).fill('');
        const set = (n, val) => { if (C(n) >= 0) r[C(n)] = val; };
        set('ID', x.id); set('Categoria', x.cat); set('Título', limpa(x.tit)); set('Detalhe', limpa(x.det)); set('Prazo', prazo); set('Aberta em', desde); set('Dono automático', x.resp || '');
        novas.push(r); porId[x.id] = -1; return;
      }
      if (i < 0) return;
      if (t(v[i][C('Fechada em')])) {   // voltou a ficar pendente: começa de novo (com o dono automático)
        ['Fechada em', 'Fechada por', 'Responsável', 'Coluna', 'Planejada para', 'Assumida em', 'Nota', 'Excluída em', 'Excluída por'].forEach(n => put(i, n, ''));
        put(i, 'Aberta em', desde); put(i, 'Prazo', prazo);
      }
      put(i, 'Título', limpa(x.tit)); put(i, 'Detalhe', limpa(x.det)); put(i, 'Dono automático', x.resp || '');
    });
    // aberta na aba e não veio mais: foi resolvida no portal (só fecha categorias cuja fonte foi lida agora)
    v.forEach((r, i) => {
      const id = t(r[C('ID')]), cat = t(r[C('Categoria')]);
      if (!id || vistos[id] || t(r[C('Fechada em')]) || !g.ok[cat] || (C('Criada por') >= 0 && t(r[C('Criada por')]))) return;
      // rateio importado da planilha de controle nunca foi pendência: sai do quadro sem contar como resolvido
      if (/^R1:RAT-IMPORT-/.test(id)) { put(i, 'Fechada em', agora); put(i, 'Excluída em', agora); put(i, 'Excluída por', 'portal (rateio importado)'); return; }
      put(i, 'Fechada em', agora); put(i, 'Fechada por', limpa(g.dica[id] || t(r[C('Responsável')]) || t(r[C('Dono automático')]) || ''));
    });
    Object.keys(mudou).forEach(i => { sh.getRange(Number(i) + 2, 1, 1, larg).setValues([v[i]]); });
    if (novas.length) sh.getRange(sh.getLastRow() + 1, 1, novas.length, larg).setValues(novas);
    CacheService.getScriptCache().put('TQ_SYNC', String(Date.now()), 3600);
    return { ok: true, abertas: g.L.length, novas: novas.length, alteradas: Object.keys(mudou).length, fontes: g.ok };
  } finally { lock.releaseLock(); }
}

/** Para o acionador de hora em hora (e para testar no editor). */
function tarefasSincronizar() { const r = tarefasSincronizar_(); Logger.log(JSON.stringify(r)); return r; }

/** Linhas da aba Tarefas como objetos para a tela. */
function tqLinhas_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_TAREFAS); if (!sh) return [];
  const t = x => String(x == null ? '' : x).trim(), dt = x => tqIsoHora_(tqData_(x)), dia = x => tqIso_(tqData_(x));
  return lerAbaCob_(sh).filter(o => t(o['ID'])).map(o => {
    const cat = t(o['Categoria']), c = tqCat_(cat), fechada = dt(o['Fechada em']);
    const dono = t(o['Responsável']) || t(o['Dono automático']);
    const col = fechada ? 'feito' : (TAREFA_COLS_MOVER_.indexOf(t(o['Coluna'])) >= 0 ? t(o['Coluna']) : (c && c.espera ? 'esperando' : (/^T1:/.test(t(o['ID'])) && t(o['Dono automático']) ? 'fazendo' : 'fazer')));
    return { _linha: o._linha, id: t(o['ID']), cat: cat, tit: t(o['Título']), det: t(o['Detalhe']), dono: dono, manual: !!t(o['Responsável']), col: col,
      dia: dia(o['Planejada para']), prazo: dia(o['Prazo']) || t(o['Prazo']), aberta: dt(o['Aberta em']), assumida: dt(o['Assumida em']), fechada: fechada,
      fechadaPor: t(o['Fechada por']), movida: dt(o['Movida em']), movidaPor: t(o['Movida por']),
      avulsa: !!t(o['Criada por']), criadaPor: t(o['Criada por']), nota: t(o['Nota']), excluida: !!t(o['Excluída em']) };
  });
}

/** O quadro: tarefas abertas + fechadas nos últimos 45 dias, pessoas, categorias e a produção da equipe por semana. */
function tarefasPainel(d, usuario) {
  d = d || {};
  let sync = null;
  const ult = Number(CacheService.getScriptCache().get('TQ_SYNC') || 0);
  if (d.forcar || Date.now() - ult > 90000) { try { sync = tarefasSincronizar_(); } catch (e) { sync = { ok: false, erro: e.message }; } }
  const gestor = tqGestor_(usuario), eu = normNome_(usuario.nome), meus = tqPapeisDe_(usuario.perfil);
  const corte = tqIso_(new Date(Date.now() - 45 * 864e5)), todas = tqLinhas_().filter(x => !x.excluida);
  let L = todas.filter(x => !x.fechada || x.fechada.slice(0, 10) >= corte);
  if (!gestor) L = L.filter(x => normNome_(x.dono) === eu || (!x.dono && meus.indexOf((tqCat_(x.cat) || {}).papel) >= 0) || normNome_(x.fechadaPor) === eu || normNome_(x.criadaPor) === eu);
  L = L.map(x => { const y = Object.assign({}, x); delete y._linha; return y; });
  const pessoas = pessoasUsuarios_().filter(p => p.ativo).map(p => ({ nome: p.nome, perfil: p.perfil, papeis: tqPapeisDe_(p.perfil) }));
  let prod = []; try { prod = tqProducao_(); } catch (e) { console.error('Produção: ' + e.message); }
  if (!gestor) prod = prod.filter(x => normNome_(x.p) === eu);
  // histórico das tarefas fechadas (por semana e categoria) e o tempo até fechar, das últimas 12 semanas
  const hist = {}, tempos = {}, desde12 = tqIso_(new Date(Date.now() - 84 * 864e5));
  todas.forEach(x => {
    if (!x.fechada || x.fechada.slice(0, 10) < desde12) return;
    if (!gestor && normNome_(x.fechadaPor) !== eu) return;
    const s = tqSemana_(tqData_(x.fechada)), k = s + '|' + x.cat; hist[k] = (hist[k] || 0) + 1;
    const a = tqData_(x.aberta), f = tqData_(x.fechada); if (a && f) (tempos[x.cat] = tempos[x.cat] || []).push(Math.max(0, (f - a) / 864e5));
  });
  return { ok: true, agora: tqIsoHora_(new Date()), hoje: tqIso_(new Date()), eu: { nome: usuario.nome, perfil: usuario.perfil, gestor: gestor, papeis: meus },
    cats: TAREFA_CATS_, linhas: TAREFA_LINHAS_, papeis: Object.keys(TAREFA_PAPEIS_).map(k => ({ id: k, nome: TAREFA_PAPEIS_[k][1] })),
    pessoas: gestor ? pessoas : pessoas.filter(p => normNome_(p.nome) === eu), tarefas: L, producao: prod, criar: true,
    fechadas: Object.keys(hist).map(k => ({ s: k.split('|')[0], cat: k.split('|')[1], n: hist[k] })),
    tempos: Object.keys(tempos).map(c => ({ cat: c, dias: tempos[c].map(x => Math.round(x * 10) / 10) })), sync: sync };
}

/** Quem pode mexer numa tarefa: o gestor, o dono, quem a criou à mão e (se está na fila) quem faz esse tipo de tarefa. */
function tqPodeMexer_(x, usuario) {
  if (tqGestor_(usuario)) return true;
  const eu = normNome_(usuario.nome), cat = tqCat_(x.cat) || {};
  return normNome_(x.dono) === eu || (x.avulsa && normNome_(x.criadaPor) === eu) || (!x.dono && !!cat.papel && tqPapeisDe_(usuario.perfil).indexOf(cat.papel) >= 0);
}
function tqAba_() {
  const sh = abaCob_(ABA_TAREFAS, COLS_TAREFAS);
  return { sh: sh, cab: sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(z => String(z).trim()) };
}
function tqDiaData_(s) { return new Date(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10), 12); }

/** Aplica coluna, dono e dia numa tarefa (usado ao arrastar no quadro e ao salvar o formulário). Devolve '' ou o erro. */
function tqAplicar_(x, d, usuario, A) {
  const gestor = tqGestor_(usuario), eu = String(usuario.nome || usuario.email || '').trim(), agora = new Date();
  const set = (n, val) => { const c = A.cab.indexOf(n); if (c >= 0) A.sh.getRange(x._linha, c + 1).setValue(val); };
  if (d.dono != null) {
    const novo = String(d.dono).trim();
    if (!gestor && novo && normNome_(novo) !== normNome_(eu)) return 'só o gestor passa a tarefa para outra pessoa';
    if (!gestor && !novo && normNome_(x.dono) !== normNome_(eu)) return 'esta tarefa não é sua';
    if (novo && !pessoasUsuarios_().some(p => normNome_(p.nome) === normNome_(novo))) return 'pessoa não encontrada na aba Usuários';
    if (!novo && !(tqCat_(x.cat) || {}).papel) return 'tarefa avulsa precisa de um dono (não tem fila)';
    set('Responsável', novo ? limpa(novo) : '');
  }
  if (d.col != null) {
    if (d.col === 'feito') {
      if (!x.avulsa) return 'a tarefa do portal fecha sozinha quando o trabalho é feito no portal';
      if (!x.fechada) { set('Fechada em', agora); set('Fechada por', limpa(eu)); }
    } else {
      if (TAREFA_COLS_MOVER_.indexOf(d.col) < 0) return 'coluna inválida';
      if (x.fechada) { if (!x.avulsa) return 'esta tarefa já foi resolvida no portal'; set('Fechada em', ''); set('Fechada por', ''); }
      set('Coluna', d.col);
      if (d.col === 'fazendo' && !x.assumida) set('Assumida em', agora);
      if (!x.dono && d.dono == null) set('Responsável', limpa(eu));   // quem começa uma tarefa da fila vira o dono
    }
  }
  if (d.dia != null) {
    const s = String(d.dia).trim();
    if (s && !/^\d{4}-\d{2}-\d{2}$/.test(s)) return 'dia inválido';
    const c = A.cab.indexOf('Planejada para');
    if (c >= 0) { const r = A.sh.getRange(x._linha, c + 1); if (s) r.setValue(tqDiaData_(s)).setNumberFormat('dd/MM/yyyy'); else r.setValue(''); }
  }
  set('Movida em', agora); set('Movida por', limpa(eu));
  return '';
}

/** A equipe mexe no quadro: coluna (a fazer / fazendo / esperando / feito), dono e dia planejado.
    "Feito" só vale para as tarefas criadas à mão; as do portal fecham sozinhas.
    d = { id, col?, dono?, dia? } — dia = aaaa-MM-dd ou '' (sem dia); dono = nome ou '' (volta para a fila). */
function tarefasMover(d, usuario) {
  d = d || {};
  const id = String(d.id || '').trim(); if (!id) return { ok: false, erro: 'tarefa não informada' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, erro: 'a planilha está gravando outra coisa agora; tente de novo' };
  try {
    const x = tqLinhas_().filter(o => o.id === id && !o.excluida)[0];
    if (!x) return { ok: false, erro: 'tarefa não encontrada (atualize o quadro)' };
    if (x.fechada && !(x.avulsa && d.col != null && d.col !== 'feito')) return { ok: false, erro: x.avulsa ? 'esta tarefa já está feita: arraste para outra coluna para reabrir' : 'esta tarefa já foi resolvida no portal' };
    if (!tqPodeMexer_(x, usuario)) return { ok: false, erro: 'só quem é dono da tarefa (ou o gestor) mexe nela' };
    const erro = tqAplicar_(x, d, usuario, tqAba_());
    if (erro) return { ok: false, erro: erro };
    const y = tqLinhas_().filter(o => o.id === id)[0]; delete y._linha;
    return { ok: true, tarefa: y };
  } finally { lock.releaseLock(); }
}

/** Cria (sem id) ou edita (com id) uma tarefa pelo formulário do quadro.
    d = { id?, cat, tit, det, nota, prazo (aaaa-MM-dd), dono, dia, col }
    Tarefa do portal: só muda prazo, nota, dono, dia e coluna (título e detalhe vêm do portal). Quem não é gestor cria só para si. */
function tarefasSalvar(d, usuario) {
  d = d || {};
  const gestor = tqGestor_(usuario), eu = String(usuario.nome || usuario.email || '').trim(), agora = new Date(), t = x => String(x == null ? '' : x).trim();
  const tit = t(d.tit), det = t(d.det).slice(0, 500), nota = t(d.nota).slice(0, 500), prazo = t(d.prazo);
  if (prazo && !/^\d{4}-\d{2}-\d{2}$/.test(prazo)) return { ok: false, erro: 'prazo inválido' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, erro: 'a planilha está gravando outra coisa agora; tente de novo' };
  try {
    const A = tqAba_(), C = n => A.cab.indexOf(n);
    let id = t(d.id);
    if (!id) {   // nova tarefa
      const cat = tqCat_(t(d.cat) || 'X1');
      if (!cat) return { ok: false, erro: 'categoria inválida' };
      if (tit.length < 3) return { ok: false, erro: 'escreva o título da tarefa' };
      let dono = t(d.dono);
      if (!gestor) { if (dono && normNome_(dono) !== normNome_(eu)) return { ok: false, erro: 'você só cria tarefas para você (o gestor distribui para os outros)' }; dono = eu; }
      if (!dono && !cat.papel) return { ok: false, erro: 'escolha o dono da tarefa' };
      if (dono && !pessoasUsuarios_().some(p => normNome_(p.nome) === normNome_(dono))) return { ok: false, erro: 'pessoa não encontrada na aba Usuários' };
      const col = TAREFA_COLS_MOVER_.indexOf(t(d.col)) >= 0 ? t(d.col) : 'fazer';
      const dia = /^\d{4}-\d{2}-\d{2}$/.test(t(d.dia)) ? tqDiaData_(t(d.dia)) : '';
      id = 'M:' + Utilities.formatDate(agora, TQ_TZ_, 'yyyyMMddHHmmss') + Math.random().toString(36).slice(2, 5);
      const r = Array(A.cab.length).fill(''), set = (n, val) => { if (C(n) >= 0) r[C(n)] = val; };
      set('ID', id); set('Categoria', cat.id); set('Título', limpa(tit)); set('Detalhe', limpa(det)); set('Responsável', dono ? limpa(dono) : '');
      set('Coluna', col); set('Planejada para', dia); set('Prazo', prazo ? tqDiaData_(prazo) : tqDiasUteis_(agora, cat.prazo)); set('Aberta em', agora);
      if (col === 'fazendo') set('Assumida em', agora);
      set('Criada por', limpa(eu)); set('Nota', limpa(nota)); set('Movida em', agora); set('Movida por', limpa(eu));
      const lin = A.sh.getLastRow() + 1;
      A.sh.getRange(lin, 1, 1, r.length).setValues([r]);
      if (C('Prazo') >= 0) A.sh.getRange(lin, C('Prazo') + 1).setNumberFormat('dd/MM/yyyy');
      if (C('Planejada para') >= 0 && dia) A.sh.getRange(lin, C('Planejada para') + 1).setNumberFormat('dd/MM/yyyy');
    } else {   // edição
      const x = tqLinhas_().filter(o => o.id === id && !o.excluida)[0];
      if (!x) return { ok: false, erro: 'tarefa não encontrada (atualize o quadro)' };
      if (!tqPodeMexer_(x, usuario)) return { ok: false, erro: 'só quem é dono da tarefa, quem a criou ou o gestor edita' };
      if (x.fechada && !x.avulsa) return { ok: false, erro: 'esta tarefa já foi resolvida no portal' };
      const set = (n, val) => { if (C(n) >= 0) A.sh.getRange(x._linha, C(n) + 1).setValue(val); };
      if (x.avulsa) {
        if (tit.length < 3) return { ok: false, erro: 'escreva o título da tarefa' };
        const cat = tqCat_(t(d.cat) || x.cat); if (!cat) return { ok: false, erro: 'categoria inválida' };
        set('Categoria', cat.id); set('Título', limpa(tit)); set('Detalhe', limpa(det));
        x.cat = cat.id;
      }
      if (d.prazo != null) { if (prazo) { set('Prazo', tqDiaData_(prazo)); A.sh.getRange(x._linha, C('Prazo') + 1).setNumberFormat('dd/MM/yyyy'); } }
      if (d.nota != null) set('Nota', limpa(nota));
      const mud = {};
      if (d.dono != null && normNome_(d.dono) !== normNome_(x.dono)) mud.dono = t(d.dono);
      if (d.dia != null && t(d.dia) !== x.dia) mud.dia = t(d.dia);
      if (d.col != null && t(d.col) !== x.col) mud.col = t(d.col);
      const erro = tqAplicar_(x, mud, usuario, A);
      if (erro) return { ok: false, erro: erro };
    }
    const y = tqLinhas_().filter(o => o.id === id)[0]; delete y._linha;
    return { ok: true, tarefa: y, nova: !t(d.id) };
  } finally { lock.releaseLock(); }
}

/** Exclui uma tarefa. Criada à mão: quem criou ou o gestor (a linha sai da aba).
    Do portal: só o gestor; fica marcada como excluída e some do quadro (se a pendência acabar e voltar depois, ela reaparece). d = { id } */
function tarefasExcluir(d, usuario) {
  const id = String(d && d.id || '').trim(); if (!id) return { ok: false, erro: 'tarefa não informada' };
  const gestor = tqGestor_(usuario), eu = String(usuario.nome || usuario.email || '').trim();
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, erro: 'a planilha está gravando outra coisa agora; tente de novo' };
  try {
    const x = tqLinhas_().filter(o => o.id === id && !o.excluida)[0];
    if (!x) return { ok: false, erro: 'tarefa não encontrada (atualize o quadro)' };
    const A = tqAba_();
    if (x.avulsa) {
      if (!gestor && normNome_(x.criadaPor) !== normNome_(eu)) return { ok: false, erro: 'só quem criou a tarefa (ou o gestor) exclui' };
      A.sh.deleteRow(x._linha);
    } else {
      if (!gestor) return { ok: false, erro: 'só o gestor exclui tarefas que o portal criou' };
      if (x.fechada) return { ok: false, erro: 'esta tarefa já foi resolvida no portal' };
      const set = (n, val) => { const c = A.cab.indexOf(n); if (c >= 0) A.sh.getRange(x._linha, c + 1).setValue(val); };
      set('Excluída em', new Date()); set('Excluída por', limpa(eu));
    }
    return { ok: true, id: id };
  } finally { lock.releaseLock(); }
}

/** Produção da equipe, por semana (segunda-feira), pessoa e tipo, das últimas 12 semanas.
    Vem das abas que já registram quem fez e quando: propostas, termos, pedidos, envios para assinar, cobranças, faturas lidas, cadastro e rateio.
    Fica 10 minutos no cache. */
function tqProducao_() {
  const cache = CacheService.getScriptCache();
  try { const c = cache.get('TQ_PROD_v2'); if (c) return JSON.parse(c); } catch (e) {}
  const ss = SpreadsheetApp.getActive(), t = x => String(x == null ? '' : x).trim(), desde = new Date(Date.now() - 84 * 864e5);
  desde.setHours(0, 0, 0, 0); desde.setDate(desde.getDate() - ((desde.getDay() + 6) % 7));
  // nomes: o e-mail vira o nome da aba Usuários; o resto fica como está escrito
  const nomes = {}, usu = ss.getSheetByName(ABA_USUARIOS);
  if (usu && usu.getLastRow() > 1) usu.getRange(2, 1, usu.getLastRow() - 1, 2).getValues().forEach(r => { const e = t(r[0]).toLowerCase(), n = t(r[1]) || e; if (e) nomes[e] = n; if (n) nomes[normNome_(n)] = n; });
  const quem = x => { const s = t(x); if (!s) return ''; return nomes[s.toLowerCase()] || nomes[normNome_(s)] || s; };
  const agg = {};
  const conta = (data, pessoa, tipo) => { const d = tqData_(data), p = quem(pessoa); if (!d || d < desde || !p) return; const k = tqSemana_(d) + '|' + p + '|' + tipo; agg[k] = (agg[k] || 0) + 1; };
  // lê só as colunas pedidas (abas grandes, como Faturas Lidas, têm dezenas de colunas)
  const cols = (nome, lista) => {
    const sh = ss.getSheetByName(nome); if (!sh || sh.getLastRow() < 2) return [];
    const cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), n = sh.getLastRow() - 1;
    const vals = lista.map(c => { const i = cab.indexOf(c); return i < 0 ? null : sh.getRange(2, i + 1, n, 1).getValues(); });
    const out = []; for (let i = 0; i < n; i++) out.push(vals.map(v => v ? v[i][0] : ''));
    return out;
  };
  // proposta com várias UCs = várias linhas com o mesmo número: conta uma vez
  const propVistas = {};
  cols(ABA_PROPOSTAS, ['Data/hora', 'Consultor', 'Nº proposta']).forEach(r => { const n = t(r[2]); if (n && propVistas[n]) return; if (n) propVistas[n] = true; conta(r[0], r[1], 'proposta'); });
  cols(ABA_TERMOS, ['Data/hora', 'Consultor']).forEach(r => conta(r[0], r[1], 'termo'));
  cols(ABA_PEDIDOS, ['Aberto em', 'Vendedor', 'Assinado em']).forEach(r => { conta(r[0], r[1], 'pedido'); conta(r[2], r[1], 'assinado'); });
  cols(ABA_ZAP, ['Enviado em', 'Enviado por', 'Teste']).forEach(r => { if (!/^sim/i.test(t(r[2]))) conta(r[0], r[1], 'envio'); });
  cols('Asten Envelopes', ['Enviado em', 'Enviado por']).forEach(r => conta(r[0], r[1], 'envio'));   // os de antes de 12/2026
  cols(ABA_COB_AND, ['Emitida em', 'Emitida por', 'Enviada em', 'Enviada por', 'Paga em', 'Paga por', 'Conferido em', 'Conferido por']).forEach(r => {
    conta(r[0], r[1], 'emitida'); conta(r[2], r[3], 'enviada');
    if (!/^Asaas/i.test(t(r[5]))) conta(r[4], r[5], 'paga');   // baixa automática do Asaas não é trabalho de ninguém
    conta(r[6], r[7], 'conferida');
  });
  cols('Faturas Lidas', ['Lido em', 'Lido por']).forEach(r => { if (!/GDASH/i.test(t(r[1]))) conta(r[0], r[1], 'fatura'); });
  cols(ABA_CADASTRO, ['Cadastrado em', 'Cadastrado por']).forEach(r => conta(r[0], r[1], 'cliente'));
  const ids = {};
  cols(RAT_ABAS_.gerados.nome, ['ID', 'Gerado em', 'Gerado por', 'Situação']).forEach(r => {
    const id = t(r[0]); if (!id || ids[id]) return; ids[id] = true;
    conta(r[1], r[2], 'rateio');
    const m = t(r[3]).match(/^ENVIADO.*?(\d{2}\/\d{2}\/\d{4}).*\(([^)]+)\)\s*$/i); if (m) conta(m[1], m[2], 'anexo');
  });
  const out = Object.keys(agg).map(k => { const p = k.split('|'); return { s: p[0], p: p[1], t: p[2], n: agg[k] }; });
  try { cache.put('TQ_PROD_v2', JSON.stringify(out), 600); } catch (e) {}
  return out;
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}


/* Word → PDF pelo Google Drive: sobe o .docx convertendo para Google Docs, exporta em PDF e apaga o temporário.
   Usado na proposta do vendedor (ele sempre recebe o PDF, que não dá para editar). Precisa da autorização do Drive. */
function docxParaPdf_(b64, nome) {
  if (!b64) return { ok: false, erro: 'arquivo vazio' };
  if (b64.length > 14e6) return { ok: false, erro: 'arquivo grande demais para converter' };
  const MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  const auth = { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, b = 'ozz' + Utilities.getUuid().replace(/-/g, '');
  const meta = { name: 'tmp-pdf-' + String(nome || 'proposta').slice(0, 60), mimeType: 'application/vnd.google-apps.document' };
  const corpo = [].concat(
    Utilities.newBlob('--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify(meta) + '\r\n--' + b + '\r\nContent-Type: ' + MIME + '\r\n\r\n').getBytes(),
    Utilities.base64Decode(b64),
    Utilities.newBlob('\r\n--' + b + '--').getBytes());
  const up = UrlFetchApp.fetch('https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', {
    method: 'post', contentType: 'multipart/related; boundary=' + b, payload: corpo, headers: auth, muteHttpExceptions: true });
  if (up.getResponseCode() !== 200) return { ok: false, erro: 'o Google Drive recusou a conversão (' + up.getResponseCode() + '): ' + up.getContentText().slice(0, 200) + ' — rode "autorizar" no editor do Apps Script' };
  const id = JSON.parse(up.getContentText()).id;
  try {
    const pdf = UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + id + '/export?mimeType=application/pdf', { headers: auth, muteHttpExceptions: true });
    if (pdf.getResponseCode() !== 200) return { ok: false, erro: 'não consegui exportar o PDF (' + pdf.getResponseCode() + ')' };
    return { ok: true, pdf: Utilities.base64Encode(pdf.getContent()) };
  } finally {
    try { UrlFetchApp.fetch('https://www.googleapis.com/drive/v3/files/' + id, { method: 'delete', headers: auth, muteHttpExceptions: true }); } catch (e) {}
  }
}

/* ===================== RELATÓRIOS DOS INVESTIDORES (relatório de locação) — versão 88 =====================
 * Um relatório por usina e por mês ("Referência: Novembro/2026"): as UCs beneficiárias que receberam os créditos da usina,
 * quanto cada uma rendeu (injetado × R$/kWh), o que entra no pagamento (REGULAR), o que está em atraso (INADIMPLENTE) ou
 * ainda não teve a conta da RGE (ATRASO RGE), a fatura mínima da usina (a conta da RGE da própria usina, que a OZZ paga)
 * e o valor a pagar: adimplência − fatura mínima − adesão ± acertos.
 * De onde vem cada coisa (planilha de controle, SÓ LEITURA):
 *  - linhas: a aba do mês (ex.: NOVEMBRO) e, das abas anteriores, o que ficou pendente (PGTO = ATRASO RGE, INADIMPLENTE,
 *    AGUARDANDO PGTO ou sem marcação). O que já entrou num relatório (PGTO = REGULAR/PAGO) não volta.
 *  - usina: INVESTIDORES (só INVESTIDOR, CPF/CNPJ, CONCESSÃO, UCs, TIPO, ADESÃO, VALOR KWH e STATUS; LOGIN, SENHA, CNH e e-mail
 *    nunca são lidos), FATURAS GERADOR (quem paga a conta da usina) e GERADORES - CONSÓRCIO.
 *  - fatura mínima: PROGRAMAÇÃO (a conta da UC da usina, pelo mês de referência) e, no portal, a aba Faturas Lidas (as contas
 *    das usinas que o Leitor já leu).
 * O portal guarda, nesta planilha: "Relatórios Investidores" (cada relatório salvo, com as linhas) e "Relatórios Ajustes"
 * (o que a pessoa acertou para um investidor e que vale para os próximos meses: nome, documento, quem paga a fatura mínima,
 * juntar ou separar nomes no mesmo relatório). O site monta o rascunho com isso; a pessoa confere, ajusta e baixa o PDF/Word.
 */
const ABA_REL_INV = 'Relatórios Investidores';
const COLS_REL_INV = ['Mês', 'Chave', 'Empreendimento', 'Situação', 'A pagar', 'Resumo', 'Relatório (JSON)', 'Atualizado em', 'Atualizado por'];
const ABA_REL_AJ = 'Relatórios Ajustes';
const COLS_REL_AJ = ['Chave', 'Investidor', 'Ajustes (JSON)', 'Atualizado em', 'Atualizado por'];
const REL_JANELA_ = 5;
const REL_ASSIN_LINHAS_ = 9000;   // quantas linhas do fim da ASSINATURA o relatório lê (cerca de 1.200 por mês)   // quantos meses para trás o portal procura pendências (ATRASO RGE, INADIMPLENTE…)

/** Abas dos meses da planilha de controle ("NOVEMBRO", "DEZEMBRO.26", "DEZEMBRO 2026"…): [{ sh, mi, anoAba }].
 *  anoAba = o ano escrito no nome (26 → 2026) ou null (aí o ano sai das datas da aba). No mesmo mês, as com o ano no nome vêm primeiro. */
function abasDosMeses_(ss, copiaVale) {   // copiaVale: "Cópia de JANEIRO.27" (copiada à mão para a planilha do portal) também conta
  const out = [];
  ss.getSheets().forEach(sh => {
    const nm = normAba_(sh.getName()), m = (copiaVale ? nm.replace(/^(?:COPIA DE|COPY OF) /, '') : nm).match(/^([A-Z]+)(?: (\d{2}|\d{4}))?$/), mi = m ? MESES_.indexOf(m[1]) : -1;
    if (mi < 0) return;
    out.push({ sh: sh, mi: mi, anoAba: m[2] ? (m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2])) : null });
  });
  return out.sort((a, b) => (a.mi - b.mi) || ((a.anoAba ? 0 : 1) - (b.anoAba ? 0 : 1)));
}

/** Ano de uma aba de mês sem o ano no nome: pelas datas de cobrança (a aba DEZEMBRO pode ser do ano passado). */
function anoDaAbaMes_(v, h, cCob, mi, agora) {
  const votos = {};
  for (let i = h + 1; i < v.length; i++) {
    const d = cCob >= 0 ? v[i][cCob] : null;
    if (d instanceof Date && !isNaN(d)) { const y = d.getFullYear() + (d.getMonth() - mi > 6 ? 1 : d.getMonth() - mi < -6 ? -1 : 0); votos[y] = (votos[y] || 0) + 1; }
  }
  const anos = Object.keys(votos).sort((a, b) => votos[b] - votos[a]);
  return anos.length ? Number(anos[0]) : (mi > agora.getMonth() ? agora.getFullYear() - 1 : agora.getFullYear());
}

/** Mês guardado numa célula ("2026-11" ou uma data que a planilha converteu) → "2026-11". */
function relMesTxt_(x) {
  if (x instanceof Date && !isNaN(x)) return Utilities.formatDate(x, SpreadsheetApp.getActive().getSpreadsheetTimeZone(), 'yyyy-MM');
  const m = String(x == null ? '' : x).trim().match(/^(\d{4})-(\d{2})/);
  return m ? m[1] + '-' + m[2] : '';
}

/** Lê só algumas colunas de uma aba, achando o cabeçalho linha a linha (as linhas de dados nunca são lidas inteiras).
 *  chaves = títulos que o cabeçalho precisa ter; cols = { nome: 'TÍTULO' ou /regex/ } → { nome: [valores…] } (null = coluna não existe). */
function relColunas_(sh, chaves, cols) {
  if (!sh) return null;
  const N = x => String(x == null ? '' : x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const lc = sh.getLastColumn(), lr = sh.getLastRow();
  for (let i = 1; i <= Math.min(6, lr); i++) {
    const cab = sh.getRange(i, 1, 1, lc).getValues()[0].map(N);
    if (!chaves.every(k => cab.indexOf(k) >= 0)) continue;
    const out = { _cab: cab, _ini: i + 1, _n: lr - i };
    Object.keys(cols).forEach(nm => {
      const t = cols[nm], j = t instanceof RegExp ? cab.findIndex(x => t.test(x)) : cab.indexOf(t);
      out[nm] = j >= 0 && lr > i ? sh.getRange(i + 1, j + 1, lr - i, 1).getValues().map(x => x[0]) : null;
    });
    return out;
  }
  return null;
}

/** Dados para montar os relatórios de um mês (req.mes = "2026-11"; vazio = o mês passado). Só lê. */
function relInvDados(req) {
  const id = idPlanilhaControle_();
  if (!id) return { ok: false, erro: 'a planilha de controle não está configurada (Config!B4)' };
  let ss;
  try { ss = SpreadsheetApp.openById(id); } catch (e) { return { ok: false, erro: 'não consegui abrir a planilha de controle: ' + e.message }; }
  const tz = ss.getSpreadsheetTimeZone(), agora = new Date();
  const N = x => String(x == null ? '' : x).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();
  const dig = x => String(x == null ? '' : x).replace(/\.0+$/, '').replace(/\D/g, '');
  const txt = x => x instanceof Date ? Utilities.formatDate(x, tz, 'dd/MM/yyyy') : String(x == null ? '' : x).trim().replace(/\.0+$/, '');
  const num = (x, c) => { const p = Math.pow(10, c == null ? 2 : c); return typeof x === 'number' && isFinite(x) ? Math.round(x * p) / p : null; };
  const am = (y, m) => y + '-' + String(m).padStart(2, '0');
  const mAdd = (m, k) => { const d = new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)) - 1 + k, 1, 12); return am(d.getFullYear(), d.getMonth() + 1); };
  const avisos = [];
  let M = String(req && req.mes || '');
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(M)) M = mAdd(am(agora.getFullYear(), agora.getMonth() + 1), -1);   // padrão: o mês passado
  const desde = mAdd(M, -REL_JANELA_), precisa = {};
  for (let k = 0; k <= REL_JANELA_; k++) precisa[Number(mAdd(M, -k).slice(5, 7)) - 1] = true;
  const abaN = {}; ss.getSheets().forEach(a => { abaN[N(a.getName())] = a; });
  const aba = nome => abaN[nome] || abaN[Object.keys(abaN).filter(k => k.indexOf(nome + ' ') === 0)[0]] || null;   // "FATURAS GERADOR 2026" também vale

  /* ---------- linhas: abas dos meses (o mês do relatório e os anteriores, para as pendências) ---------- */
  const abas = [], linhas = [], outras = [], feitos = {}, nomeM = MESES_[Number(M.slice(5, 7)) - 1];
  let doPortal = () => ({ a: null }); try { doPortal = andDaLinha_(); } catch (e) { avisos.push('Cobranças Andamento: ' + e.message); }
  abasDosMeses_(ss).forEach(o => {
    if (!precisa[o.mi]) return;
    const sh = o.sh, v = sh.getDataRange().getValues();
    const h = v.slice(0, 6).findIndex(r => r.map(N).indexOf('CLIENTE') >= 0);
    if (h < 0) { avisos.push('aba ' + sh.getName() + ': sem o cabeçalho CLIENTE'); return; }
    const cab = v[h].map(N), c = n => cab.indexOf(n);
    const cCob = c('COBRANCA') >= 0 ? c('COBRANCA') : cab.findIndex(x => /^COBRANCA\b/.test(x));   // DEZEMBRO.26: "COBRANÇA - OZZ ENERGIA"
    const ano = o.anoAba || anoDaAbaMes_(v, h, cCob, o.mi, agora), comp = am(ano, o.mi + 1);
    if (comp < desde || comp > M) return;
    if (feitos[comp]) { avisos.push('as abas ' + feitos[comp] + ' e ' + sh.getName() + ' parecem ser do mesmo mês: usei a ' + feitos[comp]); return; }
    const C = { cli: c('CLIENTE'), uc: c('UC'), nova: c('NOVA UC'), inv: c('INVESTIDOR'), pg: c('PGTO'), refPg: c('REF PGTO'), vl: c('VL KWH'),
      inj: c('INJETADO'), saldo: c('SALDO'), fat: c('FATURA'), st: c('STATUS'), ref: c('REF'), obs: c('OBSERVACOES'), med: c('MEDIA') };
    // o valor do investidor é a 2ª coluna INVESTIDOR (a que vem depois de INJETADO); a 1ª é o nome
    const invs = cab.map((x, k) => x === 'INVESTIDOR' ? k : -1).filter(k => k >= 0), depois = invs.filter(k => k > C.inj);
    C.ivR = C.inj >= 0 ? (depois.length ? depois[0] : -1) : (invs.length > 1 ? invs[1] : -1);
    if (C.inv < 0 || C.inv === C.ivR || (C.uc < 0 && C.nova < 0)) { avisos.push('aba ' + sh.getName() + ': sem as colunas INVESTIDOR e UC'); return; }
    feitos[comp] = sh.getName();
    const daAba = [];
    let comValor = 0, marcadas = 0;
    for (let i = h + 1; i < v.length; i++) {
      const r = v[i], cli = String(r[C.cli] == null ? '' : r[C.cli]).replace(/\s+/g, ' ').trim();
      if (/^(TOTAL|INVESTIDOR)$/.test(N(cli))) break;   // fim da lista de clientes da aba
      if (!cli) continue;
      const inv = String(r[C.inv] == null ? '' : r[C.inv]).replace(/\s+/g, ' ').trim();
      if (!/[A-Z]{3}/.test(N(inv)) || /^(AGUARDANDO|VALOR|TOTAL|INVESTIDOR|N A|NAO TEM)$/.test(N(inv))) continue;   // sem investidor (ou um resumo embaixo da lista)
      const pg = C.pg >= 0 ? N(r[C.pg]) : '', rp = C.refPg >= 0 ? N(r[C.refPg]) : '';
      const vl = C.vl >= 0 ? num(r[C.vl], 4) : null, inj = C.inj >= 0 ? num(r[C.inj]) : null;
      let val = C.ivR >= 0 ? num(r[C.ivR]) : null;
      if (val == null && vl != null && inj != null) val = Math.round(vl * inj * 100) / 100;
      if (val > 0 || inj > 0) { comValor++; if (pg) marcadas++; }
      const mr = C.ref >= 0 ? MESES_.indexOf(N(r[C.ref])) : -1;
      daAba.push({ a: comp, l: i + 1, cli: cli, uc: C.uc >= 0 ? txt(r[C.uc]) : '', ucN: C.nova >= 0 ? txt(r[C.nova]) : '', inv: inv,
        pg: pg, rp: rp, vl: vl, inj: inj, val: val, sal: C.saldo >= 0 ? num(r[C.saldo], 0) : null, fat: C.fat >= 0 ? num(r[C.fat]) : null,
        med: C.med >= 0 ? num(r[C.med], 0) : null,   // média de consumo (kWh): quando a RGE não emite a fatura, o relatório pode pagar pela média
        st: C.st >= 0 ? txt(r[C.st]) : '', ref: mr >= 0 ? am(mr > o.mi ? ano - 1 : ano, mr + 1) : '', obs: C.obs >= 0 ? txt(r[C.obs]).slice(0, 300) : '' });
    }
    // abas anteriores: só o que ainda pode entrar. Já pago num relatório (PGTO REGULAR/PAGO de outro mês) não volta.
    // Sem marcação no PGTO só conta se a aba já é marcada (as abas antigas, de antes do PGTO, ficam de fora).
    // O que fica de fora vai, resumido, em "outras": a tela deixa a pessoa procurar e incluir uma linha à mão.
    const abaMarcada = C.pg >= 0 && comValor > 0 && marcadas / comValor >= 0.3;
    // o que já foi marcado no portal: o cliente pagou (o STATUS da planilha pode demorar a mudar) e o PGTO do Controle do mês
    daAba.forEach(x => {
      const a = doPortal([x.ucN, x.uc], x.cli, x.a).a; if (!a) return;
      if (a.paga) { x.pagouEm = a.paga; if (N(x.st) !== 'PAGO') { x.stPla = x.st; x.st = 'PAGO'; } }
      const pg = a.pgtoMao != null ? a.pgtoMao : a.pgto;   // o PGTO que veio de um relatório pago não conta: o que cada relatório decidiu já está no histórico
      if (pg && pg !== x.pg) { x.pg = N(pg); x.pgPortal = true; }
    });
    abas.push({ aba: sh.getName(), comp: comp, pgto: C.pg >= 0, marcada: abaMarcada });
    const curta = (x, por) => ({ a: x.a, l: x.l, cli: x.cli, uc: x.uc, ucN: x.ucN, inv: x.inv, pg: x.pg, rp: x.rp, vl: x.vl, inj: x.inj, val: x.val, sal: x.sal, st: x.st, ref: x.ref, x: por });
    daAba.forEach(x => {
      if (comp !== M) {
        if (!(x.val > 0 || x.inj > 0)) return;
        if (/^(REGULAR|PAGO)/.test(x.pg) && x.rp !== nomeM) { outras.push(curta(x, 'paga')); return; }
        if (!x.pg && !(abaMarcada || x.rp === nomeM)) { outras.push(curta(x, 'antiga')); return; }
      }
      linhas.push(x);
    });
  });
  if (!feitos[M]) avisos.push('não achei a aba de ' + nomeM + ' de ' + M.slice(0, 4) + ' na planilha de controle');
  abas.sort((a, b) => a.comp < b.comp ? 1 : -1);

  /* ---------- usinas ---------- */
  const usinas = [], ucsUsina = {};
  const marcaUc = x => { const d = dig(x); if (d.length >= 7) { ucsUsina[d] = 1; if (d.length >= 12) ucsUsina[d.slice(0, -2)] = 1; } };
  const ti = relColunas_(aba('INVESTIDORES'), ['INVESTIDOR', 'UC GERADORA'], { nome: 'INVESTIDOR', doc: 'CPF CNPJ', conc: 'CONCESSAO', ucN: 'NOVA UC GERADORA',
    ucA: 'UC GERADORA', tipo: /^TIPO/, ad: 'ADESAO', vl: 'VALOR KWH', st: 'STATUS' });
  if (ti) {
    for (let i = 0; i < ti._n; i++) {
      const g = k => ti[k] ? ti[k][i] : '', nome = String(g('nome') || '').replace(/\s+/g, ' ').trim();
      if (!nome || !/[A-Z]{3}/.test(N(nome))) continue;
      usinas.push({ f: 'INVESTIDORES', nome: nome, doc: txt(g('doc')), conc: txt(g('conc')), ucN: txt(g('ucN')), ucA: txt(g('ucA')), tipo: txt(g('tipo')),
        ad: num(g('ad'), 0), vl: num(g('vl'), 4), st: txt(g('st')) });
      marcaUc(g('ucN')); marcaUc(g('ucA'));
    }
  } else avisos.push('aba INVESTIDORES não encontrada (ou sem as colunas INVESTIDOR e UC GERADORA)');
  // FATURAS GERADOR: quem paga a conta da usina ("O SR … PAGA", "PAGO PELO INVESTIDOR", "ELES PAGAM") e o PGTO de cada mês
  const shF = aba('FATURAS GERADOR'), tf = relColunas_(shF, ['INVESTIDOR', 'NOVA UC'], { nome: 'INVESTIDOR', doc: 'CPF CNPJ', conc: 'CONCESSAO', ucN: 'NOVA UC', ucA: 'UC' });
  if (tf) {
    const cab = tf._cab, iSt = cab.indexOf('STATUS'), refs = [];
    cab.forEach((x, j) => { const m = x.match(/^REF ([A-Z]+) (\d{2,4})$/), mi = m ? MESES_.indexOf(m[1]) : -1; if (mi >= 0) refs.push({ j: j, comp: am(m[2].length === 2 ? 2000 + Number(m[2]) : Number(m[2]), mi + 1) }); });
    const ate = refs.length ? Math.max.apply(null, refs.map(o => o.j)) + 1 : iSt;   // até a coluna PGTO do último mês (LOGIN e CONF ficam de fora)
    const bloco = iSt >= 0 && tf._n > 0 ? shF.getRange(tf._ini, iSt + 1, tf._n, ate - iSt + 1).getValues() : [];
    for (let i = 0; i < tf._n; i++) {
      const nome = String(tf.nome[i] || '').replace(/\s+/g, ' ').trim(), ucN = txt(tf.ucN ? tf.ucN[i] : ''), ucA = txt(tf.ucA ? tf.ucA[i] : '');
      if (!nome || (dig(ucN).length < 7 && dig(ucA).length < 7)) continue;
      const b = bloco[i] || [], pgMes = {};
      // quem paga a conta: "O SR … PAGA" / "PAGO PELO INVESTIDOR" no VENC ou no PGTO de um mês vale para aquele mês (fica em pgMes);
      // a usina inteira é "o investidor paga" quando está fora das colunas dos meses (STATUS) ou no mês mais recente preenchido
      const invTx = x => typeof x === 'string' && /\bPAGA\b|\bPAGAM\b|PAGO PELO INVEST/.test(N(x)) && !/\bNOS PAGA|OZZ PAGA|NOS PAGAMOS/.test(N(x));
      const doMes = {}; refs.forEach(o => { doMes[o.j - iSt] = 1; doMes[o.j + 1 - iSt] = 1; });
      let ultInv = false;
      refs.slice().sort((p, q) => p.comp < q.comp ? -1 : 1).forEach(o => {
        const v1 = b[o.j - iSt], x = b[o.j + 1 - iSt], inv = [v1, x].filter(invTx)[0];
        const t = inv ? N(inv) : x instanceof Date ? 'PAGO ' + txt(x) : N(x);
        if (t) pgMes[o.comp] = t;
        if (t || (v1 !== '' && v1 != null)) ultInv = !!inv;
      });
      const paga = ultInv || b.some((x, j) => !doMes[j] && invTx(x));
      usinas.push({ f: 'FATURAS GERADOR', nome: nome, doc: txt(tf.doc ? tf.doc[i] : ''), conc: txt(tf.conc ? tf.conc[i] : ''), ucN: ucN, ucA: ucA, invPaga: paga, pgMes: pgMes });
      marcaUc(ucN); marcaUc(ucA);
    }
  }
  const tc = relColunas_(aba('GERADORES CONSORCIO'), ['INVESTIDOR', 'UC GERADORA'], { nome: 'INVESTIDOR', doc: 'CPF CNPJ', conc: 'CONCESSAO', ucA: 'UC GERADORA' });
  if (tc) for (let i = 0; i < tc._n; i++) {
    const nome = String(tc.nome[i] || '').replace(/\s+/g, ' ').trim(), uc = txt(tc.ucA ? tc.ucA[i] : '');
    if (!nome || dig(uc).length < 7) continue;
    usinas.push({ f: 'GERADORES - CONSÓRCIO', nome: nome, doc: txt(tc.doc ? tc.doc[i] : ''), conc: txt(tc.conc ? tc.conc[i] : ''), ucN: '', ucA: uc });
    marcaUc(uc);
  }

  /* ---------- fatura mínima: contas das UCs das usinas na PROGRAMAÇÃO ---------- */
  const contas = [], pr = lerProgramacao(ss), desdeFm = mAdd(M, -(REL_JANELA_ + 1));
  if (!pr.ok) avisos.push(pr.erro);
  else pr.contas.forEach(c => {
    const ds = [dig(c.uc), dig(c.ucAntiga)].filter(d => d.length >= 7);
    if (!ds.some(d => ucsUsina[d] || ucsUsina[d.slice(0, -2)])) return;
    const m = String(c.mes || '').match(/^(\d{1,2})\/(\d{4})$/), mes = m ? am(m[2], Number(m[1])) : '';
    if (mes && (mes < desdeFm || mes > M)) return;
    contas.push({ l: c.linha, uc: c.uc, ucA: c.ucAntiga, mes: mes, valor: c.valor, sit: c.situacao, pago: c.pagoEm, venc: c.venc });
  });

  /* ---------- o que o portal já guardou: relatórios (este mês inteiro; dos outros, o resumo) e ajustes ---------- */
  const ssP = SpreadsheetApp.getActive(), hist = [], salvos = {}, ajustes = {};
  lerAbaCob_(ssP.getSheetByName(ABA_REL_INV)).forEach(o => {
    const mes = relMesTxt_(o['Mês']), chave = String(o['Chave'] || '').trim();
    if (!mes || !chave) return;
    const info = { mes: mes, chave: chave, emp: String(o['Empreendimento'] || ''), sit: String(o['Situação'] || ''), apagar: Number(o['A pagar']) || 0,
      em: o['Atualizado em'] instanceof Date ? Utilities.formatDate(o['Atualizado em'], tz, 'dd/MM/yyyy HH:mm') : String(o['Atualizado em'] || ''), por: String(o['Atualizado por'] || '') };
    if (mes === M) { try { info.dados = JSON.parse(String(o['Relatório (JSON)'] || '{}')); } catch (e) { info.dados = null; } salvos[chave] = info; }
    else { try { info.r = JSON.parse(String(o['Resumo'] || '{}')); } catch (e) { info.r = {}; } hist.push(info); }
  });
  lerAbaCob_(ssP.getSheetByName(ABA_REL_AJ)).forEach(o => {
    const k = String(o['Chave'] || '').trim(); if (!k) return;
    try { ajustes[k] = JSON.parse(String(o['Ajustes (JSON)'] || '{}')); } catch (e) {}
  });

  /* ---------- ASSINATURA: o kWh injetado de cada fatura (um bloco por cliente por mês: linha "Mes/Ref" e, embaixo, a linha "UC"
     com o injetado na coluna U), para o portal conferir o INJETADO das abas do mês (que vem de um PROCV nessa aba). Só lê. ---------- */
  const assin = {}, shAs = aba('ASSINATURA');
  if (shAs && shAs.getLastRow() > 20) {
    const ucsL = {};
    linhas.concat(outras).forEach(x => [x.uc, x.ucN].forEach(u => { const d = dig(u); if (d.length >= 7) ucsL[d] = 1; }));
    const ult = shAs.getLastRow(), ini = Math.max(1, ult - REL_ASSIN_LINHAS_), nl = ult - ini + 1, desdeA = mAdd(desde, -1);
    const v = shAs.getRange(ini, 1, nl, 21).getValues();
    for (let i = 0; i < nl - 1; i++) {
      if (N(v[i][1]) !== 'MES REF') continue;
      const u = v[i + 1];
      if (N(u[1]) !== 'UC' || typeof u[20] !== 'number') continue;
      const mes = v[i][2] instanceof Date ? Utilities.formatDate(v[i][2], tz, 'yyyy-MM') : relMesTxt_(v[i][2]);
      if (!mes || mes < desdeA || mes > M) continue;
      const it = { mes: mes, inj: Math.round(u[20] * 100) / 100, l: ini + i + 1 };
      [dig(u[2]), dig(u[4])].filter(d => d.length >= 7 && ucsL[d]).forEach(d => { (assin[d] = assin[d] || []).push(it); });
    }
  } else avisos.push('aba ASSINATURA não encontrada (o kWh injetado não foi conferido)');

  /* ---------- fatura mínima, 2ª fonte: as contas das usinas que o Leitor já leu (aba Faturas Lidas do portal) ---------- */
  const fatUsina = [];
  try {
    lerAbaCob_(ssP.getSheetByName('Faturas Lidas')).forEach(o => {
      const uc = dig(o['UC']), m = String(o['Mês Ref (AAAAMM)'] || '').replace(/\D/g, '');
      if (uc.length < 7 || m.length !== 6 || !(ucsUsina[uc] || ucsUsina[uc.slice(0, -2)])) return;
      const mes = m.slice(0, 4) + '-' + m.slice(4);
      if (mes < desdeFm || mes > M) return;
      const vc = o['Vencimento'], pdf = String(o['PDF (Drive)'] || '').trim();
      fatUsina.push({ uc: txt(o['UC']), mes: mes, valor: num(o['Valor Total (R$)']), venc: vc instanceof Date ? Utilities.formatDate(vc, tz, 'dd/MM/yyyy') : txt(vc),
        pdf: /^https:\/\/[^\s]+\/d\//.test(pdf) ? pdf : '' });
    });
  } catch (e) { avisos.push('Faturas Lidas: ' + e.message); }

  /* ---------- fatura mínima, 3ª fonte: contas de usina pagas à RGE pelo Asaas (aba RGE Pix (Asaas): boleto ou Pix ligado à conta) ----------
     Só leitura. A UC vem da conta ligada (coluna UC) ou do código de barras do boleto; o mês, da conta ligada (Mês da conta) —
     sem ela, o site estima pelo vencimento e pede para conferir. Valor: o da conta, se houver; senão o valor pago (pode ter juros). */
  const pagUsina = [];
  try {
    const iso = x => x instanceof Date && !isNaN(x) ? Utilities.formatDate(x, tz, 'yyyy-MM-dd') : (String(x == null ? '' : x).trim().match(/^\d{4}-\d{2}-\d{2}/) || [''])[0]
      || ((m => m ? m[3] + '-' + m[2] + '-' + m[1] : '')(String(x == null ? '' : x).trim().match(/^(\d{2})\/(\d{2})\/(\d{4})/)));
    const ehUs = u => !!u && (ucsUsina[u] || (u.length >= 11 && ucsUsina[u.slice(0, -2)]));
    const ucsLista = Object.keys(ucsUsina).filter(u => u.length >= 7);
    lerAbaCob_(ssP.getSheetByName(ABA_RGE_PIX)).forEach(o => {
      const res = String(o['Resultado'] || '').trim();
      if (res === RGE_PIX_RES_.ignorada) return;
      const boleto = String(o['Tipo'] || '').trim() === 'Boleto';
      let uc = dig(o['UC']);
      if (!ehUs(uc)) {
        uc = '';
        if (boleto) {   // UC da usina dentro do campo livre do código de barras (arrecadação)
          const b44 = rgeBarra44_(o['Linha digitável']), livre = b44[0] === '8' ? b44.slice(19) : '';
          const ach0 = livre ? ucsLista.filter(u => livre.indexOf(u) >= 0) : [],   // a UC curta dentro da longa conta uma vez só
            ach = ach0.filter(u => !ach0.some(w => w !== u && w.indexOf(u) >= 0));
          if (ach.length === 1) uc = ach[0];
        }
      }
      if (!uc) return;
      const em = iso(o['Pix em']), mesC = mesTxt_(o['Mês da conta']).replace(/^'/, '');
      const venc = iso(o['Vencimento da conta']) || iso(o['Vencimento do boleto']);
      const mes = /^\d{4}-\d{2}$/.test(mesC) ? mesC : '';
      const ref = mes || (venc ? venc.slice(0, 7) : em.slice(0, 7));
      if (!ref || ref < desdeFm || ref > mAdd(M, 2)) return;
      pagUsina.push({ uc: uc, mes: mes, venc: venc, em: em, tipo: boleto ? 'boleto' : 'Pix', pago: num(o['Valor (R$)']),
        valorConta: o['Valor da conta (R$)'] === '' || o['Valor da conta (R$)'] == null ? null : num(o['Valor da conta (R$)']), ligada: !!mes && !!dig(o['UC']) });
    });
  } catch (e) { avisos.push('RGE Pix (Asaas): ' + e.message); }

  return { ok: true, mes: M, lidoEm: Utilities.formatDate(agora, 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm'), abas: abas, linhas: linhas, outras: outras, usinas: usinas,
    contas: contas, fatUsina: fatUsina, pagUsina: pagUsina, hist: hist, salvos: salvos, ajustes: ajustes, assin: assin, avisos: avisos };
}

/** Aba do portal para os relatórios (Mês e Chave ficam como texto: "2026-11" não vira data). */
function relAba_(nome, cols) {
  const ss = SpreadsheetApp.getActive();
  let sh = ss.getSheetByName(nome);
  if (!sh) {
    sh = ss.insertSheet(nome);
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold').setBackground('#ede7f6');
    sh.setFrozenRows(1);
    sh.getRange('A:B').setNumberFormat('@');
  } else completaCabecalho_(sh, cols);
  return sh;
}

/** Guarda (ou troca) o relatório de um mês e de um investidor. req.rel = { mes, chave, emp, sit, apagar, resumo, dados }. */
function relInvSalvar(req, usuario) {
  const r = req.rel || {};
  const mes = String(r.mes || ''), chave = String(r.chave || '').trim().slice(0, 200);
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(mes) || !chave) return { ok: false, erro: 'relatório sem o mês ou sem o investidor' };
  const dados = JSON.stringify(r.dados || {}), resumo = JSON.stringify(r.resumo || {});
  if (dados.length > 45000 || resumo.length > 45000) return { ok: false, erro: 'o relatório ficou grande demais para guardar numa célula (' + dados.length + ' letras)' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'outra gravação está em andamento; tente de novo' };
  try {
    const sh = relAba_(ABA_REL_INV, COLS_REL_INV), tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
    const em = Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy HH:mm'), por = String(usuario.nome || usuario.email || '');
    const linha = [mes, chave, String(r.emp || '').slice(0, 300), (r.sit === 'pronto' || r.sit === 'pago') ? r.sit : 'rascunho', Math.round((Number(r.apagar) || 0) * 100) / 100, resumo, dados, em, por];
    // o investidor deste relatório estava salvo com outro nome (entrou num grupo, ou o nome foi corrigido na planilha): fica um relatório só no mês
    const velha = String(r.chaveAntes || '').trim().slice(0, 200), n0 = relAchar_(sh, mes, chave), nv = velha && velha !== chave ? relAchar_(sh, mes, velha) : 0;
    const eraPago = l => !!l && String(sh.getRange(l, 4).getValue()).trim() === 'pago', antes = eraPago(n0), antesV = eraPago(nv), pago = linha[3] === 'pago';
    if (n0) sh.getRange(n0, 1, 1, linha.length).setValues([linha]);
    else { sh.appendRow(linha); sh.getRange(sh.getLastRow(), 1, 1, 2).setNumberFormat('@').setValues([[mes, chave]]); }
    if (nv) sh.deleteRow(nv);   // por último: se a gravação falhar, o relatório antigo continua guardado
    const out = { ok: true, sit: linha[3], em: em, por: por };
    if (pago || antes || antesV) out.pgto = relPgtoSeguro_(mes, chave, pago ? (r.dados || {}).linhas : null, por, antesV ? velha : '');
    if (pago && out.pgto.erro) try { sh.getRange(relAchar_(sh, mes, chave), 6).setValue(JSON.stringify(Object.assign({}, r.resumo, { rp: 1 }))); } catch (e) {}   // rp: a atualização automática refaz o PGTO
    return out;
  } finally { lock.releaseLock(); }
}

/* ---------- relatório do investidor Pago → PGTO do Controle do mês (12/2026) ----------
 * Só no portal (aba Cobranças Andamento): a planilha de controle não muda. Quando o relatório é marcado como Pago, quem foi pago nele fica REGULAR e
 * os outros ficam INADIMPLENTE ou ATRASO RGE, como está no relatório. O mês é o da aba de cada linha: a conta de novembro que entrou no relatório
 * de dezembro muda o PGTO de novembro. (Linha digitada à mão no relatório não diz de que aba é: não muda nada.)
 * A coluna "PGTO (de onde veio)" guarda as marcas em ordem, e vale a última: "INADIMPLENTE [2026-11 FULANO] > REGULAR [2026-12 FULANO]".
 * Sem colchetes = à mão, no Controle do mês; coluna vazia = só foi marcado à mão. Quando o relatório deixa de ser Pago (ou é refeito), sai só a
 * marca dele e volta a que estava antes; o que alguém mudou à mão depois fica. */
/** As marcas do PGTO de uma linha do andamento, em ordem: [{ v, mes, chave }] (mes '' = à mão). O que mudou direto na aba conta como à mão. */
function pgtoMarcas_(o) {
  const t = x => String(x == null ? '' : x).trim(), cel = t(o['PGTO']);
  const l = t(o['PGTO (de onde veio)']).split(' > ').map(x => /^(.*?)(?: \[(\d{4}-\d{2}) ([^\]]+)\])?$/.exec(x.trim())).filter(m => m && (m[1] || m[2]))
    .map(m => ({ v: m[1] === '(vazio)' ? '' : m[1], mes: m[2] || '', chave: m[3] || '' }));
  if (!l.length) return cel ? [{ v: cel, mes: '', chave: '' }] : [];
  return l[l.length - 1].v === cel ? l : l.filter(m => m.mes).concat({ v: cel, mes: '', chave: '' });
}
const pgtoTexto_ = l => l.some(m => m.mes) ? l.map(m => (m.v || '(vazio)') + (m.mes ? ' [' + m.mes + ' ' + m.chave + ']' : '')).join(' > ') : '';

/** Marca no andamento o que o relatório (mes + chave) pagou. linhas = as do relatório; null = o relatório não está mais Pago: tira as marcas dele.
 *  o.porBaixo: o relatório já estava Pago antes desta ligação: preenche só onde ninguém marcou à mão. o.velha = o nome do investidor com que ele estava
 *  salvo antes: as marcas passam para o nome novo no mesmo lugar. Supõe a trava do script.
 *  → { n: clientes com o PGTO preenchido agora, st: { REGULAR: 10, … }, tirou: PGTO que voltou ao que era antes,
 *      trocou: ["FULANO (12/2026): AGUARDANDO PGTO → REGULAR"], digitadas, gravou: linhas da aba que mudaram } */
function relPgto_(mes, chave, linhas, quem, o) {
  const op = o || {}, out = { n: 0, st: {}, tirou: 0, trocou: [], digitadas: 0, gravou: 0 }, quer = {}, nomes = {}, PESO = { 'REGULAR': 1, 'ATRASO RGE': 2, 'INADIMPLENTE': 3 };
  let de = null;
  (Array.isArray(linhas) ? linhas : []).forEach(x => {
    if (!x || !x.on || !PESO[x.st]) return;
    if (x.manual === 'digitada' || !/^\d{4}-\d{2}$/.test(String(x.a || ''))) { out.digitadas++; return; }
    if (!de) de = andDaLinha_();
    const ch = de([x.ucN, x.uc], x.cli, x.a).k + '|' + x.a;
    if (!quer[ch] || PESO[x.st] > PESO[quer[ch]]) quer[ch] = x.st;   // a mesma UC em duas linhas da aba: vale a que ainda falta pagar
    if (x.cli) nomes[ch] = String(x.cli);
  });
  if (!Object.keys(quer).length && !SpreadsheetApp.getActive().getSheetByName(ABA_COB_AND)) return out;
  const sh = abaCob_(ABA_COB_AND, COLS_COB_AND), cab = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(x => String(x).trim()), col = n => cab.indexOf(n) + 1;
  const agora = Utilities.formatDate(new Date(), 'America/Sao_Paulo', 'dd/MM/yyyy HH:mm') + ' · ' + quem + ' (relatório de ' + mes.slice(5) + '/' + mes.slice(0, 4) + ')', tem = {};
  const poe = (l, m) => { const j = l.findIndex(x => op.porBaixo && !x.mes || x.mes > m.mes); if (j >= 0) l.splice(j, 0, m); else l.push(m); };   // o relatório de um mês mais novo vale mais
  const conta = (ch, v, antes) => { out.n++; out.st[v] = (out.st[v] || 0) + 1; if (antes) out.trocou.push((nomes[ch] || ch.split('|')[0]) + ' (' + ch.slice(-2) + '/' + ch.slice(-7, -3) + '): ' + antes + ' → ' + v); };
  const dele = m => !!m && m.mes === mes && (m.chave === chave || !!op.velha && m.chave === op.velha);
  lerAbaCob_(sh).forEach(o => {
    const ch = String(o['Chave']).trim(), v = quer[ch]; let l = ch ? pgtoMarcas_(o) : [];
    const u = l[l.length - 1], meus = l.filter(dele), m = meus[meus.length - 1];
    if (v) tem[ch] = true;
    if (m ? m.v === v && m.chave === chave && meus.length === 1 : !v) return;   // nada deste relatório aqui, ou já está marcado assim (o que alguém mudou à mão depois fica)
    if (m && m.v === v) { l = l.filter(x => x === m || !dele(x)); m.chave = chave; }   // só o nome do investidor mudou: a marca fica no lugar dela
    else {
      l = l.filter(x => !dele(x));
      if (v) { const nova = { v: v, mes: mes, chave: chave }; poe(l, nova); if (l[l.length - 1] === nova) conta(ch, v, u && !u.mes && u.v && u.v !== v ? u.v : ''); }
      else if (dele(u)) out.tirou++;   // se alguém mudou à mão depois, o PGTO não volta: fica o que a pessoa pôs
    }
    const vale = l.length ? l[l.length - 1].v : '';
    if (vale !== String(o['PGTO']).trim()) sh.getRange(o._linha, col('PGTO')).setValue(vale);
    sh.getRange(o._linha, col('PGTO (de onde veio)')).setValue(pgtoTexto_(l));
    sh.getRange(o._linha, col('Atualizado em')).setValue(agora); out.gravou++;
  });
  const novas = Object.keys(quer).filter(ch => !tem[ch]).map(ch => {
    const i = ch.lastIndexOf('|'), k = ch.slice(0, i), c = ch.slice(i + 1), v = quer[ch];
    conta(ch, v, '');
    const x = { 'Chave': ch, 'UC (chave)': "'" + k, 'Mês': "'" + c, 'Cliente': limpa(nomes[ch] || (de.cli[k] || {})['Cliente'] || ''), 'PGTO': v, 'PGTO (de onde veio)': pgtoTexto_([{ v: v, mes: mes, chave: chave }]), 'Atualizado em': agora };
    return cab.map(t => x[t] === undefined ? '' : x[t]);
  });
  if (novas.length) { sh.getRange(sh.getLastRow() + 1, 1, novas.length, cab.length).setValues(novas); out.gravou += novas.length; }
  return out;
}
/** relPgto_ sem derrubar quem salvou o relatório. velha = o outro nome com que ele estava salvo (e Pago). */
function relPgtoSeguro_(mes, chave, linhas, quem, velha) {
  try { return relPgto_(mes, chave, linhas, quem, { velha: velha }); } catch (e) { console.error('PGTO do relatório ' + mes + ' ' + chave + ': ' + e.message); return { erro: e.message }; }
}
/** Roda na atualização automática: o relatório que já estava Pago antes desta ligação preenche o PGTO (só onde ninguém marcou à mão), e a marca de um
 *  relatório que não está mais Pago (alguém mudou direto na aba) sai. Também completa, no resumo dos relatórios antigos, os nomes do investidor
 *  (o Fluxo de caixa usa). Quando está tudo em dia, só lê. No máximo uns 12 s por vez, para não segurar quem está salvando (o resto fica para a
 *  próxima hora). Pega a trava. */
function relPgtoConfere_() {
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_REL_INV), out = { pagos: 0, orfas: 0, nomes: 0 };
  if (!sh || sh.getLastRow() < 2) return out;
  const lock = LockService.getScriptLock(); if (!lock.tryLock(20000)) return out;
  const t0 = Date.now();
  try {
    const v = sh.getRange(2, 1, sh.getLastRow() - 1, 6).getValues(), json = i => { try { return JSON.parse(String(sh.getRange(i + 2, 7).getValue() || '{}')); } catch (e) { return {}; } };
    const id = r => relMesTxt_(r[0]) + '|' + String(r[1]).trim(), pagos = {}, marcas = {};
    v.forEach(r => { if (relMesTxt_(r[0]) && String(r[3]).trim() === 'pago') pagos[id(r)] = true; });
    lerAbaCob_(SpreadsheetApp.getActive().getSheetByName(ABA_COB_AND)).forEach(o => { if (String(o['PGTO (de onde veio)'] || '').trim()) pgtoMarcas_(o).forEach(m => { if (m.mes) marcas[m.mes + '|' + m.chave] = true; }); });
    Object.keys(marcas).filter(x => !pagos[x]).forEach(x => { relPgto_(x.slice(0, 7), x.slice(8), null, 'portal'); out.orfas++; });
    v.forEach((r, i) => {
      if (!relMesTxt_(r[0]) || !String(r[1]).trim() || Date.now() - t0 > 12000) return;
      let res = null; try { res = JSON.parse(String(r[5] || '{}')); } catch (e) {}
      const s = res || {}, era = JSON.stringify(s), falta = pagos[id(r)] && (s.rp || !marcas[id(r)] && !s.sm); if (!falta && (!res || s.n)) return;
      const d = json(i), marcou = falta && relPgto_(relMesTxt_(r[0]), String(r[1]).trim(), d.linhas, 'portal', { porBaixo: true }).gravou > 0;
      if (marcou) out.pagos++;
      if (falta) { delete s.rp; if (!marcou) s.sm = 1; }   // sm: ninguém para marcar (só linhas digitadas à mão); não lê de novo a cada hora
      if (!s.n) { s.n = [String(r[1]).trim()].concat(d.ks || [], d.nomes || []).map(normAba_).filter((x, k, l) => x && l.indexOf(x) === k); if (res) out.nomes++; }
      if (res && JSON.stringify(s) !== era) sh.getRange(i + 2, 6).setValue(JSON.stringify(s));
    });
    return out;
  } finally { lock.releaseLock(); }
}

/** Linha do relatório (mês + chave) na aba, ou 0. */
function relAchar_(sh, mes, chave) {
  if (sh.getLastRow() < 2) return 0;
  const v = sh.getRange(2, 1, sh.getLastRow() - 1, 2).getValues();
  for (let i = 0; i < v.length; i++) if (relMesTxt_(v[i][0]) === mes && String(v[i][1]).trim() === chave) return i + 2;
  return 0;
}

/** Apaga o relatório guardado (para refazer pela planilha). */
function relInvExcluir(req, usuario) {
  const mes = String(req.mes || ''), chave = String(req.chave || '').trim(), u = usuario || {};
  const sh = SpreadsheetApp.getActive().getSheetByName(ABA_REL_INV);
  if (!sh) return { ok: true };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'outra gravação está em andamento; tente de novo' };
  try {
    const n = relAchar_(sh, mes, chave), out = { ok: true }, pago = !!n && String(sh.getRange(n, 4).getValue()).trim() === 'pago';
    if (n) sh.deleteRow(n);
    if (pago) out.pgto = relPgtoSeguro_(mes, chave, null, String(u.nome || u.email || ''));   // não está mais Pago: o PGTO volta ao que era
    return out;
  } finally { lock.releaseLock(); }
}

/** Ajustes que valem para os próximos meses (um por nome de investidor). req.ajustes = [{ chave, nome, aj }] (aj = null apaga). */
function relInvAjuste(req, usuario) {
  const lista = Array.isArray(req.ajustes) ? req.ajustes.slice(0, 50) : [];
  if (!lista.length) return { ok: false, erro: 'nada para guardar' };
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, erro: 'outra gravação está em andamento; tente de novo' };
  try {
    const sh = relAba_(ABA_REL_AJ, COLS_REL_AJ), tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
    const em = Utilities.formatDate(new Date(), tz, 'dd/MM/yyyy HH:mm'), por = String(usuario.nome || usuario.email || '');
    lista.forEach(o => {
      const k = String(o && o.chave || '').trim().slice(0, 200); if (!k) return;
      const aj = o.aj && typeof o.aj === 'object' ? JSON.stringify(o.aj) : '';
      if (aj.length > 20000) return;
      let n = 0;
      if (sh.getLastRow() >= 2) { const v = sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues(); for (let i = 0; i < v.length; i++) if (String(v[i][0]).trim() === k) { n = i + 2; break; } }
      if (!aj) { if (n) sh.deleteRow(n); return; }
      const linha = [k, String(o.nome || '').slice(0, 300), aj, em, por];
      if (n) sh.getRange(n, 1, 1, linha.length).setValues([linha]); else sh.appendRow(linha);
    });
    const ajustes = {};
    lerAbaCob_(sh).forEach(o => { const k = String(o['Chave'] || '').trim(); if (k) try { ajustes[k] = JSON.parse(String(o['Ajustes (JSON)'] || '{}')); } catch (e) {} });
    return { ok: true, ajustes: ajustes };
  } finally { lock.releaseLock(); }
}
