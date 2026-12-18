//  window.lastKnownCoords = { lat, lon };
//geo:updated

window.addEventListener("load", async function() {


    $('data').value = dataHoraAtualFormatada();

    
    ControlesDefinicaoCozinha();

    if(localStorage.getItem('latitude') != null || localStorage.getItem('longitude') != null){

        centerMap(localStorage.getItem('latitude'), localStorage.getItem('longitude'));
        AtualizarLinkUltimaLocalizacao(localStorage.getItem('latitude'), localStorage.getItem('longitude'));
    }

    document.addEventListener('geo:updated', (e) => {
        if (e && e.detail) {
            const lat = e.detail.lat ?? e.detail.latitude;
            const lon = e.detail.lon ?? e.detail.longitude;
            if (lat != null && lon != null) {
                AtualizarLinkUltimaLocalizacao(lat, lon);
            }
        }
    });

    let recarregandoLocalizacao = false;

    $('btRecarregarLocalizacao').addEventListener('click', async () => {

        if (recarregandoLocalizacao) return;

        const btRecarregar = $('btRecarregarLocalizacao');
        const textoOriginal = btRecarregar.innerHTML;
        const inicioBloqueio = Date.now();

        recarregandoLocalizacao = true;
        btRecarregar.setAttribute('aria-disabled', 'true');
        btRecarregar.style.pointerEvents = 'none';
        btRecarregar.style.opacity = '0.5';
        btRecarregar.style.cursor = 'not-allowed';
        btRecarregar.innerHTML = '<i class="fas fa-spinner fa-spin" style="margin-right: 8px;"></i>Carregando...';

        try {
            let localizacao = await obterGeolocalizacaoComRetries(2);

            if(localizacao === null || localizacao === false) {

                alert('⚠️ Não foi possível atualizar sua localização agora. Habilite o GPS do dispositivo ou verifique as permissões de localização.');
                return;
            }

            if (typeof safeCenterMap === 'function') {
                safeCenterMap(localizacao.latitude, localizacao.longitude);
            } else if (typeof window.centerMap === 'function') {
                window.centerMap(localizacao.latitude, localizacao.longitude);
            }

            AtualizarLinkUltimaLocalizacao(localizacao.latitude, localizacao.longitude);

            const idCozinhaAtual = localStorage.getItem('id_cozinha');
            if(idCozinhaAtual == null || idCozinhaAtual.trim() === '') CozinhasUsuarioRegiao(localizacao.latitude, localizacao.longitude);
        } finally {
            const tempoDecorrido = Date.now() - inicioBloqueio;
            const tempoRestante = 3000 - tempoDecorrido;
            if (tempoRestante > 0) {
                await new Promise(resolve => setTimeout(resolve, tempoRestante));
            }
            recarregandoLocalizacao = false;
            btRecarregar.removeAttribute('aria-disabled');
            btRecarregar.style.pointerEvents = '';
            btRecarregar.style.opacity = '';
            btRecarregar.style.cursor = '';
            btRecarregar.innerHTML = textoOriginal;
        }

    });

    $('btJanelaDialogoSim').addEventListener('click', (e) => {

        localStorage.removeItem('cozinha');
        localStorage.removeItem('cozinha_endereco');
        localStorage.removeItem('id_cozinha');

        $('dvCozinhaAtualUsuario').remove();


        ControlesDefinicaoCozinha();

        $('cityModalBackdrop').style.display = 'none';
        $('dvJanelaDialogo').style.display = 'none';

        $('txtCozinha').focus();

    });

    $('btJanelaDialogoNao').addEventListener('click', (e) => {

        $('cityModalBackdrop').style.display = 'none';
        $('dvJanelaDialogo').style.display = 'none';

        alert('Para registrar sua atividade, você precisa estar localizado na cozinha que está atualmente definida.');

    });

});

