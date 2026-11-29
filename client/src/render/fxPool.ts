// Dono: C — Fuzy (visual)
// Peças REAPROVEITÁVEIS dos efeitos de combate (nada é criado por quadro):
//  - Particulas: milhares de pontinhos num só THREE.Points por camada (brilho somado / fumaça), simulados na CPU
//    em arrays fixos. Faíscas, brasas, fagulhas arcanas, neve, poeira e fumaça.
//  - Cubos: pedacinhos (monstro morrendo, gelo, pedra) num só InstancedMesh.
//  - Rastros: arco de luz do golpe (swing trail) — uma geometria só, material por item do pool.
//  - Decalques: marcas no chão (círculo de conjuração, chão queimado, rachadura, gelo) e anéis de onda.
//  - Clarões: sprites de luz que crescem e somem.
// Tudo que acaba volta para o pool (fica invisível na cena) e é reusado no próximo efeito.
import * as THREE from "three";
import { brilhoBloom } from "../mapa/posProcesso";
import { aoMudarQualidade, type Qualidade } from "../mapa/qualidade";

// quantidade de partículas por qualidade (baixa = menos, para PC fraco)
const QTD: Record<Qualidade, number> = { alta: 1, media: 0.7, baixa: 0.4 };
export const fxQualidade = { qtd: 1, brilho: 3 };
const cubeEmissive = { value: 0.35 * 3 }; // brilho dos cubinhos (maior com bloom)
aoMudarQualidade((q) => {
  fxQualidade.qtd = QTD[q];
  fxQualidade.brilho = q === "baixa" ? 1 : 3;
  cubeEmissive.value = 0.35 * fxQualidade.brilho;
});

const tmpColor = new THREE.Color();

// ---------- texturas (geradas uma vez) ----------

function canvasTex(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  draw(c.getContext("2d")!, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const softTex = canvasTex(64, (g, s) => {
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, "rgba(255,255,255,1)");
  grad.addColorStop(0.25, "rgba(255,255,255,0.6)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
});

// círculo de conjuração: anéis, marcas, estrela de 6 pontas e "runas" (traços simples, inventados)
const runeTex = canvasTex(256, (g, s) => {
  const c = s / 2;
  g.strokeStyle = "#fff";
  g.fillStyle = "#fff";
  g.lineCap = "round";
  const ring = (r: number, w: number) => {
    g.lineWidth = w;
    g.beginPath();
    g.arc(c, c, r, 0, Math.PI * 2);
    g.stroke();
  };
  ring(122, 5);
  ring(108, 2);
  ring(70, 3);
  ring(40, 2);
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const r0 = i % 4 === 0 ? 108 : 113;
    g.lineWidth = i % 4 === 0 ? 3 : 1.5;
    g.beginPath();
    g.moveTo(c + Math.cos(a) * r0, c + Math.sin(a) * r0);
    g.lineTo(c + Math.cos(a) * 122, c + Math.sin(a) * 122);
    g.stroke();
  }
  // "runas": pequenos glifos de traços entre os anéis
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x = c + Math.cos(a) * 89;
    const y = c + Math.sin(a) * 89;
    g.lineWidth = 2.5;
    g.beginPath();
    for (let k = 0; k < 3; k++) {
      const x0 = x + (rnd() - 0.5) * 14;
      const y0 = y + (rnd() - 0.5) * 14;
      g.moveTo(x0, y0);
      g.lineTo(x0 + (rnd() - 0.5) * 14, y0 + (rnd() - 0.5) * 14);
    }
    g.stroke();
  }
  // estrela de 6 pontas (dois triângulos)
  g.lineWidth = 3;
  for (const off of [0, Math.PI / 3]) {
    g.beginPath();
    for (let k = 0; k <= 3; k++) {
      const a = off + (k / 3) * Math.PI * 2 - Math.PI / 2;
      const x = c + Math.cos(a) * 70;
      const y = c + Math.sin(a) * 70;
      if (k === 0) g.moveTo(x, y);
      else g.lineTo(x, y);
    }
    g.stroke();
  }
});

