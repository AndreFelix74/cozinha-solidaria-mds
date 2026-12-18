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
 * Use só dados de teste e não fotografe pessoas.
 */

const ABA = 'registros';
const PASTA_FOTOS = 'Protótipo Cozinha Solidária - fotos';
const COLUNAS = ['id', 'recebido_em', 'origem', 'cozinha_id', 'cozinha', 'usuario', 'data_atividade', 'hora_atividade',
  'atividade', 'refeicao', 'frase', 'id_tipo_acao', 'item', 'classificacao', 'quantidade', 'unidade', 'cardapio',
  'local_distribuicao', 'outros_locais', 'descricao', 'latitude', 'longitude', 'precisao_m', 'foto_url', 'foto_id'];

function aba_() {
  const planilha = SpreadsheetApp.getActiveSpreadsheet();
  let aba = planilha.getSheetByName(ABA);
  if (!aba) {
    aba = planilha.insertSheet(ABA);
    aba.appendRow(COLUNAS);
    aba.setFrozenRows(1);
    aba.getRange('G:H').setNumberFormat('@');   // data e hora como texto, sem conversão de fuso
  }
  return aba;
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
    if (corpo.acao !== 'registrar') return json_({ ok: false, erro: 'ação desconhecida' });
    const r = corpo.registro || {};

    if (corpo.foto && String(corpo.foto).indexOf('base64,') > 0) {
      const partes = String(corpo.foto).split('base64,');
      const tipo = partes[0].replace('data:', '').replace(';', '') || 'image/jpeg';
      const nome = [r.data_atividade, r.atividade, r.refeicao, r.id].filter(String).join('_') + '.jpg';
      const arquivo = pasta_().createFile(Utilities.newBlob(Utilities.base64Decode(partes[1]), tipo, nome));
      arquivo.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
      r.foto_id = arquivo.getId();
      r.foto_url = 'https://drive.google.com/thumbnail?id=' + r.foto_id + '&sz=w1000';
    }

    aba_().appendRow(COLUNAS.map(c => r[c] == null ? '' : String(r[c])));
    return json_({ ok: true, id: r.id });
  } catch (erro) {
    return json_({ ok: false, erro: String(erro) });
  } finally {
    trava.releaseLock();
  }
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
