import * as THREE from 'three';

export function adicionarIluminacao(scene) {
    const ambientLight = new THREE.HemisphereLight(
        0xffffff,
        0x8d99a6,
        1.2
    );

    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(
        0xffffff,
        2.5
    );

    directionalLight.position.set(10, 15, 10);
    directionalLight.castShadow = true;

    // Resolução do mapa de sombras.
    directionalLight.shadow.mapSize.set(4096, 4096);

    // Área coberta pelas sombras.
    directionalLight.shadow.camera.left = -15;
    directionalLight.shadow.camera.right = 15;
    directionalLight.shadow.camera.top = 15;
    directionalLight.shadow.camera.bottom = -15;

    directionalLight.shadow.camera.near = 0.1;
    directionalLight.shadow.camera.far = 100;

    // Correção de artefatos nas sombras.
    directionalLight.shadow.bias = -0.0001;
    directionalLight.shadow.normalBias = 0.02;

    // Suavização das bordas.
    directionalLight.shadow.radius = 3;

    scene.add(directionalLight);
    scene.add(directionalLight.target);

    return {
        ambientLight,
        directionalLight
    };
}

// Atualiza a área de cobertura das sombras.
export function atualizarAreaSombras(directionalLight, tamanhoArea) {
    const metade = tamanhoArea / 2;
    const camera = directionalLight.shadow.camera;

    camera.left = -metade;
    camera.right = metade;
    camera.top = metade;
    camera.bottom = -metade;

    camera.updateProjectionMatrix();
}