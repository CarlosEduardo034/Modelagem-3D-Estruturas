import * as THREE from 'three';
import { scene } from './core/scene.js';
import { camera } from './core/camera.js';
import { renderer } from './core/renderer.js';
import { adicionarIluminacao, atualizarAreaSombras } from './core/lights.js';
import { criarSistemaSolar } from './systems/solar-system.js';
import { adicionarControles } from './controls/orbit.js';
import { criarChao } from './objects/ground.js';
import { criarFerramentaParede } from './tools/wall-tool.js';
import { criarFerramentaSelecao } from './tools/selection-tool.js';
import { criarSistemaSuperficies } from './systems/surface-detection.js';
import { criarFerramentaLaje } from './tools/slab-tool.js';
import { criarFerramentaViga } from './tools/beam-tool.js';
import { criarFerramentaTriangulo } from './tools/triangle-tool.js';
import { criarFerramentaTelhado } from './tools/roof-tool.js';
import { criarFerramentaEstruturaSolar } from './tools/solar-structure-tool.js';
import { criarFerramentaPlacaSolar } from './tools/solar-panel-tool.js';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import './style.css';

// Elementos HTML
const app = document.querySelector('#app');
const botaoParede = document.querySelector('#wall-tool');
const botaoLaje = document.querySelector('#slab-tool');
const botaoViga = document.querySelector('#beam-tool');
const statusFerramenta = document.querySelector('#tool-status');
const botaoCentralizar = document.querySelector('#reset-camera');
const botaoTriangulo = document.querySelector('#triangle-tool');
const botaoTelhado = document.querySelector('#roof-tool');
const botaoEstruturaSolar = document.querySelector('#solar-structure-tool');
const botaoPlacaSolar = document.querySelector('#solar-panel-tool');

if (!app ||
    !botaoParede ||
    !botaoLaje ||
    !botaoViga ||
    !botaoTriangulo ||
    !statusFerramenta ||
    !botaoCentralizar ||
    !botaoTelhado ||
    !botaoEstruturaSolar ||
    !botaoPlacaSolar
) {
    throw new Error('Elementos da interface não encontrados.');
}

// Adiciona o canvas
app.prepend(renderer.domElement);

// Configuração da cena
const iluminacao = adicionarIluminacao(scene);

const sistemaSolar = criarSistemaSolar(
    iluminacao.directionalLight
);



// Elementos do painel solar
const campoLatitude = document.querySelector('#solar-latitude');
const campoLongitude = document.querySelector('#solar-longitude');
const campoFuso = document.querySelector('#solar-utc-offset');
const campoDataHora = document.querySelector('#solar-datetime');

const botaoAplicarSol = document.querySelector('#solar-apply');
const botaoVoltarHora = document.querySelector('#solar-backward');
const botaoAvancarHora = document.querySelector('#solar-forward');

const textoAzimute = document.querySelector('#solar-azimuth');
const textoElevacao = document.querySelector('#solar-elevation');
const textoCondicao = document.querySelector('#solar-condition');

// Elemento do mapa de satélite.
const elementoMapaSolar = document.querySelector('#solar-map');

if (!elementoMapaSolar) {
    throw new Error('Elemento do mapa solar não encontrado.');
}

// Instância do mapa.
let mapaSolar = null;

// Marcador da localização.
let marcadorSolar = null;


// Inicializa o mapa de satélite.
function inicializarMapaSolar(latitude, longitude) {
    // Cria o mapa somente na primeira execução.
    if (!mapaSolar) {
        mapaSolar = L.map(elementoMapaSolar, {
            center: [latitude, longitude],
            zoom: 18,
            zoomControl: true
        });

        // Imagens de satélite da Esri.
        L.tileLayer(
            'https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
                attribution: 'Tiles © Esri',
                maxZoom: 19
            }
        ).addTo(mapaSolar);

        // Marcador da localização.
        marcadorSolar = L.marker([latitude, longitude])
            .addTo(mapaSolar);
    } else {
        // Atualiza a posição quando o usuário altera a localização.
        mapaSolar.setView([latitude, longitude], 18);
        marcadorSolar.setLatLng([latitude, longitude]);
    }

    // Corrige o dimensionamento após a exibição do mapa.
    setTimeout(() => {
        mapaSolar.invalidateSize();
    }, 100);
}