function ControlesDefinicaoCozinha(){

    const cozinha_definida = localStorage.getItem('cozinha');
    const id_cozinha_definida = localStorage.getItem('id_cozinha');
    const temCozinhaDefinida =
        cozinha_definida != null &&
        cozinha_definida.trim() !== '' &&
        id_cozinha_definida != null &&
        id_cozinha_definida.trim() !== '';

    if (!temCozinhaDefinida) {
        if (cozinha_definida !== null && cozinha_definida.trim() === '') localStorage.removeItem('cozinha');
        if (id_cozinha_definida !== null && id_cozinha_definida.trim() === '') localStorage.removeItem('id_cozinha');
    }

    const ExtenderSalvarCoordenadas = () => {

        if(MainSalvarCoordenadas != null) return;

        MainSalvarCoordenadas = SalvarCoordenadas;

        SalvarCoordenadas = function(lat, lon) {

            console.log("salvarCoordenadas extendida e executada"); 

            MainSalvarCoordenadas(lat, lon);
            AtualizarLinkUltimaLocalizacao(lat, lon);
            CozinhasUsuarioRegiao(lat, lon);

            centerMap(lat, lon);

            SalvarCoordenadas = MainSalvarCoordenadas;
            MainSalvarCoordenadas = null;
        };
    }



    if (temCozinhaDefinida) {

        CriarLegendaCozinhaUsuario();

    }else{

        const container = document.createElement('div');
        container.style.display = 'inline-block';
        container.style.padding = '18px 28px';
        container.style.backgroundColor = '#337C59';
        container.style.width = 'auto';
        container.style.marginTop = '40px';
        container.style.marginRight = '120px';
        container.style.boxShadow = '0px 0px 3px rgba(0,0,0,0.4)';

        const titulo = document.createElement('h1');
        titulo.style.color = 'white';
        titulo.style.fontSize = '24px';
        titulo.style.fontWeight = 'bold';
        titulo.style.verticalAlign = 'middle';
        titulo.textContent = 'Definição de cozinha';

        container.appendChild(titulo);
        // $('dvFormularioDefinicaoCozinha').appendChild(container);
        $('dvFormularioDefinicaoCozinha').insertBefore(container, $('dvFormularioDefinicaoCozinha').firstChild);


        const divContainer = document.createElement('div');
        // divContainer.className = 'form-input';
        divContainer.id = 'dvContainerCozinhaUsuario';
        divContainer.style.margin = '20px 40px 0 40px';

        const label = document.createElement('label');
        label.setAttribute('for', 'txtCozinha');
        label.textContent = 'Cozinha';
        label.className = 'form-label';

        const select = document.createElement('select');
        select.id = 'txtCozinha';
        select.name = 'txtCozinha';
        select.disabled = true;

        select.addEventListener('change', () => {

            if(select.value != ''){

                $('spCozinhaEnderecoSelecionado').textContent = 'Endereço: ' + select.options[select.selectedIndex].getAttribute('data-endereco');

                CozinhaValidarLocalizacao();

            }else{
                $('spCozinhaEnderecoSelecionado').textContent = '';
            }
            
        });

        const optionDefault = document.createElement('option');
        optionDefault.value = '';
        optionDefault.textContent = 'Carregando...';

        select.appendChild(optionDefault);
        divContainer.appendChild(label);
        divContainer.appendChild(select);

        // $('registre-text').after(divContainer);

        $('dvFormularioDefinicaoCozinha').firstChild.after(divContainer);
        

        const span_endereco = document.createElement('span');

        span_endereco.id = 'spCozinhaEnderecoSelecionado';

        span_endereco.style.setProperty('margin-top', '5px');
        span_endereco.style.width = '100%';
        span_endereco.style.fontSize = '16px';
        span_endereco.style.color = 'white';
        span_endereco.style.display = 'inline-block';

        $('txtCozinha').after(span_endereco);

/*         const btRecarregarLocalizacao = CriarBotao('btRecarregarLocalizacao', 'Recarregar Localização', '200px');

        btRecarregarLocalizacao.addEventListener('click', () => {

            ExtenderSalvarCoordenadas();

            obterGeolocalizacaoComRetries();
        });

        $('spCozinhaEnderecoSelecionado').after(btRecarregarLocalizacao); */


        if(localStorage.getItem('latitude') != null && localStorage.getItem('longitude') != null) {

            CozinhasUsuarioRegiao(localStorage.getItem('latitude'), localStorage.getItem('longitude'));

        }else{

            $('txtCozinha').options[0].innerText = 'Defina sua localização antes de escolher sua cozinha.';

            ExtenderSalvarCoordenadas();
        }
    }

}

