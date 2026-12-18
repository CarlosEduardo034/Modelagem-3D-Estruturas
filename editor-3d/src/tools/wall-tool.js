import * as THREE from 'three';
import { definirDadosObjeto } from '../systems/object-data.js';
import { criarSistemaLinhasDimensao } from '../systems/dimension-lines.js';
import { criarSistemaSnap } from '../systems/snap-system.js';
import { criarMaterialParede } from '../systems/wall-materials.js';
import { atualizarInformacoesCriacao, ocultarInformacoesCriacao } from '../systems/creation-info.js';
import { estaDentroDaArea, pontosDentroDaArea } from '../systems/creation-boundaries.js';

export function criarFerramentaParede(scene, camera, renderer, controls, sistemaSuperficies, aoDesativar = null) {
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const plano = new THREE.Plane(
        new THREE.Vector3(0, 1, 0),
        0
    );

    const ponto = new THREE.Vector3();

    const alturaPadrao = 3;
    const espessuraPadrao = 0.15;
    const linhasDimensao = criarSistemaLinhasDimensao(scene);
    const sistemaSnap = criarSistemaSnap(
        scene,
        camera,
        renderer
    );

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

    let etapaCriacao = 0;
    let alturaReferenciaMouse = 0;
    let alturaAtual = alturaPadrao;
    let nivelBase = 0;

    let paredeEmEdicao = null;
    let aoConcluirEdicao = null;

    let etapaEdicao = 0;
    let alturaReferenciaMouseEdicao = 0;
    let alturaEdicaoAtual = alturaPadrao;
    let alturaBaseEdicao = alturaPadrao;

    // Indicador de posição do mouse
    const indicador = new THREE.ArrowHelper(
        new THREE.Vector3(0, -1, 0),
        new THREE.Vector3(0, 0, 0),
        0.8,
        0x1976d2,
        0.25,
        0.15
    );

    indicador.position.set(0, 0, 0);
    indicador.visible = false;
    scene.add(indicador);

    function ajustarGrade(valor) {
        return Math.round(valor * 2) / 2;
    }

    function obterPosicao(event) {
        const rect = renderer.domElement.getBoundingClientRect();

        mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(mouse, camera);

        plano.constant = -nivelBase;

        const intersecao = raycaster.ray.intersectPlane(plano, ponto);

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

    function calcularAltura(event) {
        const diferenca = alturaReferenciaMouse - event.clientY;
        const altura = alturaPadrao + diferenca * 0.02;
        return Math.max(0.5, ajustarGrade(altura));
    }

    function calcularAlturaEdicao(event) {
        const diferenca = alturaReferenciaMouseEdicao - event.clientY;
        const altura = alturaBaseEdicao + diferenca * 0.02;
        return Math.max(0.5, ajustarGrade(altura));
    }

    function paredeDentroDaArea(inicio, fim, espessura) {
        const dx = fim.x - inicio.x;
        const dz = fim.z - inicio.z;

        const comprimento = Math.sqrt(dx * dx + dz * dz);

        if (comprimento === 0) return false;

        const direcaoX = dx / comprimento;
        const direcaoZ = dz / comprimento;

        const perpendicularX = -direcaoZ;
        const perpendicularZ = direcaoX;

        const metadeEspessura = espessura / 2;

        const cantos = [
            inicio.clone().add(new THREE.Vector3(
                perpendicularX * metadeEspessura,
                0,
                perpendicularZ * metadeEspessura
            )),
            inicio.clone().add(new THREE.Vector3(-perpendicularX * metadeEspessura,
                0, -perpendicularZ * metadeEspessura
            )),
            fim.clone().add(new THREE.Vector3(
                perpendicularX * metadeEspessura,
                0,
                perpendicularZ * metadeEspessura
            )),
            fim.clone().add(new THREE.Vector3(-perpendicularX * metadeEspessura,
                0, -perpendicularZ * metadeEspessura
            ))
        ];

        return pontosDentroDaArea(cantos);
    }

    function atualizarPainelParede(inicio, fim, altura) {
        const dx = fim.x - inicio.x;
        const dz = fim.z - inicio.z;

        const comprimento = Math.sqrt(dx * dx + dz * dz);

        const angulo = Math.atan2(dz, dx) * (180 / Math.PI);

        const espessura = paredeEmEdicao ?
            paredeEmEdicao.userData.espessura :
            espessuraPadrao;

        atualizarInformacoesCriacao(
            paredeEmEdicao ? 'Editando parede' : 'Criando parede', {
                comprimento,
                altura,
                espessura,
                angulo: Math.abs(angulo)
            }
        );
    }

    function atualizarPreview(inicio, fim, altura = alturaPadrao) {
        const dx = fim.x - inicio.x;
        const dz = fim.z - inicio.z;
        const comprimento = Math.sqrt(dx * dx + dz * dz);

        if (comprimento === 0) {
            removerPreview();
            return;
        }

        const espessura = paredeEmEdicao ?
            paredeEmEdicao.userData.espessura :
            espessuraPadrao;

        if (!paredeDentroDaArea(inicio, fim, espessura)) {
            removerPreview();
            linhasDimensao.limpar();
            return;
        }

        removerPreview();

        const geometria = new THREE.BoxGeometry(
            comprimento,
            altura,
            espessura
        );

        preview = new THREE.Mesh(geometria, materialPreview);
        preview.position.set(
            (inicio.x + fim.x) / 2,
            nivelBase + altura / 2,
            (inicio.z + fim.z) / 2
        );
        preview.rotation.y = -Math.atan2(dz, dx);

        scene.add(preview);
    }

    function finalizarParede(inicio, fim, altura = alturaPadrao) {
        const dx = fim.x - inicio.x;
        const dz = fim.z - inicio.z;

        const comprimento = Math.sqrt(dx * dx + dz * dz);

        if (comprimento === 0) return false;

        const espessura = paredeEmEdicao ?
            paredeEmEdicao.userData.espessura :
            espessuraPadrao;

        if (!paredeDentroDaArea(inicio, fim, espessura)) {
            return false;
        }

        const geometria = new THREE.BoxGeometry(
            comprimento,
            altura,
            espessura
        );

        if (paredeEmEdicao) {
            paredeEmEdicao.geometry.dispose();
            paredeEmEdicao.geometry = geometria;

            paredeEmEdicao.position.set(
                (inicio.x + fim.x) / 2,
                nivelBase + altura / 2,
                (inicio.z + fim.z) / 2
            );

            paredeEmEdicao.rotation.y = -Math.atan2(dz, dx);

            const dadosAnteriores = paredeEmEdicao.userData.propriedades || {};

            definirDadosObjeto(paredeEmEdicao, {
                id: paredeEmEdicao.userData.id,
                tipo: 'parede',
                nivelBase: nivelBase,

                dimensoes: {
                    comprimento: comprimento,
                    largura: 0,
                    altura: altura,
                    espessura: espessura
                },

                propriedades: {
                    ...dadosAnteriores
                }
            });

            paredeEmEdicao.userData.comprimento = comprimento;
            paredeEmEdicao.userData.altura = altura;
            paredeEmEdicao.userData.espessura = espessura;
            paredeEmEdicao.userData.nivelBase = nivelBase;

            paredeEmEdicao.visible = true;
            return true;
        }

        // Criação de uma nova parede
        const parede = new THREE.Mesh(
            geometria,
            criarMaterialParede('pintura', '#e0e0e0')
        );

        parede.position.set(
            (inicio.x + fim.x) / 2,
            nivelBase + altura / 2,
            (inicio.z + fim.z) / 2
        );

        parede.rotation.y = -Math.atan2(dz, dx);

        parede.castShadow = true;
        parede.receiveShadow = true;

        definirDadosObjeto(parede, {
            tipo: 'parede',
            nivelBase: nivelBase,

            dimensoes: {
                comprimento: comprimento,
                largura: 0,
                altura: altura,
                espessura: espessura
            },

            propriedades: {
                material: 'pintura',
                cor: '#e0e0e0'
            }
        });

        // Mantém compatibilidade com as ferramentas atuais
        parede.userData.altura = altura;
        parede.userData.espessura = espessura;
        parede.userData.comprimento = comprimento;
        parede.userData.nivelBase = nivelBase;

        scene.add(parede);
        return true;
    }

    function limparEdicao() {
        paredeEmEdicao = null;
        pontoInicial = null;
        pontoFinal = null;

        removerPreview();
        linhasDimensao.limpar();

        etapaEdicao = 0;
        alturaBaseEdicao = alturaPadrao;
        alturaEdicaoAtual = alturaPadrao;

        nivelBase = 0;
        plano.constant = 0;
        indicador.visible = false;
        ativa = false;

        ocultarInformacoesCriacao();

        if (aoConcluirEdicao) {
            const callback = aoConcluirEdicao;
            aoConcluirEdicao = null;
            callback();
        }
    }

    // Movimento do mouse
    function aoMoverMouse(event) {
        if (!ativa) return;

        // Edição da parede
        if (paredeEmEdicao) {

            // Primeira etapa: ajustar comprimento e direção
            if (etapaEdicao === 0) {
                const posicao = obterPosicaoComSnap(event);

                if (!posicao) return;

                indicador.position.set(
                    posicao.x,
                    nivelBase + 0.83,
                    posicao.z
                );

                indicador.visible = true;

                atualizarPreview(
                    pontoInicial,
                    posicao,
                    alturaEdicaoAtual
                );

                linhasDimensao.atualizarParede(
                    pontoInicial,
                    posicao,
                    alturaEdicaoAtual
                );

                atualizarPainelParede(
                    pontoInicial,
                    posicao,
                    alturaEdicaoAtual
                );

                return;
            }

            // Segunda etapa: ajustar altura
            if (etapaEdicao === 1) {
                alturaEdicaoAtual = calcularAlturaEdicao(event);

                atualizarPreview(
                    pontoInicial,
                    pontoFinal,
                    alturaEdicaoAtual
                );

                linhasDimensao.atualizarParede(
                    pontoInicial,
                    pontoFinal,
                    alturaEdicaoAtual
                );

                atualizarPainelParede(
                    pontoInicial,
                    pontoFinal,
                    alturaEdicaoAtual
                );
                return;
            }
        }

        // Primeira etapa: identificar superfície ou ponto de encaixe
        if (etapaCriacao === 0) {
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

        // Segunda etapa: definir comprimento e direção
        if (etapaCriacao === 1) {
            const posicao = obterPosicaoComSnap(event);

            if (!posicao) return;

            indicador.position.set(posicao.x, nivelBase + 0.83, posicao.z);
            indicador.visible = true;

            atualizarPreview(pontoInicial, posicao, alturaPadrao);
            linhasDimensao.atualizarParede(
                pontoInicial,
                posicao
            );
            atualizarPainelParede(
                pontoInicial,
                posicao,
                alturaPadrao
            );
            return;
        }

        // Terceira etapa: ajustar somente a altura
        if (etapaCriacao === 2) {
            alturaAtual = calcularAltura(event);

            atualizarPreview(
                pontoInicial,
                pontoFinal,
                alturaAtual
            );

            linhasDimensao.atualizarParede(
                pontoInicial,
                pontoFinal,
                alturaAtual
            );
            atualizarPainelParede(
                pontoInicial,
                pontoFinal,
                alturaAtual
            );
        }
    }

    // Clique do mouse
    function aoClicar(event) {
        if (!ativa || event.button !== 0) return;

        const posicao = obterPosicaoComSnap(event);

        // Edição mantém o funcionamento anterior
        // Edição da parede
        if (paredeEmEdicao) {

            // Primeiro clique: confirmar comprimento e direção
            if (etapaEdicao === 0) {
                if (!posicao) return;

                if (!estaDentroDaArea(posicao)) {
                    ativar(false);

                    if (aoDesativar) {
                        aoDesativar();
                    }

                    return;
                }

                const dx = posicao.x - pontoInicial.x;
                const dz = posicao.z - pontoInicial.z;

                if (Math.sqrt(dx * dx + dz * dz) === 0) return;

                if (!paredeDentroDaArea(
                        pontoInicial,
                        posicao,
                        paredeEmEdicao.userData.espessura
                    )) {
                    return;
                }

                pontoFinal = posicao.clone();

                alturaBaseEdicao = paredeEmEdicao.userData.altura;
                alturaEdicaoAtual = alturaBaseEdicao;

                alturaReferenciaMouseEdicao = event.clientY;

                etapaEdicao = 1;

                atualizarPreview(
                    pontoInicial,
                    pontoFinal,
                    alturaEdicaoAtual
                );

                linhasDimensao.atualizarParede(
                    pontoInicial,
                    pontoFinal,
                    alturaEdicaoAtual
                );

                return;
            }

            // Segundo clique: confirmar altura
            if (etapaEdicao === 1) {
                alturaEdicaoAtual = calcularAlturaEdicao(event);

                const finalizada = finalizarParede(
                    pontoInicial,
                    pontoFinal,
                    alturaEdicaoAtual
                );

                if (finalizada) {
                    limparEdicao();
                }

                return;
            }
        }

        // Primeiro clique: identificar superfície ou encaixe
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

            // Verifica se o primeiro ponto está dentro da área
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

        // Segundo clique: ponto final
        if (etapaCriacao === 1) {
            if (!posicao) return;

            const dx = posicao.x - pontoInicial.x;
            const dz = posicao.z - pontoInicial.z;

            if (Math.sqrt(dx * dx + dz * dz) === 0) return;

            if (!paredeDentroDaArea(
                    pontoInicial,
                    posicao,
                    espessuraPadrao
                )) {
                return;
            }

            pontoFinal = posicao;

            alturaReferenciaMouse = event.clientY;
            alturaAtual = alturaPadrao;

            linhasDimensao.atualizarParede(
                pontoInicial,
                pontoFinal,
                alturaAtual
            );

            etapaCriacao = 2;

            atualizarPreview(
                pontoInicial,
                pontoFinal,
                alturaAtual
            );

            return;
        }

        // Terceiro clique: confirmar altura e criar parede
        if (etapaCriacao === 2) {
            alturaAtual = calcularAltura(event);

            const finalizada = finalizarParede(
                pontoInicial,
                pontoFinal,
                alturaAtual
            );

            if (!finalizada) return;

            pontoInicial = null;
            pontoFinal = null;
            etapaCriacao = 0;

            nivelBase = 0;
            plano.constant = 0;

            removerPreview();
            linhasDimensao.limpar();
            ocultarInformacoesCriacao();
        }
    }

    // Ativar ou desativar criação de paredes
    function ativar(valor) {
        ativa = valor;

        if (!valor) {
            if (paredeEmEdicao) {
                paredeEmEdicao.visible = true;
                paredeEmEdicao = null;
                aoConcluirEdicao = null;
            }

            pontoInicial = null;
            pontoFinal = null;

            etapaCriacao = 0;
            etapaEdicao = 0;

            nivelBase = 0;
            plano.constant = 0;

            removerPreview();
            linhasDimensao.limpar();
            sistemaSnap.limpar();

            ocultarInformacoesCriacao();

            indicador.visible = false;
        }
    }

    function cancelar() {
        const haviaOperacao = ativa ||
            paredeEmEdicao !== null ||
            etapaCriacao !== 0;

        if (!haviaOperacao) return false;

        // Se estiver editando, restaura a parede original.
        if (paredeEmEdicao) {
            paredeEmEdicao.visible = true;
            paredeEmEdicao = null;
            aoConcluirEdicao = null;
        }

        // Limpa a criação ou edição atual.
        pontoInicial = null;
        pontoFinal = null;
        etapaCriacao = 0;

        nivelBase = 0;
        plano.constant = 0;

        removerPreview();
        linhasDimensao.limpar();
        sistemaSnap.limpar();
        ocultarInformacoesCriacao();

        indicador.visible = false;
        ativa = false;
        return true;
    }

    // Iniciar edição de uma parede existente
    function iniciarEdicao(parede, callback) {
        if (!parede || parede.userData.tipo !== 'parede') return;

        removerPreview();

        nivelBase = parede.userData.nivelBase || 0;
        plano.constant = -nivelBase;

        // Inicializa as etapas da edição
        etapaEdicao = 0;
        pontoFinal = null;
        alturaBaseEdicao = parede.userData.altura;
        alturaEdicaoAtual = alturaBaseEdicao;

        const metadeComprimento = parede.userData.comprimento / 2;

        pontoInicial = new THREE.Vector3(
            parede.position.x - Math.cos(-parede.rotation.y) * metadeComprimento,
            nivelBase,
            parede.position.z - Math.sin(-parede.rotation.y) * metadeComprimento
        );

        paredeEmEdicao = parede;
        parede.visible = false;
        aoConcluirEdicao = callback || null;

        ativa = true;
        indicador.visible = true;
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

    return {
        ativar,
        iniciarEdicao,
        cancelar
    };
}