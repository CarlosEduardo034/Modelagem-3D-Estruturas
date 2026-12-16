import { OrbitControls } from 'three/addons/controls/OrbitControls.js';

export function adicionarControles(camera, renderer) {
    const controls = new OrbitControls(
        camera,
        renderer.domElement
    );

    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.minDistance = 3;
    controls.maxDistance = 100;
    controls.maxPolarAngle = Math.PI / 2.05;
    return controls;
}