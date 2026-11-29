// Dono: C — Fuzy (UI)
// Ícones do inventário: desenha o modelo 3D do item numa imagem pequena (uma vez só, fica guardada).
import * as THREE from "three";
import { instantiateStatic } from "./assets";
import { tintObject } from "./materialTint";

export const itemModelPath = (model: string) => `/models/items/${model}.glb`;

const SIZE = 96;
const cache = new Map<string, string>();
let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene;
let camera: THREE.PerspectiveCamera;

function setup() {
  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  renderer.setSize(SIZE, SIZE);
  renderer.setClearColor(0x000000, 0);
  scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 2.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2);
  sun.position.set(2, 3, 4);
  scene.add(sun);
  camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
  camera.position.set(0, 0.6, 4.2);
  camera.lookAt(0, 0, 0);
}

// retorna uma imagem (data URL) ou undefined se o modelo não existe / não carregou
export function itemIcon(model?: string, material?: string) {
  if (!model) return undefined;
  const key = `${model}|${material ?? ""}`;
  const hit = cache.get(key);
  if (hit) return hit;
  const obj = instantiateStatic(itemModelPath(model), 1.9);
  if (!obj) return undefined;
  const copies = tintObject(obj, material);
  try {
    if (!renderer) setup();
    obj.rotation.set(0.35, -0.6, 0.15); // de leve na diagonal, fica mais bonito
    scene.add(obj);
    renderer!.render(scene, camera);
    const url = renderer!.domElement.toDataURL("image/png");
    scene.remove(obj);
    cache.set(key, url);
    return url;
  } catch {
    return undefined;
  } finally {
    for (const copy of copies) copy.dispose();
  }
}
