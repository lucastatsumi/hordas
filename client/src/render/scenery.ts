// Dono: C — Fuzy (cenário)
// Cenário medieval com modelos .glb (CC0): árvores da arena, pedras da borda, acampamento no centro e vila fora do mapa.
// A posição dos sólidos vem do mesmo cenário compartilhado que o servidor usa.
import * as THREE from "three";
import { ARENA, CAMP, CAMP_FIRE, LAIRS, VILLAGE, type SceneItem, type SolidBatch, type TreePosition } from "../../../shared/src/scenery";
import { addInstanced, getAsset } from "./assets";
import { VEGETACAO_FILES, addArbustosVariados, addArvoresVariadas } from "../mapa/vegetacao";

const P = "/models/scenery/";
const f = (n: string) => P + n + ".glb";

export const SCENERY_FILES = [
  "tree", "tree_2", "tree_5", "pine_2", "pine_3", "twisted_tree", "dead_tree",
  "rock_medium", "rock_medium_2", "rock_medium_3",
  "bush", "bush_with_flowers", "fern", "flower_group", "flower_group_2", "mushroom",
  "bonfire", "well", "barrel", "crate", "hay", "cart", "market_stand", "market_stand_2", "banner",
  "practice_dummy", "target", "fence", "guard_tower",
  "fantasy_house", "fantasy_house_2", "fantasy_house_3", "fantasy_inn", "blacksmith", "bell_tower",
].map(f).concat(VEGETACAO_FILES);

export const hasScenery = () => !!getAsset(f("tree"));

type Item = SceneItem;

// árvores da arena: tipos, tamanhos, cores e inclinação variados, balançando com o vento (ver mapa/vegetacao.ts)
export function addSceneryTrees(scene: THREE.Scene, rand: () => number, positions: TreePosition[]) {
  addArvoresVariadas(scene, rand, positions);
}

// Os substitutos deixam os sólidos visíveis mesmo se algum modelo falhar.
export function addSolidBatches(scene: THREE.Scene, batches: SolidBatch[]) {
  for (const { name, height, items, base } of batches) {
    if (addInstanced(scene, f(name), items, height) || !items.length) continue;
    const rock = name.startsWith("rock_");
    const geometry = rock ? new THREE.DodecahedronGeometry(1) : new THREE.CylinderGeometry(0.85, 1, 1, 8);
    const material = new THREE.MeshStandardMaterial({ color: rock || name === "well" ? 0x8b857b : 0x856844, flatShading: true });
    const mesh = new THREE.InstancedMesh(geometry, material, items.length * base.length);
    const dummy = new THREE.Object3D();
    let i = 0;
    for (const item of items) {
      const cos = Math.cos(item.rot);
      const sin = Math.sin(item.rot);
      for (const [x, z, radius] of base) {
        const h = height * item.scale;
        dummy.position.set(item.x + (x * cos + z * sin) * item.scale, h / 2, item.z + (z * cos - x * sin) * item.scale);
        dummy.scale.set(radius * item.scale, rock ? h / 2 : h, radius * item.scale);
        dummy.updateMatrix();
        mesh.setMatrixAt(i++, dummy.matrix);
      }
    }
    mesh.castShadow = mesh.receiveShadow = true;
    scene.add(mesh);
  }
}

export function addCamp(scene: THREE.Scene) {
  addSolidBatches(scene, CAMP.solids);
  addInstanced(scene, f("banner"), CAMP.banners, 3.2);
  const fire = new THREE.PointLight(0xff9a3c, 12, 14, 1.6);
  fire.position.set(CAMP_FIRE.x, 1.2, CAMP_FIRE.z);
  fire.userData.fogueira = { y: 0.25, s: 1.4 }; // chama/brasas e a luz tremendo: mapa/ambiente.ts
  scene.add(fire);
}

// vila fora do mapa (atrás das pedras do norte), só paisagem
export function addVillage(scene: THREE.Scene, rand: () => number, cx: number) {
  const houses: [string, number][] = [
    ["fantasy_house", 5],
    ["fantasy_inn", 7],
    ["blacksmith", 5.5],
    ["fantasy_house_2", 6],
    ["bell_tower", 10],
    ["fantasy_house_3", 6.5],
    ["fantasy_house", 5],
  ];
  houses.forEach(([name, h], i) => {
    const x = cx + (i - (houses.length - 1) / 2) * 8.5 + (rand() - 0.5) * 2;
    const z = -10 - (i % 2) * 7 - rand() * 3;
    addInstanced(scene, f(name), [{ x, z, rot: Math.PI + (rand() - 0.5) * 0.4, scale: 1 }], h);
  });
  // cerca e torres de guarda na frente da vila
  const fence: Item[] = [];
  for (let x = cx + VILLAGE.x0; x <= cx + VILLAGE.x1; x += 2) fence.push({ x, z: -4.5, rot: 0, scale: 1 });
  addInstanced(scene, f("fence"), fence, 1.1);
  addInstanced(
    scene,
    f("guard_tower"),
    [
      { x: cx + VILLAGE.x0 - 2, z: -6, rot: 0, scale: 1 },
      { x: cx + VILLAGE.x1 + 2, z: -6, rot: 0, scale: 1 },
    ],
    7,
  );
}

// arbustos espalhados (troca os antigos feitos em código), com variação e vento (ver mapa/vegetacao.ts)
export function addSceneryBushes(scene: THREE.Scene, rand: () => number, positions: [number, number, number][]) {
  addArbustosVariados(scene, rand, positions);
}

// Montinhos de pedra com flores e cogumelos.
export function addSceneryRockClusters(scene: THREE.Scene) {
  addSolidBatches(scene, ARENA.rocks);
  ["flower_group", "flower_group_2"].forEach((n, i) => addInstanced(scene, f(n), ARENA.flowers[i], 0.6, false));
  addInstanced(scene, f("mushroom"), ARENA.mushrooms, 0.7);
}

export function addBossLairs(scene: THREE.Scene) {
  addSolidBatches(scene, LAIRS.solids);
  addInstanced(scene, "/models/props/torch_lit.glb", LAIRS.torches, 2.2);
  for (const [x, z] of LAIRS.centers) {
    const light = new THREE.PointLight(0xff7043, 18, 30, 1.5);
    light.position.set(x, 3, z);
    scene.add(light);
  }
}
