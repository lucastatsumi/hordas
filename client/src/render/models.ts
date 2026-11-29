// Dono: Amigo C (modelos 3D)
// Modelos: primeiro tenta o .glb animado (gltfModels.ts); se não tiver, usa os modelos low-poly feitos em código abaixo.
// Para um inimigo novo do Amigo B: adicione o arquivo em ENEMY_MODELS (gltfModels.ts).
import * as THREE from "three";
import type { AbilityKey, HeroId, PlayerState } from "../../../shared/src/protocol";
import { instantiateStatic } from "./assets";
import { itemModelPath } from "./icons";
import { tintObject } from "./materialTint";
import { S } from "./stage";
import { createGltfEnemyModel, createGltfPlayerModel } from "./gltfModels";
import { marcarBrilho } from "../mapa/posProcesso";
import { decorateEnemy } from "./enemyFx";

export interface Model {
  root: THREE.Group;
  color: number;
  animate(t: number, dt: number, speed: number): void;
  flash(): void;
  dispose(): void;
  setSlowed?(slowed: boolean): void;
  // animação de morte: retorna quantos segundos o modelo deve ficar na cena antes de sumir
  die?(): number;
  enemyAttack?(): void; // monstro: animação de ataque (quando avisa o golpe)
  setHealth?(hp: number): void; // monstro: vida atual (a barra usa a maior vida já vista como 100%)
}

export interface PlayerModel extends Model {
  setNameplate(hpRatio: number, level?: number): void;
  setAlive(alive: boolean): void;
  attack?(key: AbilityKey): void; // toca a animação de ataque (básico, Q ou E)
  setHeld?(held: PlayerState["held"]): void; // arma e mão secundária equipadas
}

// ---------- geometrias e materiais compartilhados ----------

function makeWingGeometry() {
  const s = new THREE.Shape();
  s.moveTo(0, 0.15);
  s.lineTo(0.7, 0.45);
  s.lineTo(1.25, 0.2);
  s.lineTo(1.0, -0.05);
  s.lineTo(0.75, -0.3);
  s.lineTo(0.45, -0.1);
  s.lineTo(0.2, -0.3);
  s.lineTo(0, -0.1);
  s.closePath();
  return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
}

// Quatro marcas douradas apontam para o elite sem reproduzir o círculo de ataque.
function makeEliteMarkGeometry() {
  const chevrons = Array.from({ length: 4 }, (_, i) => {
    const angle = i * Math.PI / 2;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const points = [
      [-0.24, 1.14], [0, 0.93], [0.24, 1.14],
      [0.24, 1.29], [0, 1.08], [-0.24, 1.29],
    ].map(([x, y]) => new THREE.Vector2(x * cos - y * sin, x * sin + y * cos));
    return new THREE.Shape(points);
  });
  return new THREE.ShapeGeometry(chevrons).rotateX(-Math.PI / 2);
}

const geo = {
  sphere: new THREE.SphereGeometry(1, 20, 14),
  lowSphere: new THREE.IcosahedronGeometry(1, 1),
  eye: new THREE.SphereGeometry(1, 10, 8),
  capsule: new THREE.CapsuleGeometry(0.42, 0.75, 4, 10),
  hat: new THREE.ConeGeometry(0.42, 0.85, 10),
  brim: new THREE.CylinderGeometry(0.62, 0.62, 0.06, 16),
  staff: new THREE.CylinderGeometry(0.05, 0.05, 1.9, 6),
  ear: new THREE.ConeGeometry(0.35, 0.8, 4),
  ico: new THREE.IcosahedronGeometry(1, 0),
  octa: new THREE.OctahedronGeometry(1, 0),
  blob: new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2),
  ring: new THREE.RingGeometry(0.85, 1.05, 32).rotateX(-Math.PI / 2),
  eliteMark: makeEliteMarkGeometry(),
  wing: makeWingGeometry(),
  box: new THREE.BoxGeometry(1, 1, 1),
  beam: new THREE.CylinderGeometry(1, 1, 1, 12, 1, true),
  neck: new THREE.CylinderGeometry(0.08, 0.1, 0.2, 8),
  stem: new THREE.CylinderGeometry(0.8, 1, 1, 10),
  dome: new THREE.SphereGeometry(1, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2),
  crownBand: new THREE.CylinderGeometry(0.55, 0.55, 0.25, 12, 1, true),
};

