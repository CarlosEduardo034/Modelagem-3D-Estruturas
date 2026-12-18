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

    directionalLight.shadow.mapSize.width = 2048;
    directionalLight.shadow.mapSize.height = 2048;

    directionalLight.shadow.camera.left = -20;
    directionalLight.shadow.camera.right = 20;
    directionalLight.shadow.camera.top = 20;
    directionalLight.shadow.camera.bottom = -20;

    directionalLight.shadow.camera.near = 0.1;
    directionalLight.shadow.camera.far = 100;

    directionalLight.shadow.bias = -0.0001;
    directionalLight.shadow.normalBias = 0.02;

    scene.add(directionalLight);
    scene.add(directionalLight.target);

    return {
        ambientLight,
        directionalLight
    };
}