// chão queimado: mancha escura com bordas irregulares
const scorchTex = canvasTex(128, (g, s) => {
  const c = s / 2;
  let seed = 3;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 26; i++) {
    const a = rnd() * Math.PI * 2;
    const d = rnd() * 30;
    const r = 18 + rnd() * 26;
    const x = c + Math.cos(a) * d;
    const y = c + Math.sin(a) * d;
    const grad = g.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, "rgba(255,255,255,0.35)");
    grad.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, s, s);
  }
});

// rachaduras no chão (golpe forte): linhas quebradas saindo do centro
const crackTex = canvasTex(128, (g, s) => {
  const c = s / 2;
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.strokeStyle = "#fff";
  g.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    let a = (i / 9) * Math.PI * 2 + rnd() * 0.4;
    let x = c;
    let y = c;
    let w = 4;
    g.beginPath();
    g.moveTo(x, y);
    for (let k = 0; k < 6; k++) {
      a += (rnd() - 0.5) * 0.8;
      const step = 6 + rnd() * 6;
      x += Math.cos(a) * step;
      y += Math.sin(a) * step;
      g.lineWidth = w;
      g.lineTo(x, y);
      w = Math.max(1, w - 0.6);
    }
    g.stroke();
  }
});

// gelo no chão: cristais pontudos em volta
const frostTex = canvasTex(128, (g, s) => {
  const c = s / 2;
  let seed = 5;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const grad = g.createRadialGradient(c, c, 10, c, c, c);
  grad.addColorStop(0, "rgba(255,255,255,0.05)");
  grad.addColorStop(0.75, "rgba(255,255,255,0.35)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  g.fillStyle = "rgba(255,255,255,0.85)";
  for (let i = 0; i < 22; i++) {
    const a = rnd() * Math.PI * 2;
    const r0 = 22 + rnd() * 20;
    const r1 = r0 + 12 + rnd() * 22;
    const w = 0.06 + rnd() * 0.06;
    g.beginPath();
    g.moveTo(c + Math.cos(a - w) * r0, c + Math.sin(a - w) * r0);
    g.lineTo(c + Math.cos(a) * r1, c + Math.sin(a) * r1);
    g.lineTo(c + Math.cos(a + w) * r0, c + Math.sin(a + w) * r0);
    g.fill();
  }
});

export type DecalKind = "runa" | "queimado" | "rachadura" | "gelo" | "anel";
const ringTex = canvasTex(128, (g, s) => {
  const c = s / 2;
  const grad = g.createRadialGradient(c, c, c * 0.55, c, c, c);
  grad.addColorStop(0, "rgba(255,255,255,0)");
  grad.addColorStop(0.75, "rgba(255,255,255,1)");
  grad.addColorStop(0.85, "rgba(255,255,255,0.9)");
  grad.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
});
const DECAL_TEX: Record<DecalKind, THREE.Texture> = { runa: runeTex, queimado: scorchTex, rachadura: crackTex, gelo: frostTex, anel: ringTex };
// queimado e rachadura escurecem o chão; o resto brilha (somado)
const DECAL_DARK: Record<DecalKind, boolean> = { runa: false, queimado: true, rachadura: true, gelo: false, anel: false };

// ---------- partículas (THREE.Points com shader próprio) ----------

const PARTICLE_VS = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aAlpha;
  uniform float uScale;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    vColor = aColor;
    vAlpha = aAlpha;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uScale / max(0.1, -mv.z);
  }`;
const PARTICLE_FS = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uGain;
  uniform float uAdd;
  varying vec3 vColor;
  varying float vAlpha;
  void main() {
    float a = texture2D(uMap, gl_PointCoord).a * vAlpha;
    if (a < 0.004) discard;
    // brilho somado: centro esbranquiçado (passa do limiar do bloom); fumaça: cor normal
    vec3 col = mix(vColor, vColor * uGain + vec3(0.25) * a, uAdd);
    gl_FragColor = vec4(col, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export interface EmitOpts {
  drag?: number; // freio (1/s)
  grav?: number; // gravidade (unidades/s², positivo = cai)
  alpha?: number;
  delay?: number; // segundos até aparecer
  bounce?: boolean; // quica no chão
}

class ParticleLayer {
  readonly points: THREE.Points;
  private n = 0;
  private pos: Float32Array;
  private col: Float32Array;
  private size: Float32Array;
  private alpha: Float32Array;
  private vel: Float32Array;
  private life: Float32Array;
  private max: Float32Array;
  private s0: Float32Array;
  private s1: Float32Array;
  private a0: Float32Array;
  private drag: Float32Array;
  private grav: Float32Array;
  private delay: Float32Array;
  private bounce: Uint8Array;
  private geo = new THREE.BufferGeometry();
  private attrs: THREE.BufferAttribute[];

  constructor(
    scene: THREE.Scene,
    private cap: number,
    additive: boolean,
  ) {
    this.pos = new Float32Array(cap * 3);
    this.col = new Float32Array(cap * 3);
    this.size = new Float32Array(cap);
    this.alpha = new Float32Array(cap);
    this.vel = new Float32Array(cap * 3);
    this.life = new Float32Array(cap);
    this.max = new Float32Array(cap);
    this.s0 = new Float32Array(cap);
    this.s1 = new Float32Array(cap);
    this.a0 = new Float32Array(cap);
    this.drag = new Float32Array(cap);
    this.grav = new Float32Array(cap);
    this.delay = new Float32Array(cap);
    this.bounce = new Uint8Array(cap);
    const mk = (arr: Float32Array, n: number) => new THREE.BufferAttribute(arr, n).setUsage(THREE.DynamicDrawUsage);
    this.attrs = [mk(this.pos, 3), mk(this.col, 3), mk(this.size, 1), mk(this.alpha, 1)];
    this.geo.setAttribute("position", this.attrs[0]);
    this.geo.setAttribute("aColor", this.attrs[1]);
    this.geo.setAttribute("aSize", this.attrs[2]);
    this.geo.setAttribute("aAlpha", this.attrs[3]);
    this.geo.setDrawRange(0, 0);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: softTex }, uScale: { value: 400 }, uGain: brilhoBloom, uAdd: { value: additive ? 1 : 0 } },
      vertexShader: PARTICLE_VS,
      fragmentShader: PARTICLE_FS,
      transparent: true,
      depthWrite: false,
      blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    this.points = new THREE.Points(this.geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = additive ? 11 : 10;
    // tamanho na tela: depende da altura do alvo onde está desenhando e do campo de visão da câmera
    const tmp = new THREE.Vector2();
    this.points.onBeforeRender = (renderer, _scene, camera) => {
      const rt = renderer.getRenderTarget();
      const h = rt ? rt.height : renderer.getDrawingBufferSize(tmp).y;
      const fov = (camera as THREE.PerspectiveCamera).fov ?? 45;
      mat.uniforms.uScale.value = (1.5 * h) / (2 * Math.tan((fov * Math.PI) / 360)); // 1.5: tamanho base em unidades do mundo
    };
    scene.add(this.points);
  }

  get count() {
    return this.n;
  }

  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: number, size0: number, size1: number, life: number, o?: EmitOpts) {
    let i = this.n;
    if (i >= this.cap) i = (Math.random() * this.cap) | 0; // cheio: troca uma qualquer (nunca cria mais)
    else this.n++;
    const i3 = i * 3;
    this.pos[i3] = x;
    this.pos[i3 + 1] = y;
    this.pos[i3 + 2] = z;
    this.vel[i3] = vx;
    this.vel[i3 + 1] = vy;
    this.vel[i3 + 2] = vz;
    tmpColor.setHex(color);
    this.col[i3] = tmpColor.r;
    this.col[i3 + 1] = tmpColor.g;
    this.col[i3 + 2] = tmpColor.b;
    this.life[i] = this.max[i] = life;
    this.s0[i] = size0;
    this.s1[i] = size1;
    this.size[i] = 0;
    this.a0[i] = o?.alpha ?? 1;
    this.alpha[i] = 0;
    this.drag[i] = o?.drag ?? 0;
    this.grav[i] = o?.grav ?? 0;
    this.delay[i] = o?.delay ?? 0;
    this.bounce[i] = o?.bounce ? 1 : 0;
  }

  private copy(from: number, to: number) {
    const f3 = from * 3;
    const t3 = to * 3;
    for (let k = 0; k < 3; k++) {
      this.pos[t3 + k] = this.pos[f3 + k];
      this.vel[t3 + k] = this.vel[f3 + k];
      this.col[t3 + k] = this.col[f3 + k];
    }
    this.size[to] = this.size[from];
    this.alpha[to] = this.alpha[from];
    this.life[to] = this.life[from];
    this.max[to] = this.max[from];
    this.s0[to] = this.s0[from];
    this.s1[to] = this.s1[from];
    this.a0[to] = this.a0[from];
    this.drag[to] = this.drag[from];
    this.grav[to] = this.grav[from];
    this.delay[to] = this.delay[from];
    this.bounce[to] = this.bounce[from];
  }

  update(dt: number) {
    const p = this.pos;
    const v = this.vel;
    for (let i = 0; i < this.n; i++) {
      if (this.delay[i] > 0) {
        this.delay[i] -= dt;
        this.alpha[i] = 0;
        continue;
      }
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.n--;
        if (i !== this.n) this.copy(this.n, i);
        i--;
        continue;
      }
      const i3 = i * 3;
      const d = Math.max(0, 1 - this.drag[i] * dt);
      v[i3] *= d;
      v[i3 + 1] = v[i3 + 1] * d - this.grav[i] * dt;
      v[i3 + 2] *= d;
      p[i3] += v[i3] * dt;
      p[i3 + 1] += v[i3 + 1] * dt;
      p[i3 + 2] += v[i3 + 2] * dt;
      if (this.bounce[i] && p[i3 + 1] < 0.05) {
        p[i3 + 1] = 0.05;
        v[i3 + 1] *= -0.35;
        v[i3] *= 0.6;
        v[i3 + 2] *= 0.6;
      }
      const t = 1 - this.life[i] / this.max[i]; // 0 → 1
      this.size[i] = this.s0[i] + (this.s1[i] - this.s0[i]) * t;
      // entra rápido e some suave
      this.alpha[i] = this.a0[i] * Math.min(1, t * 10) * (1 - t * t);
    }
    this.geo.setDrawRange(0, this.n);
    if (this.n > 0) {
      for (let k = 0; k < this.attrs.length; k++) {
        const a = this.attrs[k];
        a.clearUpdateRanges();
        a.addUpdateRange(0, this.n * a.itemSize);
        a.needsUpdate = true;
      }
    }
  }
}

export class Particulas {
  readonly glow: ParticleLayer; // brilho somado (faíscas, brasas, fagulhas)
  readonly smoke: ParticleLayer; // fumaça e poeira (cor normal)
  constructor(scene: THREE.Scene) {
    this.smoke = new ParticleLayer(scene, 1200, false);
    this.glow = new ParticleLayer(scene, 3000, true);
  }
  update(dt: number) {
    this.glow.update(dt);
    this.smoke.update(dt);
  }
}

// ---------- cubinhos (InstancedMesh) ----------


export class Cubos {
  private mesh: THREE.InstancedMesh;
  private n = 0;
  private pos: Float32Array;
  private vel: Float32Array;
  private rot: Float32Array;
  private life: Float32Array;
  private max: Float32Array;
  private size: Float32Array;
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private e = new THREE.Euler();
  private v = new THREE.Vector3();
  private s = new THREE.Vector3();

  constructor(
    scene: THREE.Scene,
    private cap = 700,
  ) {
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    // brilho na cor de cada cubo (o emissivo normal é uma cor só para todos)
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uEmis = cubeEmissive;
      sh.fragmentShader = "uniform float uEmis;\n" + sh.fragmentShader.replace(
        "vec3 totalEmissiveRadiance = emissive;",
        "vec3 totalEmissiveRadiance = emissive + vColor.rgb * uEmis;",
      );
    };
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, cap);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.setColorAt(0, tmpColor.setHex(0xffffff)); // cria o instanceColor
    this.mesh.count = 0;
    this.mesh.frustumCulled = false;
    this.pos = new Float32Array(cap * 3);
    this.vel = new Float32Array(cap * 3);
    this.rot = new Float32Array(cap * 3);
    this.life = new Float32Array(cap);
    this.max = new Float32Array(cap);
    this.size = new Float32Array(cap);
    scene.add(this.mesh);
  }

  get count() {
    return this.n;
  }

  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, color: number, size: number, life: number) {
    let i = this.n;
    if (i >= this.cap) i = (Math.random() * this.cap) | 0;
    else this.n++;
    const i3 = i * 3;
    this.pos[i3] = x;
    this.pos[i3 + 1] = y;
    this.pos[i3 + 2] = z;
    this.vel[i3] = vx;
    this.vel[i3 + 1] = vy;
    this.vel[i3 + 2] = vz;
    this.rot[i3] = Math.random() * 6;
    this.rot[i3 + 1] = Math.random() * 6;
    this.rot[i3 + 2] = 0;
    this.life[i] = this.max[i] = life;
    this.size[i] = size;
    this.mesh.setColorAt(i, tmpColor.setHex(color));
  }

  update(dt: number) {
    const p = this.pos;
    const v = this.vel;
    let colorsMoved = false;
    for (let i = 0; i < this.n; i++) {
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        this.n--;
        if (i !== this.n) {
          const f3 = this.n * 3;
          const t3 = i * 3;
          for (let k = 0; k < 3; k++) {
            p[t3 + k] = p[f3 + k];
            v[t3 + k] = v[f3 + k];
            this.rot[t3 + k] = this.rot[f3 + k];
          }
          this.life[i] = this.life[this.n];
          this.max[i] = this.max[this.n];
          this.size[i] = this.size[this.n];
          this.mesh.getColorAt(this.n, tmpColor);
          this.mesh.setColorAt(i, tmpColor);
          colorsMoved = true;
        }
        i--;
        continue;
      }
      const i3 = i * 3;
      v[i3 + 1] -= 22 * dt;
      p[i3] += v[i3] * dt;
      p[i3 + 1] += v[i3 + 1] * dt;
      p[i3 + 2] += v[i3 + 2] * dt;
      if (p[i3 + 1] < 0.06) {
        p[i3 + 1] = 0.06;
        v[i3 + 1] *= -0.4;
        v[i3] *= 0.7;
        v[i3 + 2] *= 0.7;
      }
      this.rot[i3] += dt * 6;
      this.rot[i3 + 1] += dt * 4;
      const sc = this.size[i] * (this.life[i] / this.max[i]);
      this.q.setFromEuler(this.e.set(this.rot[i3], this.rot[i3 + 1], 0));
      this.m.compose(this.v.set(p[i3], p[i3 + 1], p[i3 + 2]), this.q, this.s.set(sc, sc, sc));
      this.mesh.setMatrixAt(i, this.m);
    }
    this.mesh.count = this.n;
    if (this.n > 0) this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor && (colorsMoved || this.n > 0)) this.mesh.instanceColor.needsUpdate = true;
  }
}

// ---------- animações de objetos do pool (rastros, decalques, clarões) ----------

interface Anim {
  life: number;
  max: number;
  delay: number;
  step(p: number): void;
  end(): void;
}

class Pool<T> {
  private free: T[] = [];
  constructor(private make: () => T) {}
  get() {
    return this.free.pop() ?? this.make();
  }
  put(o: T) {
    this.free.push(o);
  }
}

// rastro do golpe: arco de luz. A geometria guarda só (u, v): u = ao longo do arco, v = de dentro para fora.
const TRAIL_SEGMENTS = 40;
const trailGeo = (() => {
  const g = new THREE.BufferGeometry();
  const pos: number[] = [];
  const idx: number[] = [];
  for (let i = 0; i <= TRAIL_SEGMENTS; i++) {
    const u = i / TRAIL_SEGMENTS;
    pos.push(u, 0, 0, u, 1, 0);
    if (i < TRAIL_SEGMENTS) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
})();

const TRAIL_VS = /* glsl */ `
  uniform float uArc;
  uniform float uInner;
  uniform float uDir;
  varying vec2 vUv;
  void main() {
    vUv = position.xy;
    float a = (position.x - 0.5) * uArc * uDir;
    float r = mix(uInner, 1.0, position.y);
    vec3 p = vec3(cos(a) * r, 0.0, sin(a) * r);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }`;
const TRAIL_FS = /* glsl */ `
  uniform vec3 uColor;
  uniform float uHead;
  uniform float uTail;
  uniform float uFade;
  uniform float uGain;
  varying vec2 vUv;
  void main() {
    float d = uHead - vUv.x; // distância atrás da ponta
    if (d < 0.0 || d > uTail) discard;
    float k = 1.0 - d / uTail;
    // max(): no Windows (ANGLE/D3D) pow(0, y) vira NaN e o bloom espalha um quadrado preto na tela
    float edge = pow(max(vUv.y, 1e-3), 2.5); // borda de fora mais forte (onde passou o fio da lâmina)
    float a = k * (0.4 + 0.6 * edge) * uFade * smoothstep(0.0, 0.15, vUv.y);
    vec3 col = mix(uColor, vec3(1.0), pow(max(edge, 1e-3), 6.0) * k) * uGain;
    gl_FragColor = vec4(col * a, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

interface Trail {
  group: THREE.Group;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
}

const decalGeo = new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
interface Decal {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
}

interface Flash {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
}

export interface TrailOpts {
  arc: number; // abertura do arco (rad)
  radius: number;
  inner?: number; // 0..1 (fração do raio onde começa o rastro)
  tilt?: number; // inclinação (rad) — golpe na diagonal
  y?: number;
  life: number;
  tail?: number; // comprimento do rastro (fração do arco)
  dir?: 1 | -1; // sentido do golpe
  color: number;
  gain?: number; // brilho extra (bloom)
  delay?: number;
}

export interface DecalOpts {
  size: number; // raio
  life: number;
  color: number;
  opacity?: number;
  grow?: [number, number]; // escala de → até
  spin?: number; // rad/s
  y?: number;
  delay?: number;
  fadeIn?: number; // fração da vida para aparecer
}

export class Formas {
  private anims: Anim[] = [];
  private trails: Pool<Trail>;
  private decals: Record<DecalKind, Pool<Decal>>;
  private flashes: Pool<Flash>;

  constructor(private scene: THREE.Scene) {
    this.trails = new Pool(() => {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uArc: { value: Math.PI },
          uInner: { value: 0.5 },
          uDir: { value: 1 },
          uColor: { value: new THREE.Color() },
          uHead: { value: 0 },
          uTail: { value: 0.5 },
          uFade: { value: 1 },
          uGain: { value: 1 },
        },
        vertexShader: TRAIL_VS,
        fragmentShader: TRAIL_FS,
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      });
      const mesh = new THREE.Mesh(trailGeo, mat);
      mesh.frustumCulled = false;
      mesh.renderOrder = 12;
      const group = new THREE.Group();
      group.add(mesh);
      group.visible = false;
      this.scene.add(group);
      return { group, mesh, mat };
    });
    const decalPool = (kind: DecalKind) =>
      new Pool<Decal>(() => {
        const dark = DECAL_DARK[kind];
        const mat = new THREE.MeshBasicMaterial({
          map: DECAL_TEX[kind],
          transparent: true,
          depthWrite: false,
          blending: dark ? THREE.NormalBlending : THREE.AdditiveBlending,
          polygonOffset: true,
          polygonOffsetFactor: -2,
        });
        const mesh = new THREE.Mesh(decalGeo, mat);
        mesh.renderOrder = dark ? 2 : 9;
        mesh.visible = false;
        this.scene.add(mesh);
        return { mesh, mat };
      });
    this.decals = { runa: decalPool("runa"), queimado: decalPool("queimado"), rachadura: decalPool("rachadura"), gelo: decalPool("gelo"), anel: decalPool("anel") };
    this.flashes = new Pool(() => {
      const mat = new THREE.SpriteMaterial({ map: softTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 13;
      this.scene.add(sprite);
      return { sprite, mat };
    });
  }

  get active() {
    return this.anims.length;
  }

  private add(life: number, delay: number, step: (p: number) => void, end: () => void) {
    this.anims.push({ life, max: life, delay, step, end });
  }

  /** Arco de luz do golpe. angle = direção no mapa (cos, sin) = (x, z). */
  trail(x: number, z: number, angle: number, o: TrailOpts) {
    if (this.anims.length > 260) return;
    const t = this.trails.get();
    const u = t.mat.uniforms;
    u.uArc.value = o.arc;
    u.uInner.value = o.inner ?? 0.55;
    u.uDir.value = o.dir ?? 1;
    (u.uColor.value as THREE.Color).setHex(o.color);
    u.uTail.value = o.tail ?? 0.55;
    u.uGain.value = (o.gain ?? 1) * (fxQualidade.brilho > 1 ? 1.6 : 1);
    u.uHead.value = 0;
    u.uFade.value = 1;
    t.group.position.set(x, o.y ?? 1, z);
    t.group.rotation.set(0, -angle, 0);
    t.mesh.rotation.set(o.tilt ?? 0, 0, 0);
    t.mesh.scale.setScalar(o.radius);
    const tail = u.uTail.value as number;
    this.add(
      o.life,
      o.delay ?? 0,
      (p) => {
        t.group.visible = true;
        // a ponta corre rápido (ease-out) e o rastro some no fim
        const e = 1 - (1 - p) * (1 - p);
        u.uHead.value = e * (1 + tail);
        u.uFade.value = p < 0.6 ? 1 : 1 - (p - 0.6) / 0.4;
      },
      () => {
        t.group.visible = false;
        this.trails.put(t);
      },
    );
  }

  decal(kind: DecalKind, x: number, z: number, o: DecalOpts) {
    if (this.anims.length > 260) return;
    const d = this.decals[kind].get();
    const [g0, g1] = o.grow ?? [1, 1];
    const op = o.opacity ?? 1;
    const fadeIn = o.fadeIn ?? 0.08;
    d.mat.color.setHex(o.color);
    if (!DECAL_DARK[kind]) d.mat.color.multiplyScalar(fxQualidade.brilho > 1 ? 1.8 : 1);
    d.mesh.position.set(x, o.y ?? 0.07, z);
    d.mesh.rotation.set(0, Math.random() * Math.PI * 2, 0);
    const spin = o.spin ?? 0;
    let last = 0;
    this.add(
      o.life,
      o.delay ?? 0,
      (p) => {
        d.mesh.visible = true;
        const e = 1 - (1 - p) * (1 - p) * (1 - p);
        d.mesh.scale.setScalar(o.size * (g0 + (g1 - g0) * e));
        d.mat.opacity = op * Math.min(1, p / fadeIn) * (p < 0.55 ? 1 : 1 - (p - 0.55) / 0.45);
        d.mesh.rotation.y += spin * (p - last) * o.life;
        last = p;
      },
      () => {
        d.mesh.visible = false;
        this.decals[kind].put(d);
      },
    );
  }

  flash(x: number, y: number, z: number, color: number, size: number, life: number, delay = 0) {
    if (this.anims.length > 260) return;
    const f = this.flashes.get();
    f.mat.color.setHex(color).multiplyScalar(fxQualidade.brilho > 1 ? 1.5 : 1);
    f.sprite.position.set(x, y, z);
    this.add(
      life,
      delay,
      (p) => {
        f.sprite.visible = true;
        f.sprite.scale.setScalar(size * (0.4 + p * 0.8));
        f.mat.opacity = 1 - p;
      },
      () => {
        f.sprite.visible = false;
        this.flashes.put(f);
      },
    );
  }

  update(dt: number) {
    for (let i = 0; i < this.anims.length; i++) {
      const a = this.anims[i];
      if (a.delay > 0) {
        a.delay -= dt;
        continue;
      }
      a.life -= dt;
      if (a.life <= 0) {
        a.step(1);
        a.end();
        this.anims[i] = this.anims[this.anims.length - 1];
        this.anims.pop();
        i--;
        continue;
      }
      a.step(1 - a.life / a.max);
    }
  }
}