const mats = {
  eyeWhite: new THREE.MeshBasicMaterial({ color: 0xffffff }),
  pupil: new THREE.MeshBasicMaterial({ color: 0x1a1a1a }),
  redEye: new THREE.MeshBasicMaterial({ color: 0xff3b3b }),
  skin: new THREE.MeshStandardMaterial({ color: 0xffd3a8, roughness: 0.7 }),
  wood: new THREE.MeshStandardMaterial({ color: 0x8d5a2b, roughness: 0.8, flatShading: true }),
  shadow: new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false }),
  gem: new THREE.MeshStandardMaterial({
    color: 0x5ef2e0,
    emissive: 0x18b8a8,
    emissiveIntensity: 0.8,
    roughness: 0.15,
    flatShading: true,
  }),
  bullet: new THREE.MeshBasicMaterial({ color: 0xfff59d }),
  meRing: new THREE.MeshBasicMaterial({ color: 0x4fc3f7, transparent: true, opacity: 0.85, depthWrite: false }),
  fire: new THREE.MeshBasicMaterial({ color: 0xffb300 }),
  arcane: new THREE.MeshBasicMaterial({ color: 0xe1d4ff }),
  orb: new THREE.MeshBasicMaterial({ color: 0xf3c6ff }),
  gold: new THREE.MeshStandardMaterial({ color: 0xffd54f, metalness: 0.6, roughness: 0.3 }),
  potion: new THREE.MeshStandardMaterial({ color: 0xff2d55, emissive: 0x880022, roughness: 0.1, transparent: true, opacity: 0.9 }),
  glass: new THREE.MeshStandardMaterial({ color: 0xddeeff, roughness: 0.1, transparent: true, opacity: 0.6 }),
  slowed: new THREE.MeshBasicMaterial({ color: 0x9be7ff, transparent: true, opacity: 0.35, depthWrite: false }),
  yellowEye: new THREE.MeshBasicMaterial({ color: 0xffeb3b }),
  eliteRing: new THREE.MeshBasicMaterial({ color: 0xffd54f, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide }),
  rock: new THREE.MeshStandardMaterial({ color: 0x8d6e63, roughness: 0.9, flatShading: true }),
  spore: new THREE.MeshBasicMaterial({ color: 0xc6ff00 }),
};
// brilham com o bloom (client/src/mapa/posProcesso.ts)
marcarBrilho([mats.gem, mats.bullet, mats.fire, mats.arcane, mats.orb, mats.spore, mats.yellowEye, mats.redEye]);

const glowTex = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.3, "rgba(255,255,255,0.5)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();

