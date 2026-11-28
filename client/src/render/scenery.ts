// Dono: C — Fuzy (cenário)
// Cenário medieval com modelos .glb (CC0): árvores da arena, pedras da borda, acampamento no centro e vila fora do mapa.
// Tudo é só enfeite (o servidor não tem colisão). Se os modelos não carregarem, stage.ts usa o cenário antigo.
import * as THREE from "three";
import { addInstanced, getAsset } from "./assets";

const P = "/models/scenery/";
const f = (n: string) => P + n + ".glb";

export const SCENERY_FILES = [
  "tree", "tree_2", "tree_5", "pine_2", "pine_3", "twisted_tree", "dead_tree",
  "rock_medium", "rock_medium_2", "rock_medium_3",
  "bush", "bush_with_flowers", "fern", "flower_group", "flower_group_2", "mushroom",
  "bonfire", "well", "barrel", "crate", "hay", "cart", "market_stand", "market_stand_2", "banner",
  "practice_dummy", "target", "fence", "guard_tower",
  "fantasy_house", "fantasy_house_2", "fantasy_house_3", "fantasy_inn", "blacksmith", "bell_tower",
].map(f);

export const hasScenery = () => !!getAsset(f("tree"));

type Item = { x: number; z: number; rot: number; scale: number };

// árvores da arena: sorteia o tipo de cada uma (pinheiros e árvores comuns mais frequentes)
export function addSceneryTrees(scene: THREE.Scene, rand: () => number, positions: [number, number, number][]) {
  const kinds: [string, number, number][] = [
    // [modelo, peso, altura]
    ["tree", 3, 6],
    ["tree_2", 3, 6.5],
    ["tree_5", 2, 5.5],
    ["pine_2", 3, 7],
    ["pine_3", 2, 7.5],
    ["twisted_tree", 1, 6],
    ["dead_tree", 1, 5],
  ];
  const total = kinds.reduce((s, k) => s + k[1], 0);
  const groups = new Map<string, Item[]>();
  for (const [x, z, s] of positions) {
    let roll = rand() * total;
    const kind = kinds.find((k) => (roll -= k[1]) <= 0) ?? kinds[0];
    const list = groups.get(kind[0]) ?? [];
    list.push({ x, z, rot: rand() * Math.PI * 2, scale: s });
    groups.set(kind[0], list);
  }
  for (const [name, list] of groups) {
    const h = kinds.find((k) => k[0] === name)![2];
    addInstanced(scene, f(name), list, h);
  }
}

// pedras marcando a borda da arena
export function addSceneryBorderRocks(scene: THREE.Scene, rand: () => number, W: number, H: number) {
  const names = ["rock_medium", "rock_medium_2", "rock_medium_3"];
  const groups: Item[][] = names.map(() => []);
  const push = (x: number, z: number) =>
    groups[Math.floor(rand() * names.length)].push({ x, z, rot: rand() * Math.PI * 2, scale: 0.9 + rand() * 0.8 });
  for (let i = 0; i <= W; i += 2.6) push(i, -1), push(i, H + 1);
  for (let i = 0; i <= H; i += 2.6) push(-1, i), push(W + 1, i);
  names.forEach((n, i) => addInstanced(scene, f(n), groups[i], 1.4));
}

// acampamento no meio da arena (onde todo mundo nasce): fogueira com luz, poço, barracas e tralhas em volta
export function addCamp(scene: THREE.Scene, rand: () => number, cx: number, cz: number) {
  const animated: ((t: number) => void)[] = [];
  const at = (r: number, a: number): Item => ({ x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r, rot: -a + Math.PI / 2, scale: 1 });

  addInstanced(scene, f("bonfire"), [{ x: cx + 4, z: cz - 3, rot: 0, scale: 1 }], 1.0);
  const fire = new THREE.PointLight(0xff9a3c, 12, 14, 1.6);
  fire.position.set(cx + 4, 1.2, cz - 3);
  fire.userData.fogueira = { y: 0.25, s: 1.4 }; // chama/brasas em mapa/ambiente.ts
  scene.add(fire);
  animated.push((t) => (fire.intensity = 10 + Math.sin(t * 13) * 2 + Math.sin(t * 7.3) * 1.5));

  addInstanced(scene, f("well"), [{ x: cx - 5, z: cz + 3, rot: 0.4, scale: 1 }], 2.6);
  addInstanced(scene, f("market_stand"), [at(11, 0.6)], 3);
  addInstanced(scene, f("market_stand_2"), [at(11, 2.3)], 3);
  addInstanced(scene, f("cart"), [at(12, 3.6)], 2);
  addInstanced(scene, f("practice_dummy"), [at(10.5, 4.6), at(10.5, 4.95)], 2);
  addInstanced(scene, f("target"), [at(12, 5.6)], 2);
  addInstanced(scene, f("banner"), [0, 1.57, 3.14, 4.71].map((a) => at(13.5, a + 0.78)), 3.2);

  const scatter = (name: string, n: number, h: number) =>
    addInstanced(
      scene,
      f(name),
      Array.from({ length: n }, () => ({ ...at(8 + rand() * 5, rand() * Math.PI * 2), rot: rand() * Math.PI * 2 })),
      h,
    );
  scatter("barrel", 7, 1.1);
  scatter("crate", 6, 0.9);
  scatter("hay", 4, 0.9);
  return animated;
}

