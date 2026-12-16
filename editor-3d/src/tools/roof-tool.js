import * as THREE from 'three';
import { definirDadosObjeto } from '../systems/object-data.js';

export function criarFerramentaTelhado(scene, camera, renderer, aoAtualizarStatus) {
    const materialPreview = new THREE.MeshStandardMaterial({
        color: 0x2196f3,
        transparent: true,
        opacity: 0.45,
        side: THREE.DoubleSide,
        depthWrite: false
    });

    const materialFinal = new THREE.MeshStandardMaterial({
        color: 0xe0e0e0,
        side: THREE.DoubleSide
    });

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

    // Localiza a ponta de viga mais próxima do cursor.
    function obterPontaProxima(event) {
        const rect = renderer.domElement.getBoundingClientRect();

        let melhorPonta = null;
        let menorDistancia = 18;

        scene.updateMatrixWorld(true);
        camera.updateMatrixWorld(true);

        scene.traverse((objeto) => {
            if (!objeto.isMesh || objeto.userData.tipo !== 'viga') {
                return;
            }

            const extremidades = [
                objeto.userData.pontoInicial,
                objeto.userData.pontoFinal
            ];

            extremidades.forEach((dadosPonto) => {
                if (!dadosPonto) return;

                const ponto = new THREE.Vector3(...dadosPonto);
                const projetado = ponto.clone().project(camera);

                if (projetado.z < -1 || projetado.z > 1) return;

                const x = rect.left + (projetado.x + 1) * rect.width / 2;
                const y = rect.top + (1 - projetado.y) * rect.height / 2;

                const distancia = Math.hypot(
                    event.clientX - x,
                    event.clientY - y
                );

                if (distancia < menorDistancia) {
                    menorDistancia = distancia;
                    melhorPonta = ponto;
                }
            });
        });

        return melhorPonta;
    }

    // Cria uma superfície triangular.
    function criarGeometria(listaPontos) {
        const vertices = [];

        listaPontos.forEach((ponto) => {
            vertices.push(ponto.x, ponto.y, ponto.z);
        });

        const geometria = new THREE.BufferGeometry();

        geometria.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(vertices, 3)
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
                material: 'estrutura'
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

        indicador.visible = false;
    }

    function aoMoverMouse(event) {
        if (!ativa) return;

        const ponta = obterPontaProxima(event);

        if (!ponta) {
            indicador.visible = false;
            atualizarPreview();
            return;
        }

        indicador.position.copy(ponta);
        indicador.visible = true;

        atualizarPreview(ponta);
    }

    function aoClicar(event) {
        if (!ativa || event.button !== 0) return;

        const ponta = obterPontaProxima(event);

        if (!ponta) {
            informarStatus('Clique na ponta de uma viga ou triângulo.');
            return;
        }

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

        pontos.push(ponta.clone());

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

    return { ativar };
}