const glowMats = new Map<number, THREE.SpriteMaterial>();
export function glowSprite(color: number, size: number) {
  let m = glowMats.get(color);
  if (!m) {
    m = new THREE.SpriteMaterial({ map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
    glowMats.set(color, m);
  }
  const s = new THREE.Sprite(m);
  s.scale.setScalar(size);
  return s;
}

export function blobShadow(r: number) {
  const m = new THREE.Mesh(geo.blob, mats.shadow);
  m.position.y = 0.02;
  m.scale.setScalar(r);
  return m;
}

// olhos em coordenadas locais de uma esfera de raio 1
function addEyes(parent: THREE.Object3D, x: number, y: number, z: number, size: number) {
  for (const sx of [-1, 1]) {
    const white = new THREE.Mesh(geo.eye, mats.eyeWhite);
    white.position.set(sx * x, y, z);
    white.scale.setScalar(size);
    const pupil = new THREE.Mesh(geo.eye, mats.pupil);
    pupil.position.z = 0.55;
    pupil.scale.setScalar(0.55);
    white.add(pupil);
    parent.add(white);
  }
}

// pisca ao tomar dano; `base` = brilho normal (azul quando congelado)
function flasher(materials: THREE.MeshStandardMaterial[], hex = 0xffffff) {
  let left = 0;
  let base = 0x000000;
  return {
    flash() {
      left = 0.09;
      for (const m of materials) m.emissive.setHex(hex);
    },
    setSlowed(slowed: boolean) {
      const next = slowed ? 0x1e6fb8 : 0x000000;
      if (next === base) return;
      base = next;
      if (left <= 0) for (const m of materials) m.emissive.setHex(base);
    },
    tick(dt: number) {
      if (left <= 0) return;
      left -= dt;
      if (left <= 0) for (const m of materials) m.emissive.setHex(base);
    },
  };
}

// ---------- jogador ----------

export function createLabel(name: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 96;
  const g = canvas.getContext("2d")!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.8, 2.8 * canvas.height / canvas.width, 1);
  sprite.center.y = 36 / canvas.height; // mantém o nome e a barra na mesma altura
  sprite.renderOrder = 10;

  let lastHp = -1;
  let lastLevel: number | undefined;
  function setNameplate(ratio: number, level?: number) {
    const bucket = Math.round(Math.max(0, Math.min(1, ratio)) * 50);
    if (bucket === lastHp && level === lastLevel) return;
    lastHp = bucket;
    lastLevel = level;
    g.clearRect(0, 0, canvas.width, canvas.height);
    g.font = "30px 'Lilita One', system-ui, sans-serif";
    g.textAlign = "center";
    g.lineWidth = 6;
    g.strokeStyle = "rgba(0,0,0,0.75)";
    g.strokeText(name, 128, 56, 244);
    g.fillStyle = "#ffffff";
    g.fillText(name, 128, 56, 244);
    if (level !== undefined) {
      const text = `Nv. ${level}`;
      g.font = "25px 'Lilita One', system-ui, sans-serif";
      g.strokeText(text, 128, 27);
      g.fillStyle = "#ffe09a";
      g.fillText(text, 128, 27);
    }
    g.fillStyle = "rgba(0,0,0,0.6)";
    g.fillRect(38, 68, 180, 16);
    g.fillStyle = bucket > 25 ? "#5be37a" : bucket > 12 ? "#ffc94d" : "#ff5c5c";
    g.fillRect(41, 71, 174 * (bucket / 50), 10);
    tex.needsUpdate = true;
  }
  setNameplate(1);
  return { sprite, setNameplate, dispose: () => (tex.dispose(), mat.dispose()) };
}

export function createPlayerModel(color: number, name: string, isMe: boolean, hero?: HeroId): PlayerModel {
  if (hero) {
    const gltf = createGltfPlayerModel(hero, color, name, isMe);
    if (gltf) return gltf;
  }
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.5, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({
    color: new THREE.Color(color).multiplyScalar(0.55),
    roughness: 0.6,
    flatShading: true,
  });

  const torso = new THREE.Mesh(geo.capsule, mat);
  torso.position.y = 0.85;
  const head = new THREE.Mesh(geo.sphere, mats.skin);
  head.scale.setScalar(0.4);
  head.position.y = 1.78;
  addEyes(head, 0.35, 0.1, 0.85, 0.2);
  const brim = new THREE.Mesh(geo.brim, dark);
  brim.position.y = 2.08;
  const hat = new THREE.Mesh(geo.hat, dark);
  hat.position.set(0, 2.5, -0.05);
  hat.rotation.x = -0.25;
  const staff = new THREE.Mesh(geo.staff, mats.wood);
  staff.position.set(0.62, 1.0, 0.15);
  const orb = new THREE.Mesh(geo.sphere, mats.bullet);
  orb.scale.setScalar(0.14);
  orb.position.set(0.62, 2.0, 0.15);
  const orbGlow = glowSprite(0xfff59d, 1.0);
  orbGlow.position.copy(orb.position);

  for (const m of [torso, head, brim, hat, staff]) m.castShadow = true;
  body.add(torso, head, brim, hat, staff, orb, orbGlow);

  if (isMe) {
    const ring = new THREE.Mesh(geo.ring, mats.meRing);
    ring.position.y = 0.03;
    root.add(ring);
  }

  const label = createLabel(name);
  label.sprite.position.y = 3.3;
  root.add(label.sprite);

  const f = flasher([mat], 0xff2222);
  let alive = true;
  let lie = 0;

  return {
    root,
    color,
    flash: f.flash,
    setNameplate: label.setNameplate,
    setAlive(a) {
      alive = a;
    },
    animate(t, dt, speed) {
      f.tick(dt);
      lie += ((alive ? 0 : 1) - lie) * Math.min(1, dt * 6);
      body.rotation.x = -lie * Math.PI * 0.48;
      if (!alive) {
        body.position.y = lie * 0.45;
        return;
      }
      body.position.y = speed > 0.5 ? Math.abs(Math.sin(t * 11)) * 0.15 : Math.sin(t * 2.5) * 0.03;
      torso.rotation.z = speed > 0.5 ? Math.sin(t * 11) * 0.06 : 0;
      orbGlow.scale.setScalar(0.9 + Math.sin(t * 6) * 0.15);
    },
    dispose() {
      mat.dispose();
      dark.dispose();
      label.dispose();
    },
  };
}

// ---------- inimigos ----------

export function createEnemyModel(type: string, radiusPx: number, elite = false, boss = false): Model {
  const gltf = createGltfEnemyModel(type, radiusPx, elite, boss);
  if (gltf) return gltf;
  const r = radiusPx * S * 1.2;
  let model: Model;
  switch (type) {
    case "slime":
      model = slime(r, 0x7ed957);
      break;
    case "slime_grande":
      model = slime(r, 0x3fa3d9);
      break;
    case "rei_slime":
      model = slime(r, 0xb84fd9, true);
      break;
    case "morcego":
      model = bat(r);
      break;
    case "lobo":
      model = wolf(r);
      break;
    case "cogumelo":
      model = mushroom(r);
      break;
    case "golem":
      model = golem(r, false);
      break;
    case "golem_ancestral":
      model = golem(r, true);
      break;
    default:
      model = spiky(r);
  }
  if (elite) addEliteAura(model, r);
  return decorateEnemy(model, { r, height: r * 2.2, type, elite, boss, hasDeathClip: false, hasWalkClip: true });
}

// Elite: aura baixa e marcas douradas no chão.
export function addEliteAura(model: Model, r: number) {
  const glow = glowSprite(0xffd54f, r * 2.7);
  glow.position.y = r * 0.38;
  const ring = new THREE.Mesh(geo.eliteMark, mats.eliteRing);
  ring.scale.setScalar(r * 1.2);
  ring.position.y = 0.04;
  model.root.add(glow, ring);
  const base = model.animate;
  model.animate = (t, dt, speed) => {
    base(t, dt, speed);
    ring.rotation.y = t * 0.6;
    glow.scale.setScalar(r * (2.7 + Math.sin(t * 4) * 0.23));
  };
}

function crown(scale: number) {
  const g = new THREE.Group();
  const band = new THREE.Mesh(geo.crownBand, mats.gold);
  g.add(band);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const spike = new THREE.Mesh(geo.ear, mats.gold);
    spike.scale.set(0.35, 0.6, 0.35);
    spike.position.set(Math.cos(a) * 0.5, 0.35, Math.sin(a) * 0.5);
    const gem = new THREE.Mesh(geo.eye, mats.redEye);
    gem.scale.setScalar(0.09);
    gem.position.set(Math.cos(a) * 0.53, 0.05, Math.sin(a) * 0.53);
    g.add(spike, gem);
  }
  g.scale.setScalar(scale);
  return g;
}

