/*
  simulacao.js — SOMENTE PARA A DEMONSTRAÇÃO. Não faz parte da proposta.

  Faz a página original rodar fora do servidor da Fundacentro:
  - responde às chamadas .php com dados de exemplo (menu de frases, cozinha, sessão, envio);
  - deixa o usuário "logado" e vinculado à Cozinha de Teste do MDS;
  - nada é enviado: o "Enviar" recebe uma resposta simulada, e a foto não sai do celular.

  O código do app (main.js, map-script.js, city-modal.js, cozinha_confirmacao_localidade.js,
  style.css) está sem nenhuma alteração. As mudanças propostas estão todas em ajustes.js e ajustes.css.
*/
(function () {
  const COZINHA = {
    id: '999',
    nome: 'Cozinha de Teste',
    endereco: 'Esplanada dos Ministérios, Bloco C - Brasília/DF',
    lat: -15.799364216255213,
    lon: -47.87162709477933,
    raio_m: 200            // raio aceito na validação simulada (o valor real é regra do servidor)
  };
  window.SIMULACAO = { COZINHA };

  /* ---- Usuário logado e cozinha vinculada (na versão real, vêm do login) ---- */
  try {
    localStorage.setItem('nome_usuario', 'cozinha.teste');
    localStorage.setItem('nome_pessoa', 'Usuária de Teste');
    localStorage.setItem('cozinha', COZINHA.nome);
    localStorage.setItem('id_cozinha', COZINHA.id);
    localStorage.setItem('cozinha_endereco', COZINHA.endereco);
  } catch (_) { }

  /* ---- Menu de frases: dados de exemplo no formato do servidor ---- */
  const REFEICOES = ['Almoço', 'Café da Manhã', 'Ceia', 'Jantar', 'Lanche'];
  const PRATOS = ['Acém bovino (Kg)', 'Almôndega (Kg)', 'Almôndega vegetal (Kg)', 'Arroz carreteiro (Kg)', 'Arroz com frango (Kg)',
    'Arroz com pequi (Kg)', 'Atum (Kg)', 'Bacalhau (Kg)', 'Bacon (Kg)', 'Carne moída (Kg)', 'Feijoada (Kg)', 'Frango assado (Kg)', 'Peixe (Kg)'];
  const INGREDIENTES_PAA = ['Abóbora (Kg)', 'Banana (Kg)', 'Feijão (Kg)', 'Leite (L)', 'Mandioca (Kg)'];

  // Cada frase: lista de tokens + classificação. Só o ramo "Preparo" foi conferido nas telas reais.
  const FRASES = [];
  let id = 1;
  REFEICOES.forEach(r => PRATOS.forEach(p => FRASES.push({ tokens: ['Preparo', r, p], ultimo: 'quantidade', classe: [1, 'Preparo de refeições'] })));
  REFEICOES.forEach(r => FRASES.push({ tokens: ['Distribuição', r], ultimo: 'quantidade', classe: [2, 'Distribuição de refeições'] }));
  INGREDIENTES_PAA.forEach(i => FRASES.push({ tokens: ['Recebimento PAA', i], ultimo: 'quantidade', classe: [3, 'Recebimento de alimentos (PAA)'] }));
  FRASES.push({ tokens: ['Registro de risco'], ultimo: 'texto', classe: [4, 'Registro de risco'] });
  FRASES.push({ tokens: ['Registro de acidente'], ultimo: 'texto', classe: [5, 'Registro de acidente'] });
  FRASES.forEach(f => f.id = id++);

  const semAcento = s => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const comecaCom = (tokens, anteriores) => anteriores.every((t, i) => tokens[i] === t);

  function tokens(params) {
    const indice = Number(params.get('tokenIndex') || 1);
    const anteriores = JSON.parse(params.get('previousTokens') || '[]');
    const termo = semAcento(params.get('query') || '');
    const lista = [];
    FRASES.filter(f => comecaCom(f.tokens, anteriores) && f.tokens[indice - 1])
      .forEach(f => { const t = f.tokens[indice - 1]; if (!lista.includes(t) && semAcento(t).includes(termo)) lista.push(t); });
    return { tokens: lista };
  }
  function frases(params) {
    const anteriores = JSON.parse(params.get('previousTokens') || '[]');
    if (!anteriores.length) return [];
    return FRASES.filter(f => comecaCom(f.tokens, anteriores)).map(f => ({
      id_tipo_acao: f.id,
      phrase: f.tokens.join(' '),
      id_tipo_resultado_pai: f.classe[0],
      nome_tipo_resultado_pai: f.classe[1],
      tipo_ultimo_token: f.ultimo,
      ultimo_token: f.tokens[f.tokens.length - 1]
    }));
  }

  function distancia(lat1, lon1, lat2, lon2) {
    const R = 6371000, rad = x => x * Math.PI / 180;
    const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
  }

  async function cozinhas(corpo) {
    switch (corpo.funcao) {
      case 'CozinhasRegiao':
        return { resultado: { cozinhas: [{ id_chave_instituicao: COZINHA.id, endereco: COZINHA.endereco, nome_instituicao: COZINHA.nome, id_externo: 'MDS' }] } };
      case 'VerificarBloqueioGeolocalizacao':
        return { resultado: { desativar_bloqueio_geolocalizacao: false } };
      case 'CozinhaValidacaoLocalizacao': {
        const d = distancia(Number(corpo.latitude), Number(corpo.longitude), COZINHA.lat, COZINHA.lon);
        return { resultado: { valido: d <= COZINHA.raio_m } };
      }
      case 'ObterEnderecoReverso': {
        try {
          const r = await fetchOriginal(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${corpo.latitude}&lon=${corpo.longitude}&zoom=18&accept-language=pt-BR`);
          const j = await r.json();
          return { resultado: { texto: (j.display_name || '').split(',').slice(0, 4).join(',') } };
        } catch (_) { return { resultado: {} }; }
      }
    }
    return { resultado: {} };
  }

  /* ---- Intercepta as chamadas ao servidor ---- */
  const fetchOriginal = window.fetch.bind(window);
  const json = (dados, status = 200) => new Response(JSON.stringify(dados), { status, headers: { 'Content-Type': 'application/json' } });

  window.fetch = async function (entrada, opcoes = {}) {
    const url = new URL(typeof entrada === 'string' ? entrada : entrada.url, location.href);
    if (url.origin !== location.origin) return fetchOriginal(entrada, opcoes);
    const p = url.pathname;
    const corpo = () => { try { return JSON.parse(opcoes.body || '{}'); } catch (_) { return {}; } };

    if (p.endsWith('session_check.php')) return json({ ok: true, user: { nome_usuario: 'Usuária de Teste' } });
    if (p.endsWith('busca_perguntas.php')) return json([{ nome_pergunta: 'Selecione a atividade que deseja registrar', placeholder: '[Lista frases relacionadas]', help: '' }]);
    if (p.endsWith('fetch_tokens_chip.php')) return json(tokens(url.searchParams));
    if (p.endsWith('fetch_frases.php')) return json(frases(url.searchParams));
    if (p.endsWith('fetch-all-frases.php')) return json([]);
    if (p.endsWith('fetch_tokens_chip2.php')) return json({ tokens: { frases: [], tokens: [] } });
    if (p.endsWith('cozinha_solidaria/index.php')) return json(await cozinhas(corpo()));
    if (p.includes('grava_log_localizacao')) return json({ ok: true });
    if (p.endsWith('CriarEvidencia.php')) return json({ message: 'SIMULAÇÃO: o registro não foi enviado. Nenhum dado saiu do celular.' });
    if (p.endsWith('.php')) return json({});
    return fetchOriginal(entrada, opcoes);
  };

  /* ---- Sem service worker na demonstração ---- */
  if ('serviceWorker' in navigator) {
    try { navigator.serviceWorker.register = () => new Promise(() => { }); } catch (_) { }
  }
})();
