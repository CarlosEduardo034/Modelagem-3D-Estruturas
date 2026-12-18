import * as THREE from 'three';

export function criarSistemaJuncoesParedes(scene) {
    const tolerancia = 0.03;

    function cruzar2D(a, b) {
        return a.x * b.z - a.z * b.x;
    }

    function obterParedes() {
        return scene.children.filter(objeto =>
            objeto.isMesh &&
            objeto.userData.tipo === 'parede' &&
            Array.isArray(objeto.userData.pontoInicial) &&
            Array.isArray(objeto.userData.pontoFinal)
        );
    }

    function obterDadosParede(parede) {
        const inicio = new THREE.Vector3(
            ...parede.userData.pontoInicial
        );

        const fim = new THREE.Vector3(
            ...parede.userData.pontoFinal
        );

        const direcao = new THREE.Vector2(
            fim.x - inicio.x,
            fim.z - inicio.z
        ).normalize();

        const normal = new THREE.Vector2(-direcao.y,
            direcao.x
        );

        return {
            inicio,
            fim,
            direcao,
            normal,
            meiaEspessura: parede.userData.espessura / 2,
            altura: parede.userData.altura,
            nivelBase: parede.userData.nivelBase
        };
    }

    function intersecaoLinhas(p, r, q, s) {
        const denominador = cruzar2D(r, s);

        if (Math.abs(denominador) < 0.000001) {
            return null;
        }

        const diferenca = new THREE.Vector2(
            q.x - p.x,
            q.z - p.z
        );

        const t = cruzar2D(diferenca, s) / denominador;

        return new THREE.Vector2(
            p.x + r.x * t,
            p.z + r.z * t
        );
    }

    function encontrarParedeConectada(
        paredeAtual,
        ponto,
        paredes
    ) {
        let melhor = null;
        let menorDistancia = tolerancia;

        for (const outra of paredes) {
            if (outra === paredeAtual) continue;

            const dados = obterDadosParede(outra);

            if (
                Math.abs(dados.nivelBase -
                    paredeAtual.userData.nivelBase) > 0.05 ||
                Math.abs(dados.altura -
                    paredeAtual.userData.altura) > 0.05
            ) {
                continue;
            }

            const segmento = new THREE.Vector2(
                dados.fim.x - dados.inicio.x,
                dados.fim.z - dados.inicio.z
            );

            const comprimentoQuadrado = segmento.lengthSq();

            if (comprimentoQuadrado === 0) continue;

            const relativo = new THREE.Vector2(
                ponto.x - dados.inicio.x,
                ponto.z - dados.inicio.z
            );

            const t = relativo.dot(segmento) / comprimentoQuadrado;

            // A conexão pode ocorrer na extremidade ou no meio da parede.
            if (t < 0 || t > 1) continue;

            const projetado = new THREE.Vector2(
                dados.inicio.x + segmento.x * t,
                dados.inicio.z + segmento.y * t
            );

            const distancia = projetado.distanceTo(
                new THREE.Vector2(ponto.x, ponto.z)
            );

            if (distancia < menorDistancia) {
                menorDistancia = distancia;
                melhor = {
                    parede: outra,
                    dados
                };
            }
        }

        return melhor;
    }

    function calcularCanto(
        parede,
        dados,
        ponto,
        lado,
        conectada
    ) {
        const deslocamento = dados.normal.clone()
            .multiplyScalar(dados.meiaEspessura * lado);

        const origem = new THREE.Vector2(
            ponto.x + deslocamento.x,
            ponto.z + deslocamento.y
        );

        if (!conectada) return origem;

        const outra = conectada.dados;
        let melhorIntersecao = null;
        let menorDistancia = Infinity;

        for (const ladoOutra of[-1, 1]) {
            const deslocamentoOutra = outra.normal.clone()
                .multiplyScalar(outra.meiaEspessura * ladoOutra);

            const origemOutra = new THREE.Vector2(
                outra.inicio.x +
                deslocamentoOutra.x,
                outra.inicio.z + deslocamentoOutra.y
            );

            const intersecao = intersecaoLinhas(
                origem,
                dados.direcao,
                origemOutra,
                outra.direcao
            );

            if (!intersecao) continue;

            const distancia = intersecao.distanceTo(origem);

            if (distancia < menorDistancia) {
                menorDistancia = distancia;
                melhorIntersecao = intersecao;
            }
        }

        if (
            melhorIntersecao &&
            menorDistancia <= Math.max(
                dados.meiaEspessura * 6,
                0.6
            )
        ) {
            return melhorIntersecao;
        }

        return origem;
    }

    function obterContorno(parede, dados, paredes) {
        const conexaoInicio = encontrarParedeConectada(
            parede,
            dados.inicio,
            paredes
        );

        const conexaoFim = encontrarParedeConectada(
            parede,
            dados.fim,
            paredes
        );

        const inicioMais = calcularCanto(
            parede, dados, dados.inicio, 1, conexaoInicio
        );

        const inicioMenos = calcularCanto(
            parede, dados, dados.inicio, -1, conexaoInicio
        );

        const fimMais = calcularCanto(
            parede, dados, dados.fim, 1, conexaoFim
        );

        const fimMenos = calcularCanto(
            parede, dados, dados.fim, -1, conexaoFim
        );

        return [
            inicioMais,
            fimMais,
            fimMenos,
            inicioMenos
        ];
    }

    function criarGeometria(contorno, nivelBase, altura) {
        const geometria = new THREE.BufferGeometry();
        const vertices = [];

        const inferior = contorno.map(p => (
            new THREE.Vector3(p.x, nivelBase, p.y)
        ));

        const superior = contorno.map(p => (
            new THREE.Vector3(p.x, nivelBase + altura, p.y)
        ));

        function triangulo(a, b, c) {
            vertices.push(
                a.x, a.y, a.z,
                b.x, b.y, b.z,
                c.x, c.y, c.z
            );
        }

        function quadrilatero(a, b, c, d) {
            triangulo(a, b, c);
            triangulo(a, c, d);
        }

        // Faces superior e inferior.
        quadrilatero(
            superior[0], superior[1],
            superior[2], superior[3]
        );

        quadrilatero(
            inferior[3], inferior[2],
            inferior[1], inferior[0]
        );

        // Faces laterais.
        for (let i = 0; i < 4; i++) {
            const proximo = (i + 1) % 4;

            quadrilatero(
                inferior[i],
                inferior[proximo],
                superior[proximo],
                superior[i]
            );
        }

        geometria.setAttribute(
            'position',
            new THREE.Float32BufferAttribute(vertices, 3)
        );

        geometria.computeVertexNormals();
        geometria.computeBoundingSphere();

        return geometria;
    }

    function atualizar() {
        const paredes = obterParedes();

        scene.updateMatrixWorld(true);

        for (const parede of paredes) {
            const dados = obterDadosParede(parede);

            if (!Number.isFinite(dados.meiaEspessura) ||
                dados.meiaEspessura <= 0 ||
                dados.direcao.lengthSq() === 0
            ) {
                continue;
            }

            const contorno = obterContorno(
                parede,
                dados,
                paredes
            );

            const geometria = criarGeometria(
                contorno,
                dados.nivelBase,
                dados.altura
            );

            parede.geometry.dispose();
            parede.geometry = geometria;

            parede.position.set(0, 0, 0);
            parede.rotation.set(0, 0, 0);
        }
    }

    function remover() {
        atualizar();
    }

    return {
        atualizar,
        remover
    };
}