function slime(r: number, color: number, king = false): Model {
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.2, metalness: 0.05, transparent: true, opacity: 0.92 });
  const body = new THREE.Mesh(geo.sphere, mat);
  body.castShadow = r > 1;
  addEyes(body, 0.32, 0.25, 0.82, 0.24);
  root.add(body, blobShadow(r * 1.1));
  if (king) {
    const c = crown(1); // filho do corpo: coordenadas relativas à esfera de raio 1
    c.position.y = 0.95;
    c.scale.set(0.75, 0.9, 0.75);
    body.add(c);
  }
  const phase = Math.random() * 10;
  const f = flasher([mat]);
  return {
    root,
    color,
    flash: f.flash,
    setSlowed: f.setSlowed,
    dispose: () => mat.dispose(),
    animate(t, dt) {
      f.tick(dt);
      const s = Math.sin(t * 7 + phase);
      const sy = r * 0.8 * (1 + 0.15 * s);
      body.scale.set(r * (1 - 0.07 * s), sy, r * (1 - 0.07 * s));
      body.position.y = sy;
    },
  };
}

function bat(r: number): Model {
  const color = 0x6a4c9c;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body, blobShadow(r * 0.9));

  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.6, flatShading: true });
  const wingMat = new THREE.MeshStandardMaterial({ color: 0x3e2866, side: THREE.DoubleSide, flatShading: true });
  const ball = new THREE.Mesh(geo.lowSphere, mat);
  ball.scale.setScalar(r * 0.75);
  body.add(ball);

  const wings: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(geo.ear, mat);
    ear.position.set(sx * r * 0.35, r * 0.75, 0);
    ear.scale.setScalar(r * 0.5);
    ear.rotation.z = -sx * 0.3;
    const eye = new THREE.Mesh(geo.eye, mats.redEye);
    eye.position.set(sx * r * 0.28, r * 0.15, r * 0.62);
    eye.scale.setScalar(r * 0.14);
    const pivot = new THREE.Group();
    pivot.position.x = sx * r * 0.5;
    const wing = new THREE.Mesh(geo.wing, wingMat);
    wing.scale.set(sx * r * 1.7, 1, r * 1.7);
    pivot.add(wing);
    pivot.userData.sx = sx;
    wings.push(pivot);
    body.add(ear, eye, pivot);
  }

  const phase = Math.random() * 10;
  const f = flasher([mat]);
  return {
    root,
    color,
    flash: f.flash,
    setSlowed: f.setSlowed,
    dispose: () => (mat.dispose(), wingMat.dispose()),
    animate(t, dt) {
      f.tick(dt);
      body.position.y = 1.5 + Math.sin(t * 3 + phase) * 0.2;
      const flap = Math.sin(t * 22 + phase);
      for (const w of wings) w.rotation.z = w.userData.sx * flap * 0.7;
    },
  };
}

