import * as THREE from 'three';
import { definirDadosObjeto } from '../systems/object-data.js';

export function criarFerramentaParede(scene, camera, renderer, controls, sistemaSuperficies) {
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const plano = new THREE.Plane(
        new THREE.Vector3(0, 1, 0),
        0
    );

    const ponto = new THREE.Vector3();

    const alturaPadrao = 3;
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
    let pontoFinal = null;
    let preview = null;

    let etapaCriacao = 0;
    let alturaReferenciaMouse = 0;
    let alturaAtual = alturaPadrao;
    let nivelBase = 0;

    let paredeEmEdicao = null;
    let aoConcluirEdicao = null;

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

    function atualizarPreview(inicio, fim, altura = alturaPadrao) {
        const dx = fim.x - inicio.x;
        const dz = fim.z - inicio.z;

        const comprimento = Math.sqrt(dx * dx + dz * dz);

        if (comprimento === 0) return;

        removerPreview();

        const espessura = paredeEmEdicao ?
            paredeEmEdicao.userData.espessura :
            espessuraPadrao;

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

        const geometria = new THREE.BoxGeometry(
            comprimento,
            altura,
            espessura
        );

        // Se estiver editando, atualiza a parede existente
        if (paredeEmEdicao) {
            paredeEmEdicao.geometry.dispose();
            paredeEmEdicao.geometry = geometria;

            paredeEmEdicao.position.set(
                (inicio.x + fim.x) / 2,
                nivelBase + altura / 2,
                (inicio.z + fim.z) / 2
            );

            paredeEmEdicao.rotation.y = -Math.atan2(dz, dx);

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
                    material: 'concreto'
                }
            });

            // Mantém compatibilidade com as ferramentas atuais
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
            materialFinal.clone()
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
                material: 'concreto'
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
        nivelBase = 0;
        plano.constant = 0;
        indicador.visible = false;
        ativa = false;

        if (aoConcluirEdicao) {
            const callback = aoConcluirEdicao;
            aoConcluirEdicao = null;
            callback();
        }
    }

    // Movimento do mouse
    function aoMoverMouse(event) {
        if (!ativa) return;

        // Edição mantém o funcionamento anterior
        if (paredeEmEdicao) {
            const posicao = obterPosicao(event);

            if (!posicao) return;

            indicador.position.set(posicao.x, nivelBase + 0.83, posicao.z);
            indicador.visible = true;

            if (pontoInicial) {
                atualizarPreview(
                    pontoInicial,
                    posicao,
                    paredeEmEdicao.userData.altura
                );
            }

            return;
        }

        // Primeira etapa: identificar a superfície
        if (etapaCriacao === 0) {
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
            const posicao = obterPosicao(event);

            if (!posicao) return;

            indicador.position.set(posicao.x, nivelBase + 0.83, posicao.z);
            indicador.visible = true;

            atualizarPreview(pontoInicial, posicao, alturaPadrao);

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
        }
    }

    // Clique do mouse
    function aoClicar(event) {
        if (!ativa || event.button !== 0) return;

        const posicao = obterPosicao(event);

        // Edição mantém o funcionamento anterior
        if (paredeEmEdicao) {
            if (!posicao) return;

            const finalizada = finalizarParede(
                pontoInicial,
                posicao,
                paredeEmEdicao.userData.altura
            );

            if (finalizada) {
                limparEdicao();
            }

            return;
        }

        // Primeiro clique: identificar superfície e definir ponto inicial
        if (etapaCriacao === 0) {
            const superficie = sistemaSuperficies.detectar(event);

            if (!superficie) return;

            nivelBase = superficie.nivelBase;
            plano.constant = -nivelBase;

            pontoInicial = new THREE.Vector3(
                ajustarGrade(superficie.ponto.x),
                nivelBase,
                ajustarGrade(superficie.ponto.z)
            );

            etapaCriacao = 1;
            return;
        }

        // Segundo clique: ponto final
        if (etapaCriacao === 1) {
            if (!posicao) return;

            const dx = posicao.x - pontoInicial.x;
            const dz = posicao.z - pontoInicial.z;

            if (Math.sqrt(dx * dx + dz * dz) === 0) return;

            pontoFinal = posicao;
            alturaReferenciaMouse = event.clientY;
            alturaAtual = alturaPadrao;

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
        }
    }

    // Ativar ou desativar criação de paredes
    function ativar(valor) {
        ativa = valor;

        if (!valor) {
            pontoInicial = null;
            pontoFinal = null;
            etapaCriacao = 0;
            nivelBase = 0;
            plano.constant = 0;

            removerPreview();
            indicador.visible = false;
        }
    }

    // Iniciar edição de uma parede existente
    function iniciarEdicao(parede, callback) {
        if (!parede || parede.userData.tipo !== 'parede') return;

        removerPreview();

        nivelBase = parede.userData.nivelBase || 0;
        plano.constant = -nivelBase;

        const comprimento = parede.userData.comprimento;
        const direcao = -parede.rotation.y;

        const vetorDirecao = new THREE.Vector3(
            Math.cos(direcao),
            0,
            Math.sin(direcao)
        );

        pontoInicial = parede.position.clone().add(
            vetorDirecao.multiplyScalar(-comprimento / 2)
        );

        pontoInicial.y = nivelBase;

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
        iniciarEdicao
    };
}