function CriarLegendaCozinhaUsuario(){

/*     const h2 = document.createElement('h2');
    
    h2.id = 'h2CozinhaUsuarioTitulo';
    h2.style.marginTop = '6px';
    h2.style.marginBottom = '5px';
    h2.style.width = '100%';
    h2.style.textAlign = 'center';
    h2.style.color = 'white';
    h2.textContent = localStorage.getItem('cozinha');

    $('registre-text').after(h2);

    const h3_endereco = document.createElement('h3');

    h3_endereco.textContent = localStorage.getItem('cozinha_endereco');

    h3_endereco.id = 'h3CozinhaUsuarioEndereco';

    h3_endereco.style.setProperty('margin-top', '5px');
    h3_endereco.style.setProperty('margin-bottom', '5px');
    h3_endereco.style.width = '100%';
    h3_endereco.style.textAlign = 'center';
    h3_endereco.style.fontSize = '18px';
    h3_endereco.style.color = 'white';
    h3_endereco.style.fontWeight = 'normal';

    $('h2CozinhaUsuarioTitulo').after(h3_endereco); */


    const containerPai = document.createElement('div');
    containerPai.id = 'dvCozinhaAtualUsuario';
    containerPai.style.display = 'flex';
    containerPai.style.flexDirection = 'column';
    containerPai.style.alignItems = 'flex-start';
    containerPai.style.marginTop = '30px';
    containerPai.style.marginBottom = '20px';
    containerPai.style.marginLeft = '20px';
    containerPai.style.fontSize = '24px';

    const divTitulo = document.createElement('div');
    divTitulo.style.padding = '8px 18px';
    divTitulo.style.backgroundColor = '#337C59';
    divTitulo.style.color = 'white';
    divTitulo.style.display = 'flex';
    divTitulo.style.alignItems = 'center';
    divTitulo.style.justifyContent = 'center';
    divTitulo.style.width = 'auto';
    divTitulo.style.boxShadow = '0px 0px 3px rgba(0,0,0,0.4)';
    divTitulo.textContent = 'Sua cozinha';

    const divInfo = document.createElement('div');
    divInfo.style.padding = '8px 18px';
    divInfo.style.backgroundColor = '#337C59';
    divInfo.style.color = 'white';
    divInfo.style.alignItems = 'center';
    divInfo.style.justifyContent = 'center';
    divInfo.style.width = 'auto';
    divInfo.style.marginLeft = '5px';
    divInfo.style.marginTop = '-3px';
    divInfo.style.boxShadow = '0px 0px 3px rgba(0,0,0,0.4)';
    divInfo.style.fontWeight = 'bold';
    divInfo.style.marginRight = '30px';

    const textoNome = document.createElement('div');
    textoNome.textContent = localStorage.getItem('cozinha');

    divInfo.appendChild(textoNome);

    containerPai.appendChild(divTitulo);
    containerPai.appendChild(divInfo);

    $('dvFormularioDefinicaoCozinha').insertBefore(containerPai, $('dvFormularioDefinicaoCozinha').firstChild);


    const container_cozinha_usuario = $('dvContainerCozinhaUsuario');

    if(container_cozinha_usuario !== null) container_cozinha_usuario.remove();

    if(MainSalvarCoordenadas != null) SalvarCoordenadas = MainSalvarCoordenadas;
    MainSalvarCoordenadas = null;
}


function ArmazenarCozinhaUsuario(form_data = null) {

    const raw_cozinha_id = localStorage.getItem('id_cozinha');
    const cozinha_id = (raw_cozinha_id != null && raw_cozinha_id.trim() !== '') ? raw_cozinha_id : null;

    const select = $('txtCozinha');

    if(form_data != null){

        if(cozinha_id == null && (select == null || select.value == '')) {

            if (select != null) select.classList.add('error-input');
            alert('Antes de continuar, defina sua cozinha.');

            hideLoading();

            return false;
        }

        form_data.append('id_cozinha', (cozinha_id == null) ? select.value : cozinha_id);
        
        if(select !== null) select.classList.remove('error-input');

        hideLoading();

        return true;

    }else{

        if (cozinha_id != null) return true;
        if (select == null || select.selectedIndex < 0) return false;

        console.log("Armazenando cozinha data select: " + select.value);

        localStorage.setItem('cozinha', select.options[select.selectedIndex].getAttribute('data-nome_instituicao'));
        localStorage.setItem('cozinha_endereco', select.options[select.selectedIndex].getAttribute('data-endereco'));
        localStorage.setItem('id_cozinha', select.value);

    }
}


