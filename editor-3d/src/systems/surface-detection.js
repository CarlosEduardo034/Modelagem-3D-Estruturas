import * as THREE from 'three';

export function criarSistemaSuperficies(scene, camera, renderer) {
    const raycaster = new THREE.Raycaster();
    const mouse = new THREE.Vector2();

    function detectar(
        event,
        tiposPermitidos = ['parede', 'laje', 'viga', 'telhado'],
        permitirChao = true
    ) {
        const rect = renderer.domElement.getBoundingClientRect();

        mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
        mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

        raycaster.setFromCamera(mouse, camera);

        const objetos = [];

        scene.traverse((objeto) => {
            if (
                objeto.isMesh &&
                tiposPermitidos.includes(objeto.userData.tipo)
            ) {
                objetos.push(objeto);
            }
        });

        const intersecoes = raycaster.intersectObjects(objetos, false);

        if (intersecoes.length === 0) {
            if (!permitirChao) return null;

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
                nivelBase: 0,
                normal: new THREE.Vector3(0, 1, 0)
            };
        }

        const intersecao = intersecoes[0];

        const normalMatrix = new THREE.Matrix3()
            .getNormalMatrix(intersecao.object.matrixWorld);

        const normal = intersecao.face.normal
            .clone()
            .applyMatrix3(normalMatrix)
            .normalize();

        // Orienta a normal em direção à câmera.
        if (normal.dot(raycaster.ray.direction) > 0) {
            normal.negate();
        }

        // Aceita somente superfícies voltadas para cima.
        if (normal.y <= 0) {
            return null;
        }

        return {
            objeto: intersecao.object,
            ponto: intersecao.point.clone(),
            nivelBase: intersecao.point.y,
            normal: normal
        };
    }

    return {
        detectar
    };
}