function wolf(r: number): Model {
  const color = 0x8d8d99;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body, blobShadow(r * 1.2));
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.8, flatShading: true });
  const dark = new THREE.MeshStandardMaterial({ color: 0x4a4a55, roughness: 0.8, flatShading: true });
  const s = r; // escala geral

  const torso = new THREE.Mesh(geo.box, mat);
  torso.scale.set(0.9 * s, 0.75 * s, 1.7 * s);
  torso.position.y = 1.05 * s;
  const head = new THREE.Mesh(geo.box, mat);
  head.scale.set(0.75 * s, 0.7 * s, 0.75 * s);
  head.position.set(0, 1.45 * s, 1.0 * s);
  const snout = new THREE.Mesh(geo.box, dark);
  snout.scale.set(0.4 * s, 0.35 * s, 0.5 * s);
  snout.position.set(0, 1.3 * s, 1.55 * s);
  const tail = new THREE.Mesh(geo.ear, dark);
  tail.scale.set(0.35 * s, 0.9 * s, 0.35 * s);
  tail.position.set(0, 1.3 * s, -1.0 * s);
  tail.rotation.x = -1.1;
  body.add(torso, head, snout, tail);

  for (const sx of [-1, 1]) {
    const ear = new THREE.Mesh(geo.ear, dark);
    ear.scale.setScalar(0.4 * s);
    ear.position.set(sx * 0.25 * s, 1.95 * s, 0.9 * s);
    const eye = new THREE.Mesh(geo.eye, mats.yellowEye);
    eye.scale.setScalar(0.1 * s);
    eye.position.set(sx * 0.22 * s, 1.55 * s, 1.38 * s);
    body.add(ear, eye);
  }
  const legs: THREE.Mesh[] = [];
  for (const [lx, lz] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) {
    const leg = new THREE.Mesh(geo.box, dark);
    leg.scale.set(0.22 * s, 0.75 * s, 0.22 * s);
    leg.position.set(lx * 0.3 * s, 0.38 * s, lz * 0.55 * s);
    legs.push(leg);
    body.add(leg);
  }
  torso.castShadow = true;

  const phase = Math.random() * 10;
  const f = flasher([mat, dark]);
  return {
    root,
    color,
    flash: f.flash,
    setSlowed: f.setSlowed,
    dispose: () => (mat.dispose(), dark.dispose()),
    animate(t, dt) {
      f.tick(dt);
      const run = Math.sin(t * 16 + phase);
      legs.forEach((leg, i) => (leg.rotation.x = (i % 3 === 0 ? 1 : -1) * run * 0.7));
      body.position.y = Math.abs(run) * 0.12 * s;
      tail.rotation.z = Math.sin(t * 10 + phase) * 0.4;
    },
  };
}

function mushroom(r: number): Model {
  const color = 0xe53935;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body, blobShadow(r * 1.1));
  const capMat = new THREE.MeshStandardMaterial({ color, roughness: 0.5, flatShading: true });
  const stemMat = new THREE.MeshStandardMaterial({ color: 0xf5e6c8, roughness: 0.8 });

  const stem = new THREE.Mesh(geo.stem, stemMat);
  stem.scale.set(r * 0.55, r * 1.1, r * 0.55);
  stem.position.y = r * 0.55;
  const cap = new THREE.Mesh(geo.dome, capMat);
  cap.scale.set(r * 1.15, r * 0.85, r * 1.15);
  cap.position.y = r * 1.05;
  cap.castShadow = true;
  body.add(stem, cap);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.3;
    const dot = new THREE.Mesh(geo.eye, mats.eyeWhite);
    dot.scale.setScalar(r * 0.16);
    dot.position.set(Math.cos(a) * r * 0.7, r * 1.55, Math.sin(a) * r * 0.7);
    body.add(dot);
  }
  const face = new THREE.Group();
  face.position.set(0, r * 0.7, r * 0.45);
  face.scale.setScalar(r * 0.5);
  addEyes(face, 0.35, 0, 0.2, 0.3);
  body.add(face);

  const phase = Math.random() * 10;
  const f = flasher([capMat, stemMat]);
  return {
    root,
    color,
    flash: f.flash,
    setSlowed: f.setSlowed,
    dispose: () => (capMat.dispose(), stemMat.dispose()),
    animate(t, dt) {
      f.tick(dt);
      const s = Math.sin(t * 5 + phase);
      body.scale.set(1 - s * 0.05, 1 + s * 0.08, 1 - s * 0.05);
      body.rotation.z = Math.sin(t * 3 + phase) * 0.08;
    },
  };
}

