import * as THREE from 'three';

export function criarSistemaLinhasDimensao(scene) {
    const grupo = new THREE.Group();
    grupo.renderOrder = 999;

    scene.add(grupo);

    function limpar() {
        while (grupo.children.length > 0) {
            const objeto = grupo.children[0];

            grupo.remove(objeto);

            if (objeto.geometry) {
                objeto.geometry.dispose();
            }

            if (objeto.material) {
                if (objeto.material.map) {
                    objeto.material.map.dispose();
                }

                objeto.material.dispose();
            }
        }
    }

    function criarLinha(pontos, cor = 0xffc107) {
        const geometria = new THREE.BufferGeometry().setFromPoints(pontos);

        const material = new THREE.LineBasicMaterial({
            color: cor,
            depthTest: false,
            transparent: true
        });

        const linha = new THREE.Line(geometria, material);
        linha.renderOrder = 999;

        grupo.add(linha);
    }

    function criarTexto(texto, posicao) {
        const canvas = document.createElement('canvas');
        canvas.width = 512;
        canvas.height = 128;

        const contexto = canvas.getContext('2d');

        contexto.clearRect(0, 0, canvas.width, canvas.height);

        contexto.fillStyle = 'rgba(20, 25, 35, 0.95)';
        contexto.beginPath();
        contexto.roundRect(132, 36, 248, 56, 18);
        contexto.fill();

        contexto.font = 'bold 52px Arial';
        contexto.textAlign = 'center';
        contexto.textBaseline = 'middle';
        contexto.fillStyle = '#ffffff';

        contexto.fillText(texto, 256, 65);

        const textura = new THREE.CanvasTexture(canvas);
        textura.colorSpace = THREE.SRGBColorSpace;

        const material = new THREE.SpriteMaterial({
            map: textura,
            transparent: true,
            depthTest: false,
            depthWrite: false
        });

        const sprite = new THREE.Sprite(material);

        sprite.position.copy(posicao);
        sprite.scale.set(1.4, 0.35, 1);
        sprite.renderOrder = 1000;

        grupo.add(sprite);
    }

    function formatarMedida(valor) {
        if (!Number.isFinite(valor) || valor <= 0) {
            return null;
        }

        return `${valor.toFixed(2)} m`;
    }

    function desenharAngulo(vertice, ponto1, ponto2) {
        const vetor1 = ponto1.clone().sub(vertice).normalize();
        const vetor2 = ponto2.clone().sub(vertice).normalize();

        // Calcula o ângulo entre os dois lados
        const produtoEscalar = THREE.MathUtils.clamp(
            vetor1.dot(vetor2), -1,
            1
        );

        const angulo = THREE.MathUtils.radToDeg(
            Math.acos(produtoEscalar)
        );

        // Direção da posição do texto, voltada para dentro do triângulo
        const direcao = vetor1.clone().add(vetor2);

        if (direcao.lengthSq() < 0.000001) return;

        direcao.normalize();

        const posicaoTexto = vertice.clone()
            .addScaledVector(direcao, 0.45);

        criarTexto(
            `${angulo.toFixed(1)}°`,
            posicaoTexto
        );
    }

    function criarExtremidade(ponto, perpendicular, tamanho = 0.08) {
        const inicio = ponto.clone().addScaledVector(
            perpendicular, -tamanho
        );

        const fim = ponto.clone().addScaledVector(
            perpendicular,
            tamanho
        );

        criarLinha([inicio, fim]);
    }

    function atualizarParede(inicio, fim, altura = null) {
        limpar();

        const dx = fim.x - inicio.x;
        const dz = fim.z - inicio.z;

        const comprimento = Math.sqrt(dx * dx + dz * dz);

        if (comprimento < 0.001) return;

        const perpendicular = new THREE.Vector3(-dz / comprimento,
            0,
            dx / comprimento
        );

        const deslocamento = 0.7;

        // Dimensão do comprimento.
        const inicioDimensao = inicio.clone().addScaledVector(
            perpendicular,
            deslocamento
        );

        const fimDimensao = fim.clone().addScaledVector(
            perpendicular,
            deslocamento
        );

        criarLinha([inicio, inicioDimensao]);
        criarLinha([fim, fimDimensao]);
        criarLinha([inicioDimensao, fimDimensao]);

        criarExtremidade(inicioDimensao, perpendicular);
        criarExtremidade(fimDimensao, perpendicular);

        const centroComprimento = inicioDimensao.clone().lerp(
            fimDimensao,
            0.5
        );

        centroComprimento.y += 0.18;

        criarTexto(
            formatarMedida(comprimento),
            centroComprimento
        );

        if (altura === null || altura <= 0) return;

        // Dimensão da altura.
        const deslocamentoAltura = 0.7;

        const baseAltura = fim.clone().addScaledVector(
            perpendicular,
            deslocamentoAltura
        );

        const topoAltura = baseAltura.clone();
        topoAltura.y += altura;

        const topoParede = fim.clone();
        topoParede.y += altura;

        criarLinha([fim, baseAltura]);
        criarLinha([topoParede, topoAltura]);
        criarLinha([baseAltura, topoAltura]);

        const perpendicularAltura = new THREE.Vector3(0, 0, 1);

        criarExtremidade(baseAltura, perpendicularAltura);
        criarExtremidade(topoAltura, perpendicularAltura);

        const centroAltura = baseAltura.clone().lerp(
            topoAltura,
            0.5
        );

        centroAltura.x += perpendicular.x * 0.25;
        centroAltura.z += perpendicular.z * 0.25;

        criarTexto(
            formatarMedida(altura),
            centroAltura
        );
    }


    function atualizarLaje(inicio, fim, espessura = 0.15) {
        limpar();

        const comprimento = Math.abs(fim.x - inicio.x);
        const largura = Math.abs(fim.z - inicio.z);

        if (comprimento < 0.001 || largura < 0.001) return;

        const deslocamento = 0.5;

        const sinalX = Math.sign(fim.x - inicio.x);
        const sinalZ = Math.sign(fim.z - inicio.z);

        // Dimensão do comprimento (eixo X).
        const a = new THREE.Vector3(
            inicio.x,
            inicio.y + 0.12,
            fim.z + sinalZ * deslocamento
        );

        const b = new THREE.Vector3(
            fim.x,
            inicio.y + 0.12,
            fim.z + sinalZ * deslocamento
        );

        criarLinha([
            new THREE.Vector3(inicio.x, inicio.y, fim.z),
            a
        ]);

        criarLinha([
            new THREE.Vector3(fim.x, inicio.y, fim.z),
            b
        ]);

        criarLinha([a, b]);

        criarExtremidade(a, new THREE.Vector3(0, 0, 1));
        criarExtremidade(b, new THREE.Vector3(0, 0, 1));

        const centroComprimento = a.clone().lerp(b, 0.5);
        centroComprimento.y += 0.18;

        criarTexto(
            formatarMedida(comprimento),
            centroComprimento
        );

        // Dimensão da largura (eixo Z).
        const c = new THREE.Vector3(
            fim.x + sinalX * deslocamento,
            inicio.y + 0.12,
            inicio.z
        );

        const d = new THREE.Vector3(
            fim.x + sinalX * deslocamento,
            inicio.y + 0.12,
            fim.z
        );

        criarLinha([
            new THREE.Vector3(fim.x, inicio.y, inicio.z),
            c
        ]);

        criarLinha([
            new THREE.Vector3(fim.x, inicio.y, fim.z),
            d
        ]);

        criarLinha([c, d]);

        criarExtremidade(c, new THREE.Vector3(1, 0, 0));
        criarExtremidade(d, new THREE.Vector3(1, 0, 0));

        const centroLargura = c.clone().lerp(d, 0.5);
        centroLargura.y += 0.18;

        criarTexto(
            formatarMedida(largura),
            centroLargura
        );

        // Dimensão da espessura (eixo Y).
        const deslocamentoEspessura = 0.7;

        const baseEspessura = new THREE.Vector3(
            inicio.x + sinalX * deslocamentoEspessura,
            inicio.y,
            inicio.z - sinalZ * deslocamentoEspessura
        );

        const topoEspessura = baseEspessura.clone();
        topoEspessura.y += espessura;

        const pontoBase = new THREE.Vector3(
            inicio.x,
            inicio.y,
            inicio.z
        );

        const pontoTopo = new THREE.Vector3(
            inicio.x,
            inicio.y + espessura,
            inicio.z
        );

        criarLinha([pontoBase, baseEspessura]);
        criarLinha([pontoTopo, topoEspessura]);
        criarLinha([baseEspessura, topoEspessura]);

        // Extremidades da cota vertical.
        criarExtremidade(
            baseEspessura,
            new THREE.Vector3(1, 0, 0)
        );

        criarExtremidade(
            topoEspessura,
            new THREE.Vector3(1, 0, 0)
        );

        const centroEspessura = baseEspessura.clone().lerp(
            topoEspessura,
            0.5
        );

        centroEspessura.x -= 0.25;

        criarTexto(
            formatarMedida(espessura),
            centroEspessura
        );
    }


    function desenharDimensaoViga(inicio, fim) {
        const direcao = fim.clone().sub(inicio);
        const comprimento = direcao.length();

        if (comprimento < 0.001) return;

        direcao.normalize();

        let perpendicular;

        if (Math.abs(direcao.y) > 0.99) {
            perpendicular = new THREE.Vector3(1, 0, 0);
        } else {
            perpendicular = new THREE.Vector3()
                .crossVectors(
                    direcao,
                    new THREE.Vector3(0, 1, 0)
                )
                .normalize();
        }

        const deslocamento = 0.5;
        const alturaLinha = 0.12;

        const inicioDimensao = inicio.clone()
            .addScaledVector(perpendicular, deslocamento);

        const fimDimensao = fim.clone()
            .addScaledVector(perpendicular, deslocamento);

        inicioDimensao.y += alturaLinha;
        fimDimensao.y += alturaLinha;

        criarLinha([inicio, inicioDimensao]);
        criarLinha([fim, fimDimensao]);
        criarLinha([inicioDimensao, fimDimensao]);

        criarExtremidade(inicioDimensao, perpendicular);
        criarExtremidade(fimDimensao, perpendicular);

        const centro = inicioDimensao.clone().lerp(
            fimDimensao,
            0.5
        );

        centro.y += 0.18;

        criarTexto(
            formatarMedida(comprimento),
            centro
        );
    }

    function atualizarViga(inicio, fim) {
        limpar();
        desenharDimensaoViga(inicio, fim);
    }

    function atualizarTriangulo(A, B, C) {
        limpar();

        // Dimensões dos três lados
        desenharDimensaoViga(A, B);
        desenharDimensaoViga(B, C);
        desenharDimensaoViga(C, A);

        // Ângulos internos
        desenharAngulo(A, B, C);
        desenharAngulo(B, C, A);
        desenharAngulo(C, A, B);
    }

    return {
        atualizarParede,
        atualizarLaje,
        atualizarViga,
        atualizarTriangulo,
        limpar
    };
}