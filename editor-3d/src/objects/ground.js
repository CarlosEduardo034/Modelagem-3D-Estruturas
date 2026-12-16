import * as THREE from 'three';

export function criarChao(scene) {

    // Chão
    const geometry = new THREE.PlaneGeometry(30, 30);

    const material = new THREE.MeshStandardMaterial({
        color: 0xf5f5f5,
        roughness: 1
    });

    const floor = new THREE.Mesh(geometry, material);

    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.05;
    floor.receiveShadow = true;

    scene.add(floor);

    // Grade de referência
    const grid = new THREE.GridHelper(
        30,
        60,
        0x555555,
        0xb5b5b5
    );

    grid.position.y = 0.01;

    // Configuração do material da grade
    grid.material.transparent = true;
    grid.material.opacity = 0.8;
    grid.material.depthWrite = false;

    grid.renderOrder = 1;

    scene.add(grid);
}