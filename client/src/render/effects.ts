// Dono: Amigo C (efeitos visuais)
import * as THREE from "three";
import { marcarBrilho } from "../mapa/posProcesso";
import { Cubos, Formas, Particulas, fxQualidade } from "./fxPool";

const box = new THREE.BoxGeometry(1, 1, 1);
const ringGeo = new THREE.RingGeometry(0.8, 1, 40).rotateX(-Math.PI / 2);
const numberTex = new Map<string, THREE.CanvasTexture>();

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

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const TAU = Math.PI * 2;

// cores dos efeitos de combate
const COR = {
  aco: 0xfff1d6, // rastro da espada
  acoForte: 0xffc46b, // golpe forte (dourado)
  faisca: 0xffd27a,
  poeira: 0xb39b7f,
  arcano: 0xb388ff,
  arcanoClaro: 0xe8dcff,
  fogo: 0xff6d00,
  fogoClaro: 0xffd54f,
  fumaca: 0x4a4440,
  gelo: 0x8fe3ff,
  geloClaro: 0xe6fbff,
};

export type Forca = "leve" | "forte";

export class Effects {
  private fading: Fading[] = [];
  readonly part: Particulas;
  private cubos: Cubos;
  private formas: Formas;
  private swingSide = 1; // alterna o lado do corte a cada golpe
  timeScale = 1; // câmera lenta dos efeitos (só para a vitrine ?fxdemo / prints)

  constructor(private scene: THREE.Scene) {
    this.part = new Particulas(scene);
    this.cubos = new Cubos(scene);
    this.formas = new Formas(scene);
  }

  /** quantidade ajustada pela qualidade gráfica */
  private q(n: number) {
    return Math.max(1, Math.round(n * fxQualidade.qtd));
  }

  // estouro de pedacinhos (inimigo morrendo, etc.) — cubos do pool, sem criar objetos
  burst(pos: THREE.Vector3, color: number, count = 12, power = 7) {
    const n = this.q(count);
    for (let i = 0; i < n; i++) {
      this.cubos.emit(
        pos.x,
        0.6,
        pos.z,
        (Math.random() - 0.5) * power,
        3 + Math.random() * 5,
        (Math.random() - 0.5) * power,
        color,
        0.12 + Math.random() * 0.16,
        0.5 + Math.random() * 0.4,
      );
    }
  }

  // anel expandindo no chão
  ring(pos: THREE.Vector3, color: number, toRadius = 7, life = 0.8) {
    this.formas.decal("anel", pos.x, pos.z, { size: toRadius, life, color, grow: [0.08, 1], y: 0.1, fadeIn: 0.01 });
  }

  // corte em arco (golpe genérico). angle = direção no mapa (cos, sin) = (x, z)
  slash(pos: THREE.Vector3, angle: number, radius: number, color = 0xffffff, arc = Math.PI * 0.75, life = 0.22) {
    this.formas.trail(pos.x, pos.z, angle, { arc, radius, life, color, y: 0.8, inner: 0.45, dir: this.nextSide() });
  }

  private nextSide(): 1 | -1 {
    this.swingSide = -this.swingSide;
    return this.swingSide as 1 | -1;
  }

  // nuvem de fumaça (rolamento da ladina)
  smoke(pos: THREE.Vector3, radius: number) {
    for (let i = 0, n = this.q(16); i < n; i++) {
      const a = rnd(0, TAU);
      const sp = rnd(1, 3);
      this.part.smoke.emit(pos.x + Math.cos(a) * radius * 0.3, rnd(0.3, 1.2), pos.z + Math.sin(a) * radius * 0.3, Math.cos(a) * sp, rnd(0.3, 1), Math.sin(a) * sp, 0x9e9e9e, rnd(1.6, 2.4), rnd(3.5, 5), rnd(0.8, 1.3), { drag: 2, alpha: 0.55 });
    }
    this.burst(pos, 0x757575, 8, 6);
    this.ring(pos, 0xbdbdbd, radius, 0.6);
  }

  // clarão de luz que cresce e some
  flash(pos: THREE.Vector3, color: number, size: number, life = 0.3, y = 1) {
    this.formas.flash(pos.x, y, pos.z, color, size, life);
  }

  // ======================= GUERREIRO =======================

