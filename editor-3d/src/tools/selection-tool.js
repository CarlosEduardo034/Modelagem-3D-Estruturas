import * as THREE from 'three';

export function criarFerramentaSelecao(scene, camera, renderer, app, aoEditar) {
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    let ativa = true;
    let objetoHover = null;
    let objetoSelecionado = null;
    let inicioClique = null;

    const corOriginal = new Map();

    // Menu de contexto
    const menu = document.createElement('div');
    menu.className = 'selection-menu';
    menu.innerHTML = `
        <button type="button">Editar</button>
        <button type="button">Apagar</button>
    `;

    menu.style.display = 'none';
    app.appendChild(menu);

    // Impede que cliques no menu sejam confundidos com cliques na cena
    menu.addEventListener('pointerdown', (event) => {
        event.stopPropagation();
    });

    menu.addEventListener('click', (event) => {
        event.stopPropagation();
        const acao = event.target.textContent;

        if (acao === 'Editar' && objetoSelecionado) {
            const objeto = objetoSelecionado;
            ocultarMenu();
            if (aoEditar) {
                aoEditar(objeto);
            }
        }


        if (acao === 'Apagar' && objetoSelecionado) {
            const objeto = objetoSelecionado;
            scene.remove(objeto);
            objeto.geometry.dispose();

            if (Array.isArray(objeto.material)) {
                objeto.material.forEach(material => material.dispose());
            } else {
                objeto.material.dispose();
            }

            corOriginal.delete(objeto);

            objetoSelecionado = null;
            objetoHover = null;
            ocultarMenu();
        }
    });

    function atualizarMouse(event) {
        const rect = renderer.domElement.getBoundingClientRect();

        mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(mouse, camera);
    }

    function encontrarObjeto(event) {
        atualizarMouse(event);

        const objetos = scene.children.filter(
            objeto =>
            objeto.userData.tipo === 'parede' ||
            objeto.userData.tipo === 'laje' ||
            objeto.userData.tipo === 'viga' ||
            objeto.userData.tipo === 'telhado'
        );

        const intersecoes = raycaster.intersectObjects(objetos, false);

        return intersecoes.length > 0 ?
            intersecoes[0].object :
            null;
    }

    function destacarObjeto(objeto) {
        if (!objeto || !objeto.material || !objeto.material.color) return;

        if (!corOriginal.has(objeto)) {
            corOriginal.set(objeto, objeto.material.color.getHex());
        }

        objeto.material.color.set(0x80cfff);
    }

    function restaurarCor(objeto) {
        if (!objeto || !corOriginal.has(objeto)) return;

        objeto.material.color.set(corOriginal.get(objeto));
        corOriginal.delete(objeto);
    }

    function ocultarMenu() {
        menu.style.display = 'none';
    }

    function mostrarMenu(event) {
        menu.style.left = `${event.clientX}px`;
        menu.style.top = `${event.clientY}px`;
        menu.style.display = 'flex';
    }

    function aoMoverMouse(event) {
        if (!ativa) return;

        const objeto = encontrarObjeto(event);

        if (objeto === objetoHover) return;

        if (objetoHover && objetoHover !== objetoSelecionado) {
            restaurarCor(objetoHover);
        }

        objetoHover = objeto;

        if (objetoHover && objetoHover !== objetoSelecionado) {
            destacarObjeto(objetoHover);
        }

        renderer.domElement.style.cursor = objeto ?
            'pointer' :
            'default';
    }

    function aoClicar(event) {
        if (!ativa || event.button !== 0) return;

        const objeto = encontrarObjeto(event);

        // Clique em uma área vazia
        if (!objeto) {
            if (objetoSelecionado) {
                restaurarCor(objetoSelecionado);
                objetoSelecionado = null;
            }

            ocultarMenu();
            return;
        }

        // Clique em um objeto
        if (objetoSelecionado && objetoSelecionado !== objeto) {
            restaurarCor(objetoSelecionado);
        }

        objetoSelecionado = objeto;

        destacarObjeto(objetoSelecionado);
        mostrarMenu(event);
    }

    renderer.domElement.addEventListener('pointermove', aoMoverMouse);

    renderer.domElement.addEventListener('pointerdown', (event) => {
        if (!ativa || event.button !== 0) return;

        inicioClique = {
            x: event.clientX,
            y: event.clientY
        };
    });

    renderer.domElement.addEventListener('pointerup', (event) => {
        if (!ativa || event.button !== 0 || !inicioClique) return;

        const distancia = Math.hypot(
            event.clientX - inicioClique.x,
            event.clientY - inicioClique.y
        );

        if (distancia < 5) {
            aoClicar(event);
        }

        inicioClique = null;
    });

    function ativar(valor) {
        ativa = valor;
        inicioClique = null;

        if (!valor) {
            if (objetoHover && objetoHover !== objetoSelecionado) {
                restaurarCor(objetoHover);
            }

            if (objetoSelecionado) {
                restaurarCor(objetoSelecionado);
                objetoSelecionado = null;
            }

            objetoHover = null;
            renderer.domElement.style.cursor = 'default';
            ocultarMenu();
        }
    }

    return { ativar };
}