// Verifica se todos os elementos do painel existem.
if (!campoLatitude ||
    !campoLongitude ||
    !campoFuso ||
    !campoDataHora ||
    !botaoAplicarSol ||
    !botaoVoltarHora ||
    !botaoAvancarHora ||
    !textoAzimute ||
    !textoElevacao ||
    !textoCondicao
) {
    throw new Error('Elementos do painel solar não encontrados.');
}

// Preenche a data e o horário atuais.
function preencherDataHorario() {
    const agora = new Date();

    const ano = agora.getFullYear();
    const mes = String(agora.getMonth() + 1).padStart(2, '0');
    const dia = String(agora.getDate()).padStart(2, '0');

    const horas = String(agora.getHours()).padStart(2, '0');
    const minutos = String(agora.getMinutes()).padStart(2, '0');

    campoDataHora.value =
        `${ano}-${mes}-${dia}T${horas}:${minutos}`;
}

preencherDataHorario();

// Aplica a configuração solar.
function atualizarPosicaoSolar() {
    const latitude = Number(campoLatitude.value);
    const longitude = Number(campoLongitude.value);
    const fuso = Number(campoFuso.value);

    if (
        campoLatitude.value.trim() === '' ||
        campoLongitude.value.trim() === '' ||
        campoFuso.value.trim() === '' ||
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        !Number.isFinite(fuso) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180 ||
        fuso < -12 ||
        fuso > 14 ||
        !campoDataHora.value
    ) {
        textoCondicao.textContent = 'Verifique os dados informados';
        return;
    }

    // Atualiza o mapa com a localização informada.
    inicializarMapaSolar(latitude, longitude);

    const [data, horario] = campoDataHora.value.split('T');

    const [ano, mes, dia] = data.split('-').map(Number);
    const [horas, minutos] = horario.split(':').map(Number);

    // Converte o horário local informado para UTC.
    const dataUTC = new Date(Date.UTC(
        ano,
        mes - 1,
        dia,
        horas - fuso,
        minutos
    ));

    const posicao = sistemaSolar.atualizar(
        dataUTC,
        latitude,
        longitude
    );

    textoAzimute.textContent =
        `${posicao.azimute.toFixed(2)}°`;

    textoElevacao.textContent =
        `${posicao.elevacao.toFixed(2)}°`;

    textoCondicao.textContent =
        posicao.acimaDoHorizonte ?
        'Sol acima do horizonte' :
        'Sol abaixo do horizonte';
}

// Botão para aplicar a configuração.
botaoAplicarSol.addEventListener('click', atualizarPosicaoSolar);

// Voltar uma hora.
botaoVoltarHora.addEventListener('click', () => {
    if (!campoDataHora.value) return;

    const data = new Date(campoDataHora.value);
    data.setHours(data.getHours() - 1);

    atualizarCampoDataHora(data);
    atualizarPosicaoSolar();
});

// Avançar uma hora.
botaoAvancarHora.addEventListener('click', () => {
    if (!campoDataHora.value) return;

    const data = new Date(campoDataHora.value);
    data.setHours(data.getHours() + 1);

    atualizarCampoDataHora(data);
    atualizarPosicaoSolar();
});

// Atualiza o campo de data e horário.
function atualizarCampoDataHora(data) {
    const ano = data.getFullYear();
    const mes = String(data.getMonth() + 1).padStart(2, '0');
    const dia = String(data.getDate()).padStart(2, '0');

    const horas = String(data.getHours()).padStart(2, '0');
    const minutos = String(data.getMinutes()).padStart(2, '0');

    campoDataHora.value =
        `${ano}-${mes}-${dia}T${horas}:${minutos}`;
}

// Área de trabalho
let tamanhoArea = 30;
let grupoChao = criarChao(scene, tamanhoArea);

// Elementos do controle de área
const campoTamanhoArea = document.querySelector('#grid-size');
const botaoAplicarArea = document.querySelector('#apply-grid-size');