  /**
   * Golpe de arma: rastro de luz no ar + faíscas onde a lâmina passa.
   * "leve" = corte rápido e fino; "forte" = arco maior e mais grosso, faíscas, poeira e rachadura no chão.
   */
  swing(pos: THREE.Vector3, angle: number, radius: number, forca: Forca) {
    const dir = this.nextSide();
    const forte = forca === "forte";
    const tilt = dir * (forte ? 0.35 : 0.5);
    const arc = forte ? Math.PI * 1.15 : Math.PI * 0.8;
    const life = forte ? 0.32 : 0.18;
    this.formas.trail(pos.x, pos.z, angle, {
      arc,
      radius: radius * (forte ? 1.15 : 1),
      inner: forte ? 0.35 : 0.55,
      tilt,
      y: 1,
      life,
      tail: forte ? 0.7 : 0.5,
      dir,
      color: forte ? COR.acoForte : COR.aco,
      gain: forte ? 1.4 : 1,
    });
    if (forte) {
      // núcleo branco por cima (parece mais grosso) e um segundo arco rente ao chão
      this.formas.trail(pos.x, pos.z, angle, { arc, radius: radius * 1.05, inner: 0.75, tilt, y: 1, life: life * 0.8, tail: 0.4, dir, color: 0xffffff, gain: 1.6 });
      this.formas.trail(pos.x, pos.z, angle, { arc: arc * 0.9, radius: radius * 1.2, inner: 0.6, y: 0.25, life: life * 1.2, tail: 0.6, dir, color: COR.faisca, gain: 0.8, delay: 0.03 });
    }
    // faíscas na frente (onde a lâmina "bate")
    const hit = radius * 0.85;
    const hx = pos.x + Math.cos(angle) * hit;
    const hz = pos.z + Math.sin(angle) * hit;
    this.sparks(hx, 0.9, hz, angle, forte ? 22 : 7, forte ? 9 : 6);
    if (forte) {
      this.dust(hx, hz, radius * 0.5, 10);
      this.formas.decal("rachadura", hx, hz, { size: radius * 0.55, life: 1.6, color: 0x2b2118, opacity: 0.55, grow: [0.7, 1] });
      this.formas.flash(hx, 0.9, hz, COR.acoForte, radius * 0.7, 0.15);
      this.formas.decal("anel", hx, hz, { size: radius * 0.6, life: 0.3, color: 0xfff3d0, opacity: 0.45, grow: [0.1, 1], fadeIn: 0.01, y: 0.1 });
    }
  }

  /** faíscas de impacto (metal): saem para a frente e caem quicando */
  sparks(x: number, y: number, z: number, angle: number, count: number, power: number, color = COR.faisca) {
    for (let i = 0, n = this.q(count); i < n; i++) {
      const a = angle + rnd(-0.9, 0.9);
      const sp = rnd(0.4, 1) * power;
      this.part.glow.emit(x, y, z, Math.cos(a) * sp, rnd(1, 5), Math.sin(a) * sp, Math.random() < 0.3 ? 0xffffff : color, rnd(0.18, 0.3), 0.04, rnd(0.25, 0.5), { grav: 18, drag: 1.5, bounce: true });
    }
  }

  /** poeira levantando do chão */
  dust(x: number, z: number, radius: number, count: number) {
    for (let i = 0, n = this.q(count); i < n; i++) {
      const a = rnd(0, TAU);
      const d = rnd(0, radius);
      const sp = rnd(0.6, 2.2);
      this.part.smoke.emit(x + Math.cos(a) * d, rnd(0.1, 0.4), z + Math.sin(a) * d, Math.cos(a) * sp, rnd(0.4, 1.4), Math.sin(a) * sp, COR.poeira, rnd(0.8, 1.3), rnd(2, 3.2), rnd(0.6, 1), { drag: 2.5, alpha: 0.5 });
    }
  }

  /** acerto num monstro: faisquinhas (barato: poucas partículas; para de emitir se o pool estiver cheio) */
  hit(pos: THREE.Vector3, color = COR.faisca, n = 5) {
    if (this.part.glow.count > 2400) return;
    const a0 = rnd(0, TAU);
    for (let i = 0, c = this.q(n); i < c; i++) {
      const a = a0 + rnd(-1.4, 1.4);
      const sp = rnd(2, 5);
      this.part.glow.emit(pos.x, rnd(0.6, 1.1), pos.z, Math.cos(a) * sp, rnd(1, 4), Math.sin(a) * sp, color, rnd(0.15, 0.25), 0.03, rnd(0.2, 0.35), { grav: 14, drag: 2 });
    }
  }