function golem(r: number, ancient: boolean): Model {
  const color = ancient ? 0x6d5a4b : 0x8a8f96;
  const glowColor = ancient ? 0xff7a1a : 0x4dd0e1;
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body, blobShadow(r * 1.2));
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.95, flatShading: true });
  const moss = new THREE.MeshStandardMaterial({ color: 0x5c8a3a, roughness: 1, flatShading: true });
  const glowMat = new THREE.MeshBasicMaterial({ color: glowColor });

  const torso = new THREE.Mesh(geo.ico, mat);
  torso.scale.set(r * 0.95, r * 0.85, r * 0.8);
  torso.position.y = r * 1.25;
  const head = new THREE.Mesh(geo.ico, mat);
  head.scale.setScalar(r * 0.42);
  head.position.set(0, r * 2.05, r * 0.15);
  const core = new THREE.Mesh(geo.octa, glowMat);
  core.scale.setScalar(r * 0.2);
  core.position.set(0, r * 1.3, r * 0.72);
  const coreGlow = glowSprite(glowColor, r * 1.6);
  coreGlow.position.copy(core.position);
  body.add(torso, head, core, coreGlow);
  for (const sx of [-1, 1]) {
    const eye = new THREE.Mesh(geo.eye, glowMat);
    eye.scale.setScalar(r * 0.08);
    eye.position.set(sx * r * 0.16, r * 2.1, r * 0.52);
    body.add(eye);
  }
  if (ancient) {
    const top = new THREE.Mesh(geo.ico, moss);
    top.scale.set(r * 0.7, r * 0.3, r * 0.6);
    top.position.set(0, r * 1.95, -r * 0.1);
    body.add(top);
  }
  const arms: THREE.Group[] = [];
  for (const sx of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(sx * r * 1.0, r * 1.6, 0);
    const arm = new THREE.Mesh(geo.ico, mat);
    arm.scale.set(r * 0.38, r * 0.7, r * 0.38);
    arm.position.y = -r * 0.6;
    const fist = new THREE.Mesh(geo.ico, mat);
    fist.scale.setScalar(r * 0.42);
    fist.position.y = -r * 1.25;
    pivot.add(arm, fist);
    arms.push(pivot);
    body.add(pivot);
  }
  for (const sx of [-1, 1]) {
    const leg = new THREE.Mesh(geo.box, mat);
    leg.scale.set(r * 0.42, r * 0.6, r * 0.45);
    leg.position.set(sx * r * 0.42, r * 0.3, 0);
    body.add(leg);
  }
  torso.castShadow = head.castShadow = true;

  const phase = Math.random() * 10;
  const f = flasher([mat]);
  return {
    root,
    color,
    flash: f.flash,
    setSlowed: f.setSlowed,
    dispose: () => (mat.dispose(), moss.dispose(), glowMat.dispose()),
    animate(t, dt, speed) {
      f.tick(dt);
      const walk = speed > 0.2 ? Math.sin(t * 5 + phase) : 0;
      arms[0].rotation.x = walk * 0.5;
      arms[1].rotation.x = -walk * 0.5;
      body.rotation.z = walk * 0.05;
      coreGlow.scale.setScalar(r * (1.5 + Math.sin(t * 4) * 0.2));
    },
  };
}

// projéteis dos inimigos
export function createEnemyShotModel(kind: string): Model {
  const root = new THREE.Group();
  if (kind === "pedra") {
    const rock = new THREE.Mesh(geo.ico, mats.rock);
    rock.scale.setScalar(0.45);
    rock.position.y = 1.1;
    rock.castShadow = true;
    const glow = glowSprite(0xff7a1a, 1.6);
    glow.position.y = 1.1;
    root.add(rock, glow, blobShadow(0.4));
    return {
      root,
      color: 0x8d6e63,
      flash() {},
      dispose() {},
      animate(_t, dt) {
        rock.rotation.x += dt * 8;
        rock.rotation.z += dt * 6;
      },
    };
  }
  const spore = new THREE.Mesh(geo.lowSphere, mats.spore);
  spore.scale.setScalar(0.25);
  spore.position.y = 1;
  const glow = glowSprite(0x76ff03, 1.3);
  glow.position.y = 1;
  root.add(spore, glow, blobShadow(0.25));
  return {
    root,
    color: 0x76ff03,
    flash() {},
    dispose() {},
    animate(t) {
      spore.rotation.y = t * 5;
      glow.scale.setScalar(1.2 + Math.sin(t * 20) * 0.2);
    },
  };
}

function spiky(r: number): Model {
  const color = 0xff8a3d;
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, flatShading: true });
  const mesh = new THREE.Mesh(geo.ico, mat);
  mesh.scale.setScalar(r);
  mesh.position.y = r;
  mesh.castShadow = true;
  addEyes(mesh, 0.3, 0.2, 0.85, 0.22);
  root.add(mesh, blobShadow(r));
  const f = flasher([mat]);
  return {
    root,
    color,
    flash: f.flash,
    setSlowed: f.setSlowed,
    dispose: () => mat.dispose(),
    animate(_t, dt, speed) {
      f.tick(dt);
      mesh.rotation.x += (speed * dt) / r;
    },
  };
}

