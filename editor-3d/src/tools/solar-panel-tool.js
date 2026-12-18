import * as THREE from 'three';
import { definirDadosObjeto } from '../systems/object-data.js';
import {
    atualizarInformacoesCriacao,
    ocultarInformacoesCriacao
} from '../systems/creation-info.js';

export function criarFerramentaPlacaSolar(
    scene,
    camera,
    renderer,
    aoAtualizarStatus = null
) {
    const COMPRIMENTO = 1.2;
    const LARGURA = 2.3;
    const ESPESSURA = 0.03;
    const ESPESSURA_BORDA = 0.015; // 1,5 cm

    function criarQuadriculado() {
        const grupo = new THREE.Group();

        const material = new THREE.LineBasicMaterial({
            color: 0xcacaca,
            transparent: true,
            opacity: 0.9
        });

        const espacamento = 0.2;
        const margem = 0.005;

        // Linhas no sentido do comprimento
        for (let x = -COMPRIMENTO / 2 + espacamento; x < COMPRIMENTO / 2; x += espacamento) {

            const pontos = [
                new THREE.Vector3(x, ESPESSURA / 2 + margem, -LARGURA / 2),
                new THREE.Vector3(x, ESPESSURA / 2 + margem, LARGURA / 2)
            ];

            const geometria = new THREE.BufferGeometry().setFromPoints(pontos);
            grupo.add(new THREE.Line(geometria, material));
        }

        // Linhas no sentido da largura
        for (let z = -LARGURA / 2 + espacamento; z < LARGURA / 2; z += espacamento) {

            const pontos = [
                new THREE.Vector3(-COMPRIMENTO / 2, ESPESSURA / 2 + margem, z),
                new THREE.Vector3(COMPRIMENTO / 2, ESPESSURA / 2 + margem, z)
            ];

            const geometria = new THREE.BufferGeometry().setFromPoints(pontos);
            grupo.add(new THREE.Line(geometria, material));
        }

        return grupo;
    }

    const materialPreview = new THREE.MeshStandardMaterial({
        color: 0x2196f3,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
        side: THREE.DoubleSide
    });

    const materialFinal = new THREE.MeshStandardMaterial({
        color: 0x263b52,
        metalness: 0.35,
        roughness: 0.45,
        side: THREE.DoubleSide
    });

    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    let ativa = false;
    let preview = null;
    let estruturaSelecionada = null;
    let inicioArraste = null;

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

    function obterEstruturas() {
        const estruturas = [];

        scene.traverse(objeto => {
            if (
                objeto.isGroup &&
                objeto.userData.tipo === 'estruturaSolar' &&
                !objeto.userData.temPlacaSolar
            ) {
                estruturas.push(objeto);
            }
        });

        return estruturas;
    }

    function detectarEstrutura(event) {
        atualizarMouse(event);

        const estruturas = obterEstruturas();

        if (estruturas.length === 0) return null;

        const intersecoes = raycaster.intersectObjects(
            estruturas,
            true
        );

        if (intersecoes.length === 0) return null;

        let objeto = intersecoes[0].object;

        while (objeto && objeto.userData.tipo !== 'estruturaSolar') {
            objeto = objeto.parent;
        }

        return objeto || null;
    }

    function calcularPosicao(estrutura) {
        const pontoInicial = new THREE.Vector3(
            ...estrutura.userData.pontoInicial
        );

        const direcao = new THREE.Vector3(
            ...estrutura.userData.direcao
        ).normalize();

        const normal = new THREE.Vector3(
            ...estrutura.userData.normal
        ).normalize();

        const eixoLateral = new THREE.Vector3()
            .crossVectors(direcao, normal)
            .normalize();

        const alturaSuporte = estrutura.userData.alturaSuporte || 0.02;
        const alturaHaste = estrutura.userData.alturaHaste || 0.05;

        // Centro longitudinal do par de hastes.
        const centro = pontoInicial.clone()
            .add(direcao.clone().multiplyScalar(COMPRIMENTO / 2));

        // Eleva a placa até a superfície superior das hastes.
        centro.add(
            normal.clone().multiplyScalar(
                alturaSuporte +
                alturaHaste +
                ESPESSURA / 2
            )
        );

        return {
            centro,
            direcao,
            normal,
            eixoLateral
        };
    }

    function criarPlaca(estrutura, material) {
        const dados = calcularPosicao(estrutura);

        const grupo = new THREE.Group();

        const geometria = new THREE.BoxGeometry(
            COMPRIMENTO,
            ESPESSURA,
            LARGURA
        );

        const placa = new THREE.Mesh(
            geometria,
            material
        );

        placa.castShadow = true;
        placa.receiveShadow = true;

        const matriz = new THREE.Matrix4().makeBasis(
            dados.direcao,
            dados.normal,
            dados.eixoLateral
        );

        grupo.position.copy(dados.centro);
        grupo.quaternion.setFromRotationMatrix(matriz);

        grupo.add(placa);

        // Quadriculado branco
        const quadriculado = criarQuadriculado();
        grupo.add(quadriculado);

        // Moldura física da placa
        const materialBorda = new THREE.MeshStandardMaterial({
            color: 0x9e9e9e,
            metalness: 0.65,
            roughness: 0.4
        });

        const alturaBorda = ESPESSURA;

        const pecasBorda = [
            // Lateral esquerda
            {
                largura: ESPESSURA_BORDA,
                comprimento: LARGURA,
                x: -COMPRIMENTO / 2 + ESPESSURA_BORDA / 2,
                z: 0
            },

            // Lateral direita
            {
                largura: ESPESSURA_BORDA,
                comprimento: LARGURA,
                x: COMPRIMENTO / 2 - ESPESSURA_BORDA / 2,
                z: 0
            },

            // Lateral superior
            {
                largura: COMPRIMENTO - ESPESSURA_BORDA * 2,
                comprimento: ESPESSURA_BORDA,
                x: 0,
                z: -LARGURA / 2 + ESPESSURA_BORDA / 2
            },

            // Lateral inferior
            {
                largura: COMPRIMENTO - ESPESSURA_BORDA * 2,
                comprimento: ESPESSURA_BORDA,
                x: 0,
                z: LARGURA / 2 - ESPESSURA_BORDA / 2
            }
        ];

        pecasBorda.forEach((peca) => {
            const geometria = new THREE.BoxGeometry(
                peca.largura,
                alturaBorda,
                peca.comprimento
            );

            const mesh = new THREE.Mesh(geometria, materialBorda);

            mesh.position.set(
                peca.x,
                ESPESSURA / 2 + alturaBorda / 2,
                peca.z
            );

            grupo.add(mesh);
        });

        return grupo;
    }

    function removerPreview() {
        if (!preview) return;

        scene.remove(preview);

        preview.traverse(objeto => {
            if (objeto.geometry) {
                objeto.geometry.dispose();
            }
        });

        preview = null;
    }

    function atualizarPreview(estrutura) {
        removerPreview();

        estruturaSelecionada = estrutura;

        if (!estrutura) {
            return;
        }

        preview = criarPlaca(
            estrutura,
            materialPreview
        );

        scene.add(preview);

        atualizarInformacoesCriacao(
            'Criando placa solar', {
                comprimento: COMPRIMENTO,
                largura: LARGURA,
                espessura: ESPESSURA
            }
        );
    }

    function aoMoverMouse(event) {
        if (!ativa) return;

        const estrutura = detectarEstrutura(event);

        if (!estrutura) {
            removerPreview();
            estruturaSelecionada = null;
            ocultarInformacoesCriacao();
            return;
        }

        if (estrutura !== estruturaSelecionada) {
            atualizarPreview(estrutura);
        }
    }

    function finalizarPlaca() {
        if (!estruturaSelecionada) return;

        const estrutura = estruturaSelecionada;

        const grupo = criarPlaca(
            estrutura,
            materialFinal.clone()
        );

        scene.add(grupo);

        definirDadosObjeto(grupo, {
            tipo: 'placaSolar',
            nivelBase: grupo.position.y,
            dimensoes: {
                comprimento: COMPRIMENTO,
                largura: LARGURA,
                espessura: ESPESSURA
            },
            propriedades: {
                material: 'fotovoltaico'
            }
        });

        grupo.userData.estruturaOrigem = estrutura.uuid;
        estrutura.userData.temPlacaSolar = true;

        removerPreview();
        estruturaSelecionada = null;
        ocultarInformacoesCriacao();

        informarStatus(
            'Placa solar instalada. Passe o mouse sobre outra estrutura para instalar a próxima.'
        );
    }

    function aoClicar(event) {
        if (!ativa || event.button !== 0) return;

        // Atualiza a estrutura sob o cursor no momento do clique.
        const estrutura = detectarEstrutura(event);

        if (!estrutura) {
            informarStatus(
                'Posicione o mouse sobre um par de hastes disponível.'
            );
            return;
        }

        atualizarPreview(estrutura);
        finalizarPlaca();
    }

    function limparCriacao() {
        removerPreview();
        estruturaSelecionada = null;
        ocultarInformacoesCriacao();
    }

    function ativar(valor) {
        ativa = valor;

        limparCriacao();

        if (valor) {
            informarStatus(
                'Placa solar: passe o mouse sobre uma estrutura para visualizar o encaixe.'
            );
        }
    }

    function cancelar() {
        if (!ativa) return false;

        limparCriacao();
        ativa = false;

        informarStatus('Criação de placas solares finalizada.');

        return true;
    }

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