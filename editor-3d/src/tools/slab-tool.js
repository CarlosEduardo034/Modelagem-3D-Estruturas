import * as THREE from 'three';
import { definirDadosObjeto } from '../systems/object-data.js';

export function criarFerramentaLaje(
    scene,
    camera,
    renderer,
    sistemaSuperficies
) {
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const espessuraPadrao = 0.15;

    const materialPreview = new THREE.MeshStandardMaterial({
        color: 0x2196f3,
        transparent: true,
        opacity: 0.5,
        depthWrite: false
    });

    const materialFinal = new THREE.MeshStandardMaterial({
        color: 0xe0e0e0
    });

    let ativa = false;
    let pontoInicial = null;
    let preview = null;
    let nivelBase = 0;

    // Objeto que está sendo editado
    let objetoEditando = null;
    let aoConcluirEdicao = null;

    const plano = new THREE.Plane(
        new THREE.Vector3(0, 1, 0),
        0
    );

    const ponto = new THREE.Vector3();

    // Indicador de posição do mouse
    const indicador = new THREE.ArrowHelper(
        new THREE.Vector3(0, -1, 0),
        new THREE.Vector3(0, 0, 0),
        0.8,
        0x1976d2,
        0.25,
        0.15
    );

    indicador.visible = false;
    scene.add(indicador);

    function ajustarGrade(valor) {
        return Math.round(valor * 2) / 2;
    }

    function atualizarMouse(event) {
        const rect = renderer.domElement.getBoundingClientRect();

        mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(mouse, camera);
    }

    function obterPosicao(event) {
        atualizarMouse(event);

        plano.constant = -nivelBase;

        const intersecao = raycaster.ray.intersectPlane(
            plano,
            ponto
        );

        if (!intersecao) return null;

        return new THREE.Vector3(
            ajustarGrade(intersecao.x),
            nivelBase,
            ajustarGrade(intersecao.z)
        );
    }

    function removerPreview() {
        if (!preview) return;

        scene.remove(preview);
        preview.geometry.dispose();

        preview = null;
    }

    function atualizarPreview(inicio, fim) {
        const comprimento = Math.abs(fim.x - inicio.x);
        const largura = Math.abs(fim.z - inicio.z);

        if (comprimento === 0 || largura === 0) {
            removerPreview();
            return;
        }

        removerPreview();

        const geometria = new THREE.BoxGeometry(
            comprimento,
            espessuraPadrao,
            largura
        );

        preview = new THREE.Mesh(
            geometria,
            materialPreview
        );

        preview.position.set(
            (inicio.x + fim.x) / 2,
            nivelBase + espessuraPadrao / 2,
            (inicio.z + fim.z) / 2
        );

        scene.add(preview);
    }

    function finalizarLaje(inicio, fim) {
        const comprimento = Math.abs(fim.x - inicio.x);
        const largura = Math.abs(fim.z - inicio.z);

        if (comprimento === 0 || largura === 0) {
            return false;
        }

        const geometria = new THREE.BoxGeometry(
            comprimento,
            espessuraPadrao,
            largura
        );

        const posicao = new THREE.Vector3(
            (inicio.x + fim.x) / 2,
            nivelBase + espessuraPadrao / 2,
            (inicio.z + fim.z) / 2
        );

        // Edição de uma laje existente
        if (objetoEditando) {
            objetoEditando.geometry.dispose();
            objetoEditando.geometry = geometria;

            objetoEditando.position.copy(posicao);
            objetoEditando.visible = true;

            definirDadosObjeto(objetoEditando, {
                id: objetoEditando.userData.id,
                tipo: 'laje',
                nivelBase: nivelBase,

                dimensoes: {
                    comprimento: comprimento,
                    largura: largura,
                    altura: 0,
                    espessura: espessuraPadrao
                },

                propriedades: {
                    material: 'concreto'
                }
            });

            // Mantém compatibilidade com as ferramentas atuais
            objetoEditando.userData.espessura = espessuraPadrao;
            objetoEditando.userData.comprimento = comprimento;
            objetoEditando.userData.largura = largura;

            objetoEditando = null;

            const callback = aoConcluirEdicao;
            aoConcluirEdicao = null;

            limparCriacao();
            ativa = false;

            if (callback) callback();

            return true;
        }

        // Criação de uma nova laje
        const laje = new THREE.Mesh(
            geometria,
            materialFinal.clone()
        );

        laje.position.copy(posicao);

        laje.castShadow = true;
        laje.receiveShadow = true;

        definirDadosObjeto(laje, {
            tipo: 'laje',
            nivelBase: nivelBase,

            dimensoes: {
                comprimento: comprimento,
                largura: largura,
                altura: 0,
                espessura: espessuraPadrao
            },

            propriedades: {
                material: 'concreto'
            }
        });

        // Mantém compatibilidade com as ferramentas atuais
        laje.userData.espessura = espessuraPadrao;
        laje.userData.comprimento = comprimento;
        laje.userData.largura = largura;

        scene.add(laje);

        return true;
    }

    function limparCriacao() {
        pontoInicial = null;
        nivelBase = 0;

        removerPreview();

        indicador.visible = false;
    }

    function aoMoverMouse(event) {
        if (!ativa) return;

        // Antes do primeiro clique: identificar superfície
        if (!pontoInicial && !objetoEditando) {
            const superficie = sistemaSuperficies.detectar(event);

            if (!superficie) {
                indicador.visible = false;
                return;
            }

            indicador.position.set(
                ajustarGrade(superficie.ponto.x),
                superficie.nivelBase + 0.83,
                ajustarGrade(superficie.ponto.z)
            );

            indicador.visible = true;
            return;
        }

        const posicao = obterPosicao(event);

        if (!posicao) return;

        indicador.position.set(
            posicao.x,
            nivelBase + 0.83,
            posicao.z
        );

        indicador.visible = true;

        if (pontoInicial) {
            atualizarPreview(pontoInicial, posicao);
        }
    }

    function aoClicar(event) {
        if (!ativa || event.button !== 0) return;

        // Primeiro clique
        if (!pontoInicial) {
            if (objetoEditando) {
                const posicao = obterPosicao(event);

                if (!posicao) return;

                pontoInicial = posicao;
            } else {
                const superficie = sistemaSuperficies.detectar(event);

                if (!superficie) return;

                nivelBase = superficie.nivelBase;

                pontoInicial = new THREE.Vector3(
                    ajustarGrade(superficie.ponto.x),
                    nivelBase,
                    ajustarGrade(superficie.ponto.z)
                );
            }

            return;
        }

        // Segundo clique
        const posicao = obterPosicao(event);

        if (!posicao) return;

        finalizarLaje(pontoInicial, posicao);
    }

    let inicioArraste = null;

    renderer.domElement.addEventListener('pointermove', aoMoverMouse);

    renderer.domElement.addEventListener('pointerdown', (event) => {
        if (!ativa || event.button !== 0) return;

        inicioArraste = {
            x: event.clientX,
            y: event.clientY
        };
    });

    renderer.domElement.addEventListener('pointerup', (event) => {
        if (!ativa || event.button !== 0 || !inicioArraste) return;

        const distancia = Math.hypot(
            event.clientX - inicioArraste.x,
            event.clientY - inicioArraste.y
        );

        if (distancia < 5) {
            aoClicar(event);
        }

        inicioArraste = null;
    });

    function ativar(valor) {
        ativa = valor;

        if (!valor) {
            limparCriacao();

            if (objetoEditando) {
                objetoEditando.visible = true;
                objetoEditando = null;
                aoConcluirEdicao = null;
            }
        }
    }

    function iniciarEdicao(laje, callback) {
        limparCriacao();

        objetoEditando = laje;
        aoConcluirEdicao = callback || null;

        nivelBase = laje.userData.nivelBase;
        indicador.position.set(
            laje.position.x,
            nivelBase + 0.83,
            laje.position.z
        );

        indicador.visible = true;
        laje.visible = false;

        ativa = true;
    }

    return {
        ativar,
        iniciarEdicao
    };
}