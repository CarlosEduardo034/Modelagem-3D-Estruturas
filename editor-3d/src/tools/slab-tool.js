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
    const espessuraMinima = 0.05;
    const intervaloEspessura = 0.05;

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
    let pontoFinal = null;
    let preview = null;
    let nivelBase = 0;

    // Etapas da criação
    let etapaCriacao = 0;
    let espessuraReferenciaMouse = 0;
    let espessuraAtual = espessuraPadrao;

    // Objeto que está sendo editado
    let objetoEditando = null;
    let aoConcluirEdicao = null;

    // Etapas da edição
    let etapaEdicao = 0;
    let espessuraReferenciaMouseEdicao = 0;
    let espessuraBaseEdicao = espessuraPadrao;
    let espessuraEdicaoAtual = espessuraPadrao;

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

    function ajustarEspessura(valor) {
        return Math.max(
            espessuraMinima,
            Math.round(valor / intervaloEspessura) * intervaloEspessura
        );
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

    function calcularEspessura(event) {
        const diferenca = espessuraReferenciaMouse - event.clientY;

        const espessura = espessuraPadrao + diferenca * 0.005;

        return ajustarEspessura(espessura);
    }

    function calcularEspessuraEdicao(event) {
        const diferenca = espessuraReferenciaMouseEdicao - event.clientY;

        const espessura = espessuraBaseEdicao + diferenca * 0.005;

        return ajustarEspessura(espessura);
    }

    function atualizarPainelLaje(inicio, fim, espessura) {
        const comprimento = Math.abs(fim.x - inicio.x);
        const largura = Math.abs(fim.z - inicio.z);

        atualizarInformacoesCriacao(
            objetoEditando ? 'Editando laje' : 'Criando laje', {
                comprimento,
                largura,
                espessura,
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

    function atualizarPreview(inicio, fim, espessura) {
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
            espessura,
            largura
        );

        preview = new THREE.Mesh(
            geometria,
            materialPreview
        );

        preview.position.set(
            (inicio.x + fim.x) / 2,
            nivelBase + espessura / 2,
            (inicio.z + fim.z) / 2
        );

        scene.add(preview);

        return true;
    }

    function finalizarLaje(inicio, fim, espessura) {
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
            espessura,
            largura
        );

        const posicao = new THREE.Vector3(
            (inicio.x + fim.x) / 2,
            nivelBase + espessura / 2,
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
                    comprimento,
                    largura,
                    altura: 0,
                    espessura
                },

                propriedades: {
                    ...propriedadesAnteriores
                }
            });

            objetoEditando.userData.espessura = espessura;
            objetoEditando.userData.comprimento = comprimento;
            objetoEditando.userData.largura = largura;
            objetoEditando.userData.nivelBase = nivelBase;

            if (Array.isArray(materialAnterior)) {
                materialAnterior.forEach(descartarMaterialParede);
            } else {
                descartarMaterialParede(materialAnterior);
            }

            return true;
        }

        // Criação de uma nova laje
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
                comprimento,
                largura,
                altura: 0,
                espessura
            },

            propriedades: {
                material: 'concreto',
                corPeca: '#e0e0e0',
                corJunta: '#777777'
            }
        });

        laje.userData.espessura = espessura;
        laje.userData.comprimento = comprimento;
        laje.userData.largura = largura;
        laje.userData.nivelBase = nivelBase;

        scene.add(laje);

        return true;
    }

    function limparCriacao() {
        pontoInicial = null;
        pontoFinal = null;
        nivelBase = 0;

        etapaCriacao = 0;
        etapaEdicao = 0;

        espessuraAtual = espessuraPadrao;
        espessuraEdicaoAtual = espessuraPadrao;
        espessuraBaseEdicao = espessuraPadrao;

        removerPreview();
        linhasDimensao.limpar();
        sistemaSnap.limpar();

        indicador.visible = false;

        ocultarInformacoesCriacao();
    }

    function concluirEdicao() {
        objetoEditando = null;

        const callback = aoConcluirEdicao;
        aoConcluirEdicao = null;

        limparCriacao();
        ativa = false;

        if (callback) callback();
    }

    function aoMoverMouse(event) {
        if (!ativa) return;

        // Antes do primeiro clique da criação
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

        // Criação: definir comprimento e largura
        // Edição: definir novo comprimento e largura
        if (
            (etapaCriacao === 1 && !objetoEditando) ||
            (etapaEdicao === 0 && objetoEditando)
        ) {
            const posicao = obterPosicaoComSnap(event);

            if (!posicao) return;

            indicador.position.set(
                posicao.x,
                nivelBase + 0.83,
                posicao.z
            );

            indicador.visible = true;

            const previewValido = atualizarPreview(
                pontoInicial,
                posicao,
                objetoEditando ? espessuraEdicaoAtual : espessuraAtual
            );

            if (previewValido) {
                linhasDimensao.atualizarLaje(
                    pontoInicial,
                    posicao,
                    objetoEditando ? espessuraEdicaoAtual : espessuraAtual
                );
                atualizarPainelLaje(
                    pontoInicial,
                    posicao,
                    objetoEditando ? espessuraEdicaoAtual : espessuraAtual
                );
            } else {
                linhasDimensao.limpar();
                ocultarInformacoesCriacao();
            }

            return;
        }

        // Criação: ajustar espessura
        if (etapaCriacao === 2 && !objetoEditando) {
            espessuraAtual = calcularEspessura(event);

            atualizarPreview(
                pontoInicial,
                pontoFinal,
                espessuraAtual
            );

            linhasDimensao.atualizarLaje(
                pontoInicial,
                pontoFinal,
                objetoEditando ? espessuraEdicaoAtual : espessuraAtual
            );
            atualizarPainelLaje(
                pontoInicial,
                pontoFinal,
                espessuraAtual
            );

            return;
        }

        // Edição: ajustar espessura
        if (etapaEdicao === 1 && objetoEditando) {
            espessuraEdicaoAtual = calcularEspessuraEdicao(event);

            atualizarPreview(
                pontoInicial,
                pontoFinal,
                espessuraEdicaoAtual
            );

            linhasDimensao.atualizarLaje(
                pontoInicial,
                pontoFinal,
                objetoEditando ? espessuraEdicaoAtual : espessuraAtual
            );

            atualizarPainelLaje(
                pontoInicial,
                pontoFinal,
                espessuraEdicaoAtual
            );
        }
    }

    function aoClicar(event) {
        if (!ativa || event.button !== 0) return;

        // Edição da laje
        if (objetoEditando) {

            // Primeiro clique: confirmar comprimento e largura
            if (etapaEdicao === 0) {
                const posicao = obterPosicaoComSnap(event);

                if (!posicao) return;

                if (!lajeDentroDaArea(pontoInicial, posicao)) {
                    return;
                }

                if (
                    Math.abs(posicao.x - pontoInicial.x) === 0 ||
                    Math.abs(posicao.z - pontoInicial.z) === 0
                ) {
                    return;
                }

                pontoFinal = posicao.clone();

                espessuraBaseEdicao = objetoEditando.userData.espessura;
                espessuraEdicaoAtual = espessuraBaseEdicao;

                espessuraReferenciaMouseEdicao = event.clientY;

                etapaEdicao = 1;

                atualizarPreview(
                    pontoInicial,
                    pontoFinal,
                    espessuraEdicaoAtual
                );

                linhasDimensao.atualizarLaje(
                    pontoInicial,
                    pontoFinal,
                    objetoEditando ? espessuraEdicaoAtual : espessuraAtual
                );

                atualizarPainelLaje(
                    pontoInicial,
                    pontoFinal,
                    espessuraEdicaoAtual
                );

                return;
            }

            // Segundo clique: confirmar espessura
            if (etapaEdicao === 1) {
                espessuraEdicaoAtual = calcularEspessuraEdicao(event);

                const finalizada = finalizarLaje(
                    pontoInicial,
                    pontoFinal,
                    espessuraEdicaoAtual
                );

                if (finalizada) {
                    concluirEdicao();
                }

                return;
            }
        }

        // Primeiro clique da criação: identificar superfície ou encaixe
        if (etapaCriacao === 0) {
            const encaixe = sistemaSnap.detectar(event);

            if (encaixe) {
                nivelBase = encaixe.posicao.y;

                pontoInicial = encaixe.posicao.clone();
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

            if (!estaDentroDaArea(pontoInicial)) {
                ativar(false);

                if (aoDesativar) {
                    aoDesativar();
                }

                return;
            }

            plano.constant = -nivelBase;

            etapaCriacao = 1;

            return;
        }

        // Segundo clique da criação: confirmar comprimento e largura
        if (etapaCriacao === 1) {
            const posicao = obterPosicaoComSnap(event);

            if (!posicao) return;

            if (!lajeDentroDaArea(pontoInicial, posicao)) {
                return;
            }

            if (
                Math.abs(posicao.x - pontoInicial.x) === 0 ||
                Math.abs(posicao.z - pontoInicial.z) === 0
            ) {
                return;
            }

            pontoFinal = posicao.clone();

            espessuraReferenciaMouse = event.clientY;
            espessuraAtual = espessuraPadrao;

            etapaCriacao = 2;

            atualizarPreview(
                pontoInicial,
                pontoFinal,
                espessuraAtual
            );

            linhasDimensao.atualizarLaje(
                pontoInicial,
                pontoFinal,
                objetoEditando ? espessuraEdicaoAtual : espessuraAtual
            );

            atualizarPainelLaje(
                pontoInicial,
                pontoFinal,
                espessuraAtual
            );

            return;
        }

        // Terceiro clique da criação: confirmar espessura
        if (etapaCriacao === 2) {
            espessuraAtual = calcularEspessura(event);

            const finalizada = finalizarLaje(
                pontoInicial,
                pontoFinal,
                espessuraAtual
            );

            if (!finalizada) return;

            limparCriacao();
        }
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

        if (objetoEditando) {
            objetoEditando.visible = true;
            objetoEditando = null;
            aoConcluirEdicao = null;
        }

        limparCriacao();

        ativa = false;

        return true;
    }

    function iniciarEdicao(laje, callback) {
        if (!laje || laje.userData.tipo !== 'laje') return;

        limparCriacao();

        objetoEditando = laje;
        aoConcluirEdicao = callback || null;

        nivelBase =
            laje.userData.nivelBase !== null &&
            laje.userData.nivelBase !== undefined ?
            laje.userData.nivelBase :
            0;
        plano.constant = -nivelBase;

        const comprimento =
            laje.userData.comprimento !== null &&
            laje.userData.comprimento !== undefined ?
            laje.userData.comprimento :
            laje.geometry.parameters.width;

        const largura =
            laje.userData.largura !== null &&
            laje.userData.largura !== undefined ?
            laje.userData.largura :
            laje.geometry.parameters.depth;

        // Recupera o canto inicial da laje existente.
        pontoInicial = new THREE.Vector3(
            laje.position.x - comprimento / 2,
            nivelBase,
            laje.position.z - largura / 2
        );

        espessuraBaseEdicao =
            laje.userData.espessura !== null &&
            laje.userData.espessura !== undefined ?
            laje.userData.espessura :
            laje.geometry.parameters.height !== null &&
            laje.geometry.parameters.height !== undefined ?
            laje.geometry.parameters.height :
            espessuraPadrao;

        espessuraEdicaoAtual = espessuraBaseEdicao;

        etapaEdicao = 0;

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