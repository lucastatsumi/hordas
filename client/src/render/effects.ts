// Dono: Amigo C (efeitos visuais)
import * as THREE from "three";
import { marcarBrilho } from "../mapa/posProcesso";

const box = new THREE.BoxGeometry(1, 1, 1);
const ringGeo = new THREE.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2);
const matCache = new Map<number, THREE.MeshStandardMaterial>();
const numberTex = new Map<string, THREE.CanvasTexture>();

function matFor(color: number) {
  let m = matCache.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, flatShading: true });
    matCache.set(color, m);
    marcarBrilho([m], 3); // magias brilham com o bloom
  }
  return m;
}

function textureForNumber(text: string, color = "#fff") {
  let t = numberTex.get(text + color);
  if (!t) {
    const c = document.createElement("canvas");
    c.width = 128;
    c.height = 64;
    const g = c.getContext("2d")!;
    g.font = "46px 'Lilita One', system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.lineWidth = 8;
    g.strokeStyle = "#000";
    g.strokeText(text, 64, 34, 120);
    g.fillStyle = color;
    g.fillText(text, 64, 34, 120);
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    numberTex.set(text + color, t);
  }
  return t;
}

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  max: number;
  size: number;
}

interface Fading {
  obj: THREE.Object3D;
  mat: THREE.Material;
  life: number;
  max: number;
  step(p: number, dt: number): void;
  geometry?: THREE.BufferGeometry; // descartada no fim (se for exclusiva do efeito)
  onEnd?: () => void;
}

const meteorGeo = new THREE.DodecahedronGeometry(1, 0);
const meteorMat = new THREE.MeshStandardMaterial({ color: 0x5d4037, emissive: 0xff5722, emissiveIntensity: 0.9, flatShading: true });
marcarBrilho([meteorMat]);
const discGeo = new THREE.CircleGeometry(1, 40).rotateX(-Math.PI / 2);

const flashTex = (() => {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
})();

export class Effects {
  private particles: Particle[] = [];
  private fading: Fading[] = [];

  constructor(private scene: THREE.Scene) {}

  // estouro de pedacinhos (inimigo morrendo, etc.)
  burst(pos: THREE.Vector3, color: number, count = 12, power = 7) {
    if (this.particles.length > 500) return;
    for (let i = 0; i < count; i++) {
      const mesh = new THREE.Mesh(box, matFor(color));
      mesh.position.set(pos.x, 0.6, pos.z);
      const size = 0.12 + Math.random() * 0.16;
      const life = 0.5 + Math.random() * 0.4;
      this.particles.push({
        mesh,
        vel: new THREE.Vector3((Math.random() - 0.5) * power, 3 + Math.random() * 5, (Math.random() - 0.5) * power),
        life,
        max: life,
        size,
      });
      this.scene.add(mesh);
    }
  }

