// Dono: C — Fuzy (cliente 3D)
// Carrega os modelos .glb de client/public/models (CC0, ver CREDITOS.md) e cria cópias animáveis.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/examples/jsm/libs/meshopt_decoder.module.js";
import * as SkeletonUtils from "three/examples/jsm/utils/SkeletonUtils.js";
import { GAME_VERSION } from "../version";

export interface Asset {
  scene: THREE.Object3D;
  clips: THREE.AnimationClip[];
  height: number; // altura original (para normalizar o tamanho)
  size: number; // maior dimensão (largura, altura ou comprimento)
  minY: number; // onde ficam os pés
}

const loader = new GLTFLoader();
loader.setMeshoptDecoder(MeshoptDecoder);
const cache = new Map<string, Asset>();

// carrega tudo; se algum arquivo falhar, o jogo usa o modelo antigo feito em código
export async function loadAssets(paths: string[], onProgress?: (done: number, total: number) => void) {
  let done = 0;
  await Promise.all(
    [...new Set(paths)].map(async (path) => {
      try {
        const url = GAME_VERSION ? `${path}?v=${GAME_VERSION}` : path;
        const gltf = await loader.loadAsync(url);
        const scene = gltf.scene;
        scene.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(scene, true);
        const ext = box.getSize(new THREE.Vector3());
        cache.set(path, {
          scene,
          clips: gltf.animations,
          height: Math.max(0.001, ext.y),
          size: Math.max(0.001, ext.x, ext.y, ext.z),
          minY: box.min.y,
        });
      } catch (err) {
        console.warn("[assets] falhou:", path, err);
      }
      onProgress?.(++done, paths.length);
    }),
  );
}

export function getAsset(path: string) {
  return cache.get(path);
}

// cópia independente (com esqueleto próprio) e materiais próprios (para piscar sem afetar os outros)
export function instantiate(path: string, hide: string[] = []) {
  const asset = cache.get(path);
  if (!asset) return null;
  const root = SkeletonUtils.clone(asset.scene);
  const materials: THREE.MeshStandardMaterial[] = [];
  root.traverse((o) => {
    if (hide.includes(o.name)) o.visible = false;
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.frustumCulled = false; // a caixa de modelos animados nem sempre acompanha a animação
    const clone = (m: THREE.Material) => {
      const c = m.clone() as THREE.MeshStandardMaterial;
      if (c.emissive) materials.push(c);
      return c;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(clone) : clone(mesh.material);
  });
  return { root, materials, clips: asset.clips, height: asset.height, size: asset.size, minY: asset.minY };
}

// Cópia de um modelo parado (item no chão, adaga voando): centralizado e com a maior dimensão = `size`.
// Compartilha geometria e material com o original (barato); não mexa nos materiais da cópia.
export function instantiateStatic(path: string, size: number) {
  const asset = cache.get(path);
  if (!asset) return null;
  const inner = asset.scene.clone(true);
  const box = new THREE.Box3().setFromObject(inner);
  const center = box.getCenter(new THREE.Vector3());
  const k = size / asset.size;
  inner.position.copy(center).multiplyScalar(-k);
  inner.scale.multiplyScalar(k);
  inner.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.castShadow = true;
  });
  const holder = new THREE.Group();
  holder.add(inner);
  return holder;
}

// Muitas cópias de um modelo parado (árvore, pedra, barril...) com InstancedMesh: 1 desenho por peça do modelo.
// Cada item: posição no chão (x, z), giro e escala; `height` = altura do modelo com escala 1.
export function addInstanced(
  scene: THREE.Scene,
  path: string,
  items: { x: number; z: number; rot: number; scale: number }[],
  height: number,
  castShadow = true,
) {
  const asset = cache.get(path);
  if (!asset || items.length === 0) return false;
  asset.scene.updateMatrixWorld(true);
  const k = height / asset.height;
  const normalize = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(0, -asset.minY, 0));
  const place = items.map(({ x, z, rot, scale }) =>
    new THREE.Matrix4().compose(
      new THREE.Vector3(x, 0, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot),
      new THREE.Vector3(scale, scale, scale),
    ),
  );
  const m = new THREE.Matrix4();
  asset.scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const inst = new THREE.InstancedMesh(mesh.geometry, mesh.material, items.length);
    place.forEach((p, i) => inst.setMatrixAt(i, m.copy(p).multiply(normalize).multiply(mesh.matrixWorld)));
    inst.castShadow = castShadow;
    inst.receiveShadow = true;
    inst.computeBoundingSphere();
    scene.add(inst);
  });
  return true;
}

// acha uma animação pelo fim do nome (ignora "CharacterArmature|" etc.), na ordem de preferência
export function findClip(clips: THREE.AnimationClip[], names: string[]) {
  const short = (c: THREE.AnimationClip) => c.name.split("|").pop()!.toLowerCase();
  for (const n of names) {
    const want = n.toLowerCase();
    const hit = clips.find((c) => short(c) === want) ?? clips.find((c) => short(c).endsWith(want));
    if (hit) return hit;
  }
  return undefined;
}
