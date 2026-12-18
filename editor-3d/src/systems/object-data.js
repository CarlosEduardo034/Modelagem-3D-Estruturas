function valorOuPadrao(valor, padrao) {
    if (valor === null || valor === undefined) return padrao;
    return valor;
}

function valorDaDimensao(dimensoes, nome) {
    if (dimensoes === null || dimensoes === undefined) return 0;
    return valorOuPadrao(dimensoes[nome], 0);
}

export function definirDadosObjeto(objeto, dados = {}) {
    objeto.userData = {
        ...objeto.userData,
        id: dados.id || crypto.randomUUID(),
        tipo: dados.tipo,
        nivelBase: valorOuPadrao(dados.nivelBase, 0),
        dimensoes: {
            comprimento: valorDaDimensao(dados.dimensoes, 'comprimento'),
            largura: valorDaDimensao(dados.dimensoes, 'largura'),
            altura: valorDaDimensao(dados.dimensoes, 'altura'),
            espessura: valorDaDimensao(dados.dimensoes, 'espessura')
        },
        propriedades: {
            ...dados.propriedades
        }
    };

    // Configura sombras em todos os meshes do objeto,
    // inclusive nos elementos internos de grupos.
    objeto.traverse((filho) => {
        if (filho.isMesh) {
            filho.castShadow = true;
            filho.receiveShadow = true;
        }
    });
}

export function obterDadosObjeto(objeto) {
    return objeto.userData;
}