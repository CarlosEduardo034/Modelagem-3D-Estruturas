import * as THREE from 'three';

// Cria uma textura procedural para os materiais.
function criarTextura(tipo) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;

    const ctx = canvas.getContext('2d');

    if (tipo === 'tijolinho') {
        ctx.fillStyle = '#b9a18b';
        ctx.fillRect(0, 0, 512, 512);

        const largura = 64;
        const altura = 32;

        for (let y = 0; y < 512; y += altura) {
            const deslocamento = (y / altura) % 2 === 0 ? 0 : largura / 2;

            for (let x = -largura; x < 512; x += largura) {
                ctx.fillStyle = '#a94f38';
                ctx.fillRect(
                    x + deslocamento + 3,
                    y + 3,
                    largura - 4,
                    altura - 6
                );
            }
        }
    }

    if (tipo === 'concreto') {
        ctx.fillStyle = '#999999';
        ctx.fillRect(0, 0, 512, 512);

        for (let i = 0; i < 3500; i++) {
            const tom = Math.floor(110 + Math.random() * 70);

            ctx.fillStyle = `rgba(${tom}, ${tom}, ${tom}, 0.35)`;
            ctx.fillRect(
                Math.random() * 512,
                Math.random() * 512,
                Math.random() * 4 + 1,
                Math.random() * 4 + 1
            );
        }
    }

    if (tipo === 'ceramica') {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, 512, 512);

        ctx.strokeStyle = '#777777';
        ctx.lineWidth = 2;

        const tamanho = 40;

        for (let x = 0; x <= 512; x += tamanho) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, 512);
            ctx.stroke();
        }

        for (let y = 0; y <= 512; y += tamanho) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(512, y);
            ctx.stroke();
        }
    }

    if (tipo === 'madeira') {
        ctx.fillStyle = '#a87543';
        ctx.fillRect(0, 0, 512, 512);

        for (let i = 0; i < 90; i++) {
            const y = Math.random() * 512;

            ctx.strokeStyle = i % 2 === 0 ?
                'rgba(70, 40, 20, 0.35)' :
                'rgba(230, 180, 120, 0.25)';

            ctx.lineWidth = Math.random() * 4 + 1;

            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.bezierCurveTo(
                150, y - 15,
                350, y + 15,
                512, y
            );
            ctx.stroke();
        }
    }

    const textura = new THREE.CanvasTexture(canvas);

    textura.colorSpace = THREE.SRGBColorSpace;
    textura.wrapS = THREE.RepeatWrapping;
    textura.wrapT = THREE.RepeatWrapping;
    textura.repeat.set(2, 2);

    return textura;
}

// Cria uma textura de cerâmica com cores personalizáveis.
function criarTexturaCeramica(corPeca, corJunta) {
    const canvas = document.createElement('canvas');

    canvas.width = 512;
    canvas.height = 512;

    const ctx = canvas.getContext('2d');

    // Cor das juntas.
    ctx.fillStyle = corJunta;
    ctx.fillRect(0, 0, 512, 512);

    // Cada peça representa um quadrado de 0,5 m.
    const tamanho = 64;
    const margem = 3;

    for (let y = 0; y < 512; y += tamanho) {
        for (let x = 0; x < 512; x += tamanho) {
            ctx.fillStyle = corPeca;

            ctx.fillRect(
                x + margem,
                y + margem,
                tamanho - margem * 2,
                tamanho - margem * 2
            );
        }
    }

    const textura = new THREE.CanvasTexture(canvas);

    textura.colorSpace = THREE.SRGBColorSpace;
    textura.wrapS = THREE.RepeatWrapping;
    textura.wrapT = THREE.RepeatWrapping;

    return textura;
}

// Cria um material para as paredes.
export function criarMaterialParede(tipo = 'pintura', cor = '#e0e0e0') {
    const material = new THREE.MeshStandardMaterial({
        color: cor,
        roughness: 0.85,
        metalness: 0
    });

    if (tipo !== 'pintura') {
        material.map = criarTextura(tipo);
    }

    return material;
}

