// city-modal.js
(function (global) {
  'use strict';

  const CONFIG = {
    endpoint: 'buscar_cidades.php', // ajuste se necessário
    debounceMs: 250,
    maxItems: 25
  };

  const state = {
    items: [],
    activeIndex: -1,
    selected: null,
    resolver: null,
    rejecter: null,
    bound: false
  };

  // Utils
  const $ = (sel, el = document) => el.querySelector(sel);
  const $$ = (sel, el = document) => Array.from(el.querySelectorAll(sel));
  const debounce = (fn, ms = 250) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  function openManualLocationDialog() {
    return new Promise((resolve, reject) => {
      state.resolver = resolve;
      state.rejecter = reject;

      // mostra modal
      $('#cityModalBackdrop').style.display = 'block';
      $('#cityModal').style.display = 'flex';

      // reseta estado
      const input = $('#citySearch');
      input.value = '';
      $('#cityResults').innerHTML = '';
      $('#cityEmpty').classList.add('city-hidden');
      $('#cityConfirmBtn').disabled = true;
      state.items = [];
      state.activeIndex = -1;
      state.selected = null;

      // foca campo
      setTimeout(() => input.focus(), 0);

      // garante listeners 1x
      if (!state.bound) bindModalEvents();
    });
  }

  function closeCityModal() {
    $('#cityModalBackdrop').style.display = 'none';
    $('#cityModal').style.display = 'none';
    // não rejeita automaticamente; quem chamou decide o fluxo
  }

  function bindModalEvents() {
    state.bound = true;

    // Busca incremental
    $('#citySearch').addEventListener('input', debounce((ev) => {
      fetchCities(ev.target.value);
    }, CONFIG.debounceMs));

    // Navegação por teclado + Enter
    $('#citySearch').addEventListener('keydown', (ev) => {
      if (!state.items.length) return;
      if (ev.key === 'ArrowDown') {
        ev.preventDefault();
        const next = Math.min(state.activeIndex + 1, state.items.length - 1);
        selectCityIndex(next);
      } else if (ev.key === 'ArrowUp') {
        ev.preventDefault();
        const prev = Math.max(state.activeIndex - 1, 0);
        selectCityIndex(prev);
      } else if (ev.key === 'Enter') {
        ev.preventDefault();
        confirmCitySelection();
      }
    });

    // Confirmar
    $('#cityConfirmBtn').addEventListener('click', confirmCitySelection);
  }

  async function fetchCities(term) {
    term = (term || '').trim();
    if (term.length < 2) {
      renderCityResults([]);
      return;
    }

    try {
      const url = `${CONFIG.endpoint}?q=${encodeURIComponent(term)}&limit=${CONFIG.maxItems}`;
      const res = await fetch(url, { cache: 'no-store' });
      const json = await res.json();
      if (json && json.ok) {
        renderCityResults(json.items || []);
      } else {
        renderCityResults([]);
      }
    } catch (e) {
      console.warn('Falha ao buscar cidades:', e);
      renderCityResults([]);
    }
  }

  function renderCityResults(items) {
    state.items = items || [];
    state.activeIndex = items.length ? 0 : -1;
    state.selected = items.length ? items[0] : null;

    const box = $('#cityResults');
    const empty = $('#cityEmpty');
    const confirmBtn = $('#cityConfirmBtn');

    box.innerHTML = '';
    if (!items.length) {
      empty.classList.remove('city-hidden');
      confirmBtn.disabled = true;
      return;
    }
    empty.classList.add('city-hidden');

    items.forEach((it, idx) => {
      const row = document.createElement('div');
      row.className = 'city-result-row' + (idx === state.activeIndex ? ' city-active' : '');
      row.setAttribute('role', 'option');
      row.dataset.index = idx;

      const left = document.createElement('div');
      left.innerHTML = `
        <div class="city-name">${it.nome_cidade} <span style="opacity:.8">(${it.sigla_estado})</span></div>
        <div class="city-meta">IBGE: ${it.codigo_ibge ?? '—'} ${
          it.latitude!=null && it.longitude!=null ? `• ${Number(it.latitude).toFixed(4)}, ${Number(it.longitude).toFixed(4)}` : ''
        }</div>`;

      const right = document.createElement('div');
      right.innerHTML = `<button class="city-btn" type="button">Selecionar</button>`;

      row.appendChild(left);
      row.appendChild(right);

      row.addEventListener('click', () => selectCityIndex(idx));
      right.querySelector('button').addEventListener('click', (ev) => {
        ev.stopPropagation();
        selectCityIndex(idx);
        confirmCitySelection();
      });

      box.appendChild(row);
    });

    confirmBtn.disabled = !state.selected;
  }

  function selectCityIndex(idx) {
    if (idx < 0 || idx >= state.items.length) return;
    state.activeIndex = idx;
    state.selected = state.items[idx];
    $$('#cityResults .city-result-row').forEach((r, i) => r.classList.toggle('city-active', i === idx));
    $('#cityConfirmBtn').disabled = false;
  }

  function confirmCitySelection() {
    const sel = state.selected;
    if (!sel) return;

    const payload = {
      id: sel.id,
      nome_cidade: sel.nome_cidade,
      sigla_estado: sel.sigla_estado,
      codigo_ibge: sel.codigo_ibge ?? null,
      latitude: (sel.latitude != null ? Number(sel.latitude) : null),
      longitude: (sel.longitude != null ? Number(sel.longitude) : null),
      source: 'MANUAL'
    };

    closeCityModal();
    const resolve = state.resolver;
    state.resolver = null;
    if (resolve) resolve(payload);
  }

  // API pública do namespace
  global.CityModal = {
    openManualLocationDialog,
    closeCityModal,
    // opcional: permitir trocar endpoint/config se precisar
    configure(opts = {}) {
      if (typeof opts.endpoint === 'string') CONFIG.endpoint = opts.endpoint;
      if (Number.isFinite(opts.debounceMs)) CONFIG.debounceMs = opts.debounceMs|0;
      if (Number.isFinite(opts.maxItems)) CONFIG.maxItems = opts.maxItems|0;
    }
  };

})(window);

