import { WORLD } from "./protocol";

// O cenário usa unidades 3D. A simulação usa pixels, com y no lugar de z.
export const SCENE_SCALE = 1 / 20;
export const SCENE_WIDTH = WORLD.width * SCENE_SCALE;
export const SCENE_HEIGHT = WORLD.height * SCENE_SCALE;
export const CENTER_CLEAR = 14;

interface SceneRandom { (): number; clone(): SceneRandom }

export function rng(seed: number): SceneRandom {
  const next = () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Object.assign(next, { clone: () => rng(seed) });
}

type Point = [x: number, z: number];
export type SceneItem = { x: number; z: number; rot: number; scale: number };
export type TreePosition = [x: number, z: number, scale: number, rot?: number];
export type LocalCircle = readonly [x: number, z: number, radius: number];

const W = SCENE_WIDTH;
const H = SCENE_HEIGHT;
const ROCKS = ["rock_medium", "rock_medium_2", "rock_medium_3"] as const;
// Bases aproximadas dos modelos, já na altura normalizada usada em cena.
const ROCK_BASES: LocalCircle[] = [[-0.10, 0.04, 0.72], [-0.05, 0.15, 0.67], [-0.05, 0.37, 0.69]];

export interface SolidBatch {
  name: string;
  height: number;
  items: SceneItem[];
  base: readonly LocalCircle[];
}

function rockBatch(index: number, height: number, items: SceneItem[]): SolidBatch {
  const [x, z, radius] = ROCK_BASES[index];
  return { name: ROCKS[index], height, items, base: [[x * height, z * height, radius * height]] };
}

export const CAMP_FIRE = { x: W / 2 + 4, z: H / 2 - 3, rot: 0, scale: 1 };

function createCamp() {
  const rand = rng(77);
  const at = (r: number, a: number): SceneItem =>
    ({ x: W / 2 + Math.cos(a) * r, z: H / 2 + Math.sin(a) * r, rot: -a + Math.PI / 2, scale: 1 });
  const scatter = (n: number) => Array.from({ length: n }, () => ({
    ...at(8 + rand() * 5, rand() * Math.PI * 2),
    rot: rand() * Math.PI * 2,
  }));
  const solids: SolidBatch[] = [
    { name: "bonfire", height: 1, items: [CAMP_FIRE], base: [[0, 0, 1.45]] },
    { name: "well", height: 2.6, items: [{ x: W / 2 - 5, z: H / 2 + 3, rot: 0.4, scale: 1 }], base: [[0, 0, 0.68]] },
    { name: "market_stand", height: 3, items: [at(11, 0.6)], base: [[-0.12, -0.95, 0.69], [-0.12, 0, 0.69], [-0.12, 0.95, 0.69]] },
    { name: "market_stand_2", height: 3, items: [at(11, 2.3)], base: [[0, -0.58, 1.15], [0, 0.58, 1.15]] },
    { name: "cart", height: 2, items: [at(12, 3.6)], base: [[0, -0.32, 0.54], [0, 0.42, 0.54]] },
    { name: "practice_dummy", height: 2, items: [at(10.5, 4.6), at(10.5, 4.95)], base: [[0, 0, 0.28]] },
    { name: "target", height: 2, items: [at(12, 5.6)], base: [[0, 0.38, 0.52]] },
    { name: "barrel", height: 1.1, items: scatter(7), base: [[0, 0, 0.42]] },
    { name: "crate", height: 0.9, items: scatter(6), base: [[0, 0, 0.45]] },
    { name: "hay", height: 0.9, items: scatter(4), base: [[0, 0, 0.31]] },
  ];
  const banners = [0, 1.57, 3.14, 4.71].map((a) => at(13.5, a + 0.78));
  return { solids, banners };
}

export const VILLAGE = { x0: -30, x1: 30, z0: -28, z1: -5 };
export const SCENE_PAD = 60;