// ---------- itens ----------

export function createGemModel(): Model {
  const root = new THREE.Group();
  const mesh = new THREE.Mesh(geo.octa, mats.gem);
  mesh.scale.set(0.22, 0.34, 0.22);
  const glow = glowSprite(0x5ef2e0, 1.1);
  root.add(mesh, glow, blobShadow(0.25));
  const phase = Math.random() * 10;
  return {
    root,
    color: 0x5ef2e0,
    flash() {},
    dispose() {},
    animate(t) {
      mesh.rotation.y = t * 3 + phase;
      mesh.position.y = glow.position.y = 0.55 + Math.sin(t * 4 + phase) * 0.12;
    },
  };
}

export function createProjectileModel(kind: string): Model {
  const root = new THREE.Group();
  if (kind === "flecha") {
    // haste + ponta, apontando para frente (+Z)
    const shaft = new THREE.Mesh(geo.box, mats.wood);
    shaft.scale.set(0.07, 0.07, 1.1);
    const tip = new THREE.Mesh(geo.ear, mats.bullet);
    tip.scale.set(0.35, 0.4, 0.35);
    tip.rotation.x = Math.PI / 2;
    tip.position.z = 0.65;
    const arrow = new THREE.Group();
    arrow.add(shaft, tip);
    arrow.position.y = 1.1;
    root.add(arrow);
    return { root, color: 0xffe0a0, flash() {}, dispose() {}, animate() {} };
  }
  if (kind === "adaga") {
    const blade = instantiateStatic(itemModelPath("dagger"), 0.9);
    const spin = new THREE.Group();
    if (blade) {
      blade.rotation.x = Math.PI / 2; // deita a adaga apontando para frente (+Z)
      spin.add(blade);
    } else {
      const m = new THREE.Mesh(geo.box, mats.arcane);
      m.scale.set(0.08, 0.08, 0.7);
      spin.add(m);
    }
    spin.position.y = 1.1;
    const glow = glowSprite(0xe0e0e0, 0.8);
    glow.position.y = 1.1;
    root.add(spin, glow);
    return {
      root,
      color: 0xe0e0e0,
      flash() {},
      dispose() {},
      animate(t) {
        spin.rotation.z = t * 25; // gira no ar
      },
    };
  }
  if (kind === "fogo") {
    const core = new THREE.Mesh(geo.lowSphere, mats.fire);
    core.scale.setScalar(0.32);
    core.position.y = 1.2;
    const glow = glowSprite(0xff6a00, 2.4);
    glow.position.y = 1.2;
    const glow2 = glowSprite(0xffd54f, 1.1);
    glow2.position.y = 1.2;
    root.add(core, glow, glow2);
    return {
      root,
      color: 0xff6a00,
      flash() {},
      dispose() {},
      animate(t) {
        core.rotation.x = t * 9;
        core.rotation.y = t * 7;
        glow.scale.setScalar(2.2 + Math.sin(t * 30) * 0.3);
      },
    };
  }
  const core = new THREE.Mesh(geo.sphere, mats.arcane);
  core.scale.setScalar(0.17);
  core.position.y = 1.2;
  const glow = glowSprite(0xb388ff, 1.4);
  glow.position.y = 1.2;
  root.add(core, glow);
  return { root, color: 0xb388ff, flash() {}, dispose() {}, animate() {} };
}

export function createOrbModel(): Model {
  const root = new THREE.Group();
  const core = new THREE.Mesh(geo.sphere, mats.orb);
  core.scale.setScalar(0.28);
  core.position.y = 1.1;
  const glow = glowSprite(0xd500f9, 1.8);
  glow.position.y = 1.1;
  root.add(core, glow, blobShadow(0.3));
  const phase = Math.random() * 10;
  return {
    root,
    color: 0xd500f9,
    flash() {},
    dispose() {},
    animate(t) {
      core.position.y = glow.position.y = 1.1 + Math.sin(t * 5 + phase) * 0.15;
    },
  };
}

// ---------- drops ----------

const BEAM_HEIGHT: Record<string, number> = { comum: 0, incomum: 2, raro: 3.5, epico: 5.5, lendario: 10, mitico: 15 };