if (!campoTamanhoArea || !botaoAplicarArea) {
    throw new Error('Elementos do controle de área não encontrados.');
}

// Atualiza o tamanho da área de trabalho.
function atualizarAreaTrabalho() {
    const novoTamanho = Number(campoTamanhoArea.value);
    const espacamentoGrade = 0.5;

    if (
        campoTamanhoArea.value.trim() === '' ||
        !Number.isFinite(novoTamanho) ||
        novoTamanho <= 0 ||
        Math.abs(novoTamanho / espacamentoGrade -
            Math.round(novoTamanho / espacamentoGrade)) > 0.000001
    ) {
        alert('Informe um tamanho positivo e múltiplo de 0,5 metro.');
        campoTamanhoArea.value = tamanhoArea;
        return;
    }

    if (novoTamanho === tamanhoArea) return;

    // Cria o novo chão antes de remover o anterior.
    let novoGrupoChao;

    try {
        novoGrupoChao = criarChao(scene, novoTamanho);
    } catch (erro) {
        console.error(erro);
        alert('Não foi possível atualizar a área de trabalho.');
        return;
    }

    // Remove o chão e a grade anteriores.
    scene.remove(grupoChao);

    grupoChao.traverse((objeto) => {
        if (objeto.geometry) {
            objeto.geometry.dispose();
        }

        if (objeto.material) {
            const materiais = Array.isArray(objeto.material) ?
                objeto.material : [objeto.material];

            materiais.forEach((material) => material.dispose());
        }
    });

    // Atualiza as referências da área de trabalho.
    grupoChao = novoGrupoChao;
    tamanhoArea = novoTamanho;

    // Atualiza a cobertura das sombras.
    atualizarAreaSombras(
        iluminacao.directionalLight,
        tamanhoArea
    );
}

// Evento do botão Aplicar.
botaoAplicarArea.addEventListener('click', atualizarAreaTrabalho);

// Controles da câmera
const controls = adicionarControles(camera, renderer);

// Rosa dos ventos
const rosaDosVentos = document.querySelector('#compass-rotator');

if (!rosaDosVentos) {
    throw new Error('Elemento da rosa dos ventos não encontrado.');
}

const direcaoCamera = new THREE.Vector3();

function atualizarRosaDosVentos() {
    const angulo = controls.getAzimuthalAngle();

    const rotacao = angulo * 180 / Math.PI;

    rosaDosVentos.style.transform =
        `rotate(${rotacao}deg)`;
}

// Centralizar câmera
botaoCentralizar.addEventListener('click', () => {
    camera.position.set(0, 10, 10);
    controls.target.set(0, 0, 0);
    controls.update();
});

// Sistema de detecção de superfícies
const sistemaSuperficies = criarSistemaSuperficies(
    scene,
    camera,
    renderer
);

// Ferramentas
const ferramentaParede = criarFerramentaParede(
    scene,
    camera,
    renderer,
    controls,
    sistemaSuperficies,
    () => sincronizarMenuAposDesativacao(botaoParede)
);

const ferramentaLaje = criarFerramentaLaje(
    scene,
    camera,
    renderer,
    sistemaSuperficies,
    () => sincronizarMenuAposDesativacao(botaoLaje)
);

const ferramentaViga = criarFerramentaViga(
    scene,
    camera,
    renderer,
    sistemaSuperficies,
    () => sincronizarMenuAposDesativacao(botaoViga)
);

const ferramentaTriangulo = criarFerramentaTriangulo(
    scene,
    camera,
    renderer,
    sistemaSuperficies,
    () => sincronizarMenuAposDesativacao(botaoTriangulo)
);

const ferramentaTelhado = criarFerramentaTelhado(
    scene,
    camera,
    renderer,
    (mensagem) => {
        statusFerramenta.textContent = mensagem;
    }
);

const ferramentaEstruturaSolar = criarFerramentaEstruturaSolar(
    scene,
    camera,
    renderer,
    sistemaSuperficies,
    (mensagem) => {
        statusFerramenta.textContent = mensagem;
    }
);

