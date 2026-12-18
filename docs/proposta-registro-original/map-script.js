// map-script.js
// 1) Mapa básico
var map = L.map('map').setView([ -14.235, -51.9253 ], 4); // Brasil como default
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);


// essa abordagem garante que o centerMap está disponível, evitando uma corrida entre main.js e map-script.js O dispatch event é síncrono. só acontece quando o window.centerMap estiver pronto e o main.js receberá no momento certo essa mensagem de map:ready. 
window.addUserMarker = function addUserMarker(lat, lon) {
  L.marker([lat, lon]).addTo(map).bindPopup("Você está aqui").openPopup();
};

window.centerMap = function centerMap(lat, lon) {
  map.setView([lat, lon], 13);
  window.addUserMarker(lat, lon);
};

document.dispatchEvent(new CustomEvent('map:ready'));


// 3) Logger no servidor (substitui alerts)
async function geoServerLog(kind, payload = {}) {
  try {
    await fetch('grava_log_localizacao_msg.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kind,                        // ex.: 'geo_button_click', 'geo_error', 'geo_success'
        timestamp: new Date().toISOString(),
        user_agent: navigator.userAgent,
        payload
      })
    });
  } catch (e) {
    // silencioso no mobile: não alerta, não quebra UX
    // se quiser, faça console.debug(e);
  }
}

// 4) Persistência opcional (LS + IndexedDB) — chame após obter localização
async function persistLocation(loc) {
  try {
    // LocalStorage
    if (loc?.latitude != null && loc?.longitude != null) {
      localStorage.setItem('latitude', String(loc.latitude));
      localStorage.setItem('longitude', String(loc.longitude));
    }
    localStorage.setItem('last_activity', String(Date.now()));

    // IndexedDB (usa seu DB/Store já usados para auth)
    // Exemplo mínimo: authStorageDB / store 'auth'
    const openReq = indexedDB.open('authStorageDB', 1);
    openReq.onupgradeneeded = (ev) => {
      const db = ev.target.result;
      if (!db.objectStoreNames.contains('auth')) {
        db.createObjectStore('auth');
      }
    };
    openReq.onsuccess = () => {
      const db = openReq.result;
      const tx = db.transaction('auth', 'readwrite');
      const st = tx.objectStore('auth');
      if (loc?.latitude != null && loc?.longitude != null) {
        st.put(String(loc.latitude), 'latitude');
        st.put(String(loc.longitude), 'longitude');
      }
      st.put(String(Date.now()), 'last_activity');
      tx.oncomplete = () => db.close();
    };
    openReq.onerror = () => {/* silencioso */};
  } catch (e) {
    // silencioso
  }
}

// 5) Botão “alvo”: dispara seu obterGeolocalizacaoComRetries()
var centerButton = L.DomUtil.create('a', 'leaflet-control-center');
centerButton.href = '#';
centerButton.title = 'Centralizar na sua localização';
centerButton.innerHTML = '<span><i class="fas fa-crosshairs"></i></span>';

centerButton.onclick = async (e) => {
  e.preventDefault();
  if (typeof obterGeolocalizacaoComRetries === 'function') {
    await obterGeolocalizacaoComRetries(); // isso já salva, atualiza lastKnownCoords, centraliza e emite evento
  }
};

// Anexa o botão ao container dos controles de zoom
var zoomControlContainer = document.querySelector('.leaflet-control-zoom');
if (zoomControlContainer) {
  zoomControlContainer.appendChild(centerButton);
} else {
  // se o container ainda não existir (ordem de load), aguarda DOM pronto
  document.addEventListener('DOMContentLoaded', () => {
    const z = document.querySelector('.leaflet-control-zoom');
    if (z) z.appendChild(centerButton);
  });
}