  // anel expandindo no chão
  ring(pos: THREE.Vector3, color: number, toRadius = 7, life = 0.8) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.position.set(pos.x, 0.1, pos.z);
    this.scene.add(mesh);
    this.fading.push({
      obj: mesh,
      mat,
      life,
      max: life,
      step: (p) => {
        mesh.scale.setScalar(0.5 + Math.sqrt(p) * (toRadius - 0.5));
        mat.opacity = 1 - p;
      },
    });
  }

  // corte em arco no chão (golpe de espada). angle = direção no mapa (cos, sin) = (x, z)
  slash(pos: THREE.Vector3, angle: number, radius: number, color = 0xffffff, arc = Math.PI * 0.75, life = 0.22) {
    const mat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
    });
    const geo = new THREE.RingGeometry(0.45, 1, 24, 1, -arc / 2, arc).rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(pos.x, 0.6, pos.z);
    mesh.rotation.y = -angle;
    this.scene.add(mesh);
    this.fading.push({
      obj: mesh,
      mat,
      life,
      max: life,
      step: (p) => {
        mesh.scale.setScalar(radius * (0.7 + p * 0.4));
        mesh.rotation.y = -angle + (p - 0.5) * 0.5; // varre um pouco, parece movimento
        mat.opacity = 0.9 * (1 - p);
        if (p >= 0.999) geo.dispose();
      },
    });
  }

  // nuvem de fumaça (rolamento da ladina)
  smoke(pos: THREE.Vector3, radius: number) {
    this.flash(pos, 0x9e9e9e, radius * 2.2, 0.7, 0.6);
    this.burst(pos, 0x757575, 16, 6);
    this.ring(pos, 0xbdbdbd, radius, 0.6);
  }

  // clarão de luz que cresce e some
  flash(pos: THREE.Vector3, color: number, size: number, life = 0.3, y = 1) {
    const mat = new THREE.SpriteMaterial({
      map: flashTex,
      color,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(pos.x, y, pos.z);
    this.scene.add(sprite);
    this.fading.push({
      obj: sprite,
      mat,
      life,
      max: life,
      step: (p) => {
        sprite.scale.setScalar(size * (0.4 + p * 0.8));
        mat.opacity = 1 - p;
      },
    });
  }

  explosion(pos: THREE.Vector3, radius: number) {
    this.flash(pos, 0xff8a00, radius * 2.6, 0.35);
    this.ring(pos, 0xff7043, radius, 0.45);
    this.burst(pos, 0xff7a1a, 14, 10);
    this.burst(pos, 0x5d4037, 6, 6);
  }

  lightning(pos: THREE.Vector3) {
    const pts: THREE.Vector3[] = [];
    let x = pos.x + (Math.random() - 0.5) * 3;
    let z = pos.z + (Math.random() - 0.5) * 3;
    for (let i = 0; i <= 8; i++) {
      const y = 22 - (i / 8) * 22;
      pts.push(new THREE.Vector3(x, y, z));
      x += (pos.x - x) * 0.35 + (Math.random() - 0.5) * 1.4;
      z += (pos.z - z) * 0.35 + (Math.random() - 0.5) * 1.4;
    }
    pts[pts.length - 1].set(pos.x, 0, pos.z);
    const geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0), 24, 0.09, 5);
    const mat = new THREE.MeshBasicMaterial({ color: 0xe3f6ff, transparent: true, blending: THREE.AdditiveBlending });
    const mesh = new THREE.Mesh(geometry, mat);
    this.scene.add(mesh);
    this.fading.push({ obj: mesh, mat, geometry, life: 0.22, max: 0.22, step: (p) => (mat.opacity = 1 - p) });
    this.flash(pos, 0x80d8ff, 5, 0.3, 0.5);
    this.burst(pos, 0xb3e5fc, 6, 6);
  }

  // meteoro caindo do céu e explodindo
  meteor(pos: THREE.Vector3, radius: number) {
    const group = new THREE.Group();
    const rock = new THREE.Mesh(meteorGeo, meteorMat);
    rock.scale.setScalar(0.7);
    const fire = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: flashTex, color: 0xff6d00, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    fire.scale.setScalar(3);
    group.add(rock, fire);
    const from = new THREE.Vector3(pos.x + 6, 26, pos.z - 6);
    group.position.copy(from);
    this.scene.add(group);
    const mat = fire.material;
    this.fading.push({
      obj: group,
      mat,
      life: 0.32,
      max: 0.32,
      step: (p) => {
        group.position.lerpVectors(from, new THREE.Vector3(pos.x, 0.3, pos.z), p * p);
        rock.rotation.x += 0.3;
        rock.rotation.y += 0.2;
      },
      onEnd: () => this.explosion(pos, radius),
    });
  }

  // super do arqueiro: um punhado de flechas caindo numa área
  arrowRain(pos: THREE.Vector3, radius: number) {
    if (this.fading.length > 80) return;
    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0xffe0a0, transparent: true });
    for (let i = 0; i < 6; i++) {
      const arrow = new THREE.Mesh(box, mat);
      arrow.scale.set(0.07, 1.3, 0.07);
      const a = Math.random() * Math.PI * 2;
      const d = Math.sqrt(Math.random()) * radius;
      arrow.position.set(Math.cos(a) * d, Math.random() * 1.5, Math.sin(a) * d);
      group.add(arrow);
    }
    group.position.set(pos.x, 12, pos.z);
    this.scene.add(group);
    this.fading.push({
      obj: group,
      mat,
      life: 0.28,
      max: 0.28,
      step: (p) => (group.position.y = 12 - 11.4 * Math.min(1, p)),
      onEnd: () => this.ring(pos, 0xffe0a0, radius, 0.25),
    });
  }

  // círculo vermelho avisando onde o chefe vai bater
  // aviso de investida: faixa vermelha no chão na direção (angle) que o monstro vai correr
  lineWarning(pos: THREE.Vector3, angle: number, length: number, width: number, delay: number) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xff1744, transparent: true, opacity: 0.25, depthWrite: false });
    const geo = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0);
    const strip = new THREE.Mesh(geo, mat);
    strip.position.set(pos.x, 0.06, pos.z);
    strip.rotation.y = -angle;
    strip.scale.set(length, 1, width * 2);
    const fillMat = new THREE.MeshBasicMaterial({ color: 0xff5252, transparent: true, opacity: 0.4, depthWrite: false });
    const fill = new THREE.Mesh(geo, fillMat);
    fill.position.y = 0.01;
    strip.add(fill);
    this.scene.add(strip);
    this.fading.push({
      obj: strip,
      mat,
      life: delay,
      max: delay,
      step: (p) => {
        fill.scale.x = Math.max(0.001, p); // enche até a hora da investida
      },
      onEnd: () => {
        geo.dispose();
        fillMat.dispose();
      },
    });
  }

  // baú abrindo: brilho dourado e moedinhas pulando
  chestOpen(pos: THREE.Vector3, radius: number) {
    this.flash(pos, 0xffd54f, radius * 1.5, 0.5, 1);
    this.burst(pos, 0xffd54f, 22, 8);
    this.ring(pos, 0xffe082, radius, 0.5);
  }

  warning(pos: THREE.Vector3, radius: number, delay: number) {
    const mat = new THREE.MeshBasicMaterial({ color: 0xff1744, transparent: true, opacity: 0.2, depthWrite: false });
    const disc = new THREE.Mesh(discGeo, mat);
    disc.position.set(pos.x, 0.05, pos.z);
    disc.scale.setScalar(radius);
    const edgeMat = new THREE.MeshBasicMaterial({ color: 0xff1744, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const edge = new THREE.Mesh(ringGeo, edgeMat);
    edge.scale.setScalar(radius);
    disc.add(edge);
    edge.scale.setScalar(1);
    edge.position.y = 0.01;
    const fill = new THREE.Mesh(discGeo, new THREE.MeshBasicMaterial({ color: 0xff5252, transparent: true, opacity: 0.35, depthWrite: false }));
    fill.position.y = 0.02;
    disc.add(fill);
    this.scene.add(disc);
    this.fading.push({
      obj: disc,
      mat,
      life: delay,
      max: delay,
      step: (p) => {
        fill.scale.setScalar(Math.max(0.001, p)); // enche até a hora do impacto
        mat.opacity = 0.15 + Math.sin(p * 30) * 0.08;
      },
      onEnd: () => {
        edgeMat.dispose();
        (fill.material as THREE.Material).dispose();
      },
    });
  }

  impact(pos: THREE.Vector3, radius: number) {
    this.ring(pos, 0xa1887f, radius, 0.5);
    this.ring(pos, 0xffffff, radius * 0.6, 0.3);
    this.burst(pos, 0x8d6e63, 20, 14);
    this.flash(pos, 0xffccbc, radius * 1.5, 0.25, 0.5);
  }

  dash(pos: THREE.Vector3) {
    this.burst(pos, 0x80deea, 10, 5);
    this.ring(pos, 0x80deea, 2, 0.3);
  }

  ultCast(pos: THREE.Vector3, radius: number) {
    this.flash(pos, 0xff6d00, radius * 1.2, 0.6, 2);
    this.ring(pos, 0xff9100, radius, 0.8);
    this.ring(pos, 0xffea00, radius * 0.6, 0.6);
  }

  nova(pos: THREE.Vector3, radius: number) {
    this.ring(pos, 0x9be7ff, radius, 0.5);
    this.ring(pos, 0xffffff, radius * 0.7, 0.35);
    this.burst(pos, 0xb3e5fc, 14, 12);
  }

  // número de dano subindo
  damageNumber(pos: THREE.Vector3, value: number) {
    if (this.fading.length > 80) return;
    const n = Math.max(1, Math.round(value));
    this.floatText(pos, textureForNumber(String(n)), 1.4, 1.8, 0.7);
  }

  // ouro ganho no monstro: "+N" dourado, maior e um pouco mais demorado que o dano
  goldNumber(pos: THREE.Vector3, amount: number) {
    if (this.fading.length > 80) return;
    this.floatText(pos, textureForNumber(`+${Math.round(amount)} 🪙`, "#ffd83d"), 2.2, 2.8, 1.2);
  }

  private floatText(pos: THREE.Vector3, map: THREE.Texture, width: number, height: number, life: number) {
    const mat = new THREE.SpriteMaterial({ map, transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.renderOrder = 20;
    sprite.scale.set(width, width / 2, 1);
    sprite.position.set(pos.x + (Math.random() - 0.5) * 0.6, height, pos.z);
    this.scene.add(sprite);
    this.fading.push({
      obj: sprite,
      mat,
      life,
      max: life,
      step: (p, dt) => {
        sprite.position.y += dt * 2.5;
        mat.opacity = p < 0.5 ? 1 : 1 - (p - 0.5) * 2;
      },
    });
  }

  update(dt: number) {
    this.particles = this.particles.filter((pt) => {
      pt.life -= dt;
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        return false;
      }
      pt.vel.y -= 22 * dt;
      pt.mesh.position.addScaledVector(pt.vel, dt);
      if (pt.mesh.position.y < 0.06) {
        pt.mesh.position.y = 0.06;
        pt.vel.y *= -0.4;
        pt.vel.x *= 0.7;
        pt.vel.z *= 0.7;
      }
      pt.mesh.rotation.x += dt * 6;
      pt.mesh.rotation.y += dt * 4;
      pt.mesh.scale.setScalar(pt.size * (pt.life / pt.max));
      return true;
    });

    const ended: (() => void)[] = [];
    this.fading = this.fading.filter((f) => {
      f.life -= dt;
      if (f.life <= 0) {
        this.scene.remove(f.obj);
        f.mat.dispose();
        f.geometry?.dispose();
        if (f.onEnd) ended.push(f.onEnd);
        return false;
      }
      f.step(1 - f.life / f.max, dt);
      return true;
    });
    for (const fn of ended) fn(); // depois do filter: podem criar efeitos novos
  }
}