const ferramentaPlacaSolar = criarFerramentaPlacaSolar(
    scene,
    camera,
    renderer,
    (mensagem) => {
        statusFerramenta.textContent = mensagem;
    }
);

// Controle da ferramenta que está em edição
let ferramentaEmEdicao = null;

function sincronizarMenuAposDesativacao(botao) {
    botao.classList.remove('active');

    ferramentaEmEdicao = null;

    ferramentaSelecao.ativar(true);

    statusFerramenta.textContent =
        'Selecione uma ferramenta';
}

// Ferramenta de seleção
const ferramentaSelecao = criarFerramentaSelecao(
    scene,
    camera,
    renderer,
    app,
    (objeto) => {
        ferramentaSelecao.ativar(false);

        // Edição de parede
        if (objeto.userData.tipo === 'parede') {
            ferramentaEmEdicao = ferramentaParede;

            statusFerramenta.textContent =
                'Editando parede: ajuste o ponto final';

            ferramentaParede.iniciarEdicao(objeto, () => {
                ferramentaEmEdicao = null;
                ferramentaSelecao.ativar(true);
                statusFerramenta.textContent =
                    'Selecione uma ferramenta';
            });
        }

        // Edição de laje
        if (objeto.userData.tipo === 'laje') {
            ferramentaEmEdicao = ferramentaLaje;

            statusFerramenta.textContent =
                'Editando laje: defina o primeiro canto';

            ferramentaLaje.iniciarEdicao(objeto, () => {
                ferramentaEmEdicao = null;
                ferramentaSelecao.ativar(true);
                statusFerramenta.textContent =
                    'Selecione uma ferramenta';
            });
        }

        // Edição de viga
        if (objeto.userData.tipo === 'viga') {
            ferramentaEmEdicao = ferramentaViga;

            statusFerramenta.textContent =
                'Editando viga: ajuste o comprimento e a inclinação';

            ferramentaViga.iniciarEdicao(objeto, () => {
                ferramentaEmEdicao = null;
                ferramentaSelecao.ativar(true);
                statusFerramenta.textContent =
                    'Selecione uma ferramenta';
            });
        }

        // Seleção de telhado
        if (objeto.userData.tipo === 'telhado') {
            ferramentaEmEdicao = null;

            ferramentaSelecao.ativar(true);

            statusFerramenta.textContent =
                'Telhado selecionado: utilize Apagar para removê-lo.';
        }
    }
);

// Ferramenta de paredes
botaoParede.addEventListener('click', () => {
    const ativar = !botaoParede.classList.contains('active');

    ferramentaParede.ativar(ativar);
    ferramentaLaje.ativar(false);
    ferramentaViga.ativar(false);
    ferramentaTriangulo.ativar(false);
    ferramentaTelhado.ativar(false);
    ferramentaSelecao.ativar(!ativar);
    ferramentaEstruturaSolar.ativar(false);
    ferramentaPlacaSolar.ativar(false);

    botaoParede.classList.toggle('active', ativar);
    botaoLaje.classList.remove('active');
    botaoViga.classList.remove('active');
    botaoTriangulo.classList.remove('active');
    botaoTelhado.classList.remove('active');
    botaoEstruturaSolar.classList.remove('active');
    botaoPlacaSolar.classList.remove('active');

    statusFerramenta.textContent = ativar ?
        'Criação de parede: defina o ponto inicial' :
        'Selecione uma ferramenta';
});

// Ferramenta de lajes
botaoLaje.addEventListener('click', () => {
    const ativar = !botaoLaje.classList.contains('active');

    ferramentaLaje.ativar(ativar);
    ferramentaParede.ativar(false);
    ferramentaViga.ativar(false);
    ferramentaTriangulo.ativar(false);
    ferramentaTelhado.ativar(false);
    ferramentaSelecao.ativar(!ativar);
    ferramentaEstruturaSolar.ativar(false);
    ferramentaPlacaSolar.ativar(false);

    botaoLaje.classList.toggle('active', ativar);
    botaoParede.classList.remove('active');
    botaoViga.classList.remove('active');
    botaoTriangulo.classList.remove('active');
    botaoTelhado.classList.remove('active');
    botaoEstruturaSolar.classList.remove('active');
    botaoPlacaSolar.classList.remove('active');

    statusFerramenta.textContent = ativar ?
        'Criação de laje: defina o primeiro canto' :
        'Selecione uma ferramenta';
});