async function CozinhasUsuarioRegiao(lat, long) {

    const select = $('txtCozinha');

    if(select === null) return;

    const payload = {
        "funcao": 'CozinhasRegiao',
        "latitude": lat,
        "longitude": long
    };

    try {
        const response = await fetch(cozinhas_endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) throw new Error('Erro na rede');

        const dados = await response.json();
        
        // console.log("dados: " + await response.text());

        select.length = 0;

        const primeira_option = document.createElement('option');
        primeira_option.value = '';
        select.appendChild(primeira_option);

        if (dados && dados.resultado && dados.resultado.cozinhas && dados.resultado.cozinhas.length > 0) {

            dados.resultado.cozinhas.forEach(cozinha => {

                const option = document.createElement('option');
                option.value = cozinha.id_chave_instituicao;
                option.setAttribute('data-endereco', cozinha.endereco);
                option.setAttribute('data-nome_instituicao', cozinha.nome_instituicao);
                option.innerText = cozinha.nome_instituicao + ' (' + cozinha.id_externo + ')' + ' - ' + cozinha.endereco.substring(0, 20) + '...';
                select.appendChild(option);
            });

            select.disabled = false;
            select.options[0].innerText = 'Selecione a sua cozinha';
        }else{

            select.disabled = true;
            select.options[0].innerText = 'Nenhuma cozinha encontrada';
        }
        
        

    } catch (erro) {
        
        console.error("Falha na requisição:", erro);
    }

}

async function CozinhaBloqueioGeolocalizacaoDesativado(){

    const payload = {
        "funcao": 'VerificarBloqueioGeolocalizacao'
    };

    try {
        const response = await fetch(cozinhas_endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (!response.ok) return false;

        const dados = await response.json();
        return dados?.resultado?.desativar_bloqueio_geolocalizacao === true;

    } catch (erro) {
        console.error("Falha na requisição:", erro);
        return false;
    }
}

async function CozinhaValidarLocalizacao(silencioso = false, latParam = null, lonParam = null){

    if(document.getElementById('container').textContent.includes('Distribuição')) return true;

    const bloqueioDesativado = await CozinhaBloqueioGeolocalizacaoDesativado();
    if(bloqueioDesativado) return true;

    const rawIdCozinha = localStorage.getItem('id_cozinha');
    const idCozinhaStorage = (rawIdCozinha != null && rawIdCozinha.trim() !== '') ? rawIdCozinha : null;
    const latEnvio = (latParam != null && String(latParam).trim() !== '') ? latParam : localStorage.getItem('latitude');
    const lonEnvio = (lonParam != null && String(lonParam).trim() !== '') ? lonParam : localStorage.getItem('longitude');
    const idCozinhaEnvio = (idCozinhaStorage == null) ? ($('txtCozinha') ? $('txtCozinha').value : '') : idCozinhaStorage;

    const payload = {
        "funcao": 'CozinhaValidacaoLocalizacao',
        "latitude": latEnvio,
        "longitude": lonEnvio,
        "id_cozinha": idCozinhaEnvio
    };


    try {
        const response = await fetch(cozinhas_endpoint, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        });

        if (response.status === 401) {
            alert('Sua sessão expirou. Faça login novamente.');
            hideLoading();
            location.href = 'login.html';
            return 'erro';
        }

        if (!response.ok) throw new Error('Erro na rede');

        const dados = await response.json();

        if(dados?.resultado?.desativar_bloqueio_geolocalizacao === true){
            return true;
        }

        if(dados['resultado']['valido'] === false){

            if(!silencioso){
                if(
                    $('txtCozinha') != null &&
                    $('txtCozinha').value != '' &&
                    idCozinhaStorage == null
                ){

                    alert('A sua localização atual não é a mesma da cozinha selecionada.\nSelecione a cozinha em que você está, ou tente novamente quando estiver na cozinha selecionada.');
                    

                }else{
                    
                    $('cityModalBackdrop').style.display = 'block';
                    $('dvJanelaDialogo').style.display = 'flex';
                }

                hideLoading();
            }

            return false;
        }
    
        
        return true;

    } catch (erro) {
        
        console.error("Falha na requisição:", erro);
        alert('Não foi possível validar sua localização no servidor. Verifique sua conexão e tente novamente.');
        hideLoading();
        return 'erro';
    }
}


