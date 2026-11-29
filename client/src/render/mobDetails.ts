import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type Point = [number, number, number];
type AddPart = (bone: string, geometry: THREE.BufferGeometry, color: number) => void;

// Coordenadas da pose de repouso: origem no centro da base, unidades pela maior dimensão do GLB.
function tools(add: AddPart) {
  const rock = (bone: string, at: Point, size: Point, color: number, angle = 0) => {
    const geometry = new THREE.IcosahedronGeometry(1, 0);
    geometry.scale(...size).rotateZ(angle).translate(...at);
    add(bone, geometry, color);
  };
  const gem = (bone: string, at: Point, size: Point, color: number, angle = 0) => {
    const geometry = new THREE.OctahedronGeometry(1, 0);
    geometry.scale(...size).rotateZ(angle).translate(...at);
    add(bone, geometry, color);
  };
  const taper = (bone: string, start: Point, end: Point, base: number, tip: number, color: number) => {
    const from = new THREE.Vector3(...start);
    const to = new THREE.Vector3(...end);
    const direction = to.clone().sub(from);
    const rotation = new THREE.Quaternion().setFromUnitVectors(THREE.Object3D.DEFAULT_UP, direction.clone().normalize());
    const geometry = new THREE.CylinderGeometry(tip, base, direction.length(), 5);
    geometry.applyQuaternion(rotation).translate(...from.lerp(to, 0.5).toArray());
    add(bone, geometry, color);
  };
  const spike = (bone: string, start: Point, end: Point, radius: number, color: number) => {
    taper(bone, start, end, radius, 0, color);
  };
  const horn = (bone: string, start: Point, bend: Point, tip: Point, radius: number, color: number) => {
    taper(bone, start, bend, radius, radius * 0.57, color);
    spike(bone, bend, tip, radius * 0.61, color);
  };
  return { rock, gem, taper, spike, horn };
}

type Sculpt = (shape: ReturnType<typeof tools>) => void;
const sides = [{ sign: 1, bone: "L", kay: "l" }, { sign: -1, bone: "R", kay: "r" }] as const;
const ivory = 0xe8cb94;
const iron = 0x778798;
const gold = 0xdca454;

// Cada detalhe se prende ao osso que move a região. A forma do piso e a normalização
// continuam vindo do modelo original, inclusive para as criaturas que flutuam.
const sculpts: Record<string, Sculpt> = {
  // Zona 1: malhas refeitas inteiras em remake/zona1.ts
  // Zona 2: malhas refeitas inteiras em remake/zona2.ts e remake/esqueletos.ts
  // Zona 3: malhas refeitas inteiras em remake/zona3.ts e remake/esqueletos.ts
  // Chefes
  // chefes: malhas refeitas inteiras em remake/ (os detalhes antigos não encaixam mais)
};

type Details = { geometry: THREE.BufferGeometry; bones: string[] };
const cache = new Map<string, Details>();
const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.76, flatShading: true });

function buildDetails(root: THREE.Object3D, size: number, sculpt: Sculpt): Details {
  const bounds = new THREE.Box3().setFromObject(root, true);
  const center = bounds.getCenter(new THREE.Vector3());
  center.y = bounds.min.y;
  const transform = root.matrixWorld.clone().invert()
    .multiply(new THREE.Matrix4().makeTranslation(...center.toArray()))
    .scale(new THREE.Vector3(size, size, size));
  const geometries: THREE.BufferGeometry[] = [];
  const bones: string[] = [];

  sculpt(tools((bone, part, hex) => {
    if (!bones.includes(bone)) bones.push(bone);
    const joint = bones.indexOf(bone);
    const geometry = part.index ? part.toNonIndexed() : part;
    geometry.applyMatrix4(transform);
    const vertices = geometry.getAttribute("position").count;
    const indices = new Uint16Array(vertices * 4);
    const weights = new Float32Array(vertices * 4);
    const colors = new Float32Array(vertices * 3);
    const color = new THREE.Color(hex);
    for (let vertex = 0; vertex < vertices; vertex++) {
      indices[vertex * 4] = joint;
      weights[vertex * 4] = 1;
      color.toArray(colors, vertex * 3);
    }
    geometry.setAttribute("skinIndex", new THREE.BufferAttribute(indices, 4));
    geometry.setAttribute("skinWeight", new THREE.BufferAttribute(weights, 4));
    geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    geometries.push(geometry);
  }));

  return { geometry: mergeGeometries(geometries), bones };
}

/** Um draw por monstro, com geometria compartilhada. Os ossos vêm da instância já clonada. */
export function addEnemyDetails(
  type: string,
  { root, size, materials }: { root: THREE.Object3D; size: number; materials: THREE.MeshStandardMaterial[] },
) {
  const sculpt = sculpts[type];
  if (!sculpt) return;
  root.updateMatrixWorld(true);
  let details = cache.get(type);
  if (!details) {
    details = buildDetails(root, size, sculpt);
    cache.set(type, details);
  }
  const bones = details.bones.map((name) => root.getObjectByName(name));
  if (!bones.every((bone): bone is THREE.Bone => bone instanceof THREE.Bone)) return;

  const skin = new THREE.Skeleton(bones);
  const surface = material.clone();
  const mesh = new THREE.SkinnedMesh(details.geometry, surface);
  mesh.name = "MobDetails";
  mesh.frustumCulled = false;
  root.add(mesh);
  mesh.bind(skin);
  materials.push(surface);
  return skin;
}