// Ferramenta de vigas
botaoViga.addEventListener('click', () => {
    const ativar = !botaoViga.classList.contains('active');

    ferramentaViga.ativar(ativar);
    ferramentaParede.ativar(false);
    ferramentaLaje.ativar(false);
    ferramentaTriangulo.ativar(false);
    ferramentaTelhado.ativar(false);
    ferramentaSelecao.ativar(!ativar);
    ferramentaEstruturaSolar.ativar(false);
    ferramentaPlacaSolar.ativar(false);

    botaoViga.classList.toggle('active', ativar);
    botaoParede.classList.remove('active');
    botaoLaje.classList.remove('active');
    botaoTriangulo.classList.remove('active');
    botaoTelhado.classList.remove('active');
    botaoEstruturaSolar.classList.remove('active');
    botaoPlacaSolar.classList.remove('active');

    statusFerramenta.textContent = ativar ?
        'Criação de viga: defina o ponto inicial' :
        'Selecione uma ferramenta';
});

botaoTriangulo.addEventListener('click', () => {
    const ativar = !botaoTriangulo.classList.contains('active');

    ferramentaTriangulo.ativar(ativar);
    ferramentaParede.ativar(false);
    ferramentaLaje.ativar(false);
    ferramentaViga.ativar(false);
    ferramentaTelhado.ativar(false);
    ferramentaSelecao.ativar(!ativar);
    ferramentaEstruturaSolar.ativar(false);
    ferramentaPlacaSolar.ativar(false);

    botaoTriangulo.classList.toggle('active', ativar);
    botaoParede.classList.remove('active');
    botaoLaje.classList.remove('active');
    botaoViga.classList.remove('active');
    botaoTelhado.classList.remove('active');
    botaoEstruturaSolar.classList.remove('active');
    botaoPlacaSolar.classList.remove('active');

    statusFerramenta.textContent = ativar ?
        'Criação de triângulo: defina o ponto inicial' :
        'Selecione uma ferramenta';
});

botaoTelhado.addEventListener('click', () => {
    const ativar = !botaoTelhado.classList.contains('active');

    ferramentaTelhado.ativar(ativar);
    ferramentaParede.ativar(false);
    ferramentaLaje.ativar(false);
    ferramentaViga.ativar(false);
    ferramentaTriangulo.ativar(false);
    ferramentaSelecao.ativar(!ativar);
    ferramentaEstruturaSolar.ativar(false);
    ferramentaPlacaSolar.ativar(false);

    botaoTelhado.classList.toggle('active', ativar);
    botaoParede.classList.remove('active');
    botaoLaje.classList.remove('active');
    botaoViga.classList.remove('active');
    botaoTriangulo.classList.remove('active');
    botaoEstruturaSolar.classList.remove('active');
    botaoPlacaSolar.classList.remove('active');

    statusFerramenta.textContent = ativar ?
        'Telhado: selecione a primeira ponta de uma viga.' :
        'Selecione uma ferramenta';
});

// Ferramenta de estrutura solar
botaoEstruturaSolar.addEventListener('click', () => {
    const ativar = !botaoEstruturaSolar.classList.contains('active');

    ferramentaEstruturaSolar.ativar(ativar);
    ferramentaParede.ativar(false);
    ferramentaLaje.ativar(false);
    ferramentaViga.ativar(false);
    ferramentaTriangulo.ativar(false);
    ferramentaTelhado.ativar(false);
    ferramentaSelecao.ativar(!ativar);
    ferramentaPlacaSolar.ativar(false);

    botaoEstruturaSolar.classList.toggle('active', ativar);
    botaoParede.classList.remove('active');
    botaoLaje.classList.remove('active');
    botaoViga.classList.remove('active');
    botaoTriangulo.classList.remove('active');
    botaoTelhado.classList.remove('active');
    botaoPlacaSolar.classList.remove('active');

    statusFerramenta.textContent = ativar ?
        'Estrutura solar: selecione uma superfície de apoio.' :
        'Selecione uma ferramenta';
});

