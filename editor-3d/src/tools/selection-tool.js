import * as THREE from 'three';
import { criarMaterialParede, criarMaterialLaje, criarMaterialTelhado, descartarMaterialParede } from '../systems/wall-materials.js';

export function criarFerramentaSelecao(scene, camera, renderer, app, aoEditar) {
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    let ativa = true;
    let objetoHover = null;
    let objetoSelecionado = null;
    let inicioClique = null;

    const corOriginal = new Map();

    // Painel de propriedades
    const painelPropriedades = document.querySelector('#properties-panel');
    const tituloPropriedades = document.querySelector('#properties-title');
    const botaoFecharPainel = document.querySelector('#close-properties');
    const personalizacaoObjeto = document.querySelector('#object-customization');

    function mostrarPainel(objeto) {
        if (!objeto) return;

        const tipo = objeto.userData.tipo;

        const nomes = {
            parede: 'Parede',
            laje: 'Laje',
            viga: objeto.userData.propriedades && objeto.userData.propriedades.elemento === 'pilar' ? 'Pilar' : 'Viga',
            telhado: 'Telhado'
        };

        tituloPropriedades.textContent = nomes[tipo] || 'Objeto';
        painelPropriedades.classList.add('active');
        mostrarPersonalizacao(objeto);
    }

    function ocultarPainel() {
        painelPropriedades.classList.remove('active');
    }


    function aplicarMaterialParede(objeto, tipo, cor) {
        const novoMaterial = criarMaterialParede(tipo, cor);
        const materialAnterior = objeto.material;

        objeto.material = novoMaterial;

        objeto.userData.propriedades = {
            ...objeto.userData.propriedades,
            material: tipo,
            cor: cor
        };

        if (corOriginal.has(objeto)) {
            corOriginal.set(objeto, novoMaterial.color.getHex());

            if (objetoSelecionado === objeto) {
                novoMaterial.color.set(0x80cfff);
            }
        }

        if (Array.isArray(materialAnterior)) {
            materialAnterior.forEach(descartarMaterialParede);
        } else {
            descartarMaterialParede(materialAnterior);
        }
    }

    function aplicarMaterialLaje(objeto, tipo, corPeca, corJunta) {
        const dimensoes = objeto.userData.dimensoes || {};

        const novoMaterial = criarMaterialLaje(
            tipo,
            corPeca,
            corJunta,
            dimensoes.comprimento || 1,
            dimensoes.largura || 1
        );

        const materialAnterior = objeto.material;

        objeto.material = novoMaterial;

        objeto.userData.propriedades = {
            ...objeto.userData.propriedades,
            material: tipo,
            corPeca: corPeca,
            corJunta: corJunta
        };

        if (corOriginal.has(objeto)) {
            corOriginal.set(objeto, novoMaterial.color.getHex());

            if (objetoSelecionado === objeto) {
                novoMaterial.color.set(0x80cfff);
            }
        }

        if (Array.isArray(materialAnterior)) {
            materialAnterior.forEach(descartarMaterialParede);
        } else {
            descartarMaterialParede(materialAnterior);
        }
    }

    function aplicarMaterialTelhado(objeto, tipo) {
        const novoMaterial = criarMaterialTelhado(tipo);
        const materialAnterior = objeto.material;

        objeto.material = novoMaterial;

        objeto.userData.propriedades = {
            ...objeto.userData.propriedades,
            material: tipo
        };

        if (corOriginal.has(objeto)) {
            corOriginal.set(objeto, novoMaterial.color.getHex());

            if (objetoSelecionado === objeto) {
                novoMaterial.color.set(0x80cfff);
            }
        }

        if (Array.isArray(materialAnterior)) {
            materialAnterior.forEach(descartarMaterialParede);
        } else {
            descartarMaterialParede(materialAnterior);
        }
    }

    function aplicarCorViga(objeto, cor) {
        objeto.material.color.set(cor);

        objeto.userData.propriedades = {
            ...objeto.userData.propriedades,
            cor: cor
        };

        if (corOriginal.has(objeto)) {
            corOriginal.set(objeto, objeto.material.color.getHex());

            if (objetoSelecionado === objeto) {
                objeto.material.color.set(0x80cfff);
            }
        }
    }

    function mostrarPersonalizacao(objeto) {
        // PERSONALIZAÇÃO DAS PAREDES
        if (objeto.userData.tipo === 'parede') {
            const propriedades = objeto.userData.propriedades || {};
            const materialAtual = propriedades.material || 'pintura';
            const corAtual = propriedades.cor || '#e0e0e0';

            personalizacaoObjeto.innerHTML = `
            <div class="material-control">
                <label for="wall-material">Material</label>

                <select id="wall-material">
                    <option value="pintura">Pintura</option>
                    <option value="tijolinho">Tijolinho</option>
                    <option value="concreto">Concreto</option>
                    <option value="ceramica">Cerâmica</option>
                    <option value="madeira">Madeira</option>
                </select>
            </div>

            <div class="material-control" id="wall-color-control">
                <label for="wall-color">Cor do material</label>
                <input type="color" id="wall-color">
            </div>
        `;

            const seletorMaterial = personalizacaoObjeto.querySelector('#wall-material');
            const seletorCor = personalizacaoObjeto.querySelector('#wall-color');
            const controleCor = personalizacaoObjeto.querySelector('#wall-color-control');

            seletorMaterial.value = materialAtual;
            seletorCor.value = corAtual;

            function atualizarControleCor() {
                controleCor.style.display = ['pintura', 'ceramica'].includes(seletorMaterial.value) ?
                    'flex' : 'none';
            }

            function atualizarMaterial() {
                const tipo = seletorMaterial.value;

                const cor = ['pintura', 'ceramica'].includes(tipo) ?
                    seletorCor.value :
                    '#ffffff';

                aplicarMaterialParede(objeto, tipo, cor);
                atualizarControleCor();
            }

            seletorMaterial.addEventListener('pointerdown', event => event.stopPropagation());
            seletorCor.addEventListener('pointerdown', event => event.stopPropagation());

            seletorMaterial.addEventListener('change', atualizarMaterial);
            seletorCor.addEventListener('input', atualizarMaterial);

            atualizarControleCor();

            return;
        }

        // PERSONALIZAÇÃO DAS LAJES
        if (objeto.userData.tipo === 'laje') {
            const propriedades = objeto.userData.propriedades || {};

            const materialAtual = propriedades.material || 'concreto';
            const corPecaAtual = propriedades.corPeca || '#e0e0e0';
            const corJuntaAtual = propriedades.corJunta || '#777777';

            personalizacaoObjeto.innerHTML = `
            <div class="material-control">
                <label for="slab-material">Material</label>

                <select id="slab-material">
                    <option value="concreto">Concreto</option>
                    <option value="ceramica">Cerâmica</option>
                </select>
            </div>

            <div id="slab-colors">
                <div class="material-control">
                    <label for="slab-tile-color">Cor da cerâmica</label>
                    <input type="color" id="slab-tile-color">
                </div>

                <div class="material-control">
                    <label for="slab-grout-color">Cor das juntas</label>
                    <input type="color" id="slab-grout-color">
                </div>
            </div>
        `;

            const seletorMaterial = personalizacaoObjeto.querySelector('#slab-material');
            const seletorCorPeca = personalizacaoObjeto.querySelector('#slab-tile-color');
            const seletorCorJunta = personalizacaoObjeto.querySelector('#slab-grout-color');
            const controlesCores = personalizacaoObjeto.querySelector('#slab-colors');

            seletorMaterial.value = materialAtual;
            seletorCorPeca.value = corPecaAtual;
            seletorCorJunta.value = corJuntaAtual;

            function atualizarControles() {
                controlesCores.style.display =
                    seletorMaterial.value === 'ceramica' ?
                    'flex' : 'none';
            }

            function atualizarMaterial() {
                aplicarMaterialLaje(
                    objeto,
                    seletorMaterial.value,
                    seletorCorPeca.value,
                    seletorCorJunta.value
                );

                atualizarControles();
            }

            [
                seletorMaterial,
                seletorCorPeca,
                seletorCorJunta
            ].forEach(controle => {
                controle.addEventListener('pointerdown', event => {
                    event.stopPropagation();
                });
            });

            seletorMaterial.addEventListener('change', atualizarMaterial);
            seletorCorPeca.addEventListener('input', atualizarMaterial);
            seletorCorJunta.addEventListener('input', atualizarMaterial);

            atualizarControles();

            return;
        }

        // PERSONALIZAÇÃO DOS TELHADOS
        if (objeto.userData.tipo === 'telhado') {
            const propriedades = objeto.userData.propriedades || {};
            const materialAtual = propriedades.material || 'telhas';

            personalizacaoObjeto.innerHTML = `
        <div class="material-control">
            <label for="roof-material">Material</label>

            <select id="roof-material">
                <option value="telhas">Telhas cerâmicas</option>
                <option value="fibrocimento">Fibrocimento</option>
                <option value="metalico">Metálico</option>
            </select>
        </div>
    `;

            const seletorMaterial = personalizacaoObjeto.querySelector('#roof-material');

            const materiaisDisponiveis = [
                'telhas',
                'fibrocimento',
                'metalico'
            ];

            seletorMaterial.value = materiaisDisponiveis.includes(materialAtual) ?
                materialAtual :
                'telhas';

            seletorMaterial.addEventListener('pointerdown', event => {
                event.stopPropagation();
            });

            seletorMaterial.addEventListener('change', () => {
                aplicarMaterialTelhado(objeto, seletorMaterial.value);
            });

            return;
        }

        // PERSONALIZAÇÃO DAS VIGAS E PILARES
        if (objeto.userData.tipo === 'viga') {
            const propriedades = objeto.userData.propriedades || {};
            const corAtual = propriedades.cor || '#e0e0e0';

            personalizacaoObjeto.innerHTML = `
        <div class="material-control">
            <label for="beam-color">Cor</label>
            <input type="color" id="beam-color">
        </div>
    `;

            const seletorCor = personalizacaoObjeto.querySelector('#beam-color');

            seletorCor.value = corAtual;

            seletorCor.addEventListener('pointerdown', event => {
                event.stopPropagation();
            });

            seletorCor.addEventListener('input', () => {
                aplicarCorViga(objeto, seletorCor.value);
            });

            return;
        }

        personalizacaoObjeto.innerHTML = `<p>Personalizações disponíveis em breve.</p>`;
    }

    botaoFecharPainel.addEventListener('click', () => {
        ocultarPainel();

        if (objetoSelecionado) {
            restaurarCor(objetoSelecionado);
            objetoSelecionado = null;
        }

        ocultarMenu();
    });

    // Tooltip de dimensões
    const tooltip = document.createElement('div');
    tooltip.className = 'dimension-tooltip';
    tooltip.style.display = 'none';

    document.body.appendChild(tooltip);

    // Menu de contexto
    const menu = document.createElement('div');
    menu.className = 'selection-menu';
    menu.innerHTML = `
        <button type="button">Editar</button>
        <button type="button">Apagar</button>
    `;

    menu.style.display = 'none';
    app.appendChild(menu);

    // Impede que cliques no menu sejam confundidos com cliques na cena
    menu.addEventListener('pointerdown', (event) => {
        event.stopPropagation();
    });

    menu.addEventListener('click', (event) => {
        event.stopPropagation();
        const acao = event.target.textContent;

        if (acao === 'Editar' && objetoSelecionado) {
            const objeto = objetoSelecionado;
            ocultarMenu();
            if (aoEditar) {
                aoEditar(objeto);
            }
        }


        if (acao === 'Apagar' && objetoSelecionado) {
            const objeto = objetoSelecionado;
            scene.remove(objeto);
            objeto.geometry.dispose();

            if (Array.isArray(objeto.material)) {
                objeto.material.forEach(material => material.dispose());
            } else {
                objeto.material.dispose();
            }

            corOriginal.delete(objeto);

            objetoSelecionado = null;
            objetoHover = null;
            ocultarMenu();
        }
    });

    function atualizarMouse(event) {
        const rect = renderer.domElement.getBoundingClientRect();

        mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(mouse, camera);
    }

    function encontrarObjeto(event) {
        atualizarMouse(event);

        const objetos = scene.children.filter(
            objeto =>
            objeto.userData.tipo === 'parede' ||
            objeto.userData.tipo === 'laje' ||
            objeto.userData.tipo === 'viga' ||
            objeto.userData.tipo === 'telhado'
        );

        const intersecoes = raycaster.intersectObjects(objetos, false);

        return intersecoes.length > 0 ?
            intersecoes[0].object :
            null;
    }

    function destacarObjeto(objeto) {
        if (!objeto || !objeto.material || !objeto.material.color) return;

        if (!corOriginal.has(objeto)) {
            corOriginal.set(objeto, objeto.material.color.getHex());
        }

        objeto.material.color.set(0x80cfff);
    }

    function restaurarCor(objeto) {
        if (!objeto || !corOriginal.has(objeto)) return;

        objeto.material.color.set(corOriginal.get(objeto));
        corOriginal.delete(objeto);
    }

    function ocultarMenu() {
        menu.style.display = 'none';
    }

    function formatarMetros(valor) {
        if (!Number.isFinite(valor) || valor <= 0) {
            return null;
        }

        return `${valor.toFixed(2)} m`;
    }

    function obterDimensoes(objeto) {
        const dados = objeto.userData;
        const dimensoes = dados.dimensoes || {};

        switch (dados.tipo) {

            case 'parede':
                {
                    return [
                        ['Comprimento', formatarMetros(dimensoes.comprimento)],
                        ['Altura', formatarMetros(dimensoes.altura)],
                        ['Espessura', formatarMetros(dimensoes.espessura)]
                    ];
                }

            case 'laje':
                {
                    return [
                        ['Comprimento', formatarMetros(dimensoes.comprimento)],
                        ['Largura', formatarMetros(dimensoes.largura)],
                        ['Espessura', formatarMetros(dimensoes.espessura)]
                    ];
                }

            case 'viga':
                {
                    const pontos = dados.pontoInicial && dados.pontoFinal ? [
                        new THREE.Vector3(...dados.pontoInicial),
                        new THREE.Vector3(...dados.pontoFinal)
                    ] : null;

                    const ehVertical = pontos ?
                        Math.abs(pontos[1].x - pontos[0].x) < 0.0001 &&
                        Math.abs(pontos[1].z - pontos[0].z) < 0.0001 : Boolean(dados.propriedades && dados.propriedades.elemento === 'pilar');

                    const comprimento = pontos ?
                        pontos[0].distanceTo(pontos[1]) : dimensoes.comprimento;

                    const medida = formatarMetros(comprimento);

                    if (ehVertical) {
                        return [
                            ['Altura', medida],
                            ['Seção', '15 × 15 cm']
                        ];
                    }

                    return [
                        ['Comprimento', medida],
                        ['Seção', '15 × 15 cm']
                    ];
                }

            case 'telhado':
                {
                    if (!Array.isArray(dados.pontos) || dados.pontos.length !== 3) {
                        return [];
                    }

                    const pontos = dados.pontos.map(
                        ponto => new THREE.Vector3(...ponto)
                    );

                    return [
                        ['Lado AB', formatarMetros(pontos[0].distanceTo(pontos[1]))],
                        ['Lado BC', formatarMetros(pontos[1].distanceTo(pontos[2]))],
                        ['Lado CA', formatarMetros(pontos[2].distanceTo(pontos[0]))]
                    ];
                }

            default:
                return [];
        }
    }

    function mostrarDimensoes(objeto, event) {
        if (!objeto) {
            tooltip.style.display = 'none';
            return;
        }

        const todasDimensoes = obterDimensoes(objeto);
        const primeiraDimensao = todasDimensoes[0];
        const dimensoes = todasDimensoes
            .filter(([nome, valor]) => valor !== null);

        if (dimensoes.length === 0) {
            tooltip.style.display = 'none';
            return;
        }

        const titulo = objeto.userData.tipo === 'viga' ?
            objeto.userData.propriedades && objeto.userData.propriedades.elemento === 'pilar' ?
            'Pilar' :
            primeiraDimensao && primeiraDimensao[0] === 'Altura' ?
            'Pilar' :
            'Viga' :
            objeto.userData.tipo.charAt(0).toUpperCase() +
            objeto.userData.tipo.slice(1);

        tooltip.innerHTML = `
        <strong>${titulo}</strong>
        ${dimensoes.map(([nome, valor]) => `
            <div>
                <span>${nome}</span>
                <span>${valor}</span>
            </div>
        `).join('')}
    `;

    tooltip.style.left = `${event.clientX + 15}px`;
    tooltip.style.top = `${event.clientY + 15}px`;
    tooltip.style.display = 'block';
}

function atualizarPosicaoTooltip(event) {
    if (tooltip.style.display === 'none') return;

    tooltip.style.left = `${event.clientX + 15}px`;
    tooltip.style.top = `${event.clientY + 15}px`;
}

    function mostrarMenu(event) {
        menu.style.left = `${event.clientX}px`;
        menu.style.top = `${event.clientY}px`;
        menu.style.display = 'flex';
    }

    function aoMoverMouse(event) {
        if (!ativa) return;

        const objeto = encontrarObjeto(event);

        atualizarPosicaoTooltip(event);

        if (objeto === objetoHover) {
            mostrarDimensoes(objeto, event);
            return;
        }

        if (objetoHover && objetoHover !== objetoSelecionado) {
            restaurarCor(objetoHover);
        }

        objetoHover = objeto;

        if (objetoHover && objetoHover !== objetoSelecionado) {
            destacarObjeto(objetoHover);
        }

        renderer.domElement.style.cursor = objeto ?
            'pointer' :
            'default';

        mostrarDimensoes(objeto, event);
    }

    function aoClicar(event) {
        if (!ativa || event.button !== 0) return;

        const objeto = encontrarObjeto(event);

        // Clique em uma área vazia
        if (!objeto) {
            if (objetoSelecionado) {
                restaurarCor(objetoSelecionado);
                objetoSelecionado = null;
            }

            ocultarMenu();
            ocultarPainel();
            return;
        }

        // Clique em um objeto
        if (objetoSelecionado && objetoSelecionado !== objeto) {
            restaurarCor(objetoSelecionado);
        }

        objetoSelecionado = objeto;

        destacarObjeto(objetoSelecionado);
        mostrarMenu(event);
        mostrarPainel(objetoSelecionado);
    }

    renderer.domElement.addEventListener('pointermove', aoMoverMouse);

    renderer.domElement.addEventListener('pointerdown', (event) => {
        if (!ativa || event.button !== 0) return;

        inicioClique = {
            x: event.clientX,
            y: event.clientY
        };
    });

    renderer.domElement.addEventListener('pointerup', (event) => {
        if (!ativa || event.button !== 0 || !inicioClique) return;

        const distancia = Math.hypot(
            event.clientX - inicioClique.x,
            event.clientY - inicioClique.y
        );

        if (distancia < 5) {
            aoClicar(event);
        }

        inicioClique = null;
    });

    function ativar(valor) {
        ativa = valor;
        inicioClique = null;

        if (!valor) {
            tooltip.style.display = 'none';
            if (objetoHover && objetoHover !== objetoSelecionado) {
                restaurarCor(objetoHover);
            }

            if (objetoSelecionado) {
                restaurarCor(objetoSelecionado);
                objetoSelecionado = null;
            }

            objetoHover = null;
            renderer.domElement.style.cursor = 'default';
            ocultarMenu();
            ocultarPainel();
        }
    }

    return { ativar };
}