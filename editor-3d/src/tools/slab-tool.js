import * as THREE from 'three';
import { definirDadosObjeto } from '../systems/object-data.js';
import { criarSistemaLinhasDimensao } from '../systems/dimension-lines.js';
import { criarSistemaSnap } from '../systems/snap-system.js';
import { criarMaterialLaje, descartarMaterialParede } from '../systems/wall-materials.js';
import { atualizarInformacoesCriacao, ocultarInformacoesCriacao } from '../systems/creation-info.js';
import { estaDentroDaArea, pontosDentroDaArea } from '../systems/creation-boundaries.js';

export function criarFerramentaLaje(scene, camera, renderer, sistemaSuperficies, aoDesativar = null) {
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const espessuraPadrao = 0.15;
    const linhasDimensao = criarSistemaLinhasDimensao(scene);
    const sistemaSnap = criarSistemaSnap(scene, camera, renderer);

    const materialPreview = new THREE.MeshStandardMaterial({
        color: 0x2196f3,
        transparent: true,
        opacity: 0.5,
        depthWrite: false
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

    function obterPosicaoComSnap(event) {
        const encaixe = sistemaSnap.detectar(event);
        if (encaixe) {
            return new THREE.Vector3(
                encaixe.posicao.x,
                nivelBase,
                encaixe.posicao.z
            );
        }
        return obterPosicao(event);
    }

    function removerPreview() {
        if (!preview) return;

        scene.remove(preview);
        preview.geometry.dispose();

        preview = null;
    }

    function atualizarPainelLaje(inicio, fim) {
        const comprimento = Math.abs(fim.x - inicio.x);
        const largura = Math.abs(fim.z - inicio.z);

        atualizarInformacoesCriacao(
            objetoEditando ? 'Editando laje' : 'Criando laje', {
                comprimento,
                largura,
                espessura: espessuraPadrao,
                angulo: 0
            }
        );
    }

    function lajeDentroDaArea(inicio, fim) {
        const minimoX = Math.min(inicio.x, fim.x);
        const maximoX = Math.max(inicio.x, fim.x);

        const minimoZ = Math.min(inicio.z, fim.z);
        const maximoZ = Math.max(inicio.z, fim.z);

        const cantos = [
            new THREE.Vector3(minimoX, nivelBase, minimoZ),
            new THREE.Vector3(minimoX, nivelBase, maximoZ),
            new THREE.Vector3(maximoX, nivelBase, minimoZ),
            new THREE.Vector3(maximoX, nivelBase, maximoZ)
        ];

        return pontosDentroDaArea(cantos);
    }

    function atualizarPreview(inicio, fim) {
        const comprimento = Math.abs(fim.x - inicio.x);
        const largura = Math.abs(fim.z - inicio.z);

        if (
            comprimento === 0 ||
            largura === 0 ||
            !lajeDentroDaArea(inicio, fim)
        ) {
            removerPreview();
            return false;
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

        return true;
    }

    function finalizarLaje(inicio, fim) {
        const comprimento = Math.abs(fim.x - inicio.x);
        const largura = Math.abs(fim.z - inicio.z);

        if (
            comprimento === 0 ||
            largura === 0 ||
            !lajeDentroDaArea(inicio, fim)
        ) {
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
            const propriedadesAnteriores =
                objetoEditando.userData.propriedades || {};

            const tipoMaterial = propriedadesAnteriores.material || 'concreto';
            const corPeca = propriedadesAnteriores.corPeca || '#e0e0e0';
            const corJunta = propriedadesAnteriores.corJunta || '#777777';

            const materialAnterior = objetoEditando.material;

            objetoEditando.geometry.dispose();
            objetoEditando.geometry = geometria;

            objetoEditando.material = criarMaterialLaje(
                tipoMaterial,
                corPeca,
                corJunta,
                comprimento,
                largura
            );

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
                    ...propriedadesAnteriores
                }
            });

            objetoEditando.userData.espessura = espessuraPadrao;
            objetoEditando.userData.comprimento = comprimento;
            objetoEditando.userData.largura = largura;

            if (Array.isArray(materialAnterior)) {
                materialAnterior.forEach(descartarMaterialParede);
            } else {
                descartarMaterialParede(materialAnterior);
            }

            objetoEditando = null;

            const callback = aoConcluirEdicao;
            aoConcluirEdicao = null;

            limparCriacao();
            ativa = false;

            if (callback) callback();

            return true;
        }

        const laje = new THREE.Mesh(
            geometria,
            criarMaterialLaje(
                'concreto',
                '#e0e0e0',
                '#777777',
                comprimento,
                largura
            )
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
                material: 'concreto',
                corPeca: '#e0e0e0',
                corJunta: '#777777'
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
        linhasDimensao.limpar();
        sistemaSnap.limpar();

        indicador.visible = false;

        ocultarInformacoesCriacao();
    }

    function aoMoverMouse(event) {
        if (!ativa) return;

        // Antes do primeiro clique: identificar superfície ou encaixe
        if (!pontoInicial && !objetoEditando) {
            const encaixe = sistemaSnap.detectar(event);

            if (encaixe) {
                indicador.position.copy(encaixe.posicao);
                indicador.position.y += 0.83;
                indicador.visible = true;
                return;
            }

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

        const posicao = obterPosicaoComSnap(event);

        if (!posicao) return;

        indicador.position.set(
            posicao.x,
            nivelBase + 0.83,
            posicao.z
        );

        indicador.visible = true;

        if (pontoInicial) {
            const previewValido = atualizarPreview(
                pontoInicial,
                posicao
            );

            if (previewValido) {
                linhasDimensao.atualizarLaje(
                    pontoInicial,
                    posicao
                );

                atualizarPainelLaje(
                    pontoInicial,
                    posicao
                );
            } else {
                linhasDimensao.limpar();
                ocultarInformacoesCriacao();
            }
        }
    }

    function aoClicar(event) {
        if (!ativa || event.button !== 0) return;

        // Primeiro clique
        if (!pontoInicial) {
            if (objetoEditando) {
                const posicao = obterPosicaoComSnap(event);

                if (!posicao) return;

                if (!estaDentroDaArea(posicao)) {
                    ativar(false);
                    if (aoDesativar) {
                        aoDesativar();
                    }
                    return;
                }

                pontoInicial = posicao;
            } else {
                const encaixe = sistemaSnap.detectar(event);

                if (encaixe) {
                    nivelBase = encaixe.posicao.y;

                    const posicao = encaixe.posicao.clone();

                    if (!estaDentroDaArea(posicao)) {
                        ativar(false);
                        if (aoDesativar) {
                            aoDesativar();
                        }
                        return;
                    }

                    pontoInicial = posicao;
                } else {
                    const superficie = sistemaSuperficies.detectar(event);

                    if (!superficie) return;

                    nivelBase = superficie.nivelBase;

                    const posicao = new THREE.Vector3(
                        ajustarGrade(superficie.ponto.x),
                        nivelBase,
                        ajustarGrade(superficie.ponto.z)
                    );

                    if (!estaDentroDaArea(posicao)) {
                        ativar(false);

                        if (aoDesativar) {
                            aoDesativar();
                        }

                        return;
                    }

                    pontoInicial = posicao;
                }
            }

            return;
        }

        // Segundo clique
        const posicao = obterPosicaoComSnap(event);

        if (!posicao) return;

        if (!lajeDentroDaArea(pontoInicial, posicao)) {
            return;
        }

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


    function cancelar() {
        const haviaOperacao = ativa || objetoEditando !== null;

        if (!haviaOperacao) return false;

        // Restaura a laje original, caso esteja em edição.
        if (objetoEditando) {
            objetoEditando.visible = true;
            objetoEditando = null;
            aoConcluirEdicao = null;
        }

        // Descarta a criação ou edição atual.
        limparCriacao();

        ativa = false;

        return true;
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
        iniciarEdicao,
        cancelar
    };
}