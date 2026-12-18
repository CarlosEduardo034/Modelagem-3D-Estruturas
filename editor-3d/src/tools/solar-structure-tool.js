import * as THREE from 'three';
import { definirDadosObjeto } from '../systems/object-data.js';
import {
    atualizarInformacoesCriacao,
    ocultarInformacoesCriacao
} from '../systems/creation-info.js';

export function criarFerramentaEstruturaSolar(
    scene,
    camera,
    renderer,
    sistemaSuperficies,
    aoAtualizarStatus = null
) {
    const COMPRIMENTO = 1.2;
    const DISTANCIA = 1.8;
    const ESPESSURA = 0.05;
    const ALTURA_SUPORTE = 0.02;

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const materialPreview = new THREE.MeshStandardMaterial({
        color: 0x2196f3,
        transparent: true,
        opacity: 0.55,
        depthWrite: false
    });

    const materialFinal = new THREE.MeshStandardMaterial({
        color: 0x777777,
        metalness: 0.8,
        roughness: 0.3
    });

    let ativa = false;
    let etapa = 0;

    let pontoInicial = null;
    let direcao = null;
    let normal = null;
    let eixoLateral = null;

    let quantidadeSegmentos = 0;
    let preview = null;
    let orientacaoTravada = false;

    function informarStatus(mensagem) {
        if (aoAtualizarStatus) {
            aoAtualizarStatus(mensagem);
        }
    }

    function atualizarMouse(event) {
        const rect = renderer.domElement.getBoundingClientRect();

        mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(mouse, camera);
    }

    function obterPontoNoPlano(event) {
        atualizarMouse(event);

        if (!pontoInicial || !normal) return null;

        const plano = new THREE.Plane()
            .setFromNormalAndCoplanarPoint(
                normal,
                pontoInicial
            );

        const ponto = new THREE.Vector3();

        if (!raycaster.ray.intersectPlane(plano, ponto)) {
            return null;
        }

        return ponto;
    }

    function calcularOrientacao(ponto) {
        const vetor = ponto.clone().sub(pontoInicial);

        // Remove a componente perpendicular à superfície.
        vetor.addScaledVector(
            normal, -vetor.dot(normal)
        );

        if (vetor.length() < 0.05) return null;

        vetor.normalize();

        const lateral = new THREE.Vector3()
            .crossVectors(vetor, normal)
            .normalize();

        return {
            direcao: vetor,
            lateral
        };
    }

    function alternarRotacao() {
        if (!ativa || etapa !== 0) return;
        if (!direcao || !eixoLateral || !normal) return;

        const novaDirecao = eixoLateral.clone();

        const novoEixoLateral = new THREE.Vector3()
            .crossVectors(novaDirecao, normal)
            .normalize();

        direcao = novaDirecao;
        eixoLateral = novoEixoLateral;

        orientacaoTravada = true;

        atualizarPreview();
    }

    function obterInicioSegmento(indice) {
        return pontoInicial.clone().add(
            direcao.clone().multiplyScalar(COMPRIMENTO * indice)
        );
    }

    function criarGrupoSegmento(inicio, material) {
        const grupo = new THREE.Group();

        const geometria = new THREE.BoxGeometry(
            COMPRIMENTO,
            ESPESSURA,
            ESPESSURA
        );

        for (const sinal of[-1, 1]) {
            const haste = new THREE.Mesh(
                geometria,
                material
            );

            const deslocamento = eixoLateral.clone()
                .multiplyScalar(sinal * DISTANCIA / 2);

            const centro = inicio.clone()
                .add(direcao.clone().multiplyScalar(COMPRIMENTO / 2))
                .add(deslocamento)
                .add(normal.clone().multiplyScalar(
                    ALTURA_SUPORTE + ESPESSURA / 2
                ));

            haste.position.copy(centro);

            const eixoY = normal.clone();
            const eixoX = direcao.clone();
            const eixoZ = new THREE.Vector3()
                .crossVectors(eixoX, eixoY)
                .normalize();

            const matriz = new THREE.Matrix4()
                .makeBasis(eixoX, eixoY, eixoZ);

            haste.quaternion.setFromRotationMatrix(matriz);

            haste.castShadow = true;
            haste.receiveShadow = true;

            grupo.add(haste);
        }

        return grupo;
    }

    function removerPreview() {
        if (!preview) return;

        scene.remove(preview);

        preview.traverse(objeto => {
            if (objeto.geometry) objeto.geometry.dispose();
        });

        preview = null;
    }

    function atualizarPreview() {
        removerPreview();

        if (!pontoInicial || !direcao || !eixoLateral || !normal) {
            return;
        }

        const inicio = obterInicioSegmento(quantidadeSegmentos);

        preview = criarGrupoSegmento(
            inicio,
            materialPreview
        );

        scene.add(preview);

        atualizarInformacoesCriacao(
            'Criando estrutura solar', {
                comprimento: COMPRIMENTO,
                largura: DISTANCIA,
                espessura: ESPESSURA,
                altura: quantidadeSegmentos * COMPRIMENTO
            }
        );
    }

    function finalizarSegmento() {
        const inicio = obterInicioSegmento(quantidadeSegmentos);

        const grupo = criarGrupoSegmento(
            inicio,
            materialFinal.clone()
        );

        scene.add(grupo);

        definirDadosObjeto(grupo, {
            tipo: 'estruturaSolar',
            nivelBase: inicio.y,
            dimensoes: {
                comprimento: COMPRIMENTO,
                distancia: DISTANCIA,
                espessura: ESPESSURA
            },
            propriedades: {
                material: 'metal'
            }
        });

        grupo.userData.pontoInicial = inicio.toArray();
        grupo.userData.direcao = direcao.toArray();
        grupo.userData.normal = normal.toArray();

        grupo.userData.alturaSuporte = ALTURA_SUPORTE;
        grupo.userData.alturaHaste = ESPESSURA;
        grupo.userData.comprimentoHaste = COMPRIMENTO;
        grupo.userData.distanciaHastes = DISTANCIA;

        quantidadeSegmentos++;

        removerPreview();
        atualizarPreview();

        informarStatus(
            `Estrutura solar: ${quantidadeSegmentos} segmento(s) instalado(s). Clique para adicionar outro ou pressione Esc para finalizar.`
        );
    }

    function limparCriacao() {
        removerPreview();

        pontoInicial = null;
        direcao = null;
        normal = null;
        eixoLateral = null;

        etapa = 0;
        quantidadeSegmentos = 0;

        orientacaoTravada = false;

        ocultarInformacoesCriacao();
    }


    function aoMoverMouse(event) {
        if (!ativa) return;

        // Antes do primeiro clique, mostra o preview sobre a superfície.
        if (etapa === 0) {
            const superficie = sistemaSuperficies.detectar(
                event, ['viga', 'telhado'],
                false
            );

            if (!superficie) {
                removerPreview();
                return;
            }

            pontoInicial = superficie.ponto.clone();
            normal = superficie.normal.clone().normalize();

            if (orientacaoTravada && direcao && eixoLateral) {
                atualizarPreview();
                return;
            }

            /// Obtém a direção horizontal da câmera.
            const direcaoCamera = new THREE.Vector3();

            camera.getWorldDirection(direcaoCamera);

            // Projeta a direção da câmera no plano horizontal.
            direcaoCamera.y = 0;
            direcaoCamera.normalize();

            // Calcula a direção perpendicular à visão da câmera,
            // para que as hastes apareçam horizontalmente na tela.
            direcao = new THREE.Vector3(-direcaoCamera.z,
                0,
                direcaoCamera.x
            );

            // Projeta a direção sobre a superfície de apoio.
            direcao.addScaledVector(
                normal, -direcao.dot(normal)
            );

            // Normaliza a direção.
            if (direcao.length() < 0.05) {
                removerPreview();
                return;
            }

            direcao.normalize();

            eixoLateral = new THREE.Vector3()
                .crossVectors(direcao, normal)
                .normalize();

            atualizarPreview();
            return;
        }

        // Depois do primeiro clique, permite ajustar a direção.
        if (etapa === 1 && quantidadeSegmentos === 0 && !orientacaoTravada) {
            const ponto = obterPontoNoPlano(event);

            if (!ponto) return;

            const orientacao = calcularOrientacao(ponto);

            if (!orientacao) return;

            direcao = orientacao.direcao;
            eixoLateral = orientacao.lateral;

            atualizarPreview();
        }
    }


    function aoClicar(event) {
        if (!ativa || event.button !== 0) return;

        // Primeiro clique: seleciona a superfície de apoio.
        if (etapa === 0) {
            const superficie = sistemaSuperficies.detectar(
                event, ['viga', 'telhado'],
                false
            );

            if (!superficie) {
                informarStatus(
                    'Selecione uma viga ou telhado para apoiar a estrutura solar.'
                );
                return;
            }

            pontoInicial = superficie.ponto.clone();
            normal = superficie.normal.clone().normalize();

            if (!direcao || !eixoLateral) {
                informarStatus(
                    'Não foi possível definir a orientação da estrutura.'
                );
                return;
            }

            etapa = 1;

            // Libera o ajuste da direção pelo mouse.
            orientacaoTravada = false;

            atualizarPreview();

            informarStatus(
                'Mova o mouse para ajustar a direção das hastes e clique para posicionar o primeiro segmento.'
            );

            return;
        }


        // Próximos cliques: confirmam segmentos conectados.
        if (etapa === 1) {
            if (!direcao || !eixoLateral) {
                informarStatus(
                    'Mova o mouse para definir a direção da estrutura.'
                );
                return;
            }

            finalizarSegmento();
        }
    }

    function ativar(valor) {
        ativa = valor;

        if (!valor) {
            limparCriacao();
        } else {
            limparCriacao();

            ativa = true;

            informarStatus(
                'Estrutura solar: selecione uma superfície de apoio.'
            );
        }
    }

    function cancelar() {
        if (!ativa) return false;

        limparCriacao();
        ativa = false;

        informarStatus('Instalação da estrutura solar finalizada.');

        return true;
    }

    window.addEventListener('keydown', event => {
        if (event.code !== 'Space') return;
        if (!ativa || etapa !== 0) return;
        if (event.repeat) return;

        event.preventDefault();

        alternarRotacao();
    });

    let inicioArraste = null;

    renderer.domElement.addEventListener(
        'pointermove',
        aoMoverMouse
    );

    renderer.domElement.addEventListener('pointerdown', event => {
        if (!ativa || event.button !== 0) return;

        inicioArraste = {
            x: event.clientX,
            y: event.clientY
        };
    });

    renderer.domElement.addEventListener('pointerup', event => {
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
        cancelar
    };
}