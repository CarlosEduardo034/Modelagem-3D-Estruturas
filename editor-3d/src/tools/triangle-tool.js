import * as THREE from 'three';
import { definirDadosObjeto } from '../systems/object-data.js';
import { criarSistemaLinhasDimensao } from '../systems/dimension-lines.js';
import { criarSistemaSnap } from '../systems/snap-system.js';
import { atualizarInformacoesCriacao, ocultarInformacoesCriacao } from '../systems/creation-info.js';
import { pontosDentroDaArea, estaDentroDaArea } from '../systems/creation-boundaries.js';

export function criarFerramentaTriangulo(
    scene,
    camera,
    renderer,
    sistemaSuperficies,
    aoDesativar = null
) {
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const secaoPadrao = 0.15;
    const alturaMinima = 0.5;
    const linhasDimensao = criarSistemaLinhasDimensao(scene);
    const sistemaSnap = criarSistemaSnap(scene, camera, renderer);

    const plano = new THREE.Plane(
        new THREE.Vector3(0, 1, 0),
        0
    );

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
    let etapaCriacao = 0;
    let rotacionado = false;

    let pontoInicial = null;
    let pontoFinal = null;

    let nivelBase = 0;
    let alturaReferenciaMouse = 0;
    let altura = alturaMinima;

    let previews = [];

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

    function ripaDentroDaArea(inicio, fim) {
        const direcao = fim.clone().sub(inicio);

        if (direcao.length() === 0) return false;

        direcao.normalize();

        const rotacao = new THREE.Quaternion()
            .setFromUnitVectors(
                new THREE.Vector3(1, 0, 0),
                direcao
            );

        const eixoY = new THREE.Vector3(0, 1, 0)
            .applyQuaternion(rotacao);

        const eixoZ = new THREE.Vector3(0, 0, 1)
            .applyQuaternion(rotacao);

        const metadeSecao = secaoPadrao / 2;
        const pontos = [];

        [inicio, fim].forEach(extremidade => {
            for (const sinalY of[-1, 1]) {
                for (const sinalZ of[-1, 1]) {
                    const canto = extremidade.clone()
                        .add(eixoY.clone().multiplyScalar(sinalY * metadeSecao))
                        .add(eixoZ.clone().multiplyScalar(sinalZ * metadeSecao));

                    pontos.push(canto);
                }
            }
        });

        return pontosDentroDaArea(pontos);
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
            new THREE.Vector3()
        );

        if (!intersecao) return null;

        return new THREE.Vector3(
            ajustarGrade(intersecao.x),
            nivelBase,
            ajustarGrade(intersecao.z)
        );
    }

    function calcularAltura(event) {
        const diferenca = alturaReferenciaMouse - event.clientY;

        return Math.max(
            alturaMinima,
            ajustarGrade(diferenca * 0.02)
        );
    }

    function criarRipa(inicio, fim, material) {
        const direcao = fim.clone().sub(inicio);
        const comprimento = direcao.length();

        if (comprimento === 0) return null;

        const geometria = new THREE.BoxGeometry(
            comprimento,
            secaoPadrao,
            secaoPadrao
        );

        const ripa = new THREE.Mesh(geometria, material);

        ripa.position.copy(
            inicio.clone().add(fim).multiplyScalar(0.5)
        );

        direcao.normalize();

        ripa.quaternion.setFromUnitVectors(
            new THREE.Vector3(1, 0, 0),
            direcao
        );

        return ripa;
    }

    function obterPontosTriangulo(alturaAtual) {
        const A = pontoInicial.clone();
        const B = pontoFinal.clone();

        const C = B.clone();
        C.y += alturaAtual;

        return { A, B, C };
    }

    function atualizarPainelTriangulo(A, B, C) {
        // Comprimento dos lados
        const ladoAB = A.distanceTo(B);
        const ladoBC = B.distanceTo(C);
        const ladoCA = C.distanceTo(A);

        // Ângulos internos
        const anguloA = B.clone()
            .sub(A)
            .angleTo(C.clone().sub(A)) * (180 / Math.PI);

        const anguloB = A.clone()
            .sub(B)
            .angleTo(C.clone().sub(B)) * (180 / Math.PI);

        const anguloC = A.clone()
            .sub(C)
            .angleTo(B.clone().sub(C)) * (180 / Math.PI);

        atualizarInformacoesCriacao(
            'Criando triângulo', {
                ladoAB,
                ladoBC,
                ladoCA,
                anguloA,
                anguloB,
                anguloC
            }
        );
    }

    function inverterOrientacao() {
        if (!pontoInicial || !pontoFinal) return;

        const diferenca = pontoFinal.clone().sub(pontoInicial);

        pontoFinal.set(
            pontoInicial.x - diferenca.x,
            nivelBase,
            pontoInicial.z - diferenca.z
        );
    }

    function removerPreviews() {
        previews.forEach((objeto) => {
            scene.remove(objeto);
            objeto.geometry.dispose();
        });

        previews = [];
    }

    function atualizarPreview() {
        removerPreviews();

        if (!pontoInicial || !pontoFinal) return false;

        const { A, B, C } = obterPontosTriangulo(altura);

        const pecas = [
            [A, B],
            [B, C],
            [C, A]
        ];

        // Verifica se todas as ripas estão dentro da área.
        const todasValidas = pecas.every(([inicio, fim]) =>
            ripaDentroDaArea(inicio, fim)
        );

        if (!todasValidas) {
            linhasDimensao.limpar();
            ocultarInformacoesCriacao();
            indicador.visible = false;
            return false;
        }

        pecas.forEach(([inicio, fim]) => {
            const ripa = criarRipa(
                inicio,
                fim,
                materialPreview
            );

            if (!ripa) return;

            previews.push(ripa);
            scene.add(ripa);
        });

        linhasDimensao.atualizarTriangulo(A, B, C);
        atualizarPainelTriangulo(A, B, C);

        indicador.position.set(
            C.x,
            C.y + 0.83,
            C.z
        );

        indicador.visible = true;

        return true;
    }

    function finalizarRipa(inicio, fim) {
        const ripa = criarRipa(
            inicio,
            fim,
            materialFinal.clone()
        );

        if (!ripa) return;

        ripa.castShadow = true;
        ripa.receiveShadow = true;

        scene.add(ripa);

        const comprimento = inicio.distanceTo(fim);

        definirDadosObjeto(ripa, {
            tipo: 'viga',
            nivelBase: inicio.y,

            dimensoes: {
                comprimento,
                largura: secaoPadrao,
                altura: secaoPadrao,
                espessura: secaoPadrao
            },

            propriedades: {
                material: 'estrutura'
            }
        });

        ripa.userData.pontoInicial = inicio.toArray();
        ripa.userData.pontoFinal = fim.toArray();
        ripa.userData.comprimento = comprimento;
        ripa.userData.espessura = secaoPadrao;
    }

    function finalizarTriangulo() {
        const { A, B, C } = obterPontosTriangulo(altura);
        const pecas = [
            [A, B],
            [B, C],
            [C, A]
        ];

        const todasValidas = pecas.every(([inicio, fim]) =>
            ripaDentroDaArea(inicio, fim)
        );

        if (!todasValidas) return false;

        finalizarRipa(A, B);
        finalizarRipa(B, C);
        finalizarRipa(C, A);

        limparCriacao();
        return true;
    }

    function limparCriacao() {
        etapaCriacao = 0;

        pontoInicial = null;
        pontoFinal = null;
        rotacionado = false;

        nivelBase = 0;
        altura = alturaMinima;

        removerPreviews();
        linhasDimensao.limpar();
        sistemaSnap.limpar();

        indicador.visible = false;
        ocultarInformacoesCriacao();
    }

    function aoMoverMouse(event) {
        if (!ativa) return;

        // Primeira etapa: escolher o ponto inicial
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

        // Segunda etapa: escolher o comprimento e a direção da base
        if (etapaCriacao === 1) {
            const encaixe = sistemaSnap.detectar(event);

            let posicaoOriginal;
            let conectado = false;

            if (encaixe) {
                posicaoOriginal = encaixe.posicao.clone();
                conectado = true;
            } else {
                posicaoOriginal = obterPosicao(event);
            }

            if (!posicaoOriginal) return;

            const posicao = posicaoOriginal.clone();

            // A inversão continua funcionando quando não há encaixe.
            // Quando há encaixe, preservamos a coordenada exata.
            if (rotacionado && !conectado) {
                posicao.x = pontoInicial.x -
                    (posicaoOriginal.x - pontoInicial.x);

                posicao.z = pontoInicial.z -
                    (posicaoOriginal.z - pontoInicial.z);
            }

            indicador.position.copy(posicao);
            indicador.position.y += 0.83;
            indicador.visible = true;

            const distancia = Math.hypot(
                posicao.x - pontoInicial.x,
                posicao.z - pontoInicial.z
            );

            if (distancia > 0) {
                const base = posicao.clone();
                base.y = nivelBase;

                pontoFinal = base;
                altura = alturaMinima;

                atualizarPreview();
            }

            return;
        }

        // Terceira etapa: escolher a altura
        if (etapaCriacao === 2) {
            sistemaSnap.limpar();

            altura = calcularAltura(event);
            atualizarPreview();
        }
    }

    function aoClicar(event) {
        if (!ativa || event.button !== 0) return;

        // Primeiro clique
        if (etapaCriacao === 0) {
            const encaixe = sistemaSnap.detectar(event);

            if (encaixe) {
                pontoInicial = encaixe.posicao.clone();
                nivelBase = pontoInicial.y;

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
                cancelarPorLimite();
                return;
            }

            etapaCriacao = 1;
            return;
        }

        // Segundo clique
        if (etapaCriacao === 1) {
            const encaixe = sistemaSnap.detectar(event);

            let posicaoOriginal;
            let conectado = false;

            if (encaixe) {
                posicaoOriginal = encaixe.posicao.clone();
                conectado = true;
            } else {
                posicaoOriginal = obterPosicao(event);
            }

            if (!posicaoOriginal) return;

            const posicao = posicaoOriginal.clone();

            if (rotacionado && !conectado) {
                posicao.x = pontoInicial.x -
                    (posicaoOriginal.x - pontoInicial.x);

                posicao.z = pontoInicial.z -
                    (posicaoOriginal.z - pontoInicial.z);
            }

            const distancia = Math.hypot(
                posicao.x - pontoInicial.x,
                posicao.z - pontoInicial.z
            );

            if (distancia === 0) return;

            const baseValida = ripaDentroDaArea(
                pontoInicial,
                posicao
            );

            if (!baseValida) {
                cancelarPorLimite();
                return;
            }

            pontoFinal = posicao.clone();
            pontoFinal.y = nivelBase;

            alturaReferenciaMouse = event.clientY;
            altura = alturaMinima;

            etapaCriacao = 2;
            atualizarPreview();
            return;
        }

        // Terceiro clique
        if (etapaCriacao === 2) {
            altura = calcularAltura(event);
            const finalizado = finalizarTriangulo();

            if (!finalizado) {
                cancelarPorLimite();
            }
        }
    }

    function ativar(valor) {
        ativa = valor;

        if (!valor) {
            limparCriacao();
        }
    }

    function cancelarPorLimite() {
        ativar(false);

        if (aoDesativar) {
            aoDesativar();
        }
    }

    function cancelar() {
        if (!ativa) return false;

        // Descarta os pontos e as prévias do triângulo.
        limparCriacao();

        ativa = false;

        return true;
    }

    window.addEventListener('keydown', (event) => {
        if (!ativa || event.code !== 'Space' || event.repeat) return;

        event.preventDefault();

        rotacionado = !rotacionado;

        // Se já estiver definindo a base
        if (etapaCriacao === 1 && pontoFinal) {
            inverterOrientacao();
            atualizarPreview();
        }

        // Se já estiver definindo a altura
        if (etapaCriacao === 2) {
            inverterOrientacao();
            atualizarPreview();
        }
    });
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
        cancelar
    };
}