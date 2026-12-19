/**
 * Backend do protótipo — Google Apps Script ligado a uma planilha.
 * Grava cada registro de teste numa linha da aba "registros" e a foto numa pasta do Drive.
 *
 * Como publicar (uma vez):
 *  1. Crie uma planilha no Google Planilhas, por exemplo "Protótipo Cozinha Solidária - registros".
 *  2. Menu Extensões > Apps Script. Apague o conteúdo e cole este arquivo. Salve.
 *  3. Implantar > Nova implantação > tipo "App da Web".
 *     Executar como: Eu.  Quem pode acessar: Qualquer pessoa.
 *  4. Autorize o acesso (planilha e Drive) e copie o endereço que termina em /exec.
 *  5. Cole esse endereço em URL_APPS_SCRIPT: no protótipo A, dentro do index.html (busque por URL_APPS_SCRIPT);
 *     no protótipo C, no arquivo registros.js.
 *
 * Ao mudar este código, use Implantar > Gerenciar implantações > editar > Nova versão,
 * para manter o mesmo endereço.
 *
 * Cuidados: o endereço /exec fica visível no protótipo; qualquer pessoa com ele consegue gravar.
 * As fotos ficam com acesso "qualquer pessoa com o link", para aparecerem no protótipo.
 * O protótipo borra os rostos no celular, mas a detecção pode falhar: nos testes, fotografe só a equipe
 * ou quem consentiu, e use só dados de teste.
 *
 * Colunas novas (fotos anonimizadas, aparelho e conexão): a aba existente ganha as colunas que faltarem
 * no fim do cabeçalho, sem mexer nas linhas já gravadas.
 */

const ABA = 'registros';
const PASTA_FOTOS = 'Protótipo Cozinha Solidária - fotos';
const COLUNAS = ['id', 'recebido_em', 'origem', 'cozinha_id', 'cozinha', 'usuario', 'data_atividade', 'hora_atividade',
  'atividade', 'refeicao', 'frase', 'id_tipo_acao', 'item', 'classificacao', 'quantidade', 'unidade', 'cardapio',
  'local_distribuicao', 'outros_locais', 'descricao', 'latitude', 'longitude', 'precisao_m', 'foto_url', 'foto_id',
  // Foto processada no celular (rostos borrados, carimbo, redução e compressão)
  'foto_formato', 'foto_bytes', 'foto_largura', 'foto_altura',
  'foto_original_tipo', 'foto_original_bytes', 'foto_original_largura', 'foto_original_altura',
  'foto_processamento_ms', 'detector_situacao', 'detector_erro', 'webgl', 'detector_carga_ms', 'detector_ms', 'rostos_detectados', 'rostos_por_grade',
  'borroes_automaticos_removidos', 'borroes_manuais', 'borroes_finais',
  // Aparelho, sistema e conexão
  'aparelho_familia', 'aparelho_sistema', 'aparelho_sistema_versao', 'aparelho_modelo', 'navegador', 'user_agent',
  'tela_largura', 'tela_altura', 'pixel_ratio', 'memoria_gb', 'nucleos',
  'conexao_tipo', 'conexao_downlink_mbps', 'conexao_rtt_ms', 'conexao_economia_dados', 'online', 'gps_tempo_ms',
  // Medidos depois da resposta (ação "complementar")
  'upload_bytes', 'upload_ms', 'upload_kbps'];
const EXTENSOES = { 'image/webp': 'webp', 'image/jpeg': 'jpg', 'image/png': 'png' };

function aba_() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  let aba = planilha.getSheetByName(ABA);
  if (!aba) {
    aba = planilha.insertSheet(ABA);
    aba.appendRow(COLUNAS);
    aba.setFrozenRows(1);
    aba.getRange('G:H').setNumberFormat('@');   // data e hora como texto, sem conversão de fuso
  }
  // Aba criada por uma versão anterior: acrescenta no fim do cabeçalho as colunas que faltarem.
  const cabecalho = cabecalho_(aba);
  const faltam = COLUNAS.filter(c => cabecalho.indexOf(c) < 0);
  if (faltam.length) aba.getRange(1, cabecalho.length + 1, 1, faltam.length).setValues([faltam]);
  return aba;
}

function cabecalho_(aba) {
  const n = aba.getLastColumn();
  return n ? aba.getRange(1, 1, 1, n).getValues()[0].map(String) : [];
}

function pasta_() {
  const pastas = DriveApp.getFoldersByName(PASTA_FOTOS);
  return pastas.hasNext() ? pastas.next() : DriveApp.createFolder(PASTA_FOTOS);
}

function json_(dados) {
  return ContentService.createTextOutput(JSON.stringify(dados)).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const trava = LockService.getScriptLock();
  try {
    trava.waitLock(20000);
    const corpo = JSON.parse(e.postData.contents);
    if (corpo.acao === 'complementar') return complementar_(corpo.id, corpo.campos || {});
    if (corpo.acao !== 'registrar') return json_({ ok: false, erro: 'ação desconhecida' });
    const r = corpo.registro || {};

    if (corpo.foto && String(corpo.foto).indexOf('base64,') > 0) {
      const partes = String(corpo.foto).split('base64,');
      const tipo = partes[0].replace('data:', '').replace(';', '') || 'image/jpeg';
      const nome = [r.data_atividade, r.atividade, r.refeicao, r.id].filter(String).join('_') + '.' + (EXTENSOES[tipo] || 'jpg');
      const arquivo = pasta_().createFile(Utilities.newBlob(Utilities.base64Decode(partes[1]), tipo, nome));
      arquivo.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      r.foto_id = arquivo.getId();
      r.foto_url = 'https://drive.google.com/thumbnail?id=' + r.foto_id + '&sz=w1000';
    }

    const aba = aba_();
    aba.appendRow(cabecalho_(aba).map(c => r[c] == null ? '' : String(r[c])));
    return json_({ ok: true, id: r.id });
  } catch (erro) {
    return json_({ ok: false, erro: String(erro) });
  } finally {
    trava.releaseLock();
  }
}

/* Grava, na linha do registro, dados que só se conhecem depois da resposta (tempo e tamanho do envio). */
function complementar_(id, campos) {
  if (!id) return json_({ ok: false, erro: 'sem id' });
  const aba = aba_();
  const cabecalho = cabecalho_(aba);
  const colId = cabecalho.indexOf('id');
  const ids = aba.getRange(2, colId + 1, Math.max(aba.getLastRow() - 1, 1), 1).getValues();
  const i = ids.findIndex(l => String(l[0]) === String(id));
  if (i < 0) return json_({ ok: false, erro: 'registro não encontrado' });
  Object.keys(campos).forEach(c => {
    const col = cabecalho.indexOf(c);
    if (col >= 0) aba.getRange(i + 2, col + 1).setValue(String(campos[c]));
  });
  return json_({ ok: true });
}

function doGet(e) {
  const p = e.parameter || {};
  if (p.acao !== 'listar') return json_({ ok: true, mensagem: 'Backend do protótipo no ar.' });
  const valores = aba_().getDataRange().getDisplayValues();
  const cabecalho = valores.shift() || [];
  const registros = valores
    .map(linha => Object.fromEntries(cabecalho.map((c, i) => [c, linha[i]])))
    .filter(r => (!p.cozinha || r.cozinha_id === p.cozinha) && (!p.data || r.data_atividade === p.data));
  return json_({ ok: true, registros });
}
