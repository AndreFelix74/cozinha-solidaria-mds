// ✅ Bloqueia pull-to-refresh no mobile
// let maybePreventPullToRefresh = true;
// let lastTouchY = 0;
console.log("soberania");

// === Base do projeto (funciona no PWA e no navegador) ======================
// Fica imune ao nome da pasta: sempre usa caminhos relativos ao arquivo atual
function detectProjectBase() {
  return ''; // ← único ajuste: não depende de /tjd3s_* nem de DIRETORIO_PROJETO
}
const PROJECT_BASE = detectProjectBase();
function apiUrl(path) {
  // Normaliza removendo barra inicial pra virar relativo (ex.: '/php/x' -> 'php/x')
  const p = String(path || '');
  return p.replace(/^\/+/, '');
}


// === WebAuthn (Passkey) — PWA auto-login ===================================
const WEB_AUTHN_BEGIN = apiUrl('/php/login_options.php'); // OPTIONS
const WEB_AUTHN_VERIFY = apiUrl('/php/login.php');         // VERIFY
const SESSION_CHECK = apiUrl('/session_check.php');


// base64url <-> ArrayBuffer
const b64uToBuf = (b64u) => {
  const pad = '='.repeat((4 - (b64u.length % 4)) % 4);
  const b64 = (b64u.replace(/-/g, '+').replace(/_/g, '/') + pad);
  const bin = atob(b64);
  const buf = new ArrayBuffer(bin.length);
  const view = new Uint8Array(buf);
  for (let i = 0; i < bin.length; i++) view[i] = bin.charCodeAt(i);
  return buf;
};
const bufToB64u = (buf) => {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

async function hasSession() {
  try {
    const r = await fetch(SESSION_CHECK, { credentials: 'include' });
    const j = await r.json();
    return !!(j && j.ok);
  } catch { return false; }
}

async function tryPasskeyAutoLogin() {
  if (!('PublicKeyCredential' in window) || !navigator.credentials) return false;

  // 1) pede as options ao backend
  const optRes = await fetch(WEB_AUTHN_BEGIN, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ autofill: true }) // opcional; seu backend pode ignorar
  }).catch(() => null);
  if (!optRes || !optRes.ok) return false;

  const pubKey = await optRes.json();

  // converters exigidos pelo WebAuthn
  pubKey.challenge = b64uToBuf(pubKey.challenge);
  if (Array.isArray(pubKey.allowCredentials)) {
    pubKey.allowCredentials = pubKey.allowCredentials.map(c => ({ ...c, id: b64uToBuf(c.id) }));
  }

  // 2) navigator.credentials.get
  let mediation = 'optional';
  try {
    if (PublicKeyCredential.isConditionalMediationAvailable) {
      if (await PublicKeyCredential.isConditionalMediationAvailable()) mediation = 'conditional';
    }
  } catch { }
  const cred = await navigator.credentials.get({ publicKey: pubKey, mediation }).catch(() => null);
  if (!cred) return false;

  // 3) envia verificação
  const payload = {
    id: cred.id,
    rawId: bufToB64u(cred.rawId),
    type: cred.type,
    response: {
      clientDataJSON: bufToB64u(cred.response.clientDataJSON),
      authenticatorData: bufToB64u(cred.response.authenticatorData),
      signature: bufToB64u(cred.response.signature),
      userHandle: cred.response.userHandle ? bufToB64u(cred.response.userHandle) : null
    }
  };

  const verifyRes = await fetch(WEB_AUTHN_VERIFY, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify(payload)
  }).catch(() => null);

  if (!verifyRes || !verifyRes.ok) return false;
  return await hasSession();
}
// ============================================================================
// (se quiser, depois você pode ligar um botão manual:
// document.getElementById('btnPasskey')?.addEventListener('click', tryPasskeyAutoLogin);


