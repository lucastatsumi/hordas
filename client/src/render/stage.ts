// Dono: Amigo C (cenário 3D)
import * as THREE from "three";
import {
  addBossLairs,
  addCamp,
  addSceneryBushes,
  addSceneryRockClusters,
  addSceneryTrees,
  addSolidBatches,
  addVillage,
  hasScenery,
} from "./scenery";
import { ARENA, CENTER_CLEAR, OUTSKIRTS, rng, SCENE_HEIGHT, SCENE_PAD, SCENE_SCALE, SCENE_WIDTH, type TreePosition } from "../../../shared/src/scenery";
import { createTerrain, terrainHeight, terrainTrails } from "../mapa/terreno";
import { criarAtmosfera } from "../mapa/luz";
import { addVegetacao, registrarLocal } from "../mapa/vegetacao";
import { criarAmbiente } from "../mapa/ambiente";
import { criarTemas } from "../mapa/tema";
import { addMapFeature } from "../hud/mapFeatures";

// O servidor usa pixels (0..3000). No 3D, 1 unidade = 20 px.
export const S = SCENE_SCALE;
export const W = SCENE_WIDTH;
export const H = SCENE_HEIGHT;

export interface Stage {
  follow(x: number, z: number): void;
  update(t: number): void;
  setRoom(index: number): void; // troca o cenário (mapa/tema.ts)
}

export function createStage(scene: THREE.Scene): Stage {
  // céu, neblina, sol e sombras: client/src/mapa/luz.ts
  const atmosfera = criarAtmosfera(scene);

  createTerrain(scene, SCENE_PAD); // chão com grama, trilhas e morros (client/src/mapa/terreno.ts)
  // minimapa: as trilhas vêm do terreno; ruínas, lagos e bosques são registrados em addProps
  terrainTrails().forEach((pts, trail) => pts.forEach((p) => addMapFeature({ kind: "trilha", trail, x: p.x / S, y: p.z / S })));

  addTrees(scene, rng(1337), OUTSKIRTS.forest);
  addSolidBatches(scene, OUTSKIRTS.border);
  const animated = addProps(scene, rng(4242));
  addCamp(scene);
  if (hasScenery()) addVillage(scene, rng(99), W / 2);
  addBossLairs(scene);
  const vegetacao = addVegetacao(scene, W, H); // grama, flores, pedrinhas e detalhes (mapa/vegetacao.ts)
  animated.push((t) => vegetacao.update(t));

  const ambiente = criarAmbiente(scene); // água, fogueiras, cristais e partículas (mapa/ambiente.ts)

  const setRoom = criarTemas(scene); // depois de montar tudo: só o cenário muda de cor

  return {
    setRoom,
    follow(x, z) {
      atmosfera.follow(x, z);
      ambiente.follow(x, z);
    },
    update(t) {
      for (const fn of animated) fn(t);
      ambiente.update(t);
    },
  };
}

