const LIMITE_MINIMO = -15;
const LIMITE_MAXIMO = 15;

export function estaDentroDaArea(ponto) {
    return (
        ponto.x >= LIMITE_MINIMO &&
        ponto.x <= LIMITE_MAXIMO &&
        ponto.z >= LIMITE_MINIMO &&
        ponto.z <= LIMITE_MAXIMO
    );
}

export function pontosDentroDaArea(pontos) {
    return pontos.every(estaDentroDaArea);
}