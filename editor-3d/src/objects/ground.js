import * as THREE from 'three';

export function criarChao(scene, tamanho = 30) {

    const espacamentoGrade = 0.5;

    if (!Number.isFinite(tamanho) ||
        tamanho <= 0 ||
        Math.abs(tamanho / espacamentoGrade - Math.round(tamanho / espacamentoGrade)) > 0.000001
    ) {
        throw new Error(
            'O tamanho do plano deve ser positivo e múltiplo de 0,5 metro.'
        );
    }

    // Grupo que reúne o chão e a grade.
    const grupoChao = new THREE.Group();

    // Chão
    const geometry = new THREE.PlaneGeometry(tamanho, tamanho);

    const material = new THREE.MeshStandardMaterial({
        color: 0xf5f5f5,
        roughness: 1
    });

    const floor = new THREE.Mesh(geometry, material);

    floor.rotation.x = -Math.PI / 2;
    floor.position.y = -0.05;
    floor.receiveShadow = true;

    grupoChao.add(floor);

    // Grade de referência
    const divisoes = tamanho / espacamentoGrade;

    const grid = new THREE.GridHelper(
        tamanho,
        divisoes,
        0x555555,
        0xb5b5b5
    );

    grid.position.y = 0.01;

    grid.material.transparent = true;
    grid.material.opacity = 0.8;
    grid.material.depthWrite = false;

    grid.renderOrder = 1;

    grupoChao.add(grid);

    scene.add(grupoChao);

    return grupoChao;
}