function addProps(scene: THREE.Scene, rand: () => number) {
  const animated: ((t: number) => void)[] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const color = new THREE.Color();

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xb0a99f, roughness: 0.95, flatShading: true });
  const mossyMat = new THREE.MeshStandardMaterial({ color: 0x8f9a7a, roughness: 1, flatShading: true });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6d4c2f, roughness: 0.9, flatShading: true });

  // --- ruínas: pilares (alguns quebrados/caídos) em volta de um piso de pedra ---
  const pillarGeo = new THREE.CylinderGeometry(0.55, 0.65, 1, 8).translate(0, 0.5, 0);
  const tileGeo = new THREE.BoxGeometry(1, 0.15, 1);
  for (const { x: cx, z: cz, rot, tiles, pillars } of ARENA.ruins) {
    const ruin = new THREE.Group();
    ruin.position.set(cx, 0, cz);
    ruin.rotation.y = rot;
    registrarLocal("ruina", cx, cz, 6);
    for (const data of tiles) {
      const tile = new THREE.Mesh(tileGeo, data.mossy ? mossyMat : stoneMat);
      tile.scale.set(1.9, 1, 1.9);
      tile.position.set(data.x, 0.05, data.z);
      tile.rotation.y = data.rot;
      tile.receiveShadow = true;
      ruin.add(tile);
    }
    for (const data of pillars) {
      const pillar = new THREE.Mesh(pillarGeo, data.mossy ? mossyMat : stoneMat);
      pillar.scale.set(1, data.height, 1);
      pillar.position.set(data.x, 0, data.z);
      if (data.fallen) {
        pillar.rotation.z = Math.PI / 2;
        pillar.rotation.y = data.rot;
        pillar.position.y = 0.6;
      }
      pillar.castShadow = pillar.receiveShadow = true;
      ruin.add(pillar);
    }
    scene.add(ruin);
    addMapFeature({ kind: "ruina", x: cx / S, y: cz / S, r: 6.5 / S }); // minimapa
  }

  // --- lagos ---
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x3fa9d6,
    roughness: 0.05,
    metalness: 0.2,
    transparent: true,
    opacity: 0.85,
  });
  const lilyMat = new THREE.MeshStandardMaterial({ color: 0x4caf50, flatShading: true });
  const shoreGeo = new THREE.DodecahedronGeometry(1, 0);
  for (const { x: cx, z: cz, radius: r, aspect, stones, lilies } of ARENA.ponds) {
    const pond = new THREE.Group();
    pond.position.set(cx, 0, cz);
    registrarLocal("lago", cx, cz, r + 0.4);
    const water = new THREE.Mesh(new THREE.CircleGeometry(r, 28).rotateX(-Math.PI / 2), waterMat);
    water.position.y = 0.04;
    water.scale.set(1, 1, aspect);
    water.receiveShadow = true;
    water.userData.agua = true; // vira água estilizada em mapa/agua.ts
    pond.add(water);
    for (const { x, z, scale: s } of stones) {
      const rock = new THREE.Mesh(shoreGeo, stoneMat);
      rock.scale.set(s, s * 0.6, s);
      rock.position.set(x, s * 0.2, z);
      rock.castShadow = true;
      pond.add(rock);
    }
    for (const { x, z } of lilies) {
      const lily = new THREE.Mesh(new THREE.CircleGeometry(0.35, 8).rotateX(-Math.PI / 2), lilyMat);
      lily.position.set(x, 0.06, z);
      pond.add(lily);
    }
    scene.add(pond);
    addMapFeature({ kind: "lago", x: cx / S, y: cz / S, rx: r / S, ry: (r * water.scale.z) / S }); // minimapa
    animated.push((t) => (waterMat.color.setHSL(0.55, 0.6, 0.52 + Math.sin(t * 1.5) * 0.02)));
  }

  // --- fogueiras (a chama, as brasas e a luz tremendo ficam em mapa/ambiente.ts) ---
  const logGeo = new THREE.CylinderGeometry(0.15, 0.15, 1.4, 6);
  for (const [cx, cz] of ARENA.fires) {
    const fire = new THREE.Group();
    fire.position.set(cx, 0, cz);
    registrarLocal("fogueira", cx, cz, 2.6);
    fire.userData.fogueira = { y: 0.2, s: 1 }; // chama/brasas em mapa/ambiente.ts
    for (let i = 0; i < 4; i++) {
      const log = new THREE.Mesh(logGeo, woodMat);
      log.rotation.z = Math.PI / 2;
      log.rotation.y = (i / 4) * Math.PI;
      log.position.y = 0.15;
      log.castShadow = true;
      fire.add(log);
    }
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const stone = new THREE.Mesh(shoreGeo, stoneMat);
      stone.scale.setScalar(0.25);
      stone.position.set(Math.cos(a) * 0.9, 0.1, Math.sin(a) * 0.9);
      fire.add(stone);
    }
    const light = new THREE.PointLight(0xff8f00, 18, 12, 1.6); // uma luz só por fogueira; ambiente.ts faz ela tremer
    light.position.y = 1.2;
    fire.add(light);
    // logs sentados em volta
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 2.2, 7), woodMat);
    seat.rotation.z = Math.PI / 2;
    seat.position.set(0, 0.3, 2.2);
    seat.castShadow = true;
    fire.add(seat);
    scene.add(fire);
  }

  addSceneryRockClusters(scene);

  // --- árvores soltas na arena (em grupinhos) ---
  for (const [cx, cz] of ARENA.groves) {
    addMapFeature({ kind: "bosque", x: cx / S, y: cz / S, r: 4.5 / S });
  }
  if (hasScenery()) addSceneryTrees(scene, ARENA.treeRandom(), ARENA.trees);
  else addTrees(scene, rand, ARENA.trees);

  // --- troncos caídos ---
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.4, 1, 8);
  const logs = new THREE.InstancedMesh(trunkGeo, woodMat, ARENA.logs.length);
  ARENA.logs.forEach(({ x, z, length, rot }, i) => {
    const e = new THREE.Euler(0, rot, Math.PI / 2);
    m.compose(new THREE.Vector3(x, 0.35, z), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(1, length, 1));
    logs.setMatrixAt(i, m);
  });
  logs.castShadow = logs.receiveShadow = true;
  scene.add(logs);

  // --- arbustos (com os modelos .glb: arbustos, arbustos com flores e samambaias) ---
  if (hasScenery()) {
    const spots: [number, number, number][] = [];
    while (spots.length < 220) {
      const x = rand() * W;
      const z = rand() * H;
      if (Math.hypot(x - W / 2, z - H / 2) >= CENTER_CLEAR) spots.push([x, z, 0.7 + rand() * 0.6]);
    }
    addSceneryBushes(scene, rand, spots);
  }
  const bushes = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.9 }),
    260,
  );
  for (let i = 0; i < bushes.count; i++) {
    let x = 0;
    let z = 0;
    do {
      x = rand() * W;
      z = rand() * H;
    } while (Math.hypot(x - W / 2, z - H / 2) < CENTER_CLEAR);
    const s = 0.5 + rand() * 0.7;
    q.setFromAxisAngle(up, rand() * 6);
    m.compose(new THREE.Vector3(x, s * 0.45, z), q, new THREE.Vector3(s * 1.2, s * 0.8, s * 1.2));
    bushes.setMatrixAt(i, m);
    bushes.setColorAt(i, color.setHSL(0.26 + rand() * 0.08, 0.5, 0.25 + rand() * 0.12));
  }
  bushes.castShadow = true;
  if (!hasScenery()) scene.add(bushes);

  // --- cogumelos pequenos de enfeite (só no cenário sem .glb: com os modelos, mapa/vegetacao.ts põe cogumelos) ---
  const capGeo = new THREE.SphereGeometry(0.22, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.28, 0);
  const stemGeo = new THREE.CylinderGeometry(0.06, 0.08, 0.3, 6).translate(0, 0.15, 0);
  const caps = new THREE.InstancedMesh(capGeo, new THREE.MeshStandardMaterial({ flatShading: true }), 220);
  const stems = new THREE.InstancedMesh(stemGeo, new THREE.MeshStandardMaterial({ color: 0xf5e6c8 }), 220);
  const capColors = [0xe53935, 0xff7043, 0xfdd835, 0x8d6e63];
  for (let i = 0; i < caps.count; i++) {
    const s = 0.7 + rand() * 1.2;
    m.compose(new THREE.Vector3(rand() * W, 0, rand() * H), q.setFromAxisAngle(up, rand() * 6), new THREE.Vector3(s, s, s));
    caps.setMatrixAt(i, m);
    stems.setMatrixAt(i, m);
    caps.setColorAt(i, color.setHex(capColors[Math.floor(rand() * capColors.length)]));
  }
  if (!hasScenery()) scene.add(caps, stems);

  return animated;
}

