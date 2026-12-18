const painel = document.querySelector('#creation-panel');
const conteudo = document.querySelector('#creation-info');

function formatarMedida(valor) {
    return `${valor.toFixed(2)} m`;
}

function formatarAngulo(valor) {
    return `${valor.toFixed(1)}°`;
}

export function atualizarInformacoesCriacao(tipo, dados) {
    if (!painel || !conteudo) return;

    painel.classList.add('active');

    conteudo.replaceChildren();

    const titulo = document.createElement('h3');
    titulo.textContent = tipo;
    titulo.style.cssText = `
        font-size: 13px;
        color: #1976d2;
        margin-bottom: 12px;
    `;

    conteudo.appendChild(titulo);

    const propriedades = [
        { chave: 'comprimento', nome: 'Comprimento', formatar: formatarMedida },
        { chave: 'largura', nome: 'Largura', formatar: formatarMedida },
        { chave: 'altura', nome: 'Altura', formatar: formatarMedida },
        { chave: 'espessura', nome: 'Espessura', formatar: formatarMedida },
        { chave: 'angulo', nome: 'Ângulo', formatar: formatarAngulo },

        { chave: 'ladoAB', nome: 'Lado AB', formatar: formatarMedida },
        { chave: 'ladoBC', nome: 'Lado BC', formatar: formatarMedida },
        { chave: 'ladoCA', nome: 'Lado CA', formatar: formatarMedida },

        { chave: 'anguloA', nome: 'Ângulo A', formatar: formatarAngulo },
        { chave: 'anguloB', nome: 'Ângulo B', formatar: formatarAngulo },
        { chave: 'anguloC', nome: 'Ângulo C', formatar: formatarAngulo }
    ];

    propriedades.forEach(propriedade => {
        const valor = dados[propriedade.chave];

        if (valor === undefined || valor === null) return;

        const linha = document.createElement('div');

        linha.style.cssText = `
            display: flex;
            justify-content: space-between;
            gap: 12px;
            margin-bottom: 9px;
            font-size: 12px;
        `;

        const nome = document.createElement('span');
        nome.textContent = propriedade.nome;
        nome.style.color = '#666666';

        const valorElemento = document.createElement('strong');
        valorElemento.textContent = propriedade.formatar(valor);
        valorElemento.style.color = '#222222';

        linha.append(nome, valorElemento);
        conteudo.appendChild(linha);
    });
}

export function ocultarInformacoesCriacao() {
    if (!painel) return;

    painel.classList.remove('active');
}