// Ferramenta de placas solares
botaoPlacaSolar.addEventListener('click', () => {
    const ativar = !botaoPlacaSolar.classList.contains('active');

    ferramentaPlacaSolar.ativar(ativar);
    ferramentaParede.ativar(false);
    ferramentaLaje.ativar(false);
    ferramentaViga.ativar(false);
    ferramentaTriangulo.ativar(false);
    ferramentaTelhado.ativar(false);
    ferramentaEstruturaSolar.ativar(false);
    ferramentaSelecao.ativar(!ativar);

    botaoPlacaSolar.classList.toggle('active', ativar);
    botaoParede.classList.remove('active');
    botaoLaje.classList.remove('active');
    botaoViga.classList.remove('active');
    botaoTriangulo.classList.remove('active');
    botaoTelhado.classList.remove('active');
    botaoEstruturaSolar.classList.remove('active');

    statusFerramenta.textContent = ativar ?
        'Placa solar: passe o mouse sobre uma estrutura.' :
        'Selecione uma ferramenta';
});

// Cancelamento de operações com a tecla Esc
window.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;

    // Não interfere quando o usuário está digitando.
    const elemento = document.activeElement;

    if (
        elemento &&
        (
            elemento.tagName === 'INPUT' ||
            elemento.tagName === 'TEXTAREA' ||
            elemento.tagName === 'SELECT' ||
            elemento.isContentEditable
        )
    ) {
        return;
    }

    let ferramentaParaCancelar = ferramentaEmEdicao;

    // Se não estiver editando, identifica a ferramenta de criação ativa.
    if (!ferramentaParaCancelar) {
        if (botaoParede.classList.contains('active')) {
            ferramentaParaCancelar = ferramentaParede;
        } else if (botaoLaje.classList.contains('active')) {
            ferramentaParaCancelar = ferramentaLaje;
        } else if (botaoViga.classList.contains('active')) {
            ferramentaParaCancelar = ferramentaViga;
        } else if (botaoTriangulo.classList.contains('active')) {
            ferramentaParaCancelar = ferramentaTriangulo;
        } else if (botaoTelhado.classList.contains('active')) {
            ferramentaParaCancelar = ferramentaTelhado;
        } else if (botaoEstruturaSolar.classList.contains('active')) {
            ferramentaParaCancelar = ferramentaEstruturaSolar;
        } else if (botaoPlacaSolar.classList.contains('active')) {
            ferramentaParaCancelar = ferramentaPlacaSolar;
        }
    }

    // Sem operação ativa, não faz nada.
    if (!ferramentaParaCancelar) return;

    const cancelado = ferramentaParaCancelar.cancelar();

    if (!cancelado) return;

    // Desativa todas as ferramentas.
    ferramentaParede.ativar(false);
    ferramentaLaje.ativar(false);
    ferramentaViga.ativar(false);
    ferramentaTriangulo.ativar(false);
    ferramentaTelhado.ativar(false);
    ferramentaEstruturaSolar.ativar(false);
    ferramentaPlacaSolar.ativar(false);

    // Limpa o controle de edição.
    ferramentaEmEdicao = null;

    // Remove o destaque dos botões.
    botaoParede.classList.remove('active');
    botaoLaje.classList.remove('active');
    botaoViga.classList.remove('active');
    botaoTriangulo.classList.remove('active');
    botaoTelhado.classList.remove('active');
    botaoEstruturaSolar.classList.remove('active');
    botaoPlacaSolar.classList.remove('active');

    // Retorna à seleção.
    ferramentaSelecao.ativar(true);

    statusFerramenta.textContent =
        'Operação cancelada. Selecione uma ferramenta.';
});

// Redimensionamento
window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();

    renderer.setSize(window.innerWidth, window.innerHeight);
});

// Animação
function animate() {
    requestAnimationFrame(animate);
    controls.update();
    atualizarRosaDosVentos();
    renderer.render(scene, camera);
}

animate();