// baú do mapa: tier 1 madeira, 2 reforçado (prata), 3 dourado. A tampa abre de verdade.
export function createChestModel(tier: number): Model & { setOpen(open: boolean): void } {
  const root = new THREE.Group();
  const gold = tier >= 3;
  const body = instantiateStatic(gold ? "/models/props/chest_gold.glb" : "/models/props/chest.glb", tier === 1 ? 1.3 : 1.55);
  let lid: THREE.Object3D | undefined;
  if (body) {
    body.position.y = 0.45;
    body.traverse((o) => {
      if (o.name.includes("lid")) lid = o;
    });
    root.add(body);
  } else {
    const box = new THREE.Mesh(geo.box, new THREE.MeshStandardMaterial({ color: gold ? 0xffc107 : 0x8d5a2b }));
    box.scale.set(1, 0.7, 0.7);
    box.position.y = 0.35;
    root.add(box);
  }
  const color = tier === 3 ? 0xffd54f : tier === 2 ? 0x90caf9 : 0xffcc80;
  const glow = glowSprite(color, tier === 3 ? 3.4 : 2.4);
  glow.position.y = 0.6;
  root.add(glow, blobShadow(0.9));
  const lidBase = lid?.rotation.x ?? 0;
  let open = false;
  let openK = 0;
  return {
    root,
    color,
    flash() {},
    dispose() {},
    setOpen(o) {
      open = o;
    },
    animate(t, dt) {
      openK += ((open ? 1 : 0) - openK) * Math.min(1, dt * 6);
      if (lid) lid.rotation.x = lidBase - openK * 1.9; // tampa gira para trás
      glow.visible = !open;
      glow.scale.setScalar((tier === 3 ? 3.2 : 2.2) + Math.sin(t * 3) * 0.3);
    },
  };
}

export function createItemDropModel(rarity: string, color: number, model?: string, material?: string): Model {
  const root = new THREE.Group();
  const chest = new THREE.Group();
  const item3d = model ? instantiateStatic(itemModelPath(model), 1.15) : null;
  if (item3d) tintObject(item3d, material); // cor do material (o programa de shader é reaproveitado)
  const bodyMat = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, flatShading: true });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x5a3a1a, flatShading: true });
  const base = new THREE.Mesh(geo.box, bodyMat);
  base.scale.set(0.7, 0.4, 0.5);
  base.position.y = 0.2;
  const lid = new THREE.Mesh(geo.box, trimMat);
  lid.scale.set(0.76, 0.16, 0.56);
  lid.position.y = 0.48;
  const lock = new THREE.Mesh(geo.box, mats.gold);
  lock.scale.set(0.12, 0.16, 0.06);
  lock.position.set(0, 0.36, 0.27);
  for (const m of [base, lid]) m.castShadow = true;
  if (item3d) {
    item3d.position.y = 0.55;
    chest.add(item3d);
  } else {
    chest.add(base, lid, lock);
  }
  root.add(chest, blobShadow(0.5));

  const top = rarity === "lendario" || rarity === "mitico";
  const glow = glowSprite(color, top ? 3.2 : rarity === "comum" ? 1.2 : 2);
  glow.position.y = 0.4;
  root.add(glow);

  let beamMat: THREE.MeshBasicMaterial | null = null;
  const h = BEAM_HEIGHT[rarity] ?? 0;
  if (h > 0) {
    beamMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: 0.35,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const beam = new THREE.Mesh(geo.beam, beamMat);
    beam.scale.set(top ? 0.5 : 0.3, h, top ? 0.5 : 0.3);
    beam.position.y = h / 2;
    root.add(beam);
  }

  const phase = Math.random() * 10;
  return {
    root,
    color,
    flash() {},
    dispose() {
      bodyMat.dispose();
      trimMat.dispose();
      beamMat?.dispose();
    },
    animate(t) {
      chest.rotation.y = t * 1.5 + phase;
      chest.position.y = 0.15 + Math.sin(t * 3 + phase) * 0.1;
      if (beamMat) beamMat.opacity = 0.28 + Math.sin(t * 4 + phase) * 0.1;
    },
  };
}

export function createPotionModel(): Model {
  const root = new THREE.Group();
  const flask = new THREE.Group();
  const bottle = new THREE.Mesh(geo.sphere, mats.potion);
  bottle.scale.setScalar(0.28);
  bottle.position.y = 0.3;
  const neck = new THREE.Mesh(geo.neck, mats.glass);
  neck.position.y = 0.62;
  const cork = new THREE.Mesh(geo.neck, mats.wood);
  cork.scale.set(1.1, 0.5, 1.1);
  cork.position.y = 0.78;
  flask.add(bottle, neck, cork);
  const glow = glowSprite(0xff3355, 1.4);
  glow.position.y = 0.35;
  root.add(flask, glow, blobShadow(0.3));
  const phase = Math.random() * 10;
  return {
    root,
    color: 0xff3355,
    flash() {},
    dispose() {},
    animate(t) {
      flask.position.y = 0.1 + Math.sin(t * 3 + phase) * 0.1;
      flask.rotation.y = t + phase;
    },
  };
}
