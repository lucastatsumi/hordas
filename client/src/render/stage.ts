// Dono: Amigo C (cenário 3D)
import * as THREE from "three";
import { WORLD } from "../../../shared/src/protocol";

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
  addBorderRocks(scene, rand);
  addDecor(scene, rand);

  return {
    follow(x, z) {
      sun.position.set(x + 22, 45, z + 18);
      sun.target.position.set(x, 0, z);
    },
  };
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
    positions.push([x, z, 0.8 + rand() * 0.9]);
  }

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