  /** Redemoinho: arco de 360° em volta, faíscas saindo girando, poeira e onda no chão */
  whirlwind(pos: THREE.Vector3, radius: number) {
    const dir = this.nextSide();
    this.formas.trail(pos.x, pos.z, rnd(0, TAU), { arc: TAU, radius, inner: 0.35, tilt: 0.12, y: 0.9, life: 0.38, tail: 0.75, dir, color: COR.acoForte, gain: 1.1 });
    this.formas.trail(pos.x, pos.z, rnd(0, TAU), { arc: TAU, radius: radius * 0.92, inner: 0.7, tilt: -0.1, y: 1.2, life: 0.32, tail: 0.5, dir, color: 0xffffff, gain: 1.5, delay: 0.05 });
    this.formas.decal("anel", pos.x, pos.z, { size: radius * 1.1, life: 0.45, color: 0xfff0c8, opacity: 0.55, grow: [0.3, 1], fadeIn: 0.01, y: 0.1 });
    this.formas.decal("rachadura", pos.x, pos.z, { size: radius * 0.6, life: 1.4, color: 0x2b2118, opacity: 0.45, grow: [0.8, 1] });
    // faíscas tangentes (como se saíssem da lâmina girando)
    for (let i = 0, n = this.q(30); i < n; i++) {
      const a = (i / n) * TAU;
      const r = radius * rnd(0.7, 1);
      const t = a + (Math.PI / 2) * dir;
      const sp = rnd(4, 8);
      this.part.glow.emit(pos.x + Math.cos(a) * r, rnd(0.6, 1.3), pos.z + Math.sin(a) * r, Math.cos(t) * sp + Math.cos(a) * 2, rnd(1, 3), Math.sin(t) * sp + Math.sin(a) * 2, Math.random() < 0.3 ? 0xffffff : COR.faisca, rnd(0.18, 0.3), 0.04, rnd(0.3, 0.55), { grav: 12, drag: 1.5, delay: (i / n) * 0.18 });
    }
    for (let i = 0, n = this.q(18); i < n; i++) {
      const a = rnd(0, TAU);
      const sp = rnd(2, 4);
      this.part.smoke.emit(pos.x + Math.cos(a) * radius * 0.5, 0.2, pos.z + Math.sin(a) * radius * 0.5, Math.cos(a) * sp, rnd(0.3, 1), Math.sin(a) * sp, COR.poeira, rnd(1, 1.5), rnd(2.5, 3.5), rnd(0.6, 0.9), { drag: 2.5, alpha: 0.45 });
    }
  }

  /** Investida: poeira e riscos de vento no caminho + estouro de faíscas no fim */
  charge(pos: THREE.Vector3, angle: number, dist: number, time = 0.2) {
    const cx = Math.cos(angle);
    const cz = Math.sin(angle);
    for (let i = 0, n = this.q(22); i < n; i++) {
      const k = i / n;
      const x = pos.x + cx * dist * k;
      const z = pos.z + cz * dist * k;
      const side = rnd(-1, 1);
      this.part.smoke.emit(x - cz * side * 0.5, 0.2, z + cx * side * 0.5, -cz * side * 2 - cx, rnd(0.5, 1.2), cx * side * 2 - cz, COR.poeira, rnd(0.9, 1.3), rnd(2.2, 3), rnd(0.6, 0.9), { drag: 2.5, alpha: 0.5, delay: k * time });
      if (i % 2 === 0) this.part.glow.emit(x - cz * side * 0.6, rnd(0.6, 1.6), z + cx * side * 0.6, -cx * 10, 0, -cz * 10, 0xfff6e0, rnd(0.2, 0.3), 0.05, 0.22, { drag: 3, delay: k * time, alpha: 0.8 });
    }
    const ex = pos.x + cx * dist;
    const ez = pos.z + cz * dist;
    this.formas.decal("anel", ex, ez, { size: 3, life: 0.35, color: 0xfff0c8, grow: [0.2, 1], delay: time, fadeIn: 0.01, y: 0.1 });
    this.formas.flash(ex, 1, ez, COR.acoForte, 4, 0.2, time);
    for (let i = 0, c = this.q(14); i < c; i++) {
      const a = angle + rnd(-1.2, 1.2);
      const sp = rnd(3, 8);
      this.part.glow.emit(ex, 0.9, ez, Math.cos(a) * sp, rnd(1, 5), Math.sin(a) * sp, COR.faisca, rnd(0.18, 0.3), 0.04, rnd(0.25, 0.45), { grav: 18, drag: 1.5, bounce: true, delay: time });
    }
  }

  // ======================= MAGO =======================

