import * as THREE from 'three';

export function criarSistemaSnap(scene, camera, renderer) {
    const raioEncaixe = 18;

    const marcador = new THREE.Group();

    // Material verde do indicador
    const material = new THREE.MeshBasicMaterial({
        color: 0x0032bb,
        depthTest: false,
        transparent: true,
        opacity: 0.95,
        side: THREE.DoubleSide
    });

    // Ponto central
    const geometriaPonto = new THREE.SphereGeometry(
        0.055,
        20,
        20
    );

    const pontoCentral = new THREE.Mesh(
        geometriaPonto,
        material
    );

    // Textura do círculo externo
    const canvas = document.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;

    const contexto = canvas.getContext('2d');

    contexto.beginPath();
    contexto.arc(64, 64, 48, 0, Math.PI * 2);
    contexto.strokeStyle = '#13379b';
    contexto.lineWidth = 5;
    contexto.stroke();

    const texturaCirculo = new THREE.CanvasTexture(canvas);

    // Círculo que acompanha automaticamente a câmera
    const materialCirculo = new THREE.SpriteMaterial({
        map: texturaCirculo,
        transparent: true,
        depthTest: false,
        depthWrite: false
    });

    const circuloExterno = new THREE.Sprite(materialCirculo);

    circuloExterno.scale.set(0.82, 0.82, 1);

    pontoCentral.renderOrder = 1001;
    circuloExterno.renderOrder = 1000;

    marcador.add(pontoCentral);
    marcador.add(circuloExterno);

    marcador.visible = false;
    marcador.renderOrder = 1000;

    scene.add(marcador);

    let ultimoEncaixe = null;

    function obterCantos(objeto) {
        objeto.updateMatrixWorld(true);

        const caixa = new THREE.Box3()
            .setFromObject(objeto);

        if (caixa.isEmpty()) return [];

        const min = caixa.min;
        const max = caixa.max;

        return [
            new THREE.Vector3(min.x, min.y, min.z),
            new THREE.Vector3(min.x, min.y, max.z),
            new THREE.Vector3(min.x, max.y, min.z),
            new THREE.Vector3(min.x, max.y, max.z),
            new THREE.Vector3(max.x, min.y, min.z),
            new THREE.Vector3(max.x, min.y, max.z),
            new THREE.Vector3(max.x, max.y, min.z),
            new THREE.Vector3(max.x, max.y, max.z)
        ];
    }

    function obterPontosConectaveis() {
        const pontos = [];

        scene.traverse((objeto) => {
            if (!objeto.isMesh || !objeto.visible) return;
            const tipo = objeto.userData.tipo;

            if (tipo === 'viga') {
                const inicio = objeto.userData.pontoInicial;
                const fim = objeto.userData.pontoFinal;

                if (inicio) {
                    pontos.push({
                        posicao: new THREE.Vector3(...inicio),
                        tipo: 'ponta',
                        objeto
                    });
                }

                if (fim) {
                    pontos.push({
                        posicao: new THREE.Vector3(...fim),
                        tipo: 'ponta',
                        objeto
                    });
                }
            }

            if (tipo === 'parede' || tipo === 'laje') {
                obterCantos(objeto).forEach((canto) => {
                    pontos.push({
                        posicao: canto,
                        tipo: 'canto',
                        objeto
                    });
                });
            }
        });

        return pontos;
    }

    function detectar(event) {
        const rect = renderer.domElement.getBoundingClientRect();

        const mouseX = event.clientX;
        const mouseY = event.clientY;

        scene.updateMatrixWorld(true);
        camera.updateMatrixWorld(true);

        const pontos = obterPontosConectaveis();

        let melhor = null;
        let menorDistancia = raioEncaixe;

        pontos.forEach((item) => {
            const projetado = item.posicao.clone().project(camera);

            if (projetado.z < -1 || projetado.z > 1) return;

            const x = rect.left + (projetado.x + 1) * rect.width / 2;
            const y = rect.top + (1 - projetado.y) * rect.height / 2;

            const distancia = Math.hypot(
                mouseX - x,
                mouseY - y
            );

            const prioridade = item.tipo === 'ponta' ? 0 : 1;
            const prioridadeAtual = melhor && melhor.tipo === 'ponta' ? 0 : 1;

            if (
                distancia < menorDistancia ||
                (
                    Math.abs(distancia - menorDistancia) < 0.001 &&
                    prioridade < prioridadeAtual
                )
            ) {
                menorDistancia = distancia;
                melhor = item;
            }
        });

        if (!melhor) {
            marcador.visible = false;
            ultimoEncaixe = null;
            return null;
        }

        marcador.position.copy(melhor.posicao);
        marcador.visible = true;

        ultimoEncaixe = {
            posicao: melhor.posicao.clone(),
            tipo: melhor.tipo,
            objeto: melhor.objeto
        };

        return ultimoEncaixe;
    }

    function limpar() {
        marcador.visible = false;
        ultimoEncaixe = null;
    }

    return {
        detectar,
        limpar
    };
}