function addTrees(scene: THREE.Scene, rand: () => number, positions: TreePosition[]) {
  const trunkGeo = new THREE.CylinderGeometry(0.25, 0.38, 1.6, 6).translate(0, 0.8, 0);
  const leaf1 = new THREE.ConeGeometry(1.7, 3, 7).translate(0, 2.9, 0);
  const leaf2 = new THREE.ConeGeometry(1.25, 2.3, 7).translate(0, 4.2, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x7a4e2d, flatShading: true }), positions.length);
  const leaves1 = new THREE.InstancedMesh(leaf1, new THREE.MeshStandardMaterial({ flatShading: true }), positions.length);
  const leaves2 = new THREE.InstancedMesh(leaf2, new THREE.MeshStandardMaterial({ flatShading: true }), positions.length);

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const color = new THREE.Color();
  positions.forEach(([x, z, s, rot], i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot ?? rand() * Math.PI * 2);
    m.compose(new THREE.Vector3(x, terrainHeight(x, z) - 0.1, z), q, new THREE.Vector3(s, s, s));
    trunks.setMatrixAt(i, m);
    leaves1.setMatrixAt(i, m);
    leaves2.setMatrixAt(i, m);
    color.setHSL(0.27 + rand() * 0.08, 0.5 + rand() * 0.2, 0.28 + rand() * 0.12);
    leaves1.setColorAt(i, color);
    leaves2.setColorAt(i, color.offsetHSL(0, 0, 0.05));
  });
  for (const mesh of [trunks, leaves1, leaves2]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  }
}