  /** Círculo de conjuração no chão + brilho na mão. Cor e tamanho dependem da magia. */
  cast(pos: THREE.Vector3, angle: number, color: number, size: number, forte: boolean) {
    this.formas.decal("runa", pos.x, pos.z, { size, life: forte ? 0.75 : 0.4, color, opacity: forte ? 0.95 : 0.6, grow: [0.5, 1], spin: forte ? 2.5 : 4, y: 0.09 });
    const hx = pos.x + Math.cos(angle) * 0.7;
    const hz = pos.z + Math.sin(angle) * 0.7;
    this.formas.flash(hx, 1.3, hz, color, forte ? 2.6 : 1.4, forte ? 0.25 : 0.16);
    // fagulhas subindo do círculo
    for (let i = 0, n = this.q(forte ? 18 : 6); i < n; i++) {
      const a = rnd(0, TAU);
      const r = size * rnd(0.5, 1);
      this.part.glow.emit(pos.x + Math.cos(a) * r, 0.15, pos.z + Math.sin(a) * r, 0, rnd(1.5, 3.5), 0, Math.random() < 0.3 ? 0xffffff : color, rnd(0.18, 0.3), 0.05, rnd(0.4, 0.7), { drag: 1 });
    }
  }

  /** Rastro dos projéteis: chamado todo quadro para cada projétil; `k` = quantas partículas neste quadro */
  projectileTrail(kind: string, x: number, y: number, z: number, k: number) {
    if (kind === "fogo") {
      for (let i = 0; i < k; i++) {
        this.part.glow.emit(x + rnd(-0.15, 0.15), y + rnd(-0.15, 0.15), z + rnd(-0.15, 0.15), rnd(-0.6, 0.6), rnd(0.5, 1.8), rnd(-0.6, 0.6), Math.random() < 0.5 ? COR.fogo : COR.fogoClaro, rnd(0.45, 0.7), 0.05, rnd(0.25, 0.45), { drag: 2 });
        if (Math.random() < 0.35) this.part.smoke.emit(x, y, z, rnd(-0.3, 0.3), rnd(0.6, 1.2), rnd(-0.3, 0.3), COR.fumaca, 0.5, rnd(1.4, 2), rnd(0.5, 0.8), { drag: 1.5, alpha: 0.35 });
      }
    } else if (kind === "arcano") {
      for (let i = 0; i < k; i++) {
        const a = rnd(0, TAU);
        this.part.glow.emit(x, y, z, Math.cos(a) * 0.6, rnd(-0.3, 0.6), Math.sin(a) * 0.6, Math.random() < 0.4 ? COR.arcanoClaro : COR.arcano, rnd(0.25, 0.4), 0.02, rnd(0.25, 0.4), { drag: 2 });
      }
    } else {
      // adaga / flecha: risco claro e fino
      for (let i = 0; i < k; i++) this.part.glow.emit(x, y, z, 0, 0, 0, 0xf2f2f2, 0.18, 0.02, 0.15, { alpha: 0.6 });
    }
  }

  /** projétil sumiu (acertou ou acabou o alcance). A bola de fogo já tem a "explosao" do servidor. */
  projectilePop(kind: string, pos: THREE.Vector3) {
    if (kind === "arcano") {
      this.formas.flash(pos.x, 1.2, pos.z, COR.arcano, 2, 0.18);
      for (let i = 0, n = this.q(12); i < n; i++) {
        const a = rnd(0, TAU);
        const sp = rnd(1.5, 4);
        this.part.glow.emit(pos.x, 1.2, pos.z, Math.cos(a) * sp, rnd(-1, 3), Math.sin(a) * sp, Math.random() < 0.4 ? 0xffffff : COR.arcano, rnd(0.2, 0.35), 0.03, rnd(0.25, 0.45), { drag: 3, grav: 2 });
      }
    } else if (kind !== "fogo") {
      this.hit(pos, 0xf2f2f2, 3);
    }
  }