function createOutskirts() {
  const rand = rng(1337);
  const forest: TreePosition[] = [];
  while (forest.length < 900) {
    const x = -SCENE_PAD + rand() * (W + SCENE_PAD * 2);
    const z = -SCENE_PAD + rand() * (H + SCENE_PAD * 2);
    if (x > -2 && x < W + 2 && z > -2 && z < H + 2) continue;
    if (x > W / 2 + VILLAGE.x0 - 5 && x < W / 2 + VILLAGE.x1 + 5 && z > VILLAGE.z0 && z < VILLAGE.z1 + 3) continue;
    forest.push([x, z, 0.8 + rand() * 0.9]);
  }
  for (const tree of forest) tree[3] = rand() * Math.PI * 2;

  const groups: SceneItem[][] = ROCKS.map(() => []);
  const push = (x: number, z: number) =>
    groups[Math.floor(rand() * ROCKS.length)].push({ x, z, rot: rand() * Math.PI * 2, scale: 0.9 + rand() * 0.8 });
  for (let x = 0; x <= W; x += 2.6) push(x, -1), push(x, H + 1);
  for (let z = 0; z <= H; z += 2.6) push(-1, z), push(W + 1, z);
  return { forest, border: groups.map((items, index) => rockBatch(index, 1.4, items)) };
}

function createLairs() {
  const rand = rng(55);
  const m = 380 * SCENE_SCALE;
  const centers: Point[] = [[m, m], [W - m, m], [m, H - m], [W - m, H - m]];
  const torches: SceneItem[] = [];
  const rocks: SceneItem[] = [];
  for (const [x, z] of centers) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      torches.push({ x: x + Math.cos(a) * 13, z: z + Math.sin(a) * 13, rot: 0, scale: 1 });
      rocks.push({ x: x + Math.cos(a + 0.4) * 14.5, z: z + Math.sin(a + 0.4) * 14.5, rot: rand() * 6.3, scale: 1.2 + rand() });
    }
  }
  const solids = ROCKS.map((_, i) => rockBatch(i, 1.8, rocks.filter((_, j) => j % 3 === i)));
  const accents = rng(808);
  const limit = (value: number, max: number) => Math.max(2, Math.min(max - 2, value));
  const scatter = ([x, z]: Point, count: number, minScale: number, spread: number): SceneItem[] =>
    Array.from({ length: count }, () => {
      const angle = accents() * Math.PI * 2;
      const distance = 16 + accents() * 6;
      return {
        x: limit(x + Math.cos(angle) * distance, W),
        z: limit(z + Math.sin(angle) * distance, H),
        rot: accents() * Math.PI * 2,
        scale: minScale + accents() * spread,
      };
    });
  const extraRocks = scatter(centers[1], 6, 0.9, 0.9);
  for (let i = 0; i < ROCKS.length; i++) solids.push(rockBatch(i, 1.3, extraRocks.filter((_, j) => j % ROCKS.length === i)));
  solids.push(
    { name: "dead_tree_3", height: 4.8, items: scatter(centers[2], 6, 0.8, 0.4), base: [[0, 0, 0.34]] },
    { name: "dead_tree_4", height: 4.4, items: scatter(centers[3], 6, 0.8, 0.4), base: [[0, 0, 0.34]] },
  );
  return { centers, torches, solids };
}

