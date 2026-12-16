import { scene } from './core/scene.js';
import { camera } from './core/camera.js';
import { renderer } from './core/renderer.js';
import { adicionarIluminacao } from './core/lights.js';
import { adicionarControles } from './controls/orbit.js';
import { criarChao } from './objects/ground.js';
import { criarFerramentaParede } from './tools/wall-tool.js';
import { criarFerramentaSelecao } from './tools/selection-tool.js';
import { criarSistemaSuperficies } from './systems/surface-detection.js';
import { criarFerramentaLaje } from './tools/slab-tool.js';
import { criarFerramentaViga } from './tools/beam-tool.js';
import { criarFerramentaTriangulo } from './tools/triangle-tool.js';
import { criarFerramentaTelhado } from './tools/roof-tool.js';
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

if (!app ||
    !botaoParede ||
    !botaoLaje ||
    !botaoViga ||
    !botaoTriangulo ||
    !statusFerramenta ||
    !botaoCentralizar ||
    !botaoTelhado
) {
    throw new Error('Elementos da interface não encontrados.');
}

// Adiciona o canvas
app.prepend(renderer.domElement);

// Configuração da cena
adicionarIluminacao(scene);
criarChao(scene);

// Controles da câmera
const controls = adicionarControles(camera, renderer);

// Centralizar câmera
botaoCentralizar.addEventListener('click', () => {
    camera.position.set(10, 10, 10);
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
    sistemaSuperficies
);

const ferramentaLaje = criarFerramentaLaje(
    scene,
    camera,
    renderer,
    sistemaSuperficies
);

const ferramentaViga = criarFerramentaViga(
    scene,
    camera,
    renderer,
    sistemaSuperficies
);

const ferramentaTriangulo = criarFerramentaTriangulo(
    scene,
    camera,
    renderer,
    sistemaSuperficies
);

const ferramentaTelhado = criarFerramentaTelhado(
    scene,
    camera,
    renderer,
    (mensagem) => {
        statusFerramenta.textContent = mensagem;
    }
);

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
            statusFerramenta.textContent =
                'Editando parede: ajuste o ponto final';
            ferramentaParede.iniciarEdicao(objeto, () => {
                ferramentaSelecao.ativar(true);
                statusFerramenta.textContent = 'Selecione uma ferramenta';
            });
        }

        // Edição de laje
        if (objeto.userData.tipo === 'laje') {
            statusFerramenta.textContent =
                'Editando laje: defina o primeiro canto';
            ferramentaLaje.iniciarEdicao(objeto, () => {
                ferramentaSelecao.ativar(true);
                statusFerramenta.textContent = 'Selecione uma ferramenta';
            });
        }

        // Edição de viga
        if (objeto.userData.tipo === 'viga') {
            statusFerramenta.textContent =
                'Editando viga: ajuste o comprimento e a inclinação';
            ferramentaViga.iniciarEdicao(objeto, () => {
                ferramentaSelecao.ativar(true);
                statusFerramenta.textContent = 'Selecione uma ferramenta';
            });
        }

        // Edição de telhado
        if (objeto.userData.tipo === 'telhado') {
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

    botaoParede.classList.toggle('active', ativar);
    botaoLaje.classList.remove('active');
    botaoViga.classList.remove('active');
    botaoTriangulo.classList.remove('active');
    botaoTelhado.classList.remove('active');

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

    botaoLaje.classList.toggle('active', ativar);
    botaoParede.classList.remove('active');
    botaoViga.classList.remove('active');
    botaoTriangulo.classList.remove('active');
    botaoTelhado.classList.remove('active');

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

    botaoViga.classList.toggle('active', ativar);
    botaoParede.classList.remove('active');
    botaoLaje.classList.remove('active');
    botaoTriangulo.classList.remove('active');
    botaoTelhado.classList.remove('active');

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

    botaoTriangulo.classList.toggle('active', ativar);

    botaoParede.classList.remove('active');
    botaoLaje.classList.remove('active');
    botaoViga.classList.remove('active');
    botaoTelhado.classList.remove('active');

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

    botaoTelhado.classList.toggle('active', ativar);
    botaoParede.classList.remove('active');
    botaoLaje.classList.remove('active');
    botaoViga.classList.remove('active');
    botaoTriangulo.classList.remove('active');

    statusFerramenta.textContent = ativar ?
        'Telhado: selecione a primeira ponta de uma viga.' :
        'Selecione uma ferramenta';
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
    renderer.render(scene, camera);
}

animate();