function CriarBotao(id, titulo, largura) {

    const container = document.createElement('div');
    container.style.textAlign = 'right';
    container.style.marginTop = '5px';

    const novo_botao = document.createElement('div');
    novo_botao.id = id;
    novo_botao.textContent = titulo;
    novo_botao.style.width = largura;
    novo_botao.style.userSelect = 'none';
    novo_botao.style.borderRadius = '5px';
    novo_botao.style.display = 'inline-block';
    novo_botao.style.padding = '10px';
    novo_botao.style.backgroundColor = '#006f2d';
    novo_botao.style.color = '#ffffff';
    novo_botao.style.border = '1px solid #ffffff';
    novo_botao.style.boxShadow = 'rgba(50, 50, 93, 0.25) 0px 6px 12px -2px, rgba(0, 0, 0, 0.3) 0px 3px 7px -3px';
    novo_botao.style.cursor = 'pointer';
    novo_botao.style.whiteSpace = 'nowrap';
    novo_botao.style.textAlign = 'center';

    container.appendChild(novo_botao);

    return container;
}

async function AtualizarLinkUltimaLocalizacao(lat, lon) {
    if (!lat || !lon) return;

    let container = $('dvContainerLinkLocalizacao');
    if (!container) {
        container = document.createElement('div');
        container.id = 'dvContainerLinkLocalizacao';
        container.style.margin = '10px 40px 10px 40px';
        container.style.textAlign = 'center';

        const btRecarregar = $('btRecarregarLocalizacao');
        if (btRecarregar && btRecarregar.parentElement) {
            btRecarregar.parentElement.before(container);
        } else {
            const mapEl = $('map');
            if (mapEl && mapEl.parentElement) {
                mapEl.parentElement.after(container);
            }
        }
    }

    let link = $('linkUltimaLocalizacao');
    if (!link) {
        link = document.createElement('a');
        link.id = 'linkUltimaLocalizacao';
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.style.display = 'inline-block';
        link.style.color = '#ffffff';
        link.style.fontWeight = 'bold';
        link.style.fontSize = '14px';
        link.style.textDecoration = 'underline';
        link.style.lineHeight = '1.4';
        link.style.padding = '8px 12px';
        link.style.backgroundColor = 'rgba(0, 0, 0, 0.15)';
        link.style.borderRadius = '6px';
        link.style.wordBreak = 'break-word';
        container.appendChild(link);
    }

    const urlMaps = `https://www.google.com/maps?q=${encodeURIComponent(lat)},${encodeURIComponent(lon)}`;
    link.href = urlMaps;

    const cacheKey = `end_${lat}_${lon}`;
    const cacheTexto = localStorage.getItem(cacheKey);
    if (cacheTexto) {
        link.textContent = cacheTexto;
    } else {
        link.textContent = `(${lat}, ${lon})`;
    }

    try {
        const payload = {
            "funcao": 'ObterEnderecoReverso',
            "latitude": lat,
            "longitude": lon
        };

        const response = await fetch(cozinhas_endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (response.ok) {
            const dados = await response.json();
            if (dados && dados.resultado && dados.resultado.texto) {
                link.textContent = dados.resultado.texto;
                localStorage.setItem(cacheKey, dados.resultado.texto);
            }
        }
    } catch (e) {
        if (!cacheTexto) {
            link.textContent = `(${lat}, ${lon})`;
        }
    }
}