  /** Explosão de fogo: clarão, onda, brasas, fumaça e chão queimado */
  explosion(pos: THREE.Vector3, radius: number) {
    this.formas.flash(pos.x, 1, pos.z, 0xff8a00, radius * 2.6, 0.35);
    this.formas.flash(pos.x, 1, pos.z, 0xfff3c0, radius * 1.2, 0.15);
    this.formas.decal("anel", pos.x, pos.z, { size: radius * 1.05, life: 0.4, color: 0xff7043, grow: [0.15, 1], fadeIn: 0.01, y: 0.12 });
    this.formas.decal("queimado", pos.x, pos.z, { size: radius * 0.9, life: 2.6, color: 0x000000, opacity: 0.7, grow: [0.6, 1], fadeIn: 0.03 });
    for (let i = 0, n = this.q(36); i < n; i++) {
      const a = rnd(0, TAU);
      const sp = rnd(2, 7) * Math.min(2, radius / 4);
      this.part.glow.emit(pos.x, rnd(0.4, 1.2), pos.z, Math.cos(a) * sp, rnd(2, 7), Math.sin(a) * sp, Math.random() < 0.5 ? COR.fogo : COR.fogoClaro, rnd(0.25, 0.5), 0.05, rnd(0.4, 0.9), { grav: 7, drag: 1.8, bounce: true });
    }
    for (let i = 0, n = this.q(12); i < n; i++) {
      const a = rnd(0, TAU);
      const d = rnd(0, radius * 0.5);
      this.part.glow.emit(pos.x + Math.cos(a) * d, rnd(0.5, 1.5), pos.z + Math.sin(a) * d, Math.cos(a) * 1.5, rnd(1, 2.5), Math.sin(a) * 1.5, COR.fogo, rnd(1.6, 2.4), rnd(0.4, 0.8), rnd(0.25, 0.4), { drag: 2 });
      this.part.smoke.emit(pos.x + Math.cos(a) * d, rnd(0.6, 1.4), pos.z + Math.sin(a) * d, Math.cos(a) * 1.2, rnd(1.2, 2.4), Math.sin(a) * 1.2, COR.fumaca, rnd(1.2, 1.8), rnd(3, 4.2), rnd(0.9, 1.4), { drag: 1.5, alpha: 0.5, delay: 0.08 });
    }
    this.burst(pos, 0x5d4037, 5, 6);
  }

  /** Nova glacial: onda de gelo, cristais no chão, neve e estilhaços */
  nova(pos: THREE.Vector3, radius: number) {
    this.formas.flash(pos.x, 0.8, pos.z, COR.gelo, radius * 1.1, 0.25);
    this.formas.decal("anel", pos.x, pos.z, { size: radius, life: 0.45, color: COR.gelo, grow: [0.1, 1], fadeIn: 0.01, y: 0.12 });
    this.formas.decal("anel", pos.x, pos.z, { size: radius * 0.7, life: 0.35, color: 0xffffff, grow: [0.1, 1], fadeIn: 0.01, y: 0.13, delay: 0.06 });
    this.formas.decal("gelo", pos.x, pos.z, { size: radius * 0.95, life: 2, color: COR.gelo, opacity: 0.45, grow: [0.4, 1], fadeIn: 0.1 });
    for (let i = 0, n = this.q(16); i < n; i++) {
      const a = rnd(0, TAU);
      const sp = rnd(3, 8);
      this.cubos.emit(pos.x, 0.4, pos.z, Math.cos(a) * sp, rnd(3, 7), Math.sin(a) * sp, Math.random() < 0.5 ? COR.gelo : COR.geloClaro, rnd(0.12, 0.26), rnd(0.5, 0.9));
    }
    for (let i = 0, n = this.q(40); i < n; i++) {
      const a = rnd(0, TAU);
      const r = radius * rnd(0.2, 1);
      this.part.glow.emit(pos.x + Math.cos(a) * r, rnd(0.1, 0.6), pos.z + Math.sin(a) * r, Math.cos(a) * 0.8, rnd(1, 3), Math.sin(a) * 0.8, Math.random() < 0.5 ? COR.geloClaro : COR.gelo, rnd(0.2, 0.35), 0.05, rnd(0.6, 1.1), { drag: 1.2, delay: (r / radius) * 0.15 });
    }
    for (let i = 0, n = this.q(10); i < n; i++) {
      const a = rnd(0, TAU);
      this.part.smoke.emit(pos.x + Math.cos(a) * radius * 0.6, 0.2, pos.z + Math.sin(a) * radius * 0.6, Math.cos(a), 0.4, Math.sin(a), 0xdff6ff, rnd(1.2, 1.8), rnd(3, 4), rnd(0.8, 1.2), { drag: 1.5, alpha: 0.3 });
    }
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
    this.flash(pos, 0x80d8ff, 7, 0.3, 0.5);
    this.formas.flash(pos.x, 6, pos.z, 0xe3f6ff, 10, 0.12);
    this.formas.decal("queimado", pos.x, pos.z, { size: 1.6, life: 1.6, color: 0x000000, opacity: 0.6, fadeIn: 0.02 });
    this.formas.decal("anel", pos.x, pos.z, { size: 2.6, life: 0.3, color: 0x80d8ff, grow: [0.1, 1], fadeIn: 0.01, y: 0.1 });
    this.sparks(pos.x, 0.3, pos.z, 0, 8, 6, 0xb3e5fc);
    this.sparks(pos.x, 0.3, pos.z, Math.PI, 8, 6, 0xe3f6ff);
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
    dt *= this.timeScale;
    this.part.update(dt);
    this.cubos.update(dt);
    this.formas.update(dt);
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
