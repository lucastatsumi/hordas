// Dono: C — Fuzy (cenário)
// Bigorna do ferreiro (só visual).
import * as THREE from "three";

export function createAnvil(x: number, z: number) {
  const iron = new THREE.MeshStandardMaterial({ color: 0x3f4752, metalness: 0.7, roughness: 0.45, flatShading: true });
  const wood = new THREE.MeshStandardMaterial({ color: 0x6d4c2f, roughness: 0.9, flatShading: true });
  const part = (geo: THREE.BufferGeometry, material: THREE.Material, px: number, py: number) => {
    const mesh = new THREE.Mesh(geo, material);
    mesh.position.set(px, py, 0);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  };
  const anvil = new THREE.Group();
  anvil.add(
    part(new THREE.CylinderGeometry(0.45, 0.55, 0.55, 8), wood, 0, 0.28), // toco
    part(new THREE.BoxGeometry(0.45, 0.28, 0.35), iron, 0, 0.7),
    part(new THREE.BoxGeometry(1.1, 0.28, 0.5), iron, 0, 0.96),
    part(new THREE.ConeGeometry(0.17, 0.55, 8).rotateZ(-Math.PI / 2), iron, 0.82, 0.96), // bico
  );
  anvil.position.set(x, 0, z);
  anvil.rotation.y = 0.6;
  return anvil;
}
