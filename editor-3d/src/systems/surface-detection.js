import * as THREE from 'three';

export function criarSistemaSuperficies(scene, camera, renderer) {
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    function detectar(event) {
        const rect = renderer.domElement.getBoundingClientRect();

        mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(mouse, camera);

        // Identifica os objetos que podem servir como apoio
        const objetos = [];

        scene.traverse((objeto) => {
            if (
                objeto.isMesh &&
                (
                    objeto.userData.tipo === 'parede' ||
                    objeto.userData.tipo === 'laje'
                )
            ) {
                objetos.push(objeto);
            }
        });

        const intersecoes = raycaster.intersectObjects(objetos, false);

        // Sem objeto atingido: utiliza o chão como referência
        if (intersecoes.length === 0) {
            const planoChao = new THREE.Plane(
                new THREE.Vector3(0, 1, 0),
                0
            );

            const pontoChao = new THREE.Vector3();

            const intersecaoChao = raycaster.ray.intersectPlane(
                planoChao,
                pontoChao
            );

            if (!intersecaoChao) return null;

            return {
                objeto: null,
                ponto: pontoChao.clone(),
                nivelBase: 0
            };
        }

        const intersecao = intersecoes[0];

        // Calcula a normal da face em coordenadas globais
        const normalMatrix = new THREE.Matrix3()
            .getNormalMatrix(intersecao.object.matrixWorld);

        const normal = intersecao.face.normal
            .clone()
            .applyMatrix3(normalMatrix)
            .normalize();

        // Aceita somente superfícies horizontais voltadas para cima
        if (normal.y < 0.9) {
            return null;
        }

        return {
            objeto: intersecao.object,
            ponto: intersecao.point.clone(),
            nivelBase: intersecao.point.y
        };
    }

    return {
        detectar
    };
}