function createArena() {
  const rand = rng(4242);
  const taken: Point[] = [];
  const scatter = (n: number, minDist: number) => {
    const out: Point[] = [];
    for (let tries = 0; out.length < n && tries < n * 60; tries++) {
      const x = 6 + rand() * (W - 12);
      const z = 6 + rand() * (H - 12);
      if (Math.hypot(x - W / 2, z - H / 2) < CENTER_CLEAR) continue;
      if (taken.some(([tx, tz]) => Math.hypot(tx - x, tz - z) < minDist)) continue;
      const point: Point = [x, z];
      out.push(point);
      taken.push(point);
    }
    return out;
  };

  // Mantém as posições do cenário anterior à pintura das trilhas no terreno.
  for (let i = 0; i < 70 * 6; i++) rand();

  const ruins = scatter(9, 22).map(([x, z]) => {
    const rot = rand() * Math.PI;
    const tiles = [];
    for (let tx = -2; tx <= 2; tx++) {
      for (let tz = -2; tz <= 2; tz++) {
        if (rand() < 0.25) continue;
        tiles.push({ x: tx * 2, z: tz * 2, mossy: rand() < 0.3, rot: (rand() - 0.5) * 0.15 });
      }
    }
    const pillars = Array.from({ length: 6 }, (_, i) => {
      const angle = (i / 6) * Math.PI * 2;
      const fallen = rand() < 0.2;
      const height = fallen ? 3.5 : 1 + rand() * 4;
      const mossy = rand() < 0.4;
      return { x: Math.cos(angle) * 5.5, z: Math.sin(angle) * 5.5, height, mossy, fallen, rot: fallen ? rand() * 3 : 0 };
    });
    return { x, z, rot, tiles, pillars };
  });

  const ponds = scatter(6, 20).map(([x, z]) => {
    const radius = 3 + rand() * 2.5;
    const aspect = 0.7 + rand() * 0.3;
    const stones = Array.from({ length: 14 }, (_, i) => {
      const angle = (i / 14) * Math.PI * 2 + rand() * 0.3;
      return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius * aspect, scale: 0.3 + rand() * 0.4 };
    });
    const lilies = Array.from({ length: 4 }, () => ({ x: (rand() - 0.5) * radius, z: (rand() - 0.5) * radius * 0.6 }));
    return { x, z, radius, aspect, stones, lilies };
  });
  const fires = scatter(6, 18);
  for (const _ of fires) rand(); // fase da chama antiga

  const rocks: SceneItem[][] = ROCKS.map(() => []);
  const flowers: SceneItem[][] = [[], []];
  const mushrooms: SceneItem[] = [];
  for (const [x, z] of scatter(12, 12)) {
    const item = (spread: number, min: number, variation: number): SceneItem => ({
      x: x + (rand() - 0.5) * spread, z: z + (rand() - 0.5) * spread, rot: rand() * 6.3, scale: min + rand() * variation,
    });
    const count = 2 + Math.floor(rand() * 3);
    for (let i = 0; i < count; i++) rocks[Math.floor(rand() * 3)].push(item(2.5, 0.8, 0.9));
    for (let i = 0; i < 3; i++) flowers[Math.floor(rand() * 2)].push(item(4, 0.8, 0.5));
    if (rand() < 0.6) mushrooms.push(item(3, 0.8, 0.6));
  }

  const groves = scatter(14, 16);
  const trees: TreePosition[] = [];
  for (const [x, z] of groves) {
    const count = 2 + Math.floor(rand() * 4);
    for (let i = 0; i < count; i++) trees.push([x + (rand() - 0.5) * 7, z + (rand() - 0.5) * 7, 0.6 + rand() * 0.6]);
  }
  const treeRng = rand.clone();
  // Sete sorteios por árvore no cenário original com modelos (tipo, giro, escala, cor e inclinação).
  for (let i = 0; i < trees.length * 7; i++) rand();
  const logs = Array.from({ length: 40 }, () => {
    const [x, z] = scatter(1, 4)[0] ?? [rand() * W, rand() * H];
    return { x, z, length: 2 + rand() * 2.5, rot: rand() * Math.PI };
  });
  return { ruins, ponds, fires, rocks: rocks.map((items, i) => rockBatch(i, 1.6, items)), flowers, mushrooms, groves, trees, treeRandom: () => treeRng.clone(), logs };
}

export const OUTSKIRTS = createOutskirts();
export const CAMP = createCamp();
export const LAIRS = createLairs();
export const ARENA = createArena();
