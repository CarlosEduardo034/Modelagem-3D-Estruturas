import * as THREE from 'three';

import { calcularPosicaoSolar } from './solar-position.js';

export function criarSistemaSolar(directionalLight) {
    const DISTANCIA_SOL = 50;

    const intensidadeOriginal = directionalLight.intensity;

    function atualizar(data, latitude, longitude) {
        const dadosSolar = calcularPosicaoSolar(
            data,
            latitude,
            longitude
        );

        // Converte azimute e elevação para coordenadas 3D.
        const azimute = dadosSolar.azimute * Math.PI / 180;
        const elevacao = dadosSolar.elevacao * Math.PI / 180;

        const distanciaHorizontal =
            Math.cos(elevacao) * DISTANCIA_SOL;

        const x = Math.sin(azimute) * distanciaHorizontal;
        const y = Math.sin(elevacao) * DISTANCIA_SOL;
        const z = -Math.cos(azimute) * distanciaHorizontal;

        // Posiciona o Sol em relação ao centro da cena.
        directionalLight.position.set(x, y, z);

        // A luz aponta para a origem do editor.
        directionalLight.target.position.set(0, 0, 0);

        // Desliga a luz solar direta durante a noite.
        directionalLight.intensity =
            dadosSolar.acimaDoHorizonte ?
            intensidadeOriginal :
            0;

        return dadosSolar;
    }

    return {
        atualizar
    };
}