// Cria um material para as lajes.
export function criarMaterialLaje(
    tipo = 'concreto',
    corPeca = '#e0e0e0',
    corJunta = '#777777',
    comprimento = 1,
    largura = 1
) {
    const material = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.85,
        metalness: 0
    });

    if (tipo === 'concreto') {
        material.map = criarTextura('concreto');
    }

    if (tipo === 'ceramica') {
        const textura = criarTexturaCeramica(corPeca, corJunta);

        // Uma repetição para cada quadrado de 0,5 m.
        textura.repeat.set(
            comprimento / 4,
            largura / 4
        );

        material.map = textura;
    }

    return material;
}


// Cria a textura procedural de telhas cerâmicas.
function criarTexturaTelhas() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;

    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#713d2d';
    ctx.fillRect(0, 0, 512, 512);

    const largura = 96;
    const altura = 72;

    for (let y = 0; y < 512; y += altura) {
        const deslocamento = (y / altura) % 2 === 0 ? 0 : largura / 2;

        for (let x = -largura; x < 512; x += largura) {
            const posX = x + deslocamento;

            ctx.fillStyle = '#a65338';
            ctx.beginPath();
            ctx.roundRect(
                posX + 2,
                y + 2,
                largura - 4,
                altura - 4, [8, 8, 3, 3]
            );
            ctx.fill();

            ctx.strokeStyle = '#713d2d';
            ctx.lineWidth = 2;
            ctx.stroke();

            ctx.strokeStyle = 'rgba(255, 210, 170, 0.25)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(posX + 8, y + 8);
            ctx.lineTo(posX + largura - 8, y + 8);
            ctx.stroke();
        }
    }

    return finalizarTextura(canvas);
}

// Cria a textura ondulada de fibrocimento.
function criarTexturaFibrocimento() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;

    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#999999';
    ctx.fillRect(0, 0, 512, 512);

    const quantidadeOndas = 16;

    for (let x = 0; x < 512; x += 512 / quantidadeOndas) {
        ctx.beginPath();

        for (let y = 0; y <= 512; y += 4) {
            const deslocamento = Math.sin(y * 0.035) * 5;

            if (y === 0) {
                ctx.moveTo(x + deslocamento, y);
            } else {
                ctx.lineTo(x + deslocamento, y);
            }
        }

        ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.beginPath();

        for (let y = 0; y <= 512; y += 4) {
            const deslocamento = Math.sin(y * 0.035) * 5;

            if (y === 0) {
                ctx.moveTo(x + 5 + deslocamento, y);
            } else {
                ctx.lineTo(x + 5 + deslocamento, y);
            }
        }

        ctx.strokeStyle = 'rgba(40, 40, 40, 0.25)';
        ctx.lineWidth = 3;
        ctx.stroke();
    }

    return finalizarTextura(canvas);
}

// Cria a textura de telhado metálico.
function criarTexturaMetalica() {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;

    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#777f86';
    ctx.fillRect(0, 0, 512, 512);

    const largura = 64;

    for (let x = 0; x < 512; x += largura) {
        ctx.fillStyle = '#626a72';
        ctx.fillRect(x, 0, 5, 512);

        ctx.fillStyle = '#aeb5ba';
        ctx.fillRect(x + 5, 0, 3, 512);

        ctx.fillStyle = '#858e96';
        ctx.fillRect(x + 8, 0, largura - 13, 512);

        ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
        ctx.fillRect(x + 12, 0, 2, 512);
    }

    return finalizarTextura(canvas);
}

// Configura uma textura para uso no Three.js.
function finalizarTextura(canvas) {
    const textura = new THREE.CanvasTexture(canvas);

    textura.colorSpace = THREE.SRGBColorSpace;
    textura.wrapS = THREE.RepeatWrapping;
    textura.wrapT = THREE.RepeatWrapping;

    return textura;
}

// Cria um material para o telhado.
export function criarMaterialTelhado(tipo = 'telhas') {
    const material = new THREE.MeshStandardMaterial({
        roughness: tipo === 'metalico' ? 0.55 : 0.85,
        metalness: tipo === 'metalico' ? 0.25 : 0,
        side: THREE.DoubleSide
    });

    if (tipo === 'telhas') {
        material.map = criarTexturaTelhas();
    }

    if (tipo === 'fibrocimento') {
        material.map = criarTexturaFibrocimento();
    }

    if (tipo === 'metalico') {
        material.map = criarTexturaMetalica();
    }

    return material;
}

// Libera os recursos de um material.
export function descartarMaterialParede(material) {
    if (!material) return;

    if (material.map) {
        material.map.dispose();
    }

    material.dispose();
}