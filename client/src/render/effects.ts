// Dono: Amigo C (efeitos visuais)
import * as THREE from "three";

const box = new THREE.BoxGeometry(1, 1, 1);
const ringGeo = new THREE.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2);
const matCache = new Map<number, THREE.MeshStandardMaterial>();
const numberTex = new Map<number, THREE.CanvasTexture>();

function matFor(color: number) {
  let m = matCache.get(color);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.35, flatShading: true });
    matCache.set(color, m);
  }
  return m;
}

function textureForNumber(n: number) {
  let t = numberTex.get(n);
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
    g.strokeText(String(n), 64, 34);
    g.fillStyle = "#fff";
    g.fillText(String(n), 64, 34);
    t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    numberTex.set(n, t);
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
}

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

  // anel expandindo no chão (subir de nível)
  ring(pos: THREE.Vector3, color: number) {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, depthWrite: false, side: THREE.DoubleSide });
    const mesh = new THREE.Mesh(ringGeo, mat);
    mesh.position.set(pos.x, 0.1, pos.z);
    this.scene.add(mesh);
    this.fading.push({
      obj: mesh,
      mat,
      life: 0.8,
      max: 0.8,
      step: (p) => {
        mesh.scale.setScalar(1 + p * 6);
        mat.opacity = 1 - p;
      },
    });
  }

  // número de dano subindo
  damageNumber(pos: THREE.Vector3, value: number) {
    if (this.fading.length > 80) return;
    const n = Math.max(1, Math.round(value));
    const mat = new THREE.SpriteMaterial({ map: textureForNumber(n), transparent: true, depthTest: false });
    const sprite = new THREE.Sprite(mat);
    sprite.renderOrder = 20;
    sprite.scale.set(1.4, 0.7, 1);
    sprite.position.set(pos.x + (Math.random() - 0.5) * 0.6, 1.8, pos.z);
    this.scene.add(sprite);
    this.fading.push({
      obj: sprite,
      mat,
      life: 0.7,
      max: 0.7,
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

    this.fading = this.fading.filter((f) => {
      f.life -= dt;
      if (f.life <= 0) {
        this.scene.remove(f.obj);
        f.mat.dispose();
        return false;
      }
      f.step(1 - f.life / f.max, dt);
      return true;
    });
  }
}