// vila fora do mapa (atrás das pedras do norte), só paisagem
export const VILLAGE = { x0: -30, x1: 30, z0: -28, z1: -5 }; // relativo ao centro em x; z absoluto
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

// arbustos espalhados (troca os antigos feitos em código)
export function addSceneryBushes(scene: THREE.Scene, rand: () => number, positions: [number, number, number][]) {
  const kinds: [string, number][] = [
    ["bush", 1.3],
    ["bush_with_flowers", 1.3],
    ["fern", 0.9],
  ];
  const groups: Item[][] = kinds.map(() => []);
  for (const [x, z, s] of positions) groups[Math.floor(rand() * kinds.length)].push({ x, z, rot: rand() * Math.PI * 2, scale: s });
  kinds.forEach(([name, h], i) => addInstanced(scene, f(name), groups[i], h, false));
}

// montinhos de pedra com flores e cogumelos (no lugar dos cristais, que não combinavam com o tema medieval)
export function addSceneryRockClusters(scene: THREE.Scene, rand: () => number, centers: [number, number][]) {
  const rocks: Item[][] = [[], [], []];
  const flowers: Item[][] = [[], []];
  const mushrooms: Item[] = [];
  for (const [cx, cz] of centers) {
    const n = 2 + Math.floor(rand() * 3);
    for (let i = 0; i < n; i++) {
      rocks[Math.floor(rand() * 3)].push({ x: cx + (rand() - 0.5) * 2.5, z: cz + (rand() - 0.5) * 2.5, rot: rand() * 6.3, scale: 0.8 + rand() * 0.9 });
    }
    for (let i = 0; i < 3; i++) {
      flowers[Math.floor(rand() * 2)].push({ x: cx + (rand() - 0.5) * 4, z: cz + (rand() - 0.5) * 4, rot: rand() * 6.3, scale: 0.8 + rand() * 0.5 });
    }
    if (rand() < 0.6) mushrooms.push({ x: cx + (rand() - 0.5) * 3, z: cz + (rand() - 0.5) * 3, rot: rand() * 6.3, scale: 0.8 + rand() * 0.6 });
  }
  ["rock_medium", "rock_medium_2", "rock_medium_3"].forEach((n, i) => addInstanced(scene, f(n), rocks[i], 1.6));
  ["flower_group", "flower_group_2"].forEach((n, i) => addInstanced(scene, f(n), flowers[i], 0.6, false));
  addInstanced(scene, f("mushroom"), mushrooms, 0.7);
}

// covis dos chefes nos 4 cantos (mesmas posições do servidor: 380 px dos cantos): tochas e pedras em roda
export function addBossLairs(scene: THREE.Scene, rand: () => number, W: number, H: number) {
  const m = 380 / 20; // px -> unidades (S = 1/20)
  const lairs: [number, number][] = [
    [m, m],
    [W - m, m],
    [m, H - m],
    [W - m, H - m],
  ];
  const torches: Item[] = [];
  const rocks: Item[] = [];
  for (const [cx, cz] of lairs) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      torches.push({ x: cx + Math.cos(a) * 13, z: cz + Math.sin(a) * 13, rot: 0, scale: 1 });
      rocks.push({ x: cx + Math.cos(a + 0.4) * 14.5, z: cz + Math.sin(a + 0.4) * 14.5, rot: rand() * 6.3, scale: 1.2 + rand() });
    }
    const light = new THREE.PointLight(0xff7043, 18, 30, 1.5);
    light.position.set(cx, 3, cz);
    scene.add(light);
  }
  addInstanced(scene, "/models/props/torch_lit.glb", torches, 2.2);
  ["rock_medium", "rock_medium_2", "rock_medium_3"].forEach((n, i) =>
    addInstanced(scene, f(n), rocks.filter((_, j) => j % 3 === i), 1.8),
  );
}