function redirectPreservingHashOnce(targetUrl, label = 'redir') {
  try {
    const key = `__redirect_once__${label}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');
    location.replace(targetUrl);
  } catch (_) {
    // fallback simples
    location.replace(targetUrl);
  }
}
(function ensureInstallHash() {
  try {
    const url = new URL(location.href);
    const currentHash = url.searchParams.get('hash');

    // 1) Se veio com hash, salve-o (uma vez)
    if (currentHash && currentHash.trim() !== '') {
      localStorage.setItem('install_hash', currentHash);
      return; // já está com hash, segue fluxo normal
    }

    // 2) Se não tem hash, mas já temos salvo, reanexe e redirecione
    const saved = localStorage.getItem('install_hash');
    if (saved && saved.trim() !== '') {
      url.searchParams.set('hash', saved);
      // Evita ciclo infinito / mantém path atual
      // location.replace(url.toString());
      redirectPreservingHashOnce(url.toString(), 'main_norm');

    }
  } catch (e) {
    console.warn('ensureInstallHash error', e);
  }
})();




// Shim para chamadas antigas a centerMap(...) porque eu usei window.centerMap parra melhorar a questão do scopo
if (typeof centerMap === 'undefined' && typeof window.centerMap === 'function') {
  var centerMap = window.centerMap;
}

// Helper seguro + aplicação pendente
let pendingCenter = null;
function safeCenterMap(lat, lon) {
  if (typeof window.centerMap === 'function') {
    window.centerMap(lat, lon);
  } else {
    pendingCenter = { lat, lon };
  }
}
document.addEventListener('map:ready', () => {
  if (pendingCenter) {
    window.centerMap(pendingCenter.lat, pendingCenter.lon);
    pendingCenter = null;
  }
});

// onde você usava centerMap(...), prefira safeCenterMap(...)
// e no listener geo:updated:
document.addEventListener('geo:updated', (ev) => {
  const { lat, lon } = ev.detail || {};
  if (lat != null && lon != null) {
    window.lastKnownCoords = { lat, lon };
    safeCenterMap(lat, lon);
  }
});


// window.addEventListener('touchstart', (e) => {
//  if (e.touches.length !== 1) return;
//  lastTouchY = e.touches[0].clientY;
//  maybePreventPullToRefresh = window.scrollY === 0;
// }, { passive: false });

// window.addEventListener('touchmove', (e) => {
//  const touchY = e.touches[0].clientY;
//  const touchYDelta = touchY - lastTouchY;
//  lastTouchY = touchY;

//  if (maybePreventPullToRefresh && touchYDelta > 0) {
//    e.preventDefault(); // ✅ Evita o pull-to-refresh
//  }

//  maybePreventPullToRefresh = false;
//}, { passive: false });


// ✅ Marca carregamento do script
console.log('🟡 main.js carregado em:', new Date().toISOString());

// Aguarda autenticação (até 8s) e já preenche o nome na UI quando disponível
(async function gateBeforeInit() {
  // espera auth:ready ou time-out suave
  if (!localStorage.getItem('nome_usuario')) {
    await Promise.race([
      new Promise(res => window.addEventListener('auth:ready', () => res(true), { once: true })),
      new Promise(res => setTimeout(res, 8000))
    ]);
  }

  const nome =
    localStorage.getItem('nome_usuario') ||
    getNomeUsusario('nome_usuario') || // fallback do seu hash, se vier
    '';

  if (nome) {
    try { localStorage.setItem('nome_usuario', nome); } catch (_) { }
    const el = document.getElementById('nome-usuario');
    if (el) el.textContent = `${nome},`;
  }
})();

async function SalvarCoordenadas(lat, lon) {
  try {
    localStorage.setItem('latitude', lat);
    localStorage.setItem('longitude', lon);
    localStorage.setItem('ultima_captura_localizacao', String(Date.now()));
    console.log('📍 Geolocalização salva no localStorage:', lat, lon);
  } catch (e) {
    console.warn('⚠️ Falha ao usar localStorage. Salvando no IndexedDB.', e);
    await salvarNoIndexedDB(lat, lon);
  }
}

function atualizarMapaELegendaLocalizacao(lat, lon) {
  if (lat == null || lon == null) return;
  if (typeof safeCenterMap === 'function') {
    safeCenterMap(lat, lon);
  } else if (typeof window.centerMap === 'function') {
    window.centerMap(lat, lon);
  }
  if (typeof AtualizarLinkUltimaLocalizacao === 'function') {
    AtualizarLinkUltimaLocalizacao(lat, lon);
  }
}

function salvarNoIndexedDB(lat, lon) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('geoDB', 1);

    request.onupgradeneeded = function (event) {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('coordenadas')) {
        db.createObjectStore('coordenadas', { keyPath: 'id' });
      }
    };

    request.onsuccess = function (event) {
      const db = event.target.result;
      const transaction = db.transaction(['coordenadas'], 'readwrite');
      const store = transaction.objectStore('coordenadas');
      const data = { id: 1, latitude: lat, longitude: lon, timestamp: new Date().toISOString() };
      store.put(data);
      console.log('📍 Geolocalização salva no IndexedDB:', data);
      resolve();
    };

    request.onerror = function (event) {
      console.error('❌ Erro ao abrir o IndexedDB:', event.target.error);
      reject(event.target.error);
    };
  });
}

//async function getLocationByIP() {
//  try {
//    const response = await fetch('http://ip-api.com/json/?fields=status,message,lat,lon');
//    const data = await response.json();
//    
//    if (data.status === 'success') {
//      return { 
//        latitude: data.lat, 
//        longitude: data.lon,
//        source: 'IP' 
//      };
//    } else {
//      throw new Error(data.message || 'Erro ao obter localização por IP');
//    }
//  } catch (error) {
//    console.error('Fallback por IP falhou:', error);
//    return null;
//  }
//}

// main.js
// Fluxo: GPS -> IP -> Manual (Cidade/UF via CityModal)

let capturaLocalizacaoEmAndamento = null;

async function obterGeolocalizacaoComRetries(maxTentativas = 3) {
  if (capturaLocalizacaoEmAndamento) {
    const resultadoEmAndamento = await capturaLocalizacaoEmAndamento;
    if (resultadoEmAndamento !== null && resultadoEmAndamento !== false) {
      return resultadoEmAndamento;
    }
    if (capturaLocalizacaoEmAndamento) {
      return await capturaLocalizacaoEmAndamento;
    }
  }

  capturaLocalizacaoEmAndamento = (async () => {

  const ua = navigator.userAgent || '';

  const logData = {
    timestamp: new Date().toISOString(),
    user_agent: ua,
    device_type: /Android/i.test(ua) ? 'Android' : (/iPhone|iPad|iPod/i.test(ua) ? 'iOS' : 'Desktop'),
    tentativas: [],
    ip: null,
    resultado: null,
    lat: null,
    lon: null,
    source: null,
    cidade_manual: null,
    codigo_ibge: null
  };

  async function gravarLog(extra = {}) {

    try {
      const payload = { ...logData, ...extra };
      await fetch('grava_log_localizacao.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
    } catch (e) {
      console.error('Falha no log:', e);
    }

  }

  async function getLocationByIP() {

    try {

      const response = await fetch('https://ipapi.co/json/');
      const data = await response.json();

      if (data && data.latitude && data.longitude) {
        return {
          latitude: Number(data.latitude),
          longitude: Number(data.longitude),
          ip: data.ip || null,
          accuracy: 5000,  // ~5km (aprox.)
          source: 'IP'
        };
      }

      throw new Error('Dados de IP incompletos');

    } catch (error) {

      console.warn('Fallback por IP falhou:', error);
      return null;
    }

  }

  async function isGeolocationBlocked() {

    // Caso 1: Navegador não suporta a API
    if (!('geolocation' in navigator)) {
      return true;
    }

    // Caso 2: Verifica permissão (onde a API de Permissions é suportada)
    try {
      const permission = await navigator.permissions.query({ name: 'geolocation' });
      return permission.state === 'denied';
    } catch (e) {
      // Caso 3: API de Permissions não suportada (ex: Safari iOS)
      // Assume que pode estar bloqueado e tenta o GPS depois
      return false;
    }

  }
  if (await isGeolocationBlocked()) {
    logData.resultado = 'geolocalizacao_bloqueada';
    logData.source = 'NONE';
    gravarLog();
    return null;
  }
  function capturarPosicaoFresca(usarAltaPrecisao) {
    return new Promise((resolve, reject) => {
      const inicioCaptura = Date.now();
      const latAnterior = localStorage.getItem('latitude');
      const lonAnterior = localStorage.getItem('longitude');
      let watchId = null;
      let finalizado = false;
      let melhorPosicao = null;
      let leiturasRecebidas = 0;
      let timerEstabilizacao = null;
      let timerLimite = null;

      const limpar = () => {
        if (watchId !== null) {
          try { navigator.geolocation.clearWatch(watchId); } catch (_) { }
          watchId = null;
        }
        if (timerEstabilizacao !== null) {
          clearTimeout(timerEstabilizacao);
          timerEstabilizacao = null;
        }
        if (timerLimite !== null) {
          clearTimeout(timerLimite);
          timerLimite = null;
        }
      };

      const concluirSucesso = (pos) => {
        if (finalizado) return;
        finalizado = true;
        limpar();
        resolve(pos);
      };

      const concluirErro = (err) => {
        if (finalizado) return;
        finalizado = true;
        limpar();
        reject(err);
      };

      timerLimite = setTimeout(() => {
        if (melhorPosicao) {
          concluirSucesso(melhorPosicao);
        } else {
          concluirErro({ code: 3, message: 'Timeout ao obter localização.' });
        }
      }, 10000);

      watchId = navigator.geolocation.watchPosition(
        (pos) => {
          if (finalizado) return;

          leiturasRecebidas++;
          const mudouCoordenada =
            latAnterior == null ||
            lonAnterior == null ||
            !Number.isFinite(Number(latAnterior)) ||
            !Number.isFinite(Number(lonAnterior)) ||
            Math.abs(pos.coords.latitude - Number(latAnterior)) > 1e-7 ||
            Math.abs(pos.coords.longitude - Number(lonAnterior)) > 1e-7;
          const timestampAntigo = typeof pos.timestamp === 'number' && pos.timestamp < (inicioCaptura - 2000);

          melhorPosicao = pos;

          if (leiturasRecebidas >= 2 && !timestampAntigo) {
            concluirSucesso(pos);
            return;
          }

          if (mudouCoordenada && !timestampAntigo) {
            concluirSucesso(pos);
            return;
          }

          if (timerEstabilizacao === null) {
            const esperaMs = (timestampAntigo || !mudouCoordenada) ? 2500 : 1500;
            timerEstabilizacao = setTimeout(() => {
              if (melhorPosicao) {
                concluirSucesso(melhorPosicao);
              }
            }, esperaMs);
          }
        },
        (err) => {
          if (finalizado) return;
          if (err && err.code === 1) {
            concluirErro(err);
            return;
          }
          if (melhorPosicao) {
            concluirSucesso(melhorPosicao);
            return;
          }
          concluirErro(err);
        },
        {
          enableHighAccuracy: usarAltaPrecisao,
          timeout: 10000,
          maximumAge: 0
        }
      );
    });
  }

  for (let tentativa = 1; tentativa <= maxTentativas; tentativa++) {

    const tentativaData = {
      numero: tentativa,
      tipo: 'GPS',
      inicio: new Date().toISOString(),
      sucesso: false
    };

    try {

      const usarAltaPrecisao = tentativa === 1;
      const position = await capturarPosicaoFresca(usarAltaPrecisao);

      const lat = position.coords.latitude;
      const lon = position.coords.longitude;

      try {
        await SalvarCoordenadas(lat, lon);
      } catch (e) {
        console.warn('[geo] persistência falhou (segue fluxo):', e);
      }


      tentativaData.fim = new Date().toISOString();
      tentativaData.sucesso = true;
      tentativaData.lat = lat;
      tentativaData.lon = lon;
      tentativaData.accuracy = position.coords.accuracy;
      logData.tentativas.push(tentativaData);
      logData.resultado = 'sucesso_gps';
      logData.source = 'GPS';
      logData.lat = lat;
      logData.lon = lon;


      gravarLog();

      // Já temos lat/lon
      try {
        // 1) atualiza lastKnownCoords
        window.lastKnownCoords = { lat, lon };
        // 2) se o map-script já carregou, centraliza
        // 3) dispara um evento desacoplado (map-script pode ouvir quando quiser)
        document.dispatchEvent(new CustomEvent('geo:updated', {
          detail: {
            lat, lon,
            accuracy: position.coords.accuracy ?? null,
            source: 'GPS' // ou o que couber no seu fluxo
          }
        }));
      } catch (e) {
        console.debug('[geo] pós-persistência (map hook/event) silencioso:', e);
      }

      return {
        latitude: lat,
        longitude: lon,
        accuracy: position.coords.accuracy,
        source: 'GPS'
      };


    } catch (error) {

      tentativaData.fim = new Date().toISOString();
      tentativaData.erro = {
        codigo: error.code,
        mensagem: error.message
      };

      logData.tentativas.push(tentativaData);

      if (error && error.code === 1) {
        logData.resultado = 'permissao_negada';
        logData.source = 'NONE';
        gravarLog();
        return null;
      }

      if (tentativa === maxTentativas) {
        logData.resultado = 'falha_total';
        logData.source = 'NONE';
        gravarLog();
        return null;
      }
    }
  }

  })();

  try {
    return await capturaLocalizacaoEmAndamento;
  } finally {
    capturaLocalizacaoEmAndamento = null;
  }
}


//async function obterGeolocalizacaoComRetries(maxTentativas = 3, atrasoMs = 2000) {
//    if (!('geolocation' in navigator)) {
//        alert('Geolocalização não suportada neste navegador.');
//        return;
//    }
//
//    try {
//        const result = await navigator.permissions.query({ name: 'geolocation' });
//
//        if (result.state === 'denied') {
//            alert('A permissão de geolocalização foi negada pelo usuário. Vá nas configurações do navegador para permitir.');
//            return;
//        }
//
//        let ultimoErro = null; // Guardar o último erro
//
//        for (let tentativa = 1; tentativa <= maxTentativas; tentativa++) {
//            try {
//                const position = await new Promise((resolve, reject) => {
//                    navigator.geolocation.getCurrentPosition(resolve, reject, {
//                        enableHighAccuracy: true,
//                        timeout: 10000,
//                        maximumAge: 60000
//                    });
//                });
//
//                const lat = position.coords.latitude;
//                const lon = position.coords.longitude;
//                await SalvarCoordenadas(lat, lon);
//                console.log(`📍 Localização obtida na tentativa ${tentativa}:`, lat, lon);
//                return;
//
//            } catch (error) {
//                ultimoErro = error; // Guarda o último erro
//                console.warn(`⚠️ Tentativa ${tentativa} falhou:`, error);
//
//                if (tentativa === maxTentativas) {
//                    let motivo = '';
//                    if (error.code === error.PERMISSION_DENIED) {
//                        motivo = 'Permissão negada';
//                    } else if (error.code === error.POSITION_UNAVAILABLE) {
//                        motivo = 'Localização indisponível';
//                    } else if (error.code === error.TIMEOUT) {
//                        motivo = 'Tempo de espera excedido';
//                    } else {
//                        motivo = error.message || 'Erro desconhecido';
//                    }
//                    alert(`Não foi possível obter sua localização após múltiplas tentativas.\nMotivo: ${motivo}`);
//                } else {
//                    await new Promise(resolve => setTimeout(resolve, atrasoMs));
//                }
//            }
//        }
//
//    } catch (err) {
//        console.error('❌ Erro ao verificar permissões de geolocalização:', err);
//    }
//}



// 🔄 Chamada



//  if ('geolocation' in navigator) {
//        navigator.geolocation.getCurrentPosition(
//            position => {
//                const lat = position.coords.latitude;
//                const lon = position.coords.longitude;
//                localStorage.setItem('latitude', lat);
//                localStorage.setItem('longitude', lon);
//                console.log('📍 Geolocalização salva:', lat, lon);
//            },
//            error => {
//                console.warn('❌ Erro na geolocalização:', error);
//
//		alert("não foi possível pegar a geolocalização");
//            },
//            {
//                enableHighAccuracy: true,
//                timeout: 10000,
//                maximumAge: 60000
//            }
//        );
//    }

// ✅ Loga carregamento do main.js

// ✅ Protege inicializações únicas por sessão
if (!sessionStorage.getItem('app_initialized')) {
  sessionStorage.setItem('app_initialized', 'true');

  console.log('🔐 Inicialização principal executada');

  // 📍 Geolocalização (uma vez por sessão)

}



let imagesArray = [];
let suggestionSelected = "";
let selectedPhraseId = 0;
let chipCount = 0;
//-----------cODIGO DE FRASES -----------------------------------------------------------------------------
// o presente código foi desenvolvido por Victor Mammana, com auxílio de chatbots 
const container = document.getElementById('container');
const dropdown = document.getElementById('dropdown');
const maximo_frases = 16;
let frases_montadas;
let tokenIndex = 1;
let previousTokens = [];
velhoDeleteBtn = 'delete_nulo';
var perguntas = []; // Variável global
let resultsActioned = false;

function dataHoraAtualFormatada() {
  const agora = new Date();
  const pad = n => String(n).padStart(2, '0');

  return agora.getFullYear() + '-' +
    pad(agora.getMonth() + 1) + '-' +
    pad(agora.getDate()) + 'T' +
    pad(agora.getHours()) + ':' +
    pad(agora.getMinutes());
}

// const btn = document.getElementById('confirmar-data');
// btn.addEventListener('mousedown', () => {
//   btn.style.transform = 'translateY(1px)';
//   btn.style.boxShadow = '0 1px 2px rgba(0,0,0,0.2), inset 0 0 0 rgba(0,0,0,0)';
// });
// btn.addEventListener('mouseup', () => {
//   btn.style.transform = 'translateY(0)';
//   btn.style.boxShadow = '0 2px 4px rgba(0,0,0,0.2), inset 0 -2px 0 rgba(0,0,0,0.1)';
// });

const inputs = document.querySelectorAll('input');

function handleFormOrder(input) {

  const currentValue = input.value.trim();
  const nextId = input.dataset.next; // Get the ID of the next field

  if (currentValue !== "" && nextId) {
    //alert('Frase selecionada: ' + currentValue);
    const nextInput = document.getElementById(nextId);
    if (nextInput) {
      console.log(nextInput);
      if (nextInput.id == 'data') {
        if (nextInput) {
          nextInput.value = dataHoraAtualFormatada();
          document.getElementById('confirmar-data').disabled = false;
        }
      }
      nextInput.disabled = false; // Enable the next field
    }
  }
}

// botao_confirmar = document.getElementById('confirmar-data');

// botao_confirmar.addEventListener('click', (e) => {

// 	const current = e.currentTarget; // pega o botão clicado
//         const nextInput = document.getElementById(current.dataset.next);
//         if (nextInput) {

//             console.log(nextInput);
//             if (nextInput.id == 'edit_box_pergunta') {

//                         current.style.display = 'none';
//             }
//             nextInput.disabled = false; // Enable the next field
//         }

// });


inputs.forEach(input => {
  input.addEventListener('input', (e) => {
    if (input.value.length > 5) {
      e.preventDefault(); // Prevent form submission
      // handleFormOrder(input)
    }
  });
  input.addEventListener('keypress', (e) => {
    if (e.key === "Enter") {
      e.preventDefault(); // Prevent form submission
      // handleFormOrder(input)
    }
  });
  input.addEventListener('blur', (e) => {
    e.preventDefault(); // Prevent form submission
    // handleFormOrder(input)
  });
});




async function handleMutation(mutation) {
  if (mutation.type === "childList") {
    try {
      // Fetch sugestões de uma API ou outra fonte
      const frases = await fetchFrases();

      if (frases.length > maximo_frases) {
        selectedPhraseId = 0;
        document.getElementById('frases').innerHTML = "<div class='chip_tipo_resultado muitas-frases'>Muitas frases retornadas. Responda mais perguntas para refinar a busca.</div>";
        if (frases.length > 0) {
          document.getElementById('frases').style.display = 'flex';
        }
        resultsActioned = true;
      } else {

        resultsActioned = true;

        // Atualizar o HTML com as frases obtidas
        let velho_id_tipo_resultado = "";

        if (frases.length == 1 && document.getElementById('inputWrapper')) {
          document.getElementById('inputWrapper').remove();
        }

        if (frases.length > 0) {
          document.getElementById('frases').style.display = 'flex';
        }

        let str_tipo_resultado = ""; // Declare no escopo da função do map

        let phrasesHTML = frases.map(frase => {

          if (velho_id_tipo_resultado != frase.id_tipo_resultado_pai) {
            str_tipo_resultado = "<div id='chip-resultado-label' class='form-label'><span>A sua atividade foi classificada como:</span></div><div id='tipo_resultado_" + frase.id_tipo_resultado_pai + "' class='chip_tipo_resultado tipo_classificacao' data-id_acao='" + frase.id_tipo_acao + "'>" + frase.nome_tipo_resultado_pai + "</div>";
          }

          velho_id_tipo_resultado = frase.id_tipo_resultado_pai;

          return "<div class='chip_frase' data-id_acao='" + frase.id_tipo_acao + "' onclick='this.children[0].click();'><input id='radio_" + frase.id_tipo_acao + "' type='radio' name='frases' onclick='handleSelectedPhrase(" + frase.id_tipo_acao + ", \"" + frase.tipo_ultimo_token + "\", \"" + frase.ultimo_token + "\");'/><span>" + frase.phrase + "</span></div>";

        }).join("");

        let warningHTML = "";
        if (previousTokens.length > 0 && previousTokens[0] === 'Distribuição') {
          const isFinalStage = frases.some(f => f.tipo_ultimo_token === 'quantidade');
          if (isFinalStage) {
            warningHTML = `
                            <div id="aviso_distribuicao" style="background-color: #FFF3CD; color: #856404; padding: 15px; border-radius: 8px; margin-top: 15px; border: 1px solid #FFEEBA; display: flex; align-items: center; gap: 10px; font-size: 16px;">
                                <i class="fa-solid fa-circle-exclamation" style="font-size: 24px; color: #856404;"></i>
                                <span><strong style="display:block; margin-bottom:6px;">Atenção</strong>Se este registro de distribuição não estiver sendo realizado no mesmo dia da distribuição, não se esqueça de atualizar o preenchimento do campo data, com a data exata do dia em que foi realizada esta distribuição.</span>
                            </div>
                        `;
          }
        }

        document.getElementById('frases').innerHTML = warningHTML + phrasesHTML + str_tipo_resultado;

      }

    } catch (error) {
      console.error("Erro ao buscar frases:", error);
    }
  }
}

function handleSelectedPhrase(id, tipo_ultimo_token = null, ultimo_token = null) {



  selectedPhraseId = id
  const atividadeRealizada = document.getElementById('atividade-realizada');
  atividadeRealizada.disabled = false;
  atividadeRealizada.addEventListener('keypress', (e) => {
    if (e.key === "Enter") {
      e.preventDefault(); // Prevent form submission
      // handleFormOrder(atividadeRealizada)
    }
  });

  atividadeRealizada.addEventListener('blur', (e) => {
    e.preventDefault(); // Prevent form submission
    // handleFormOrder(atividadeRealizada)
  });


  if(document.getElementById('container').textContent.includes('Preparo')){

    //document.getElementById('lblObsCardapio').textContent = 'Cardápio completo:';

    document.getElementById('lblObsCardapio').style.display = 'none';
    document.getElementById('atividade-realizada').style.display = 'none';

    
  }else{
    document.getElementById('lblObsCardapio').textContent = 'Informe os outros locais (se houver):';

    document.getElementById('lblObsCardapio').style.display = '';
    document.getElementById('atividade-realizada').style.display = '';
  }


  if (
    tipo_ultimo_token == 'quantidade' &&
    document.getElementById("txtQuantidade") == null
  ) {

    const div_legenda_quantidade = document.createElement('div');

    div_legenda_quantidade.id = 'dvLegendaQuantidade';

    div_legenda_quantidade.style.borderRadius = "8px";
    div_legenda_quantidade.style.borderColor = "#24573e";
    div_legenda_quantidade.style.borderWidth = "2px";
    div_legenda_quantidade.style.borderStyle = "solid";
    div_legenda_quantidade.style.backgroundColor = "#2a6347";
    div_legenda_quantidade.style.padding = "10px";
    div_legenda_quantidade.style.color = "white";
    div_legenda_quantidade.style.marginTop = '20px';

    if (document.getElementById('container').textContent.includes('Distribuição')) {
      div_legenda_quantidade.innerHTML = `
              <span id="spQuantidadeToken" style="color: white; font-weight: bold;">
                  Informe a quantidade total de refeições ofertadas:
              </span>`;
    } else {
      div_legenda_quantidade.innerHTML = `
              Informe a quantidade de: <br>
              <span id="spQuantidadeToken" style="color: white; font-weight: bold;">
                  ${ultimo_token}
              </span>`;
    }





    document.getElementById("frases").lastChild.previousElementSibling.before(div_legenda_quantidade);

    const txt_quantitade = document.createElement('input');
    txt_quantitade.id = 'txtQuantidade';
    txt_quantitade.type = 'number';
    txt_quantitade.step = '100';
    txt_quantitade.min = 0;
    txt_quantitade.placeholder = 'Quantidade';
    txt_quantitade.style.marginTop = '10px';

    txt_quantitade.addEventListener('input', (e) => {
      if (e.target.value.length > 4) e.target.value = e.target.value.slice(0, 4);
    });

    document.getElementById("frases").lastChild.previousElementSibling.before(txt_quantitade);

    if (previousTokens.length > 0 && previousTokens[0] === 'Distribuição') {
      const dv_local_distribuicao = document.createElement('div');
      dv_local_distribuicao.id = 'dvLocalDistribuicao';
      dv_local_distribuicao.style.marginTop = '20px';

      const label_local = document.createElement('label');
      label_local.textContent = 'Onde ocorreu a distribuição';
      label_local.className = 'form-label';
      label_local.style.display = 'block';
      label_local.style.fontWeight = 'bold';
      label_local.style.color = 'white';
      label_local.style.backgroundColor = '#2a6347';
      label_local.style.padding = '10px';
      label_local.style.borderRadius = '8px';
      label_local.style.borderColor = '#24573e';
      label_local.style.borderWidth = '2px';
      label_local.style.borderStyle = 'solid';

      const sel_local = document.createElement('select');
      sel_local.id = 'selLocalDistribuicao';
      sel_local.className = 'interno';
      sel_local.style.width = '100%';
      sel_local.style.marginTop = '10px';
      sel_local.style.padding = '10px';
      sel_local.style.borderRadius = '5px';

      const opEmpty = document.createElement('option');
      opEmpty.value = '';
      opEmpty.textContent = 'Selecione uma opção...';
      opEmpty.disabled = true;
      opEmpty.selected = true;

      const op1 = document.createElement('option');
      op1.value = 'Somente na cozinha.';
      op1.textContent = 'Somente na cozinha.';

      const op2 = document.createElement('option');
      op2.value = 'Na cozinha e em outro(s) local(is).';
      op2.textContent = 'Na cozinha e em outro(s) local(is).';

      const op3 = document.createElement('option');
      op3.value = 'Somente em outro(s) local(is).';
      op3.textContent = 'Somente em outro(s) local(is).';

      sel_local.appendChild(opEmpty);
      sel_local.appendChild(op1);
      sel_local.appendChild(op2);
      sel_local.appendChild(op3);

      dv_local_distribuicao.appendChild(label_local);
      dv_local_distribuicao.appendChild(sel_local);

      document.getElementById("frases").lastChild.previousElementSibling.before(dv_local_distribuicao);
    }

    if (previousTokens.length > 0 && previousTokens[0] === 'Preparo') {
      const txt_cardapio_dia = document.createElement('input');
      txt_cardapio_dia.id = 'txtCardapioDia';
      txt_cardapio_dia.type = 'text';
      txt_cardapio_dia.placeholder = 'Cardápio completo';
      txt_cardapio_dia.style.marginTop = '20px';
      document.getElementById("frases").lastChild.previousElementSibling.before(txt_cardapio_dia);
    }


  } else if (
    tipo_ultimo_token != 'quantidade' &&
    document.getElementById("txtQuantidade") != null
  ) {

    document.getElementById("dvLegendaQuantidade").remove();
    document.getElementById("txtQuantidade").remove();
    if (document.getElementById("txtCardapioDia") != null) document.getElementById("txtCardapioDia").remove();
    if (document.getElementById("dvLocalDistribuicao") != null) document.getElementById("dvLocalDistribuicao").remove();
  }


}

// Seleciona o elemento onde deseja monitorar mudanças
const targetElement = document.getElementById("container");

// Configura o observer para detectar adição de filhos
const observer = new MutationObserver((mutationsList, observer) => {
  for (let mutation of mutationsList) {
    handleMutation(mutation); // Chamar a função assíncrona separadamente
  }
});

// Configurações para o observer
const config = {
  childList: true
};

// Inicia a observação
observer.observe(targetElement, config);

// Para encerrar a observação (se necessário):
// observer.disconnect();

document.addEventListener('click', (event) => {
  if (event.target.classList.contains('interno')) {
    return;
  }

  const excludedElement = document.getElementById('dropdown');

  if (!excludedElement.contains(event.target)) {
    // Executa a ação se o clique NÃO for no elemento excluído ou dentro dele
    excludedElement.innerHTML = '';
    excludedElement.style.display = 'none';
  }

});

function showErrorMessage(message) {
  // Verifica se já existe uma mensagem de erro exibida
  let errorContainer = document.getElementById('error-message');
  if (!errorContainer) {
    // Cria um novo elemento para exibir a mensagem de erro
    errorContainer = document.createElement('div');
    errorContainer.id = 'error-message';
    errorContainer.style.position = 'absolute';
    errorContainer.style.top = '10px';
    errorContainer.style.left = '50%';
    errorContainer.style.transform = 'translateX(-50%)';
    errorContainer.style.backgroundColor = '#f8d7da';
    errorContainer.style.color = '#721c24';
    errorContainer.style.padding = '10px';
    errorContainer.style.border = '1px solid #f5c6cb';
    errorContainer.style.borderRadius = '5px';
    errorContainer.style.fontSize = '14px';
    errorContainer.style.zIndex = '1000';
    document.body.appendChild(errorContainer);
  }

  // Atualiza o texto da mensagem de erro
  errorContainer.textContent = message;

  // Remove a mensagem automaticamente após 5 segundos
  setTimeout(() => {
    if (errorContainer) {
      errorContainer.remove();
    }
  }, 5000);
}

function showLoadingIndicator(inputWrapper) {
  // Cria o elemento de carregamento (rodinha)
  const loadingSpinner = document.createElement('div');
  loadingSpinner.id = 'loading-spinner';
  loadingSpinner.classList.add('loading-spinner'); // Use a classe CSS
  loadingSpinner.textContent = '⏳'; // Aqui você pode usar um ícone ou animação CSS
  loadingSpinner.style.marginLeft = '10px'; // Ajuste o estilo como preferir
  inputWrapper.appendChild(loadingSpinner);
}

function hideLoadingIndicator() {
  const loadingSpinner = document.getElementById('loading-spinner');
  if (loadingSpinner) {
    loadingSpinner.remove();
  }
}

async function retorna_perguntas() {
  try {
    const response = await fetch('busca_perguntas.php');

    if (!response.ok) {
      throw new Error('Erro ao buscar perguntas: ' + response.statusText);
    }

    const data = await response.json();

    // Retornar um array de objetos contendo 'nome_pergunta', 'placeholder', 'help'
    return data.map(row => ({
      nome_pergunta: row.nome_pergunta,
      placeholder: row.placeholder,
      help: row.help
    }));
  } catch (error) {
    console.error('Erro:', error);
    return [];
  }
}


function fetchFrases(query) {
  const url = `./php/fetch_frases.php?query=${query}&tokenIndex=${tokenIndex}&previousTokens=${JSON.stringify(previousTokens)}`;

  if (!navigator.onLine) {
    console.warn("Sem conexão com a internet. Usando IndexedDB.");
    return fetchPhrasesFromIndexedDB()
      .then((result) => {
        let filteredData = [];

        if (previousTokens.length > 0) {
          filteredData = result.filter((data) => data.phrase.startsWith(previousTokens.join(' ')));
        }
        return filteredData;
      })
      .catch((error) => {
        console.error('Erro ao consultar IndexedDB (frases):', error);
        throw error;
      });
  }

  // Se online, faz o fetch normalmente
  return fetch(url)
    .then((res) => {
      if (!res.ok) {
        throw new Error(`Erro na resposta de frases do servidor: ${res.status}`);
      }
      return res.json();
    })
    .catch((error) => {
      console.error('Erro no fetch:', error);
      throw error;
    });
}

function fetchTokensFromIndexedDB() {
  return new Promise((resolve, reject) => {
    openDatabase('TokensDB', 1, upgradeTokensDB)
      .then((db) => {
        const transaction = db.transaction(['tokens'], 'readonly');
        const objectStore = transaction.objectStore('tokens');
        const request = objectStore.getAll();

        request.onsuccess = (event) => {
          resolve(event.target.result); // Resolve with the fetched data
        };

        request.onerror = () => {
          reject('Error fetching data from IndexedDB');
        };
      })
      .catch((error) => reject(error));
  });
}

function fetchPhrasesFromIndexedDB() {
  return new Promise((resolve, reject) => {
    openDatabase('PhrasesDB', 1, upgradeTokensDB)
      .then((db) => {
        const transaction = db.transaction(['phrases'], 'readonly');
        const objectStore = transaction.objectStore('phrases');
        const request = objectStore.getAll();

        request.onsuccess = (event) => {
          resolve(event.target.result); // Resolve with the fetched data
        };

        request.onerror = () => {
          reject('Error fetching data from IndexedDB');
        };
      })
      .catch((error) => reject(error));
  });
}




function fetchSuggestions(query) {
  const url = `./php/fetch_tokens_chip.php?query=${query}&tokenIndex=${tokenIndex}&previousTokens=${JSON.stringify(previousTokens)}`;
  if (!navigator.onLine) {
    return fetchTokensFromIndexedDB()
      .then((tokensDbData) => {
        //-------------------------------------------------------------
        const frases = tokensDbData[0].tokens.frases
        const tokens = tokensDbData[0].tokens.tokens
        // Step 1: Construct 'phrase' for each id_tipo_acao
        const phrases = frases.reduce((acc, frase) => {
          const token = tokens.find(t => t.id_chave_token === frase.id_token);
          if (token) {
            const key = frase.id_tipo_acao;
            acc[key] = acc[key] || [];
            acc[key].push({ ordem: frase.ordem, nome_token: token.nome_token });
          }
          return acc;
        }, {});

        // Format phrases and filter by the LIKE condition
        const searchPattern = previousTokens.length === 0 ? "" : previousTokens.join(" "); // Example LIKE pattern
        const matchingTipoAcao = Object.entries(phrases)
          .filter(([_, tokens]) => {
            const phrase = tokens
              .sort((a, b) => a.ordem - b.ordem)
              .map(t => t.nome_token)
              .join(' ');
            return phrase.startsWith(searchPattern.replace('%', '')); // Simulate LIKE
          })
          .map(([id_tipo_acao]) => parseInt(id_tipo_acao));

        // Step 2: Filter frases and join with tokens
        const ordem = tokenIndex; // Example "ordem"
        const result = frases
          .filter(f => f.ordem === ordem && matchingTipoAcao.includes(f.id_tipo_acao))
          .map(f => {
            const token = tokens.find(t => t.id_chave_token === f.id_token);
            return token ? token.nome_token : null;
          })
          .filter(nome_token => nome_token);
        const resultList = [...new Set(result)];
        const resultListFiltered = resultList.filter((x) => x.startsWith(query))

        return { tokens: resultListFiltered };
      })
      .catch((error) => {
        console.error(error);
      });
  }

  // Se online, faz o fetch normalmente
  return fetch(url)
    .then((res) => {
      if (!res.ok) {
        throw new Error(`Erro na resposta de tokens do servidor: ${res.status}`);
      }
      return res.json();
    }).then(data => {
      return data
    })
    .catch((error) => {
      console.error('Erro no fetch:', error);
      throw error;
    });
}

function createChip(token) {
  const chip = document.createElement('div');
  chip.className = 'chip';
  document.querySelectorAll('.delete').forEach(el => el.style.display = 'none');
  const deleteBtn = document.createElement('div');
  deleteBtn.id = 'delete_' + tokenIndex;
  velhoDeleteBtn = 'delete_' + (tokenIndex - 1); // sem parenteses dah NaN
  if (velhoDeleteBtn == 'delete_0') {
    velhoDeleteBtn = 'delete_nulo';
  }
  deleteBtn.setAttribute('data-anterior', velhoDeleteBtn);
  chip.setAttribute('data-companion', deleteBtn.id);
  deleteBtn.className = 'delete';
  deleteBtn.innerHTML = 'X';
  deleteBtn.onclick = () => {
    if (deleteBtn.getAttribute("data-anterior") != "delete_nulo") {
      document.getElementById(deleteBtn.getAttribute('data-anterior')).style.display = 'flex';
    }
    chip.remove();
    previousTokens.pop();
    tokenIndex--;
    selectedPhraseId = "";
    chipCount--;
    updateInputPosition();
  };

  chip.innerHTML = "<div class='token'>" + token + "</div>";
  chip.appendChild(deleteBtn);
  container.appendChild(chip);
  chipCount++;
}

function handleQuestion(chipCount) {
  const inputWrapper = document.getElementById('pergunta')

  if (chipCount === 1) {
    inputWrapper.innerHTML = "<div id='pergunta' class='interno'>Test 1</div>"
  }

}

function updateInputPosition() {


  if (document.getElementById("txtQuantidade") != null) {
    document.getElementById("dvLegendaQuantidade").remove();
    document.getElementById("txtQuantidade").remove();
  }

  let pergunta;
  let placeholder;


  if (tokenIndex == 1) {
    velhoDeleteBtn = 'delete_nulo';
  }

  if (document.getElementById("inputWrapper")) {
    document.getElementById("inputWrapper").remove();
  }
  const inputWrapper = document.createElement('div');
  inputWrapper.classList = 'input-wrapper form-label';
  inputWrapper.id = 'inputWrapper';

  if (perguntas.length > 0 && tokenIndex <= perguntas.length) {
    pergunta = perguntas[tokenIndex - 1].nome_pergunta;
    placeholder = perguntas[tokenIndex - 1].placeholder;
  } else {
    pergunta = 'Frase que melhor descreve essa ação';
    placeholder = '[Lista frases relacionadas]';
  }


  const input = document.createElement('input');
  input.id = 'edit_box_pergunta';
  input.type = 'text';
  input.className = 'interno';
  input.placeholder = placeholder;
  // input.disabled = resultsActioned ? false : true;
  input.dataNext = "atividade-realizada"



  let handleInput = async () => {
    try {
      showLoadingIndicator(inputWrapper); // Mostra o indicador de carregamento
      const suggestions_full = await fetchSuggestions(input.value.toLowerCase());

      const suggestions = suggestions_full.tokens;
      const frases = suggestions_full.phrases;

      if (suggestions.length === 0) {
        //input.value = input.value.slice(0, -1).toLowerCase(); // Atualiza o valor do input se necessário
      } else {
        showDropdown(suggestions, input, inputWrapper);
      }
    } catch (error) {
      console.error('Erro ao buscar sugestões:', error);
      showErrorMessage('Erro de conexão. Por favor, verifique sua rede.');
    } finally {
      hideLoadingIndicator(); // Sempre esconde o indicador, mesmo que haja erro
    }
  };


  input.oninput = async (event) => {
    //input.value = input.value.toLowerCase();
    handleInput(event);
  };
  input.onclick = async (event) => {
    //input.value = input.value.toLowerCase();
    handleInput(event);
  };


  document.getElementById('lblObsCardapio').style.display = 'none';
  document.getElementById('atividade-realizada').style.display = 'none';

/*   if(document.getElementById('container').textContent.includes('Preparo')){

    //document.getElementById('lblObsCardapio').textContent = 'Cardápio completo:';

    document.getElementById('lblObsCardapio').style.display = 'none';
    document.getElementById('atividade-realizada').style.display = 'none';

    
  }else{
    document.getElementById('lblObsCardapio').textContent = 'Observações:';

    document.getElementById('lblObsCardapio').style.display = '';
    document.getElementById('atividade-realizada').style.display = '';
  }

  if(document.getElementById('container').textContent == ''){
    document.getElementById('lblObsCardapio').style.display = 'none';
    document.getElementById('atividade-realizada').style.display = 'none';
  } */

  if (chipCount === 1) {


    if (
      document.getElementById('container').textContent.includes('Preparo') ||
      document.getElementById('container').textContent.includes('Oferta') ||
      document.getElementById('container').textContent.includes('Distribuição')
    ) {

      inputWrapper.innerHTML = "<div id='pergunta' class='interno form-label'>Informe o tipo de refeição</div>"

    } else if (document.getElementById('container').textContent.includes('Recebimento')) {

      inputWrapper.innerHTML = "<div id='pergunta' class='interno form-label'>Selecione o ingrediente que recebeu</div>"

    } else {
      // inputWrapper.innerHTML = "<div id='pergunta' class='interno form-label'>Selecione a entidade</div>"
    }


    // inputWrapper.innerHTML = "<div id='pergunta' class='interno form-label'>Sobre quem ou o que você agiu</div>"

  } else if (chipCount === 2) {


    if (document.getElementById('container').textContent.includes('Preparo')) {

      inputWrapper.innerHTML = "<div id='pergunta' class='interno form-label'>Selecione o prato principal (mistura)</div>"

    } else if (document.getElementById('container').textContent.includes('Recebimento')) {

      //  inputWrapper.innerHTML = "<div id='pergunta' class='interno form-label'>Selecione a unidade de medida da quantidade que será informada</div>"

    } else if (document.getElementById('container').textContent.includes('Oferta')) {

      inputWrapper.innerHTML = "<div id='pergunta' class='interno form-label'>Selecione o prato servido</div>"

    } else {
      // inputWrapper.innerHTML = "<div id='pergunta' class='interno form-label'>Informe o nome do curso</div>"
    }


    // inputWrapper.innerHTML = "<div id='pergunta' class='interno form-label'>Que caracteristicas você percebe no objeto da sua ação</div>"


  } else if (chipCount === 3) {

    if (document.getElementById('container').textContent.includes('Preparo')) {

      inputWrapper.innerHTML = "<div id='pergunta' class='interno form-label'>Selecione o principal ingrediente utilizado no preparo</div>"

    } else if (document.getElementById('container').textContent.includes('Recebimento')) {

      //  inputWrapper.innerHTML = "<div id='pergunta' class='interno form-label'>Informe a quantidade média que recebeu</div>"

    } else {
      // inputWrapper.innerHTML = "<div id='pergunta' class='interno form-label'>Informe o nome do instrutor</div>"
    }

    // inputWrapper.innerHTML = "<div id='pergunta' class='interno form-label'>Indique um destino ou finalidade da sua ação</div>"
  }
  else if (chipCount === 4) {

    if (document.getElementById('container').textContent.includes('Preparo')) {

      inputWrapper.innerHTML = "<div id='pergunta' class='interno form-label'>Informe a quantidade média que utilizou</div>"

    } else {
      inputWrapper.innerHTML = "<div id='pergunta' class='interno form-label'>Informe o nome do parceiro</div>"
    }

    // inputWrapper.innerHTML = "<div id='pergunta' class='interno form-label'>Indique as caracteristicas desse destino ou finalidade</div>"
  }
  else {
    // pergunta = 'Qual foi a sua ação';
    pergunta = 'Selecione a atividade que deseja registrar';
    placeholder = 'Digite Aqui...';
    inputWrapper.innerHTML = "<div id='pergunta' class='interno form-label'>" + pergunta + "</div>"
  }

  inputWrapper.appendChild(input);
  container.appendChild(inputWrapper);
  input.focus();
}

function showDropdown(suggestions, input, inputWrapper) {
  document.getElementById('frases').style.opacity = "0.5";
  dropdown.innerHTML = '';
  suggestions.forEach(token => {
    const item = document.createElement('div');
    item.textContent = token;
    item.onclick = () => {
      previousTokens.push(token);
      createChip(token);

      if (tokenIndex == 1) document.getElementById('nome-atividade').value = token;

      dropdown.style.display = 'none';
      inputWrapper.remove();
      tokenIndex++;
      document.getElementById('frases').style.opacity = "1.0";
      if (tokenIndex <= 5) {
        updateInputPosition();
      }
    };
    dropdown.appendChild(item);
  });

  const rect = inputWrapper.getBoundingClientRect();
  dropdown.style.top = `${rect.bottom + window.scrollY}px`;
  dropdown.style.left = `${rect.left}px`;
  dropdown.style.display = 'block';
}

updateInputPosition();

async function carregarPerguntas() {
  try {
    // Tentar buscar perguntas pela internet
    perguntas = await retorna_perguntas(); // Aguardar a resolução da Promise da função retorna_perguntas
    document.getElementById('pergunta').innerHTML = perguntas[0].nome_pergunta;
    document.getElementById('edit_box_pergunta').placeholder = perguntas[0].placeholder;
  } catch (error) {
    console.warn('Falha ao buscar perguntas pela internet, tentando carregar do IndexedDB...', error);

    // Tentar carregar perguntas do IndexedDB
    try {
      const db = await openIndexedDB(); // Abre a conexão com o IndexedDB
      const transaction = db.transaction('perguntas', 'readonly');
      const store = transaction.objectStore('perguntas');

      // Obter todas as perguntas do IndexedDB
      const perguntasIndexedDB = await new Promise((resolve, reject) => {
        const request = store.getAll();
        request.onsuccess = () => {
          if (request.result.length > 0) {
            resolve(request.result);
          } else {
            reject(new Error('Elemento "perguntas" não encontrado no IndexedDB.'));
          }
        };
        request.onerror = () => reject(new Error('Erro ao acessar o IndexedDB.'));
      });

      perguntas = perguntasIndexedDB;
      document.getElementById('pergunta').innerHTML = perguntas[0].nome_pergunta;
      document.getElementById('edit_box_pergunta').placeholder = perguntas[0].placeholder;
    } catch (indexedDBError) {
      console.error('Erro ao carregar perguntas do IndexedDB:', indexedDBError);
    }
  }
}
//--------------------------------Main JS----------------------------------------------------------------------
function showLoading() {
  document.getElementById("loading").style.display = "block";
}

// Esconde o div loading
function hideLoading() {
  document.getElementById("loading").style.display = "none";
}

// Pegar o nome do usuaurio do Hash
function getNomeUsusario(param) {
  const urlParams = new URLSearchParams(window.location.search);
  return urlParams.get(param) ? urlParams.get(param).replaceAll('_', ' ') : "";
}

// // Pegar nome do usario do Hash e salvar no localstorage na carrega de pagina
// window.addEventListener('load', function () {
//     let nomeUsuario = "";
//     if (localStorage.getItem('nome_usuario')) {
//         nomeUsuario = localStorage.setItem('nome_usuario', nomeUsuario);
//         document.getElementById('nome-usuario').innerText = `${nomeUsuario},`;
//     }
// })


//Config de Service worker

// ✅ Registro e gerenciamento do Service Worker
if ('serviceWorker' in navigator) {
  //     navigator.serviceWorker.register('/' + DIRETORIO_PROJETO + '/sw.php')
  navigator.serviceWorker.register(
    apiUrl('/sw.php?v=' + encodeURIComponent(window.APP_VERSION))
  )
    .then(reg => {
      console.log('✅ Service Worker registrado:', reg);

      let alreadyRefreshed = false;

      // 🔄 Força recarregamento quando o novo SW assumir controle
      if (navigator.serviceWorker.controller) {
        navigator.serviceWorker.addEventListener('controllerchange', () => {
          if (!alreadyRefreshed) {
            alreadyRefreshed = true;
            console.log('🔄 Novo SW assumiu controle, recarregando...');
            setTimeout(() => location.reload(), 500); // delay opcional
          }
        });
      }

      // ⚠️ Se já há um SW em espera (nova versão), você pode ativá-lo agora:
      if (reg.waiting) {
        console.log('⚠️ SW em espera detectado. Solicitando ativação imediata.');
        reg.waiting.postMessage({ type: 'SKIP_WAITING' });
        return;
      }

      // 🛠️ Se está instalando agora
      if (reg.installing) {
        reg.installing.addEventListener('statechange', event => {
          if (event.target.state === 'installed' && navigator.serviceWorker.controller) {
            console.log('⚡ Atualização instalada e pronta.');
          }
        });
      }

      // 🔎 Detecta uma nova versão
      reg.addEventListener('updatefound', () => {
        const newSW = reg.installing;
        if (newSW) {
          newSW.addEventListener('statechange', () => {
            if (newSW.state === 'installed' && navigator.serviceWorker.controller) {
              console.log('⚡ Nova versão disponível e instalada.');
              // Opcional: ativar imediatamente
              newSW.postMessage({ type: 'SKIP_WAITING' });
            }
          });
        }
      });

      // ✅ Solicita versão ativa do cache (opcional)
      if (navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'GET_VERSION' });
      }
    })
    .catch(err => console.error('💥 Erro ao registrar Service Worker:', err));

  // 🎧 Recebe mensagens do SW (como versão do cache)
  navigator.serviceWorker.addEventListener('message', event => {
    if (event.data && event.data.version) {
      console.log('📦 Versão do cache ativa:', event.data.version);
      // Se quiser, pode mostrar na UI ou armazenar localmente
    }
  });
}






// Verificar se aparelho é Mobile
function isMobileDevice() {
  return /Mobi|Android/i.test(navigator.userAgent);
}

// Ligar Camera
function openCamera() {
  if (isMobileDevice()) {
    document.getElementById("cameraInput2").click()
  } else {
    const video = document.getElementById('cameraStream');
    const constraints = {
      video: {
        facingMode: 'environment'
      }
    };

    navigator.mediaDevices.getUserMedia(constraints)
      .then((stream) => {
        video.srcObject = stream;
        video.style.display = 'block';
        video.addEventListener('click', captureImage);
      })
      .catch((err) => {
        console.error('Error accessing camera: ', err);
      });
  }


}
/**
 * Comprime imagens grandes (2MB+) para um tamanho máximo (ex.: 500KB)
 * @param {File} file - Arquivo original
 * @param {number} [maxSizeBytes=500000] - Tamanho máximo em bytes (opcional)
 * @returns {Promise<File>} - Imagem comprimida como File (não Blob)
 */

async function compressImage(file) {
  const MAX_SIZE_BYTES = 500 * 1024; // 500KB
  const MAX_WIDTH = 1600;            // Aumentei para preservar detalhes
  const MAX_HEIGHT = 1600;           // Aumentei para preservar detalhes
  const MIN_QUALITY = 0.6;           // Limite mínimo de qualidade

  // Carrega a imagem
  const img = await new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.src = URL.createObjectURL(file);
  });

  // Calcula o ratio (sem ampliar)
  const ratio = Math.min(
    1,
    MAX_WIDTH / img.width,
    MAX_HEIGHT / img.height
  );

  // Redimensiona apenas se necessário
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  // Se a imagem já é pequena, usa o tamanho original
  if (ratio >= 1) {
    canvas.width = img.width;
    canvas.height = img.height;
  } else {
    canvas.width = Math.floor(img.width * ratio);
    canvas.height = Math.floor(img.height * ratio);
  }

  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

  // Otimização inteligente:
  // 1. Primeiro tenta com qualidade mais alta
  // 2. Só reduz dimensões se realmente necessário
  let quality = 0.85; // Começa com qualidade alta

  // Primeira tentativa com qualidade alta
  let blob = await new Promise(resolve =>
    canvas.toBlob(resolve, 'image/jpeg', quality)
  );

  // Se ainda grande, reduz qualidade gradualmente (até 60%)
  while (blob.size > MAX_SIZE_BYTES && quality > MIN_QUALITY) {
    quality -= 0.05;
    blob = await new Promise(resolve =>
      canvas.toBlob(resolve, 'image/jpeg', quality)
    );
  }

  // Se ainda grande após reduzir qualidade, tenta redimensionar um pouco mais
  if (blob.size > MAX_SIZE_BYTES && ratio > 0.5) {
    const newRatio = ratio * 0.9; // Reduz apenas 10% do ratio original
    canvas.width = Math.floor(img.width * newRatio);
    canvas.height = Math.floor(img.height * newRatio);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

    blob = await new Promise(resolve =>
      canvas.toBlob(resolve, 'image/jpeg', 0.7) // Qualidade média
    );
  }

  // Fallback para WebP (se suportado)
  if (blob.size > MAX_SIZE_BYTES && await supportsWebP()) {
    blob = await new Promise(resolve =>
      canvas.toBlob(resolve, 'image/webp', 0.75) // Qualidade um pouco maior
    );
  }
  //  alert('Tamanho final:'+ (blob.size / 1024).toFixed(1)+ 'KB'+
  //              'Dimensões:'+ canvas.width+ 'x'+ canvas.height+
  //              'Qualidade:'+ quality + ' filename: '+file.name);

  console.log('Tamanho final:', (blob.size / 1024).toFixed(1), 'KB',
    'Dimensões:', canvas.width, 'x', canvas.height,
    'Qualidade:', quality);

  return new File([blob], file.name, {
    type: blob.type,
    lastModified: Date.now()
  });
}

//async function compressImage(file) {
//  const MAX_SIZE_BYTES = 500 * 1024; // 500KB
//  const MAX_WIDTH = 1000;             // Largura máxima desejada
//  const MAX_HEIGHT = 1000;            // Altura máxima desejada
//
//  // Carrega a imagem
//  const img = await new Promise((resolve) => {
//    const img = new Image();
//    img.onload = () => resolve(img);
//    img.src = URL.createObjectURL(file);
//  });
//
//  // Calcula o ratio SEMPRE <= 1 (evita aumento)
//  const ratio = Math.min(
//    1,                              // ← Garante que a imagem não será ampliada
//    MAX_WIDTH / img.width,
//    MAX_HEIGHT / img.height
//  );
//
//  // Redimensiona
//  const canvas = document.createElement('canvas');
//  const ctx = canvas.getContext('2d');
//  canvas.width = Math.floor(img.width * ratio);
//  canvas.height = Math.floor(img.height * ratio);
//  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
//
//  // Comprime (JPEG 70% → 50% se necessário)
//  let quality = 0.7;
//  let blob = await new Promise(resolve =>
//    canvas.toBlob(resolve, 'image/jpeg', quality)
//  );
//
//  // Reduz qualidade progressivamente (se ainda estiver grande)
//  while (blob.size > MAX_SIZE_BYTES && quality > 0.5) {
//    quality -= 0.05;
//    blob = await new Promise(resolve =>
//      canvas.toBlob(resolve, 'image/jpeg', quality)
//    );
//  }
//
//  // Fallback para WebP (se suportado e JPEG ainda grande)
//  if (blob.size > MAX_SIZE_BYTES && await supportsWebP()) {
//    blob = await new Promise(resolve =>
//      canvas.toBlob(resolve, 'image/webp', 0.7)
//    );
//  }
//
//  return new File([blob], file.name, {
//    type: blob.type,
//    lastModified: Date.now()
//  });
//}

//async function compressImage(file, maxSizeBytes = 500000) {
//  // Converte File para Blob (para processamento)
//  const blob = await new Promise(resolve => {
//    const reader = new FileReader();
//    reader.onload = () => resolve(new Blob([reader.result], { type: file.type }));
//    reader.readAsArrayBuffer(file);
//  });
//
//  // Redimensiona e comprime (usando as funções auxiliares abaixo)
//  const compressedBlob = await compressImageToSize(blob, maxSizeBytes, 1000, 1000);
//  
//  // Converte Blob de volta para File (mantendo o nome original)
//  return new File([compressedBlob], file.name, {
//    type: compressedBlob.type,
//    lastModified: Date.now()
//  });
//}

async function compressImageToSize(blob, maxSizeBytes, maxWidth, maxHeight) {
  const img = await loadImage(blob);
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');

  // Reduz dimensões
  const { width, height } = calculateNewSize(img.width, img.height, maxWidth, maxHeight);
  canvas.width = width;
  canvas.height = height;
  ctx.drawImage(img, 0, 0, width, height);

  // Tenta JPEG (75% → 50%)
  let compressedBlob = await tryCompress(canvas, 'image/jpeg', maxSizeBytes, 0.75);

  // Fallback para WebP
  if (compressedBlob.size > maxSizeBytes && await supportsWebP()) {
    compressedBlob = await tryCompress(canvas, 'image/webp', maxSizeBytes, 0.75);
  }

  return compressedBlob;
}

function loadImage(blob) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.src = URL.createObjectURL(blob);
  });
}

function calculateNewSize(originalWidth, originalHeight, maxWidth, maxHeight) {
  const ratio = Math.min(maxWidth / originalWidth, maxHeight / originalHeight);
  return {
    width: Math.floor(originalWidth * ratio),
    height: Math.floor(originalHeight * ratio)
  };
}

async function tryCompress(canvas, mimeType, maxSizeBytes, initialQuality = 0.75, maxAttempts = 3) {
  let quality = initialQuality;
  let blob = await canvasToBlob(canvas, mimeType, quality);

  for (let i = 0; i < maxAttempts && blob.size > maxSizeBytes && quality >= 0.5; i++) {
    quality -= 0.1;
    blob = await canvasToBlob(canvas, mimeType, quality);
    console.log(`Tentativa ${i + 1}: qualidade ${quality.toFixed(2)}, tamanho: ${(blob.size / 1024).toFixed(1)} KB`);
  }

  return blob;
}

function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve) => {
    canvas.toBlob(resolve, mimeType, quality);
  });
}

function supportsWebP() {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = 'data:image/webp;base64,UklGRh4AAABXRUJQVlA4TBEAAAAvAAAAAAfQ//73v/+BiOh/AAA=';
  });
}

function captureImage() {
  const video = document.getElementById('cameraStream');
  const canvas = document.getElementById('cameraCanvas');
  const context = canvas.getContext('2d');

  // Para a câmera e esconde o vídeo
  video.srcObject.getTracks().forEach(track => track.stop());
  video.style.display = 'none';

  // Detecta orientação (mobile)
  //    const isPortrait = window.matchMedia('(orientation: portrait)').matches;

  // Ajusta dimensões do canvas (inverte se portrait)
  //    canvas.width = isPortrait ? video.videoHeight : video.videoWidth;
  //    canvas.height = isPortrait ? video.videoWidth : video.videoHeight;

  // Rotaciona e desenha a imagem
  context.clearRect(0, 0, canvas.width, canvas.height);
  //   if (isPortrait) {
  //       context.translate(canvas.width / 2, canvas.height / 2);
  //       context.rotate(Math.PI / 2);
  //       context.drawImage(video, -video.videoWidth / 2, -video.videoHeight / 2, video.videoWidth, video.videoHeight);
  //   } else {
  //       context.drawImage(video, 0, 0, canvas.width, canvas.height);
  //   }

  canvas.toBlob((blob) => {
    const file = new File([blob], 'captured-image.png', { type: 'image/png' });
    imagesArray = [file];
    displayImagePreview(file);
  }, 'image/png');
}


//// Captura imagem de camera
//function captureImage() {
//    const video = document.getElementById('cameraStream');
//    const canvas = document.getElementById('cameraCanvas');
//    const context = canvas.getContext('2d');
//
//    canvas.width = video.videoWidth;
//    canvas.height = video.videoHeight;
//    context.drawImage(video, 0, 0, canvas.width, canvas.height);
//
//    video.srcObject.getTracks().forEach(track => track.stop());
//
//    video.style.display = 'none';
//
//    const dataURL = canvas.toDataURL('image/png');
//
//    // Convert dataURL to a File object
//    fetch(dataURL)
//        .then(res => res.blob())
//        .then(blob => {
//            const file = new File([blob], 'captured-image.png', {
//                type: 'image/png'
//            });
//		//alert(`Imagem capturada tem ${file.size} bytes (${(file.size/1024).toFixed(1)} KB)`);
//            imagesArray = [file]; // Replace previous image with the new one
//            displayImagePreview(file);
//        });
//}

function addImageToArray(event) {
  const files = event.target.files;
  if (files.length > 0) {
    const file = files[0];
    if (!file.type.includes("image/")) {
      alert("O arquivo não é uma imagem");
      return;
    } else {
      imagesArray = [file];
      displayImagePreview(file);
      event.target.value = '';
    }
  }
}


// Pegar imagem e verificar se o arquivo é imagem
//function addImageToArray(event) {
//    const files = event.target.files;
//    if (files.length > 0) {
//        const file = files[0];
//        if (!file.type.includes("image/")) {
//            alert("O arquivo não é uma imagem");
//            return;
//        } else {
//		           // alert(`Imagem selecionada tem ${file.size} bytes (${(file.size / 1024).toFixed(1)} KB)`); // ← AQUI
//            imagesArray = [file]; // Replace previous image with the new one
//            displayImagePreview(file);
//
//            // Clear the input value to allow re-upload of the same file
//            event.target.value = '';
//        }
//
//    }
//}

// Mostrar imagem na tela
function displayImagePreview(file) {
  const container = document.getElementById('imagePreviews');
  if (!container) {
    console.warn('[preview] container #imagePreviews não encontrado');
    return;
  }

  // zera o conteúdo
  container.innerHTML = '';

  // garante que é Blob/File
  if (!(file instanceof Blob)) {
    console.warn('[preview] parâmetro não é Blob/File. Recebi:', file);
    return;
  }

  // cria <img> e estilos
  const img = document.createElement('img');
  img.alt = file.name || 'imagem';
  img.style.display = 'block';
  img.style.width = '100%';
  img.style.height = '100%';
  img.style.margin = '0px auto 2rem auto';
  img.style.objectFit = 'contain';

  // fallback 1: ObjectURL (mais robusto e instantâneo)
  try {
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      // opcional: marca que carregou
      img.dataset.loaded = '1';
    };
    img.onerror = (e) => {
      console.warn('[preview] erro com ObjectURL, tentando FileReader', e);
      carregarViaFileReader();
    };
    img.src = url;
    container.appendChild(img);
  } catch (err) {
    console.warn('[preview] ObjectURL falhou, tentando FileReader', err);
    carregarViaFileReader();
  }

  // fallback 2: FileReader (caso ObjectURL falhe/erro)
  function carregarViaFileReader() {
    const reader = new FileReader();
    reader.onload = (e) => {
      img.src = e.target.result;
      if (!img.isConnected) container.appendChild(img);
    };
    reader.onerror = (e) => {
      console.error('[preview] FileReader onerror', e);
      // mostra um placeholder simples para não ficar "em branco"
      const msg = document.createElement('div');
      msg.textContent = 'Não foi possível exibir o preview da imagem.';
      msg.style.color = 'red';
      msg.style.padding = '8px';
      container.appendChild(msg);
    };
    try {
      reader.readAsDataURL(file);
    } catch (e) {
      console.error('[preview] readAsDataURL falhou', e);
    }
  }
}



function showCustomAlert() {
  document.getElementById('customModal').style.display = 'block';
}

// Pop-up de Camera/Buscar Imagem
function closeCustomAlert() {
  document.getElementById('customModal').style.display = 'none';
}

// Fechar o pop-upde imagem
function promptUserForAction() {
  document.getElementById('dvFundoNotificationBox').style.display = 'flex';
  document.getElementById('notificationBox').style.display = 'block';

}

// Function to hide the small notification box
function hideNotification() {
  document.getElementById('dvFundoNotificationBox').style.display = 'none';
  document.getElementById('notificationBox').style.display = 'none';
}

let origemFotoSelecionada = 'arquivo';

function handleChoice(choice, ev) {
  if (choice === 'camera') {
    origemFotoSelecionada = 'camera_app';
  } else {
    origemFotoSelecionada = 'arquivo';
  }

  // Garante user-activation se vier de <a> ou <button> dentro de <form>
  if (ev?.preventDefault) ev.preventDefault();

  const galleryInput = document.getElementById('fileInput');
  const cameraInput = document.getElementById('cameraInput2');

  if (!galleryInput || !cameraInput) {
    console.warn('[image] inputs não encontrados (#fileInput / #cameraInput2)');
    try { hideNotification(); } catch { }
    return;
  }

  // 1) Inputs não podem estar disabled (alguns browsers ignoram click())
  galleryInput.disabled = false;
  cameraInput.disabled = false;

  // 2) Proteções de estilo (caso alguém tenha reintroduzido display:none por engano)
  //    -> offscreen é mais confiável que display:none
  const ensureOffscreen = (inp) => {
    const st = inp.style;
    if (getComputedStyle(inp).display === 'none') {
      st.display = 'block';
      st.position = 'fixed';
      st.left = '-9999px';
      st.top = '-9999px';
      st.width = '1px';
      st.height = '1px';
      st.opacity = '0';
      st.pointerEvents = 'none';
    }
  };
  ensureOffscreen(galleryInput);
  ensureOffscreen(cameraInput);

  // 3) Para evitar “matar” o picker, feche a notificação só após o 'change'
  const closeAfterPick = () => {
    galleryInput.removeEventListener('change', closeAfterPick);
    cameraInput.removeEventListener('change', closeAfterPick);
    try { hideNotification(); } catch { }
  };

  if (choice === 'folder') {
    // 4) Galeria NUNCA usa capture; reforça accept
    galleryInput.removeAttribute('capture');
    galleryInput.setAttribute('accept', 'image/*');

    // 5) Reset para garantir disparo do 'change' mesmo escolhendo o mesmo arquivo
    galleryInput.value = '';

    // 6) Listener único só para fechar depois da escolha/cancelamento
    galleryInput.addEventListener('change', closeAfterPick, { once: true });

    // 7) Clique SÍNCRONO no mesmo tick do gesto do usuário
    //    (opcional: fallback iOS com setTimeout 0 se ainda falhar)
    try {
      galleryInput.click();
    } catch (e) {
      // Fallback opcional (descomente se necessário em iOS antigos)
      // setTimeout(() => galleryInput.click(), 0);
      console.warn('[image] click() na galeria falhou:', e);
    }

  } else if (choice === 'camera') {
    if (isMobileDevice()) {
      // 8) Mobile: usa <input capture="environment"> definido no HTML
      cameraInput.value = '';
      cameraInput.addEventListener('change', closeAfterPick, { once: true });
      try {
        cameraInput.click();
      } catch (e) {
        // Fallback opcional
        // setTimeout(() => cameraInput.click(), 0);
        console.warn('[image] click() na câmera (input) falhou:', e);
      }
    } else {
      // 9) Desktop: fluxo getUserMedia já existente (preview vem de captureImage)
      openCamera();
      try { hideNotification(); } catch { }
    }
  } else {
    // escolha desconhecida
    console.warn('[image] choice inválido:', choice);
    try { hideNotification(); } catch { }
  }
}






// Função para gereneciar o IndexedDB para salvar os phrases
function openDatabase(dbName, version, upgradeCallback) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(dbName, version);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (upgradeCallback) {
        upgradeCallback(db);
      }
    };

    request.onsuccess = (event) => {
      resolve(event.target.result);
    };

    request.onerror = (event) => {
      reject('Error opening database: ' + event.target.errorCode);
    };
  });
}

// Atualiza o indexeddb
function upgradePhrasesDB(db) {
  if (!db.objectStoreNames.contains('phrases')) {
    db.createObjectStore('phrases', {
      keyPath: 'id',
      autoIncrement: true
    });
  }
}

function upgradeTokensDB(db) {
  if (!db.objectStoreNames.contains('tokens')) {
    db.createObjectStore('tokens', {
      keyPath: 'id',
      autoIncrement: true
    });
  }
}

// Atualiza o db offline
function upgradeOfflineDataDB(db) {
  if (!db.objectStoreNames.contains('offlineData')) {
    db.createObjectStore('offlineData', {
      keyPath: 'id',
      autoIncrement: true
    });
  }
}

// Armenizar os Phrases no IndexedDB
function storePhrasesInDB(phrases) {
  openDatabase('PhrasesDB', 1, upgradePhrasesDB).then(db => {
    const transaction = db.transaction(['phrases'], 'readwrite');
    const objectStore = transaction.objectStore('phrases');

    objectStore.clear();
    phrases.forEach(phrase => {
      objectStore.add({
        ...phrase
      });
    });

    transaction.oncomplete = () => {
    };

    transaction.onerror = () => {
      console.error('Error storing phrases in IndexedDB');
    };
  });
}

function storeTokensInDB(data) {
  openDatabase('TokensDB', 1, upgradeTokensDB).then(db => {
    const transaction = db.transaction(['tokens'], 'readwrite');
    const objectStore = transaction.objectStore('tokens');

    objectStore.clear();
    objectStore.add({ tokens: data.tokens });

    transaction.oncomplete = () => {
    };

    transaction.onerror = () => {
      console.error('Error storing tokens in IndexedDB');
    };
  });
}
// Pegar os phrases do indexeddb basedo no input de usuario
function getPhrasesFromDB(query) {
  return new Promise((resolve, reject) => {
    openDatabase('PhrasesDB', 1, upgradePhrasesDB).then(db => {
      const transaction = db.transaction(['phrases'], 'readonly');
      const objectStore = transaction.objectStore('phrases');
      const request = objectStore.getAll();

      request.onsuccess = (event) => {
        const phrases = event.target.result;
        const filteredPhrases = phrases
          .map(phrase => phrase.nome_frase)
          .filter(phrase => phrase.toLowerCase().includes(query.toLowerCase()))
        resolve(filteredPhrases);
      };

      request.onerror = () => {
        reject('Error retrieving phrases from IndexedDB');
      };
    });
  });
}

// Armenizar dados de formulario offline para o indexeddb
function storeDataOffline(data) {
  openDatabase('OfflineDataDB', 1, upgradeOfflineDataDB).then(db => {
    const transaction = db.transaction(['offlineData'], 'readwrite');
    const objectStore = transaction.objectStore('offlineData');

    const request = objectStore.getAll();
    request.onsuccess = () => {
      const dataToStore = {
        ...data,
      };

      objectStore.add(dataToStore);

      transaction.oncomplete = () => {
        document.getElementById('criar-evidencia-form').reset();
        document.getElementById('imagePreviews').innerHTML = '';
        suggestionSelected = "";
        imagePreviews = [];
        alert('Dados salvos. Serão enviados quando houver conexão.');
        hideLoading();
      };

      transaction.onerror = () => {
        console.error('Error storing new data offline');
        alert('Erro: storing new data offline');
      };
    };

    request.onerror = () => {
      console.error('Error checking existing data in IndexedDB');
    };
  });
}

//Syncronizar os dados para o servidor quando estiver online


async function syncDataWithServer() {
  try {
    const db = await openDatabase('OfflineDataDB', 1, upgradeOfflineDataDB);
    const offlineDataArray = await new Promise((resolve, reject) => {
      const tx = db.transaction(['offlineData'], 'readonly');
      const store = tx.objectStore('offlineData');
      const req = store.getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(new Error('Erro ao ler IndexedDB (offlineData)'));
    });

    if (!offlineDataArray.length) return;

    showLoading();

    // monta um job por item e espera todos terminarem
    const jobs = offlineDataArray.map(item => {
      const formData = new FormData();
      // reconstrói o FormData; preserva arquivo(s)
      for (const [key, val] of Object.entries(item)) {
        if (key === 'id') continue;
        if (key === 'files' || key === 'files[]') {
          if (Array.isArray(val)) {
            val.forEach(f => formData.append('files[]', f));
          } else if (val) {
            formData.append('files[]', val);
          }
        } else {
          formData.append(key, val);
        }
      }

      return fetch(apiUrl('/php/CriarEvidencia.php'), {
        method: 'POST',
        body: formData,
        credentials: 'same-origin'   // <-- ESSENCIAL para a sessão no PHP
      })
        .then(async (resp) => {
          if (!resp.ok) {
            const txt = await resp.text().catch(() => '');
            throw new Error('HTTP ' + resp.status + ' ' + txt.slice(0, 200));
          }
          // se OK, remove do IndexedDB
          clearOfflineData(db, item.id);
          return true;
        })
        .catch(err => {
          console.error('[sync] falha em um item:', err);
          return false;
        });
    });

    const results = await Promise.all(jobs);
    hideLoading();

    if (results.every(Boolean)) {
      alert('Dados enviados com sucesso!');
      // Opcional: recarregar a app depois do sucesso geral.
      // location.href = '/' + DIRETORIO_PROJETO + '/';
    } else {
      alert('Alguns itens não foram enviados; tentarei novamente automaticamente.');
    }
  } catch (e) {
    hideLoading();
    console.error('[sync] erro geral:', e);
  }
}




// Remover os dados de formulario de indexeddb depois de syncronizar com servidor
function clearOfflineData(db, id) {
  const transaction = db.transaction(['offlineData'], 'readwrite');
  const objectStore = transaction.objectStore('offlineData');
  const deleteRequest = objectStore.delete(id);

  deleteRequest.onsuccess = () => {
  };

  deleteRequest.onerror = () => {
    console.error(`Error clearing offline data with id ${id}`);
  };
}


function removeSyncedDataFromDB(id) {
  openDatabase('OfflineDataDB', 1, upgradeOfflineDataDB).then(db => {
    const transaction = db.transaction(['offlineData'], 'readwrite');
    const objectStore = transaction.objectStore('offlineData');
    objectStore.delete(id);

    transaction.oncomplete = () => {
    };

    transaction.onerror = () => {
      console.error('Error removing synced data from IndexedDB');
    };
  });
}

// Carregar todos os phrases para o IndexedDB
function loadAllPhrasesIntoIndexedDB() {
  if (navigator.onLine) {
    fetch('./fetch-all-frases.php')
      .then(response => response.json())
      .then(data => {
        storePhrasesInDB(data);
      })
      .catch(error => console.error('Error fetching all phrases:', error));
  }
}

function loadAllTokensIntoIndexedDB() {
  if (navigator.onLine) {
    fetch('./php/fetch_tokens_chip2.php?query=&tokenIndex=1&previousTokens=[]')
      .then(response => response.json())
      .then(data => {
        storeTokensInDB({ tokens: data });
      })
      .catch(error => console.error('Error fetching all Tokens:', error));
  }
}

// Formatr os palavaras para no ter acentos
function removerAcentos(str) {
  return str.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

const stopwords = ['eu', 'nos', 'fui', 'estava', 'eles', 'elas', 'e', 'o', 'a', 'do', 'da', 'em', 'um', 'uma', 'que', 'para', 'com', 'por', 'se', 'de', 'no', 'na'];


function getCurrentWord(input) {
  const words = input.split(' ');
  return words[words.length - 1];
}

// Pegar input do frase digitado 
function isStopword(word) {
  return stopwords.includes(word);
}

// Remover sugestoes
function clearSuggestions() {
  const container = document.getElementById('suggestions-container');
  container.innerHTML = '';
}

document.addEventListener('DOMContentLoaded', () => {
  // ---- Mapa: centralização segura mesmo se map-script ainda não carregou
  let pendingCenter = null;
  function safeCenterMap(lat, lon) {
    if (typeof window.centerMap === 'function') {
      window.centerMap(lat, lon);
    } else {
      // guarda para aplicar quando o mapa avisar que está pronto
      pendingCenter = { lat, lon };
    }
  }

  // Quando o mapa avisar que está pronto, aplica centralização pendente
  document.addEventListener('map:ready', () => {
    if (pendingCenter && typeof window.centerMap === 'function') {
      window.centerMap(pendingCenter.lat, pendingCenter.lon);
      pendingCenter = null;
    }
  });

  // Atualiza coords quando a geo concluir e centra o mapa
  document.addEventListener('geo:updated', (ev) => {
    const { lat, lon } = ev.detail || {};
    if (lat == null || lon == null) return;
    window.lastKnownCoords = { lat, lon };
    safeCenterMap(lat, lon);
  });

  // Dispara sua geo automática (sem quebrar se a função não existir)
  setTimeout(async () => {
    if (typeof obterGeolocalizacaoComRetries !== 'function') return;

    try {
      const loc = await obterGeolocalizacaoComRetries();
      if (!loc || loc.latitude == null || loc.longitude == null) return;

      // 1) Persistência única (vale pra GPS/IP/MANUAL)
      try { await SalvarCoordenadas(loc.latitude, loc.longitude); } catch { }

      // 2) Memoriza coords
      window.lastKnownCoords = { lat: loc.latitude, lon: loc.longitude };

      // 3) Centraliza de forma segura (sem “centerMap is not defined”)
      if (typeof safeCenterMap === 'function') safeCenterMap(loc.latitude, loc.longitude);
      else if (typeof window.centerMap === 'function') window.centerMap(loc.latitude, loc.longitude);

      // 4) Dispara evento desacoplado (se o resto do app ouvir)
      document.dispatchEvent(new CustomEvent('geo:updated', { detail: loc }));

    } catch (e) {
      console.log("Deu problema no obterGeolocalizacaoComRetries, chamado num setTimeout");
    }
  }, 1000);


  // ---- Inputs de imagem: liga de forma idempotente
  (function wireImageInputs() {
    const galleryInput = document.getElementById('fileInput');
    const cameraInput = document.getElementById('cameraInput2');

    if (!galleryInput || !cameraInput) {
      console.warn('[image] inputs não encontrados (#fileInput / #cameraInput2)');
      return;
    }

    const afterPick = (ev) => {
      try { addImageToArray(ev); } catch (e) { console.error(e); }
      try { hideNotification(); } catch { }
    };

    // substitui handlers antigos (idempotente)
    galleryInput.onchange = afterPick;
    cameraInput.onchange = afterPick;

    // garante estado coerente
    galleryInput.disabled = false;
    cameraInput.disabled = false;
    if (!galleryInput.hasAttribute('accept')) galleryInput.setAttribute('accept', 'image/*');
    if (!cameraInput.hasAttribute('accept')) cameraInput.setAttribute('accept', 'image/*');
  })();

  // ---- Carga inicial de IndexedDB (mantido do seu código)
  try { loadAllPhrasesIntoIndexedDB(); } catch (e) { console.warn('[init] frases:', e); }
  try { loadAllTokensIntoIndexedDB(); } catch (e) { console.warn('[init] tokens:', e); }

  // ---- Service Worker (mantido do seu código), com guardas
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.ready
      .then((registration) => {
        if (registration?.active) {
          registration.active.postMessage('GET_VERSION');
        }
      })
      .catch(() => { /* silencioso */ });

    navigator.serviceWorker.addEventListener?.('message', (event) => {
      if (event?.data?.version) {
        const span = document.getElementById('registro_acao');
        if (span) span.textContent = `Registro de Ação (${event.data.version})`;
      }
    });
  }
});


document.getElementById('fileInput').addEventListener('change', function (event) {
});
async function verificaOuRecuperaCoordenadas() {
  const lat = localStorage.getItem('latitude');
  const lon = localStorage.getItem('longitude');

  if (lat && lon) {
    console.log('📍 Coordenadas disponíveis no localStorage:', lat, lon);
    return { latitude: lat, longitude: lon };
  }

  console.log('🔍 Coordenadas não encontradas no localStorage. Tentando IndexedDB...');

  return new Promise((resolve, reject) => {
    const request = indexedDB.open('geoDB', 1);

    request.onerror = () => {
      alert('⚠️ O navegador teve dificuldade em acessar o banco local. Verifique se está atualizado ou tente outro navegador.');
      console.error('❌ Erro ao abrir IndexedDB.');
      reject('indexeddb-falhou');
    };

    request.onsuccess = (event) => {
      const db = event.target.result;
      const tx = db.transaction(['coordenadas'], 'readonly');
      const store = tx.objectStore('coordenadas');
      const getRequest = store.get(1);

      getRequest.onsuccess = () => {
        const data = getRequest.result;
        if (data && data.latitude && data.longitude) {
          console.log('📍 Coordenadas restauradas do IndexedDB:', data.latitude, data.longitude);
          localStorage.setItem('latitude', data.latitude);
          localStorage.setItem('longitude', data.longitude);
          resolve({ latitude: data.latitude, longitude: data.longitude });
        } else {
          alert('⚠️ Não foi possível recuperar sua localização. Verifique se você permitiu o uso da localização no navegador.');
          console.warn('ℹ️ Coordenadas ausentes no IndexedDB.');
          reject('sem-coordenadas');
        }
      };

      getRequest.onerror = () => {
        alert('⚠️ Houve um problema ao ler os dados de localização local. Verifique as permissões do navegador.');
        console.error('❌ Erro ao acessar dados no IndexedDB.');
        reject('leitura-falhou');
      };
    };
  });
}

// Funçoes para quando mandar os dados de formaulario para o servidor
// Funções para quando mandar os dados de formulário para o servidor

document.getElementById('criar-evidencia-form').addEventListener('submit', async function (event) {

  event.preventDefault();
  showLoading();

  let latitude = localStorage.getItem('latitude');
  let longitude = localStorage.getItem('longitude');
  const ultimaCaptura = Number(localStorage.getItem('ultima_captura_localizacao'));
  const coordenadasValidas =
    latitude !== null &&
    longitude !== null &&
    latitude !== '' &&
    longitude !== '' &&
    Number.isFinite(Number(latitude)) &&
    Number.isFinite(Number(longitude));
  const capturaExpirada = !Number.isFinite(ultimaCaptura) || ultimaCaptura <= 0 || (Date.now() - ultimaCaptura) > 60000;
  let recapturouNoEnvio = false;

  if (!coordenadasValidas || capturaExpirada) {
    const captura_localizacao = await obterGeolocalizacaoComRetries(2);

    console.log('📍 captura_localizacao:', captura_localizacao);

    if (captura_localizacao === null || captura_localizacao === false) {

      alert('⚠️ Não foi possível capturar sua localização para o envio. Verifique se o GPS está ativo e se a permissão de localização está liberada.');
      hideLoading();
      return;

    }

    recapturouNoEnvio = true;
    latitude = String(captura_localizacao.latitude ?? localStorage.getItem('latitude') ?? '');
    longitude = String(captura_localizacao.longitude ?? localStorage.getItem('longitude') ?? '');
    atualizarMapaELegendaLocalizacao(captura_localizacao.latitude, captura_localizacao.longitude);
  }

  if (!latitude || !longitude) {
    try {
      const coords = await verificaOuRecuperaCoordenadas();
      latitude = String(coords?.latitude ?? '');
      longitude = String(coords?.longitude ?? '');

      if (latitude && longitude) {
        localStorage.setItem('latitude', latitude);
        localStorage.setItem('longitude', longitude);
      } else {
        throw new Error('Coordenadas vazias');
      }
    } catch (e) {
      alert('⚠️ Não foi possível obter sua localização. Verifique as permissões do navegador.');
      console.warn('⚠️ Falha ao recuperar coordenadas:', e);
      hideLoading();
      return;
    }
  }

  const formElement = document.getElementById('criar-evidencia-form');
  const formData = new FormData();

  console.log("[Submit] Iniciando envio de formulário");

  if (!ArmazenarCozinhaUsuario(formData)) return;
  showLoading();

  if (recapturouNoEnvio) {
    const resultadoValidacao = await CozinhaValidarLocalizacao(false, latitude, longitude);
    if (resultadoValidacao !== true) return;
  } else {
    const resultadoValidacao = await CozinhaValidarLocalizacao(true, latitude, longitude);
    if (resultadoValidacao === 'erro') return;
    if (resultadoValidacao !== true) {
      const captura_localizacao = await obterGeolocalizacaoComRetries(2);

      console.log('📍 captura_localizacao:', captura_localizacao);

      if (captura_localizacao === null || captura_localizacao === false) {
        alert('⚠️ Não foi possível revalidar sua localização atual. Confirme se o GPS está ligado e se o navegador tem permissão de localização.');
        hideLoading();
        return;
      }

      latitude = String(captura_localizacao.latitude ?? localStorage.getItem('latitude') ?? '');
      longitude = String(captura_localizacao.longitude ?? localStorage.getItem('longitude') ?? '');
      atualizarMapaELegendaLocalizacao(captura_localizacao.latitude, captura_localizacao.longitude);

      const revalidacao = await CozinhaValidarLocalizacao(false, latitude, longitude);
      if (revalidacao !== true) return;
    }
  }


  const nomeAtividade = document.getElementById('nome-atividade');
  const data = document.getElementById('data');
  const atividadeRealizada = document.getElementById('atividade-realizada');
  const tipoAtividade = document.getElementById('edit_box_pergunta');

  const fields = {
    // nomeAtividade,
    data,
    // atividadeRealizada,
  };


  if (document.getElementById('txtQuantidade') != null) fields['txtQuantidade'] = document.getElementById('txtQuantidade');
  if (document.getElementById('txtCardapioDia') != null) fields['txtCardapioDia'] = document.getElementById('txtCardapioDia');
  if (document.getElementById('selLocalDistribuicao') != null) fields['selLocalDistribuicao'] = document.getElementById('selLocalDistribuicao');

  const errorFields = [];

  if (!localStorage.getItem('nome_usuario')) {
    alert('⚠️ Usuário não identificado. Verifique se você está autenticado.');
    console.log('⚠️ Falha: usuário não identificado no localStorage.');
    hideLoading();
    return;
  }

  Object.keys(fields).forEach((key) => {
    const field = fields[key];
    if (!field.value.trim()) {
      field.classList.add('error-input');
      errorFields.push(field);
    } else {
      field.classList.remove('error-input');
    }
  });

  if (!selectedPhraseId || selectedPhraseId === "" || selectedPhraseId === 0) {
    if (tipoAtividade) {
      tipoAtividade.classList.add('error-input');
      alert("Por favor, preencha todos os campos obrigatórios.");
      console.log("⚠️ Campo de tipo de atividade não selecionado.");
    } else {
      alert("Por favor, clique no botão para selecionar a frase escolhida.");
      console.log("⚠️ Frase não selecionada.");
    }
    hideLoading();
    return;
  }

  if (errorFields.length > 0) {
    const focusField = errorFields[0];
    focusField.focus();
    alert("Por favor, preencha todos os campos obrigatórios.");
    console.log("⚠️ Campos obrigatórios não preenchidos.");
    hideLoading();
    return;
  }

  if (imagesArray.length === 0) {
    alert("Por favor, carregue ou tire uma foto.");
    console.log("⚠️ Nenhuma imagem carregada.");
    hideLoading();
    return;
  }

  if (previousTokens.length > 0 && previousTokens[0] === 'Preparo') {
    alert("Atenção!\n\nApós o registro de preparo, você precisa realizar o registro de distribuição das refeições.\nA comprovação da oferta de refeição apenas será válida diante dos registros de preparo e de distribuição juntos.");
  }

  formData.append('nome-atividade', nomeAtividade.value);
  formData.append('tipo-atividade', selectedPhraseId);
  formData.append('data', data.value);
  formData.append('atividade-realizada', atividadeRealizada.value);
  formData.append('data-acao', data.value.split('T')[0]);
  formData.append('hora-acao', data.value.split('T')[1]);
  formData.append('longitude', longitude);
  formData.append('latitude', latitude);
  formData.append('nome-usuario', localStorage.getItem('nome_usuario'));
  formData.append('nome-pessoa', localStorage.getItem('nome_pessoa'));

  if (document.getElementById('txtQuantidade') != null) formData.append('quantidade', document.getElementById('txtQuantidade').value);
  if (document.getElementById('txtCardapioDia') != null) formData.append('cardapio_dia', document.getElementById('txtCardapioDia').value);
  if (document.getElementById('selLocalDistribuicao') != null) formData.append('local_distribuicao', document.getElementById('selLocalDistribuicao').value);
  formData.append('origem_foto', origemFotoSelecionada);



  if (imagesArray.length > 0) {
    formData.append('files[]', imagesArray[0]);
    if (imagesArray[0].lastModified) {
      const dtMod = new Date(imagesArray[0].lastModified);
      const pad = (n) => String(n).padStart(2, '0');
      const formattedMod = `${dtMod.getFullYear()}-${pad(dtMod.getMonth() + 1)}-${pad(dtMod.getDate())} ${pad(dtMod.getHours())}:${pad(dtMod.getMinutes())}:${pad(dtMod.getSeconds())}`;
      formData.append('foto_data_modificacao', formattedMod);
    }
  }

  for (let [key, value] of formData.entries()) {
    console.log(`${key}: ${value}`);
  }

  console.log("[Submit] Aguardando envio...");

  if (navigator.onLine) {

    console.log("[Submit] Enviando para o servidor...");

    fetch(apiUrl('/php/CriarEvidencia.php'), {
      method: 'POST',
      body: formData,
      credentials: 'same-origin'   // <-- envia o cookie de sessão
    })
      .then(async (response) => {
        const jsonResponse = await response.json();
        if (!response.ok) {
          throw { ...jsonResponse };
        }
        return jsonResponse;
      })
      .then((res) => {

        if (!localStorage.getItem('id_cozinha')) ArmazenarCozinhaUsuario();
        CriarLegendaCozinhaUsuario();

        formElement.reset();
        suggestionSelected = "";
        document.getElementById('imagePreviews').innerHTML = '';
        hideLoading();
        setTimeout(() => {
          alert("Mensagem: " + res.message);
          console.log("✔️ Sucesso: " + res.message);
          window.location.href = "./";
        }, 1000);
      })
      .catch(error => {
        if (error.faceDetected === 'false' || error.extensionError === 'false') {
          alert("Erro: " + error.message);
          console.log("❌ Erro validado: " + error.message);
        } else {
          alert('Erro ao enviar dados. Tente novamente. ' + error.message);
          console.log('❌ Erro inesperado: ' + error.message);
        }
        hideLoading();
      });
  } else {
    const plainData = Object.fromEntries(formData.entries());
    storeDataOffline(plainData);
  }
});


window.addEventListener('online', () => {
  syncDataWithServer();
});

// tenta sincronizar quando o app volta a ficar visível e já há conexão
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && navigator.onLine) {
    syncDataWithServer();
  }
});

// tenta sincronizar na carga da página se já estiver online
if (navigator.onLine) {
  setTimeout(() => syncDataWithServer(), 1000);
}




// ✅ Escuta segura para mensagens do Service Worker
let versionShown = false;
navigator.serviceWorker.addEventListener('message', (event) => {
  if (event.data.version && !versionShown) {
    versionShown = true;
    const span = document.getElementById('registro_acao');
    if (span && !span.textContent.includes(event.data.version)) {
      span.textContent += ` (${event.data.version})`;
    }
  }
});

// === Boot do auto-login via Passkey (PWA) ==============================
(async () => {
  try {
    // Se já tem sessão, não faz nada
    if (await hasSession()) return;

    const ok = await tryPasskeyAutoLogin();
    if (ok) {
      console.log('✅ Autenticado via Passkey no PWA.');
      // Se sua UI depende de sessão, pode recarregar:
      // location.reload();
    } else {
      console.log('ℹ️ Passkey auto-login indisponível/negado.');
    }
  } catch (e) {
    console.warn('⚠️ Falha no auto-login WebAuthn:', e);
  }
})();
