// Dono: Amigo C (cenário 3D)
import * as THREE from "three";
import {
  VILLAGE,
  addBossLairs,
  addCamp,
  addSceneryBorderRocks,
  addSceneryBushes,
  addSceneryRockClusters,
  addSceneryTrees,
  addVillage,
  hasScenery,
} from "./scenery";
import { WORLD } from "../../../shared/src/protocol";
import { addMapFeature } from "../hud/mapFeatures";

// O servidor usa pixels (0..3000). No 3D, 1 unidade = 20 px.
export const S = 1 / 20;
export const W = WORLD.width * S;
export const H = WORLD.height * S;

const SKY = 0xa8d8f0;

// Gerador aleatório com semente: todos os jogadores veem o MESMO cenário
export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Stage {
  follow(x: number, z: number): void;
  update(t: number): void;
}

export function createStage(scene: THREE.Scene): Stage {
  scene.background = new THREE.Color(SKY);
  scene.fog = new THREE.Fog(SKY, 38, 80);

  scene.add(new THREE.HemisphereLight(0xe6f4ff, 0x4d6b35, 1.2));
  const sun = new THREE.DirectionalLight(0xfff0d0, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const cam = sun.shadow.camera;
  cam.left = -32;
  cam.right = 32;
  cam.top = 32;
  cam.bottom = -32;
  cam.near = 1;
  cam.far = 140;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);

  const pad = 60;
  const tex = makeGroundTexture();
  tex.repeat.set((W + pad * 2) / 6, (H + pad * 2) / 6);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(W + pad * 2, H + pad * 2),
    new THREE.MeshStandardMaterial({ map: tex, roughness: 1 }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(W / 2, 0, H / 2);
  ground.receiveShadow = true;
  scene.add(ground);

  const rand = rng(1337);
  addForest(scene, rand, pad);
  if (hasScenery()) addSceneryBorderRocks(scene, rand, W, H);
  else addBorderRocks(scene, rand);
  addDecor(scene, rand);
  const animated = addProps(scene, rng(4242));
  if (hasScenery()) {
    // cenário medieval (.glb): acampamento no centro e vila fora do mapa
    animated.push(...addCamp(scene, rng(77), W / 2, H / 2));
    addVillage(scene, rng(99), W / 2);
    addBossLairs(scene, rng(55), W, H);
  }

  return {
    follow(x, z) {
      sun.position.set(x + 22, 45, z + 18);
      sun.target.position.set(x, 0, z);
    },
    update(t) {
      for (const fn of animated) fn(t);
    },
  };
}

// ---------- objetos espalhados pela arena (só enfeite, sem colisão) ----------

const CENTER_CLEAR = 14; // área livre no meio, onde todo mundo nasce

// sorteia N posições dentro da arena, longe do centro e umas das outras
function scatter(rand: () => number, n: number, minDist: number, taken: [number, number][]) {
  const out: [number, number][] = [];
  let tries = 0;
  while (out.length < n && tries++ < n * 60) {
    const x = 6 + rand() * (W - 12);
    const z = 6 + rand() * (H - 12);
    if (Math.hypot(x - W / 2, z - H / 2) < CENTER_CLEAR) continue;
    if ([...taken, ...out].some(([tx, tz]) => Math.hypot(tx - x, tz - z) < minDist)) continue;
    out.push([x, z]);
  }
  taken.push(...out);
  return out;
}

function addProps(scene: THREE.Scene, rand: () => number) {
  const animated: ((t: number) => void)[] = [];
  const taken: [number, number][] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const color = new THREE.Color();

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xb0a99f, roughness: 0.95, flatShading: true });
  const mossyMat = new THREE.MeshStandardMaterial({ color: 0x8f9a7a, roughness: 1, flatShading: true });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x6d4c2f, roughness: 0.9, flatShading: true });

  // --- trilhas de terra ---
  const dirtMat = new THREE.MeshStandardMaterial({
    color: 0x9c7b4f,
    roughness: 1,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  });
  const dirtGeo = new THREE.CircleGeometry(1, 18).rotateX(-Math.PI / 2);
  for (let i = 0; i < 70; i++) {
    // manchas em sequência formando caminhos do centro pra fora
    const angle = (Math.floor(i / 10) / 7) * Math.PI * 2 + 0.4;
    const d = 6 + (i % 10) * 6.5 + rand() * 2;
    const patch = new THREE.Mesh(dirtGeo, dirtMat);
    patch.position.set(W / 2 + Math.cos(angle) * d + (rand() - 0.5) * 3, 0.015, H / 2 + Math.sin(angle) * d + (rand() - 0.5) * 3);
    patch.scale.set(1.3 + rand() * 0.8, 1, 1 + rand() * 0.6);
    patch.rotation.y = rand() * 3;
    patch.receiveShadow = true;
    scene.add(patch);
    addMapFeature({ kind: "trilha", trail: Math.floor(i / 10), x: patch.position.x / S, y: patch.position.z / S }); // minimapa
  }

  // --- ruínas: pilares (alguns quebrados/caídos) em volta de um piso de pedra ---
  const pillarGeo = new THREE.CylinderGeometry(0.55, 0.65, 1, 8).translate(0, 0.5, 0);
  const tileGeo = new THREE.BoxGeometry(1, 0.15, 1);
  for (const [cx, cz] of scatter(rand, 9, 22, taken)) {
    const ruin = new THREE.Group();
    ruin.position.set(cx, 0, cz);
    ruin.rotation.y = rand() * Math.PI;
    for (let tx = -2; tx <= 2; tx++) {
      for (let tz = -2; tz <= 2; tz++) {
        if (rand() < 0.25) continue;
        const tile = new THREE.Mesh(tileGeo, rand() < 0.3 ? mossyMat : stoneMat);
        tile.scale.set(1.9, 1, 1.9);
        tile.position.set(tx * 2, 0.05, tz * 2);
        tile.rotation.y = (rand() - 0.5) * 0.15;
        tile.receiveShadow = true;
        ruin.add(tile);
      }
    }
    const count = 6;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      const fallen = rand() < 0.2;
      const h = fallen ? 3.5 : 1 + rand() * 4;
      const pillar = new THREE.Mesh(pillarGeo, rand() < 0.4 ? mossyMat : stoneMat);
      pillar.scale.set(1, h, 1);
      pillar.position.set(Math.cos(a) * 5.5, 0, Math.sin(a) * 5.5);
      if (fallen) {
        pillar.rotation.z = Math.PI / 2;
        pillar.rotation.y = rand() * 3;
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
  for (const [cx, cz] of scatter(rand, 6, 20, taken)) {
    const pond = new THREE.Group();
    pond.position.set(cx, 0, cz);
    const r = 3 + rand() * 2.5;
    const water = new THREE.Mesh(new THREE.CircleGeometry(r, 28).rotateX(-Math.PI / 2), waterMat);
    water.position.y = 0.04;
    water.scale.set(1, 1, 0.7 + rand() * 0.3);
    water.receiveShadow = true;
    pond.add(water);
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2 + rand() * 0.3;
      const rock = new THREE.Mesh(shoreGeo, stoneMat);
      const s = 0.3 + rand() * 0.4;
      rock.scale.set(s, s * 0.6, s);
      rock.position.set(Math.cos(a) * r, s * 0.2, Math.sin(a) * r * water.scale.z);
      rock.castShadow = true;
      pond.add(rock);
    }
    for (let i = 0; i < 4; i++) {
      const lily = new THREE.Mesh(new THREE.CircleGeometry(0.35, 8).rotateX(-Math.PI / 2), lilyMat);
      lily.position.set((rand() - 0.5) * r, 0.06, (rand() - 0.5) * r * 0.6);
      pond.add(lily);
    }
    scene.add(pond);
    addMapFeature({ kind: "lago", x: cx / S, y: cz / S, rx: r / S, ry: (r * water.scale.z) / S }); // minimapa
    animated.push((t) => (waterMat.color.setHSL(0.55, 0.6, 0.52 + Math.sin(t * 1.5) * 0.02)));
  }

  // --- fogueiras com luz piscando ---
  const flameMat = new THREE.MeshBasicMaterial({ color: 0xffa000 });
  const flameInner = new THREE.MeshBasicMaterial({ color: 0xffee58 });
  const flameGeo = new THREE.ConeGeometry(0.4, 1.1, 6).translate(0, 0.55, 0);
  const logGeo = new THREE.CylinderGeometry(0.15, 0.15, 1.4, 6);
  for (const [cx, cz] of scatter(rand, 6, 18, taken)) {
    const fire = new THREE.Group();
    fire.position.set(cx, 0, cz);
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
    const flame = new THREE.Mesh(flameGeo, flameMat);
    flame.position.y = 0.2;
    const inner = new THREE.Mesh(flameGeo, flameInner);
    inner.scale.setScalar(0.55);
    inner.position.y = 0.2;
    const light = new THREE.PointLight(0xff8f00, 18, 12, 1.6);
    light.position.y = 1.2;
    fire.add(flame, inner, light);
    // logs sentados em volta
    const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 2.2, 7), woodMat);
    seat.rotation.z = Math.PI / 2;
    seat.position.set(0, 0.3, 2.2);
    seat.castShadow = true;
    fire.add(seat);
    scene.add(fire);
    const phase = rand() * 10;
    animated.push((t) => {
      const f = Math.sin(t * 13 + phase) * 0.5 + Math.sin(t * 7.3 + phase) * 0.5;
      flame.scale.set(1 + f * 0.1, 1 + f * 0.25, 1 + f * 0.1);
      inner.scale.set(0.55, 0.55 + f * 0.15, 0.55);
      flame.rotation.y = t * 2;
      light.intensity = 16 + f * 5;
    });
  }

  // --- cristais brilhantes (com os modelos .glb: montinhos de pedra com flores) ---
  const crystalGeo = new THREE.OctahedronGeometry(1, 0);
  const crystalColors = [0x7c4dff, 0x18ffff, 0xff4081];
  const crystalSpots = scatter(rand, 12, 12, taken);
  if (hasScenery()) addSceneryRockClusters(scene, rand, crystalSpots);
  for (const [cx, cz] of hasScenery() ? [] : crystalSpots) {
    const c = crystalColors[Math.floor(rand() * crystalColors.length)];
    const mat = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.6, roughness: 0.1, flatShading: true, transparent: true, opacity: 0.9 });
    const group = new THREE.Group();
    group.position.set(cx, 0, cz);
    const n = 3 + Math.floor(rand() * 4);
    for (let i = 0; i < n; i++) {
      const cr = new THREE.Mesh(crystalGeo, mat);
      const h = 0.8 + rand() * 1.6;
      cr.scale.set(0.3 + rand() * 0.2, h, 0.3 + rand() * 0.2);
      cr.position.set((rand() - 0.5) * 1.4, h * 0.7, (rand() - 0.5) * 1.4);
      cr.rotation.set((rand() - 0.5) * 0.6, rand() * 3, (rand() - 0.5) * 0.6);
      cr.castShadow = true;
      group.add(cr);
    }
    const light = new THREE.PointLight(c, 4, 6, 2);
    light.position.y = 1.5;
    group.add(light);
    scene.add(group);
    const phase = rand() * 10;
    animated.push((t) => {
      mat.emissiveIntensity = 0.5 + Math.sin(t * 2 + phase) * 0.25;
    });
  }

  // --- árvores soltas na arena (em grupinhos) ---
  const treePositions: [number, number, number][] = [];
  for (const [cx, cz] of scatter(rand, 14, 16, taken)) {
    addMapFeature({ kind: "bosque", x: cx / S, y: cz / S, r: 4.5 / S }); // minimapa
    const n = 2 + Math.floor(rand() * 4);
    for (let i = 0; i < n; i++) treePositions.push([cx + (rand() - 0.5) * 7, cz + (rand() - 0.5) * 7, 0.6 + rand() * 0.6]);
  }
  if (hasScenery()) addSceneryTrees(scene, rand, treePositions);
  else addTrees(scene, rand, treePositions);

  // --- troncos caídos ---
  const trunkGeo = new THREE.CylinderGeometry(0.35, 0.4, 1, 8);
  const logs = new THREE.InstancedMesh(trunkGeo, woodMat, 40);
  for (let i = 0; i < logs.count; i++) {
    const [x, z] = scatter(rand, 1, 4, taken)[0] ?? [rand() * W, rand() * H];
    const len = 2 + rand() * 2.5;
    const e = new THREE.Euler(0, rand() * Math.PI, Math.PI / 2);
    m.compose(new THREE.Vector3(x, 0.35, z), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(1, len, 1));
    logs.setMatrixAt(i, m);
  }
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

  // --- cogumelos pequenos de enfeite ---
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
  scene.add(caps, stems);

  return animated;
}

function makeGroundTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  const g = c.getContext("2d")!;
  g.fillStyle = "#6aab4f";
  g.fillRect(0, 0, 256, 256);
  const r = rng(7);
  for (let i = 0; i < 2600; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(70,135,55,${0.3 + r() * 0.4})` : `rgba(150,200,95,${0.2 + r() * 0.3})`;
    g.fillRect(r() * 256, r() * 256, 2 + r() * 4, 2 + r() * 4);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

// Floresta fechada em volta da arena
function addForest(scene: THREE.Scene, rand: () => number, pad: number) {
  const positions: [number, number, number][] = [];
  while (positions.length < 900) {
    const x = -pad + rand() * (W + pad * 2);
    const z = -pad + rand() * (H + pad * 2);
    if (x > -2 && x < W + 2 && z > -2 && z < H + 2) continue;
    // espaço livre para a vila (fora do mapa, ao norte)
    if (hasScenery() && x > W / 2 + VILLAGE.x0 - 5 && x < W / 2 + VILLAGE.x1 + 5 && z > VILLAGE.z0 && z < VILLAGE.z1 + 3) continue;
    positions.push([x, z, 0.8 + rand() * 0.9]);
  }
  addTrees(scene, rand, positions);
}

function addTrees(scene: THREE.Scene, rand: () => number, positions: [number, number, number][]) {
  const trunkGeo = new THREE.CylinderGeometry(0.25, 0.38, 1.6, 6).translate(0, 0.8, 0);
  const leaf1 = new THREE.ConeGeometry(1.7, 3, 7).translate(0, 2.9, 0);
  const leaf2 = new THREE.ConeGeometry(1.25, 2.3, 7).translate(0, 4.2, 0);
  const trunks = new THREE.InstancedMesh(trunkGeo, new THREE.MeshStandardMaterial({ color: 0x7a4e2d, flatShading: true }), positions.length);
  const leaves1 = new THREE.InstancedMesh(leaf1, new THREE.MeshStandardMaterial({ flatShading: true }), positions.length);
  const leaves2 = new THREE.InstancedMesh(leaf2, new THREE.MeshStandardMaterial({ flatShading: true }), positions.length);

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const color = new THREE.Color();
  positions.forEach(([x, z, s], i) => {
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * Math.PI * 2);
    m.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s, s));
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

// Pedras marcando a borda da arena
function addBorderRocks(scene: THREE.Scene, rand: () => number) {
  const pts: [number, number][] = [];
  for (let i = 0; i <= W; i += 2.6) pts.push([i, -1], [i, H + 1]);
  for (let i = 0; i <= H; i += 2.6) pts.push([-1, i], [W + 1, i]);

  const rocks = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ flatShading: true, roughness: 0.9 }),
    pts.length,
  );
  const m = new THREE.Matrix4();
  const e = new THREE.Euler();
  const color = new THREE.Color();
  pts.forEach(([x, z], i) => {
    const s = 0.9 + rand() * 0.9;
    e.set(rand() * 3, rand() * 3, rand() * 3);
    m.compose(new THREE.Vector3(x, s * 0.3, z), new THREE.Quaternion().setFromEuler(e), new THREE.Vector3(s, s * 0.75, s));
    rocks.setMatrixAt(i, m);
    rocks.setColorAt(i, color.setHSL(0.6, 0.05, 0.45 + rand() * 0.15));
  });
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  scene.add(rocks);
}

// Grama, flores e pedrinhas dentro da arena (só enfeite, sem colisão)
function addDecor(scene: THREE.Scene, rand: () => number) {
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const color = new THREE.Color();
  const up = new THREE.Vector3(0, 1, 0);

  const grass = new THREE.InstancedMesh(
    new THREE.ConeGeometry(0.08, 0.45, 3).translate(0, 0.22, 0),
    new THREE.MeshStandardMaterial({ flatShading: true }),
    5000,
  );
  for (let i = 0; i < grass.count; i++) {
    const s = 0.7 + rand() * 0.8;
    q.setFromAxisAngle(up, rand() * 6);
    m.compose(new THREE.Vector3(rand() * W, 0, rand() * H), q, new THREE.Vector3(s, s, s));
    grass.setMatrixAt(i, m);
    grass.setColorAt(i, color.setHSL(0.25 + rand() * 0.07, 0.55, 0.32 + rand() * 0.15));
  }
  scene.add(grass);

  const flowers = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(0.1, 0).translate(0, 0.3, 0),
    new THREE.MeshStandardMaterial({ flatShading: true }),
    900,
  );
  const flowerColors = [0xff8fb1, 0xffe066, 0xffffff, 0xb39ddb];
  for (let i = 0; i < flowers.count; i++) {
    m.makeTranslation(rand() * W, 0, rand() * H);
    flowers.setMatrixAt(i, m);
    flowers.setColorAt(i, color.setHex(flowerColors[Math.floor(rand() * flowerColors.length)]));
  }
  scene.add(flowers);

  const pebbles = new THREE.InstancedMesh(
    new THREE.DodecahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: 0x9aa0a6, flatShading: true }),
    160,
  );
  for (let i = 0; i < pebbles.count; i++) {
    const s = 0.15 + rand() * 0.35;
    q.setFromAxisAngle(up, rand() * 6);
    m.compose(new THREE.Vector3(rand() * W, s * 0.3, rand() * H), q, new THREE.Vector3(s, s * 0.6, s));
    pebbles.setMatrixAt(i, m);
  }
  pebbles.castShadow = true;
  scene.add(pebbles);
}
