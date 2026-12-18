export function calcularPosicaoSolar(data, latitude, longitude) {
    const instante = new Date(data);

    if (
        Number.isNaN(instante.getTime()) ||
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < -90 ||
        latitude > 90 ||
        longitude < -180 ||
        longitude > 180
    ) {
        throw new Error('Dados de localização ou data inválidos.');
    }

    const rad = Math.PI / 180;
    const graus = 180 / Math.PI;

    const ano = instante.getUTCFullYear();
    const mes = instante.getUTCMonth() + 1;
    const dia = instante.getUTCDate();

    const hora =
        instante.getUTCHours() +
        instante.getUTCMinutes() / 60 +
        instante.getUTCSeconds() / 3600;

    const diaDoAno = Math.floor(
        (Date.UTC(ano, mes - 1, dia) -
            Date.UTC(ano, 0, 0)) / 86400000
    );

    const fracaoAno = (2 * Math.PI / 365) *
        (diaDoAno - 1 + (hora - 12) / 24);

    const equacaoTempo =
        229.18 * (
            0.000075 +
            0.001868 * Math.cos(fracaoAno) -
            0.032077 * Math.sin(fracaoAno) -
            0.014615 * Math.cos(2 * fracaoAno) -
            0.040849 * Math.sin(2 * fracaoAno)
        );

    const declinacao =
        0.006918 -
        0.399912 * Math.cos(fracaoAno) +
        0.070257 * Math.sin(fracaoAno) -
        0.006758 * Math.cos(2 * fracaoAno) +
        0.000907 * Math.sin(2 * fracaoAno) -
        0.002697 * Math.cos(3 * fracaoAno) +
        0.00148 * Math.sin(3 * fracaoAno);

    const minutosUTC =
        instante.getUTCHours() * 60 +
        instante.getUTCMinutes();

    const tempoSolar =
        (minutosUTC + longitude * 4 + equacaoTempo) / 4;

    const anguloHora = (tempoSolar - 180) * rad;

    const latitudeRad = latitude * rad;

    const senoElevacao =
        Math.sin(latitudeRad) * Math.sin(declinacao) +
        Math.cos(latitudeRad) * Math.cos(declinacao) *
        Math.cos(anguloHora);

    const elevacao = Math.asin(
        Math.max(-1, Math.min(1, senoElevacao))
    );

    const azimute = Math.atan2(
        Math.sin(anguloHora),
        Math.cos(anguloHora) * Math.sin(latitudeRad) -
        Math.tan(declinacao) * Math.cos(latitudeRad)
    ) + Math.PI;

    return {
        elevacao: elevacao * graus,
        azimute: ((azimute * graus) + 360) % 360,
        acimaDoHorizonte: elevacao > 0
    };
}