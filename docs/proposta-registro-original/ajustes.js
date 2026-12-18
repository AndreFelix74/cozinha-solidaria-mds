/*
  ajustes.js — AS MUDANÇAS PROPOSTAS, todas aqui.
  O resto da página é o app original, sem alteração (o menu de frases e o backend não mudam).

  1. Mapa abaixo do botão "Enviar", numa seção própria ("Sua localização").
  2. Cozinha vinculada ao login já definida (aqui vem da simulação; na versão real, do login).
  3. Foto: depois de escolhida, o quadro "Clique para tirar uma foto" some e aparecem "Trocar foto" e "Remover".
  4. Mapa com o alfinete da cozinha, além do pin da localização do celular.
  5. Quadro "Confira antes de enviar", acima do botão "Enviar", com atalhos para cada campo.
  6. Mensagens na página no lugar dos alert(): texto explicativo, junto da parte da tela a que se referem,
     com um passo a passo curto na própria mensagem e, no fim, o link para o manual completo.
     O main.js continua chamando alert(); a troca é feita aqui.

  Para a demonstração, os ajustes mexem na página depois de montada. Na implementação definitiva,
  os itens 1, 3 e 5 vão para o index.html.base e o item 4 para o map-script.js.
*/
(function () {
  const $id = (id) => document.getElementById(id);
  const COZINHA = (window.SIMULACAO && window.SIMULACAO.COZINHA) || null;
  const botaoEnviar = document.querySelector('.form-evidencias > button.botao-login');   // o "Enviar" do app

  /* ---------- 1. Mapa abaixo do botão "Enviar" ---------- */
  function moverMapa() {
    const mapa = $id('map');
    const botao = $id('btRecarregarLocalizacao');
    const form = $id('criar-evidencia-form');
    if (!mapa || !botao || !form || $id('dvSecaoLocalizacao')) return;

    const secao = document.createElement('div');
    secao.id = 'dvSecaoLocalizacao';
    secao.className = 'ajuste-secao-localizacao';
    secao.innerHTML = '<div class="ajuste-aba"><h1>Sua localização</h1></div>';

    secao.appendChild(mapa.parentElement);                      // "Localização aproximada detectada:" + mapa
    const link = $id('dvContainerLinkLocalizacao');             // endereço (se já existir)
    if (link) secao.appendChild(link);
    secao.appendChild(botao.parentElement);                     // "Recarregar Localização"
    form.after(secao);

    setTimeout(() => { try { map.invalidateSize(); } catch (_) { } }, 100);
  }

  /* ---------- 4. Alfinete da cozinha no mapa ---------- */
  function alfineteCozinha() {
    if (!COZINHA || typeof L === 'undefined' || typeof map === 'undefined') return;
    const icone = L.divIcon({
      className: 'ajuste-alfinete', iconSize: [34, 46], iconAnchor: [17, 45], popupAnchor: [0, -40],
      html: '<svg width="34" height="46" viewBox="0 0 34 46"><path d="M17 45S2 27 2 16a15 15 0 0 1 30 0c0 11-15 29-15 29z" fill="#337C59" stroke="#fff" stroke-width="2.5"/><path d="M10 20 17 13l7 7v6H10z" fill="#fff"/></svg>'
    });
    L.marker([COZINHA.lat, COZINHA.lon], { icon: icone, zIndexOffset: -100 }).addTo(map).bindTooltip('Sua cozinha: ' + COZINHA.nome);

    // Ao centralizar no celular, enquadra também a cozinha.
    const centralizarOriginal = window.centerMap;
    window.centerMap = function (lat, lon) {
      centralizarOriginal(lat, lon);
      try {
        map.fitBounds(L.latLngBounds([[Number(lat), Number(lon)], [COZINHA.lat, COZINHA.lon]]), { padding: [50, 50], maxZoom: 17 });
      } catch (_) { }
    };
  }

  /* ---------- 3. Foto escolhida no lugar do seletor ---------- */
  function ajustarFoto() {
    const previas = $id('imagePreviews');
    const seletor = document.querySelector('.foto');
    if (!previas || !seletor) return;

    const acoes = document.createElement('div');
    acoes.className = 'ajuste-foto-acoes';
    acoes.innerHTML =
      '<button type="button" class="ajuste-botao" id="btTrocarFoto">Trocar foto</button>' +
      '<button type="button" class="ajuste-botao ajuste-botao-secundario" id="btRemoverFoto">Remover</button>';
    previas.after(acoes);

    const atualizar = () => {
      const temFoto = !!previas.querySelector('img');
      seletor.style.display = temFoto ? 'none' : '';
      acoes.style.display = temFoto ? 'flex' : 'none';
    };
    new MutationObserver(atualizar).observe(previas, { childList: true });
    atualizar();

    $id('btTrocarFoto').addEventListener('click', () => promptUserForAction());   // mesma escolha de hoje: pasta ou câmera
    $id('btRemoverFoto').addEventListener('click', () => {
      imagesArray = [];                                                          // variável do main.js
      previas.innerHTML = '';
    });
  }

  /* ---------- 5. Confira antes de enviar ---------- */
  function conferencia() {
    const enviar = botaoEnviar;
    if (!enviar) return;
    const quadro = document.createElement('div');
    quadro.id = 'dvConferencia';
    quadro.className = 'ajuste-conferencia';
    quadro.innerHTML = '<div class="ajuste-conferencia-titulo">Confira antes de enviar</div><dl id="dlConferencia"></dl>';
    enviar.before(quadro);

    const formatarData = (v) => {
      if (!v) return '';
      const d = new Date(v);
      return d.toLocaleDateString('pt-BR') + ', ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
    };

    function linhas() {
      const fraseEscolhida = !!selectedPhraseId;                                  // variáveis do main.js
      const qtd = $id('txtQuantidade');
      const itemQtd = $id('spQuantidadeToken');
      const link = $id('linkUltimaLocalizacao');
      const temFoto = Array.isArray(imagesArray) && imagesArray.length > 0;
      const l = [
        ['Cozinha', localStorage.getItem('cozinha') || '', 'dvCozinhaAtualUsuario', 'Definir'],
        ['Data', formatarData($id('data') && $id('data').value), 'data', 'Informar'],
        ['Atividade', fraseEscolhida ? previousTokens.join(' ') : '', 'mega_container', previousTokens.length ? 'Completar' : 'Escolher']
      ];
      if (qtd) l.push(['Quantidade', qtd.value ? qtd.value + ' · ' + (itemQtd ? itemQtd.textContent.trim().replace(/:$/, '') : '') : '', 'txtQuantidade', 'Informar']);
      const cardapio = $id('txtCardapioDia');
      if (cardapio) l.push(['Cardápio', cardapio.value.trim(), 'txtCardapioDia', 'Informar']);
      l.push(['Foto', temFoto ? 'Anexada' : '', temFoto ? 'imagePreviews' : 'criar-evidencia-form', 'Adicionar']);
      l.push(['Localização', link && link.textContent && !/^\(/.test(link.textContent) ? link.textContent : (link ? link.textContent : ''), 'dvSecaoLocalizacao', 'Aguardando']);
      return l;
    }

    let ultimo = '';
    function desenhar() {
      const html = linhas().map(([rotulo, valor, alvo, falta]) =>
        `<div class="ajuste-linha"><dt>${rotulo}</dt><dd class="${valor ? '' : 'falta'}"><a href="#${alvo}" data-alvo="${alvo}">${valor || falta}</a></dd></div>`).join('');
      if (html !== ultimo) { $id('dlConferencia').innerHTML = html; ultimo = html; }
    }
    // Na implementação definitiva, chamar desenhar() nos eventos de cada campo.
    setInterval(desenhar, 600);
    desenhar();

    quadro.addEventListener('click', (e) => {
      const a = e.target.closest('a[data-alvo]'); if (!a) return;
      e.preventDefault();
      const alvo = a.dataset.alvo === 'criar-evidencia-form' ? document.querySelector('.foto') : $id(a.dataset.alvo);
      if (!alvo) return;
      alvo.scrollIntoView({ behavior: 'smooth', block: 'center' });
      const foco = alvo.matches('input, textarea, select') ? alvo : alvo.querySelector('input:not([type=hidden]), textarea, select');
      if (foco) setTimeout(() => foco.focus({ preventScroll: true }), 400);
    });
  }

  /* ---------- 6. Mensagens na página no lugar dos alert() ---------- */
  const AJUDA_LOCALIZACAO = '../ponto-geo/';   // página de verificação da localização (mesmo repositório)

  // Cada alerta conhecido vira um texto explicativo. O texto original fica registrado no console.
  const CATALOGO = [
    { padrao: /precisa estar localizado na cozinha|não é a mesma da cozinha/i, area: 'contexto', tipo: 'erro',
      titulo: 'Você não está na sua cozinha',
      texto: 'O registro só pode ser feito na cozinha vinculada ao seu cadastro.',
      passos: [
        'Confira se a cozinha mostrada no alto da página é a sua. Se não for, fale com a sua entidade gestora.',
        'Veja no mapa: o alfinete verde é a cozinha; o marcador azul é você.',
        'Se você está na cozinha, toque em <b>Tentar de novo</b>. A primeira leitura do GPS às vezes vem deslocada.'
      ],
      acoes: ['atualizar', 'mapa'], manual: true },
    { padrao: /localização|GPS/i, area: 'contexto', tipo: 'erro',
      titulo: 'Não conseguimos sua localização',
      texto: 'O GPS do celular não respondeu a tempo, ou a localização está bloqueada para este site.',
      passos: [
        'Puxe a barra do alto da tela e ligue a <b>Localização</b>.',
        'Libere o site: toque no ícone à esquerda do endereço, depois em <b>Permissões</b> → <b>Localização</b> → <b>Permitir</b>. No iPhone: <b>Ajustes</b> → <b>Safari</b> → <b>Localização</b> → <b>Permitir</b>.',
        'Se aparecer "Este site não pode pedir sua permissão", feche os balões e botões flutuantes de outros aplicativos, como gravador de tela e conversas.',
        'Chegue perto de uma janela ou porta e toque em <b>Tentar de novo</b>.'
      ],
      acoes: ['atualizar'], manual: true },
    { padrao: /carregue ou tire uma foto/i, area: 'envio', tipo: 'aviso',
      titulo: 'Falta a foto', texto: 'Adicione uma foto da atividade para enviar o registro.', acoes: ['foto'] },
    { padrao: /preencha todos os campos obrigatórios|selecionar a frase/i, area: 'envio', tipo: 'aviso',
      titulo: 'Falta pouco para enviar', texto: 'No quadro "Confira antes de enviar", os itens em destaque ainda precisam ser preenchidos. Toque em cada um para ir ao campo.', acoes: ['conferir'] },
    { padrao: /O arquivo não é uma imagem/i, area: 'foto', tipo: 'erro',
      titulo: 'Esse arquivo não é uma foto', texto: 'Escolha uma imagem da galeria ou tire uma foto com a câmera.', acoes: ['foto'] },
    { padrao: /registro de preparo, você precisa realizar o registro de distribuição/i, area: 'depois', tipo: 'aviso',
      titulo: 'Lembrete: registre também a distribuição', texto: 'A oferta de refeições só é comprovada com os dois registros: o de preparo e o de distribuição.' },
    { padrao: /^Mensagem: /i, area: 'depois', tipo: 'ok', titulo: 'Registro enviado', textoOriginal: true },
    { padrao: /Erro ao enviar|^Erro: /i, area: 'envio', tipo: 'erro', titulo: 'O registro não foi enviado', textoOriginal: true },
    { padrao: /sessão expirou|Usuário não identificado/i, area: 'envio', tipo: 'erro', titulo: 'É preciso entrar de novo', textoOriginal: true }
  ];

  // Onde a pessoa tocou por último define onde aparece uma mensagem "de contexto".
  let ultimaArea = null;
  document.addEventListener('click', (e) => {
    if (botaoEnviar && botaoEnviar.contains(e.target)) ultimaArea = 'envio';
    else if (e.target.closest('#dvSecaoLocalizacao')) ultimaArea = 'localizacao';
    else if (e.target.closest('.form-evidencias')) ultimaArea = 'envio';
  }, true);

  function lugar(area) {
    if (area === 'contexto') area = ultimaArea === 'envio' ? 'envio' : 'localizacao';
    if (area === 'localizacao') {
      const bt = $id('btRecarregarLocalizacao');
      return bt ? { ancora: bt.parentElement, onde: 'before', id: 'msgLocalizacao' } : lugar('envio');
    }
    if (area === 'foto') return { ancora: $id('imagePreviews'), onde: 'before', id: 'msgFoto' };
    if (area === 'topo') return { ancora: $id('criar-evidencia-form'), onde: 'prepend', id: 'msgTopo' };
    if (area === 'topo2') { const t = $id('msgTopo'); return t ? { ancora: t, onde: 'after', id: 'msgTopo2' } : lugar('topo'); }
    const conf = $id('dvConferencia');
    return { ancora: conf || botaoEnviar, onde: 'before', id: 'msgEnvio' };
  }

  function acaoHtml(a) {
    return {
      atualizar: '<button type="button" class="ajuste-botao" data-acao="atualizar">Tentar de novo</button>',
      mapa: '<button type="button" class="ajuste-link" data-acao="mapa">Ver no mapa</button>',
      foto: '<button type="button" class="ajuste-botao" data-acao="foto">Adicionar foto</button>',
      conferir: '<button type="button" class="ajuste-link" data-acao="conferir">Ver o que falta</button>'
    }[a] || '';
  }

  function mostrarMensagem(item, original, areaForcada) {
    const pos = lugar(areaForcada || item.area);
    if (!pos.ancora) return;
    let caixa = $id(pos.id);
    if (!caixa) {
      caixa = document.createElement('div');
      caixa.id = pos.id;
      caixa.setAttribute('role', 'alert');
      caixa.tabIndex = -1;
      if (pos.onde === 'prepend') pos.ancora.prepend(caixa); else if (pos.onde === 'after') pos.ancora.after(caixa); else pos.ancora.before(caixa);
    }
    caixa.className = 'ajuste-mensagem ajuste-' + item.tipo;
    const texto = item.textoOriginal ? original.replace(/^Mensagem:\s*/i, '') : item.texto;
    caixa.innerHTML = `<button type="button" class="ajuste-fechar" aria-label="Fechar mensagem">×</button>` +
      `<strong>${item.titulo}</strong><p>${texto.replace(/\n/g, '<br>')}</p>` +
      (item.passos ? `<ol class="ajuste-passos">${item.passos.map(p => `<li>${p}</li>`).join('')}</ol>` : '') +
      (item.acoes ? `<div class="ajuste-acoes">${item.acoes.map(acaoHtml).join('')}</div>` : '') +
      (item.manual ? `<a class="ajuste-manual" href="${AJUDA_LOCALIZACAO}" target="_blank" rel="noopener">Manual completo: verificar a localização do celular ›</a>` : '');
    caixa.scrollIntoView({ behavior: 'smooth', block: 'center' });
    caixa.focus({ preventScroll: true });
  }

  document.addEventListener('click', (e) => {
    const fechar = e.target.closest('.ajuste-fechar');
    if (fechar) { fechar.parentElement.remove(); return; }
    const b = e.target.closest('.ajuste-mensagem [data-acao]'); if (!b) return;
    const acao = b.dataset.acao;
    if (acao === 'atualizar') { ultimaArea = 'localizacao'; $id('btRecarregarLocalizacao') && $id('btRecarregarLocalizacao').click(); }
    if (acao === 'mapa') $id('map') && $id('map').scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (acao === 'foto') promptUserForAction();
    if (acao === 'conferir') $id('dvConferencia') && $id('dvConferencia').scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  // Mensagens que chegam logo antes de a página recarregar (envio concluído) aparecem depois do recarregamento.
  const CHAVE_PENDENTES = 'ajustes.mensagensPendentes';
  function guardarPendente(item, original) {
    try {
      const lista = JSON.parse(sessionStorage.getItem(CHAVE_PENDENTES) || '[]');
      lista.push({ i: CATALOGO.indexOf(item), original });
      sessionStorage.setItem(CHAVE_PENDENTES, JSON.stringify(lista));
    } catch (_) { }
  }
  function mostrarPendentes() {
    try {
      const lista = JSON.parse(sessionStorage.getItem(CHAVE_PENDENTES) || '[]');
      sessionStorage.removeItem(CHAVE_PENDENTES);
      // a última mensagem (sucesso) fica por cima; o lembrete logo abaixo
      lista.reverse().forEach((m, n) => mostrarMensagem(CATALOGO[m.i], m.original, n === 0 ? 'topo' : 'topo2'));
    } catch (_) { }
  }

  window.alert = function (mensagem) {
    const original = String(mensagem == null ? '' : mensagem).replace(/^⚠️\s*/, '');
    console.log('[alert substituído]', original);
    const item = CATALOGO.find(c => c.padrao.test(original)) ||
      { area: 'contexto', tipo: 'aviso', titulo: 'Atenção', textoOriginal: true };
    if (item.area === 'depois') {
      guardarPendente(item, original);
      mostrarMensagem(item, original, 'envio');
    } else {
      mostrarMensagem(item, original);
    }
  };

  alfineteCozinha();
  ajustarFoto();
  conferencia();
  // O script da cozinha monta a área do mapa no evento "load"; o mapa é movido logo depois.
  window.addEventListener('load', () => setTimeout(() => { moverMapa(); mostrarPendentes(); }, 0));
})();
