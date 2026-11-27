// Dono: Amigo C (modelos 3D)
// Modelos low-poly feitos em código. Trocar por modelos .glb de verdade = tarefa no TASKS.md.
// Para um inimigo novo do Amigo B: crie uma função aqui e adicione no switch de createEnemyModel.
import * as THREE from "three";
import { S } from "./stage";

export interface Model {
  root: THREE.Group;
  color: number;
  animate(t: number, dt: number, speed: number): void;
  flash(): void;
  dispose(): void;
}

export interface PlayerModel extends Model {
  setHp(ratio: number): void;
  setAlive(alive: boolean): void;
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
  wing: makeWingGeometry(),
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
};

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

function blobShadow(r: number) {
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

function flasher(materials: THREE.MeshStandardMaterial[], hex = 0xffffff) {
  let left = 0;
  return {
    flash() {
      left = 0.09;
      for (const m of materials) m.emissive.setHex(hex);
    },
    tick(dt: number) {
      if (left <= 0) return;
      left -= dt;
      if (left <= 0) for (const m of materials) m.emissive.setHex(0x000000);
    },
  };
}

// ---------- jogador ----------

function createLabel(name: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 72;
  const g = canvas.getContext("2d")!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.8, 0.79, 1);
  sprite.renderOrder = 10;

  let last = -1;
  function setHp(ratio: number) {
    const bucket = Math.round(Math.max(0, Math.min(1, ratio)) * 50);
    if (bucket === last) return;
    last = bucket;
    g.clearRect(0, 0, 256, 72);
    g.font = "30px 'Lilita One', system-ui, sans-serif";
    g.textAlign = "center";
    g.lineWidth = 6;
    g.strokeStyle = "rgba(0,0,0,0.75)";
    g.strokeText(name, 128, 32);
    g.fillStyle = "#ffffff";
    g.fillText(name, 128, 32);
    g.fillStyle = "rgba(0,0,0,0.6)";
    g.fillRect(38, 44, 180, 16);
    g.fillStyle = bucket > 25 ? "#5be37a" : bucket > 12 ? "#ffc94d" : "#ff5c5c";
    g.fillRect(41, 47, 174 * (bucket / 50), 10);
    tex.needsUpdate = true;
  }
  setHp(1);
  return { sprite, setHp, dispose: () => (tex.dispose(), mat.dispose()) };
}

export function createPlayerModel(color: number, name: string, isMe: boolean): PlayerModel {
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
    setHp: label.setHp,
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

export function createEnemyModel(type: string, radiusPx: number): Model {
  const r = radiusPx * S * 1.2;
  switch (type) {
    case "slime":
      return slime(r);
    case "morcego":
      return bat(r);
    default:
      return spiky(r);
  }
}

function slime(r: number): Model {
  const color = 0x7ed957;
  const root = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.2, metalness: 0.05 });
  const body = new THREE.Mesh(geo.sphere, mat);
  addEyes(body, 0.32, 0.25, 0.82, 0.24);
  root.add(body, blobShadow(r * 1.1));
  const phase = Math.random() * 10;
  const f = flasher([mat]);
  return {
    root,
    color,
    flash: f.flash,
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
    dispose: () => (mat.dispose(), wingMat.dispose()),
    animate(t, dt) {
      f.tick(dt);
      body.position.y = 1.5 + Math.sin(t * 3 + phase) * 0.2;
      const flap = Math.sin(t * 22 + phase);
      for (const w of wings) w.rotation.z = w.userData.sx * flap * 0.7;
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

export function createProjectileModel(): Model {
  const root = new THREE.Group();
  const core = new THREE.Mesh(geo.sphere, mats.bullet);
  core.scale.setScalar(0.17);
  core.position.y = 1.2;
  const glow = glowSprite(0xffe066, 1.3);
  glow.position.y = 1.2;
  root.add(core, glow);
  return { root, color: 0xffe066, flash() {}, dispose() {}, animate() {} };
}
