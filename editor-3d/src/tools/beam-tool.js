import * as THREE from 'three';
import { definirDadosObjeto } from '../systems/object-data.js';

export function criarFerramentaViga(
    scene,
    camera,
    renderer,
    sistemaSuperficies
) {
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    const secaoPadrao = 0.15;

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
    let modoVertical = false;

    let pontoInicial = null;
    let pontoFinal = null;
    let preview = null;
    let pontaFinalConectada = false;

    let nivelBase = 0;
    let alturaReferenciaMouse = 0;
    let variacaoAltura = 0;

    let vigaEmEdicao = null;
    let aoConcluirEdicao = null;

    // Indicador de posição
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

    // Procura a ponta de uma viga próxima do cursor
    function obterPontaProxima(event) {
        const rect = renderer.domElement.getBoundingClientRect();

        const mouseX = event.clientX;
        const mouseY = event.clientY;

        let melhorPonta = null;
        let menorDistancia = 18;

        scene.updateMatrixWorld(true);
        camera.updateMatrixWorld(true);

        scene.traverse((objeto) => {
            if (!objeto.isMesh ||
                objeto.userData.tipo !== 'viga' ||
                objeto === vigaEmEdicao
            ) {
                return;
            }

            const pontos = [
                objeto.userData.pontoInicial,
                objeto.userData.pontoFinal
            ];

            pontos.forEach((dadosPonto) => {
                if (!dadosPonto) return;

                const ponto = new THREE.Vector3(...dadosPonto);

                const projetado = ponto.clone().project(camera);

                if (projetado.z < -1 || projetado.z > 1) return;

                const x = rect.left + (projetado.x + 1) * rect.width / 2;
                const y = rect.top + (1 - projetado.y) * rect.height / 2;

                const distancia = Math.hypot(
                    mouseX - x,
                    mouseY - y
                );

                if (distancia < menorDistancia) {
                    menorDistancia = distancia;
                    melhorPonta = ponto;
                }
            });
        });

        return melhorPonta;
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

        return ajustarGrade(diferenca * 0.02);
    }

    function removerPreview() {
        if (!preview) return;

        scene.remove(preview);
        preview.geometry.dispose();
        preview = null;
    }

    function criarGeometria(inicio, fim) {
        const direcao = fim.clone().sub(inicio);
        const comprimento = direcao.length();

        if (comprimento === 0) return null;

        const geometria = new THREE.BoxGeometry(
            comprimento,
            secaoPadrao,
            secaoPadrao
        );

        const viga = new THREE.Mesh(
            geometria,
            materialPreview
        );

        viga.position.copy(
            inicio.clone().add(fim).multiplyScalar(0.5)
        );

        direcao.normalize();

        viga.quaternion.setFromUnitVectors(
            new THREE.Vector3(1, 0, 0),
            direcao
        );

        return viga;
    }

    function atualizarPreview(inicio, fim) {
        removerPreview();

        const novaViga = criarGeometria(inicio, fim);

        if (!novaViga) return;

        preview = novaViga;
        scene.add(preview);
    }

    function finalizarViga(inicio, fim) {
        const direcao = fim.clone().sub(inicio);
        const comprimento = direcao.length();

        if (comprimento === 0) return false;

        const geometria = new THREE.BoxGeometry(
            comprimento,
            secaoPadrao,
            secaoPadrao
        );

        const posicao = inicio.clone()
            .add(fim)
            .multiplyScalar(0.5);

        direcao.normalize();

        let viga = vigaEmEdicao;

        if (viga) {
            viga.geometry.dispose();
            viga.geometry = geometria;

            viga.position.copy(posicao);

            viga.quaternion.setFromUnitVectors(
                new THREE.Vector3(1, 0, 0),
                direcao
            );

            viga.visible = true;
        } else {
            viga = new THREE.Mesh(
                geometria,
                materialFinal.clone()
            );

            viga.position.copy(posicao);

            viga.quaternion.setFromUnitVectors(
                new THREE.Vector3(1, 0, 0),
                direcao
            );

            viga.castShadow = true;
            viga.receiveShadow = true;

            scene.add(viga);
        }

        definirDadosObjeto(viga, {
            id: viga.userData.id,
            tipo: 'viga',
            nivelBase: inicio.y,

            dimensoes: {
                comprimento: comprimento,
                largura: secaoPadrao,
                altura: secaoPadrao,
                espessura: secaoPadrao
            },

            propriedades: {
                material: 'estrutura'
            }
        });

        // Guarda os pontos para permitir edição posterior.
        viga.userData.pontoInicial = inicio.toArray();
        viga.userData.pontoFinal = fim.toArray();

        viga.userData.comprimento = comprimento;
        viga.userData.espessura = secaoPadrao;

        return true;
    }

    function limparCriacao() {
        pontoInicial = null;
        pontoFinal = null;
        pontaFinalConectada = false;

        etapaCriacao = 0;
        nivelBase = 0;
        variacaoAltura = 0;

        removerPreview();
        indicador.visible = false;
    }

    function aoMoverMouse(event) {
        if (!ativa) return;

        // Primeira etapa: identificar superfície ou ponta de viga
        if (etapaCriacao === 0 && !vigaEmEdicao) {

            const ponta = obterPontaProxima(event);

            if (ponta) {
                indicador.position.copy(ponta);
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

        // Segunda etapa: definir direção e comprimento
        if (etapaCriacao === 1) {

            // Modo vertical: definir altura do pilar
            if (modoVertical) {
                const diferenca = alturaReferenciaMouse - event.clientY;

                variacaoAltura = Math.max(
                    0.5,
                    ajustarGrade(diferenca * 0.02)
                );

                const fim = pontoInicial.clone();
                fim.y += variacaoAltura;

                indicador.position.set(
                    pontoInicial.x,
                    fim.y + 0.83,
                    pontoInicial.z
                );

                indicador.visible = true;

                atualizarPreview(pontoInicial, fim);
                return;
            }

            // Modo horizontal
            const ponta = obterPontaProxima(event);

            if (ponta) {
                indicador.position.copy(ponta);
                indicador.position.y += 0.83;
                indicador.visible = true;

                atualizarPreview(pontoInicial, ponta);
                return;
            }

            const posicao = obterPosicao(event);

            if (!posicao) return;

            indicador.position.set(
                posicao.x,
                nivelBase + 0.83,
                posicao.z
            );

            indicador.visible = true;

            const fimHorizontal = new THREE.Vector3(
                posicao.x,
                nivelBase,
                posicao.z
            );

            atualizarPreview(pontoInicial, fimHorizontal);
            return;
        }

        // Terceira etapa: definir altura
        if (etapaCriacao === 2) {

            // Se conectou a outra ponta, mantém a posição exata
            if (pontaFinalConectada) {
                indicador.position.copy(pontoFinal);
                indicador.position.y += 0.83;

                atualizarPreview(pontoInicial, pontoFinal);
                return;
            }

            variacaoAltura = calcularAltura(event);

            const fim = modoVertical ?
                pontoInicial.clone().add(
                    new THREE.Vector3(0, Math.max(0.5, variacaoAltura), 0)
                ) :
                pontoFinal.clone();

            if (!modoVertical) {
                fim.y = nivelBase + variacaoAltura;
            }

            indicador.position.set(
                fim.x,
                fim.y + 0.83,
                fim.z
            );

            atualizarPreview(pontoInicial, fim);
        }
    }

    function aoClicar(event) {
        if (!ativa || event.button !== 0) return;

        // Primeiro clique
        if (etapaCriacao === 0 && !vigaEmEdicao) {

            // Verifica se o clique está próximo de uma ponta existente
            const ponta = obterPontaProxima(event);

            if (ponta) {
                pontoInicial = ponta.clone();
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

            alturaReferenciaMouse = event.clientY;
            variacaoAltura = 0.5;

            etapaCriacao = 1;
            return;
        }

        // Segundo clique
        if (etapaCriacao === 1) {

            // Modo vertical: finalizar com o segundo clique
            if (modoVertical) {
                const altura = Math.max(
                    0.5,
                    variacaoAltura
                );

                const fim = pontoInicial.clone();
                fim.y += altura;

                const finalizada = finalizarViga(
                    pontoInicial,
                    fim
                );

                if (!finalizada) return;

                const callback = aoConcluirEdicao;
                const estavaEditando = Boolean(vigaEmEdicao);

                vigaEmEdicao = null;
                aoConcluirEdicao = null;

                limparCriacao();

                if (estavaEditando) {
                    ativa = false;
                    if (callback) callback();
                }

                return;
            }

            // Modo horizontal
            const ponta = obterPontaProxima(event);

            let posicao;

            if (ponta) {
                posicao = ponta.clone();
                pontaFinalConectada = true;

            } else {
                posicao = obterPosicao(event);

                if (!posicao) return;

                pontaFinalConectada = false;
            }

            const dx = posicao.x - pontoInicial.x;
            const dy = posicao.y - pontoInicial.y;
            const dz = posicao.z - pontoInicial.z;

            if (Math.sqrt(dx * dx + dy * dy + dz * dz) === 0) return;

            pontoFinal = posicao.clone();

            alturaReferenciaMouse = event.clientY;
            variacaoAltura = 0;

            etapaCriacao = 2;

            atualizarPreview(pontoInicial, pontoFinal);
            return;
        }

        // Terceiro clique
        if (etapaCriacao === 2) {
            if (!pontaFinalConectada) {
                variacaoAltura = calcularAltura(event);
            }

            const fim = pontoFinal.clone();

            if (!pontaFinalConectada) {
                fim.y = nivelBase + variacaoAltura;
            }

            const finalizada = finalizarViga(
                pontoInicial,
                fim
            );

            if (!finalizada) return;

            const callback = aoConcluirEdicao;
            const estavaEditando = Boolean(vigaEmEdicao);

            vigaEmEdicao = null;
            aoConcluirEdicao = null;

            limparCriacao();

            if (estavaEditando) {
                ativa = false;
                if (callback) callback();
            }
        }
    }

    function ativar(valor) {
        ativa = valor;

        if (!valor) {
            if (vigaEmEdicao) {
                vigaEmEdicao.visible = true;
                vigaEmEdicao = null;
                aoConcluirEdicao = null;
            }

            limparCriacao();
        }
    }

    function iniciarEdicao(viga, callback) {
        if (!viga || viga.userData.tipo !== 'viga') return;

        const inicio = viga.userData.pontoInicial;
        const fim = viga.userData.pontoFinal;

        if (!inicio || !fim) return;

        limparCriacao();

        pontoInicial = new THREE.Vector3(...inicio);
        pontoFinal = new THREE.Vector3(...fim);

        nivelBase = pontoInicial.y;

        vigaEmEdicao = viga;
        aoConcluirEdicao = callback || null;

        viga.visible = false;

        etapaCriacao = 1;
        ativa = true;

        indicador.position.set(
            pontoInicial.x,
            nivelBase + 0.83,
            pontoInicial.z
        );

        indicador.visible = true;
    }

    let inicioArraste = null;

    // Alternar entre viga horizontal e pilar vertical
    window.addEventListener('keydown', (event) => {
        if (!ativa || event.code !== 'Space' || event.repeat) return;

        event.preventDefault();

        modoVertical = !modoVertical;

        // Atualiza a prévia caso a criação já esteja na terceira etapa
        if (etapaCriacao === 2 && pontoFinal) {
            const fim = modoVertical ?
                pontoInicial.clone().add(
                    new THREE.Vector3(0, Math.max(0.5, variacaoAltura), 0)
                ) :
                pontoFinal.clone();

            if (!modoVertical) {
                fim.y = nivelBase + variacaoAltura;
            }

            atualizarPreview(pontoInicial, fim);
        }

        // Atualiza a prévia na segunda etapa
        if (etapaCriacao === 1 && modoVertical) {
            const fim = pontoInicial.clone();
            fim.y += 0.5;

            atualizarPreview(pontoInicial, fim);
        }
    });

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