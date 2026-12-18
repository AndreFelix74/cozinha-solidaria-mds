/*
  ajustes.js — AS MUDANÇAS PROPOSTAS, todas aqui.
  O resto da página é o app original, sem alteração (o menu de frases e o backend não mudam).

  1. Mapa abaixo do botão "Enviar", numa seção própria.
  2. Cozinha vinculada ao login já definida (aqui vem da simulação; na versão real, do login).
  3. Foto: depois de escolhida, o quadro "Clique para tirar uma foto" some e aparecem "Trocar foto" e "Remover".
  4. Mapa com o alfinete da cozinha, além do pin da localização do celular.
  5. Quadro "Confira antes de enviar", acima do botão "Enviar", com atalhos para cada campo.

  Para a demonstração, os ajustes mexem na página depois de montada. Na implementação definitiva,
  os itens 1, 3 e 5 vão para o index.html.base e o item 4 para o map-script.js.
*/
(function () {
  const $id = (id) => document.getElementById(id);
  const COZINHA = (window.SIMULACAO && window.SIMULACAO.COZINHA) || null;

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
    const enviar = document.querySelector('.form-evidencias > button.botao-login');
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

  alfineteCozinha();
  ajustarFoto();
  conferencia();
  // O script da cozinha monta a área do mapa no evento "load"; o mapa é movido logo depois.
  window.addEventListener('load', () => setTimeout(moverMapa, 0));
})();
