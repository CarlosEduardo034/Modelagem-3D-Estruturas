import * as THREE from 'three';

import { calcularPosicaoSolar } from './solar-position.js';

export function criarSistemaSolar(directionalLight) {
    const DISTANCIA_SOL = 50;

    const intensidadeOriginal = directionalLight.intensity;

    // Cores da iluminação solar.
    const corSolHorizonte = new THREE.Color(0xffdfb0);
    const corSolAlto = new THREE.Color(0xffffff);

    // Interpolação suave entre dois valores.
    function suavizar(valor, inicio, fim) {
        let fator = (valor - inicio) / (fim - inicio);

        fator = THREE.MathUtils.clamp(fator, 0, 1);

        return fator * fator * (3 - 2 * fator);
    }

    function atualizar(data, latitude, longitude) {
        const dadosSolar = calcularPosicaoSolar(
            data,
            latitude,
            longitude
        );

        const azimute = dadosSolar.azimute * Math.PI / 180;
        const elevacao = dadosSolar.elevacao * Math.PI / 180;

        const distanciaHorizontal =
            Math.cos(elevacao) * DISTANCIA_SOL;

        const x = Math.sin(azimute) * distanciaHorizontal;
        const y = Math.sin(elevacao) * DISTANCIA_SOL;
        const z = -Math.cos(azimute) * distanciaHorizontal;

        // Atualiza a posição do Sol.
        directionalLight.position.set(x, y, z);
        directionalLight.target.position.set(0, 0, 0);

        // Transição gradual da cor conforme a elevação.
        const fatorCor = suavizar(
            dadosSolar.elevacao,
            0,
            35
        );

        directionalLight.color.copy(corSolHorizonte).lerp(
            corSolAlto,
            fatorCor
        );

        // Ajusta suavemente a intensidade durante o dia.
        const fatorIntensidade = suavizar(
            dadosSolar.elevacao,
            0,
            25
        );

        directionalLight.intensity =
            dadosSolar.acimaDoHorizonte ?
            intensidadeOriginal * (0.88 + fatorIntensidade * 0.12) :
            0;

        return dadosSolar;
    }

    return {
        atualizar
    };
}