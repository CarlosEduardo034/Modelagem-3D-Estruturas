import * as THREE from 'three';
import { definirDadosObjeto } from '../systems/object-data.js';
import { criarSistemaLinhasDimensao } from '../systems/dimension-lines.js';
import { criarSistemaSnap } from '../systems/snap-system.js';
import { criarMaterialTelhado } from '../systems/wall-materials.js';
import { atualizarInformacoesCriacao, ocultarInformacoesCriacao } from '../systems/creation-info.js';

export function criarFerramentaTelhado(scene, camera, renderer, aoAtualizarStatus) {
    const materialPreview = new THREE.MeshStandardMaterial({
        color: 0x2196f3,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false
    });

    const materialFinal = criarMaterialTelhado('telhas');
    const linhasDimensao = criarSistemaLinhasDimensao(scene);
    const sistemaSnap = criarSistemaSnap(scene, camera, renderer);

    let ativa = false;
    let pontos = [];
    let preview = null;

    const indicador = new THREE.Mesh(
        new THREE.SphereGeometry(0.09, 12, 12),
        new THREE.MeshBasicMaterial({ color: 0x1976d2 })
    );

    indicador.visible = false;
    scene.add(indicador);

    function informarStatus(mensagem) {
        if (aoAtualizarStatus) {
            aoAtualizarStatus(mensagem);
        }
    }

    function atualizarPainelTelhado(A, B, C) {
        const ladoAB = A.distanceTo(B);
        const ladoBC = B.distanceTo(C);
        const ladoCA = C.distanceTo(A);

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
            'Criando telhado', {
                ladoAB,
                ladoBC,
                ladoCA,
                anguloA,
                anguloB,
                anguloC
            }
        );
    }

    // Cria uma superfície triangular.
    function criarGeometria(listaPontos) {
        const vertices = [];
        const uvs = [];

        const [A, B, C] = listaPontos;

        // Comprimento da base AB
        const comprimento = A.distanceTo(B);

        // Vetor da base normalizado
        const eixoU = new THREE.Vector3()
            .subVectors(B, A)
            .normalize();

        // Vetor de A até C
        const vetorAC = new THREE.Vector3()
            .subVectors(C, A);

        // Projeção de AC sobre AB
        const projecao = vetorAC.dot(eixoU);

        // Distância perpendicular entre C e a base AB
        const altura = Math.sqrt(
            Math.max(0, vetorAC.lengthSq() - projecao * projecao)
        );

        listaPontos.forEach(ponto => {
            vertices.push(ponto.x, ponto.y, ponto.z);
        });

        // Coordenadas UV em metros
        uvs.push(
            0, 0,
            comprimento, 0,
            projecao, altura
        );

        const geometria = new THREE.BufferGeometry();

        geometria.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(vertices, 3)
        );

        geometria.setAttribute(
            'uv',
            new THREE.Float32BufferAttribute(uvs, 2)
        );

        geometria.setIndex([0, 1, 2]);

        geometria.computeVertexNormals();
        geometria.computeBoundingSphere();

        return geometria;
    }

    function removerPreview() {
        if (!preview) return;

        scene.remove(preview);
        preview.geometry.dispose();

        preview = null;
    }

    // Atualiza a prévia conforme os vértices são selecionados.
    function atualizarPreview(pontaAtual = null) {
        removerPreview();
        linhasDimensao.limpar();

        const lista = [...pontos];

        if (pontaAtual) {
            const repetido = lista.some(
                ponto => ponto.distanceTo(pontaAtual) < 0.01
            );

            if (!repetido) {
                lista.push(pontaAtual);
            }
        }

        if (lista.length !== 3) return;

        const geometria = criarGeometria(lista);

        preview = new THREE.Mesh(
            geometria,
            materialPreview
        );

        scene.add(preview);

        // Exibe as três dimensões da superfície.
        linhasDimensao.atualizarTriangulo(
            lista[0],
            lista[1],
            lista[2]
        );
        atualizarPainelTelhado(
            lista[0],
            lista[1],
            lista[2]
        );
    }

    function finalizarTelhado() {
        const geometria = criarGeometria(pontos);

        const telhado = new THREE.Mesh(
            geometria,
            materialFinal.clone()
        );

        telhado.castShadow = true;
        telhado.receiveShadow = true;

        scene.add(telhado);

        definirDadosObjeto(telhado, {
            tipo: 'telhado',
            nivelBase: Math.min(...pontos.map(ponto => ponto.y)),
            dimensoes: {},
            propriedades: {
                material: 'telhas'
            }
        });

        telhado.userData.pontos = pontos.map(
            ponto => ponto.toArray()
        );

        limparCriacao();

        informarStatus('Telhado triangular criado. Selecione uma ferramenta.');
    }

    function limparCriacao() {
        pontos = [];
        removerPreview();
        linhasDimensao.limpar();

        indicador.visible = false;
        sistemaSnap.limpar();
        ocultarInformacoesCriacao();
    }

    function aoMoverMouse(event) {
        if (!ativa) return;

        const encaixe = sistemaSnap.detectar(event);

        if (!encaixe) {
            indicador.visible = false;
            atualizarPreview();

            if (pontos.length < 3) {
                ocultarInformacoesCriacao();
            }

            return;
        }

        const ponta = encaixe.posicao.clone();

        indicador.position.copy(ponta);
        indicador.visible = true;

        atualizarPreview(ponta);
    }

    function aoClicar(event) {
        if (!ativa || event.button !== 0) return;

        const encaixe = sistemaSnap.detectar(event);

        if (!encaixe) {
            informarStatus('Clique em uma ponta ou canto de um objeto.');
            return;
        }

        const ponta = encaixe.posicao.clone();

        const repetido = pontos.some(
            ponto => ponto.distanceTo(ponta) < 0.01
        );

        if (repetido) {
            informarStatus('Essa ponta já foi selecionada.');
            return;
        }

        // Impede que os três pontos formem uma linha.
        if (pontos.length === 2) {
            const AB = pontos[1].clone().sub(pontos[0]);
            const AC = ponta.clone().sub(pontos[0]);

            const area = new THREE.Vector3()
                .crossVectors(AB, AC)
                .length();

            if (area < 0.0001) {
                informarStatus(
                    'Os três pontos precisam formar um triângulo.'
                );
                return;
            }
        }

        pontos.push(ponta);

        if (pontos.length < 3) {
            informarStatus(
                `Telhado: selecione o vértice ${pontos.length + 1} de 3.`
            );

            atualizarPreview();
            return;
        }

        finalizarTelhado();
    }

    function ativar(valor) {
        ativa = valor;

        if (!valor) {
            limparCriacao();
        } else {
            informarStatus(
                'Telhado: selecione o primeiro vértice de uma viga.'
            );
        }
    }

    function cancelar() {
        if (!ativa) return false;

        // Descarta os vértices selecionados e a prévia.
        limparCriacao();

        ativa = false;
        inicioArraste = null;

        return true;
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
        cancelar
    };
}