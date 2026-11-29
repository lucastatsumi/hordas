// Dono: C — Fuzy (cliente 3D)
// Esqueletos (rig KayKit em pose T): um corpo de ossos comum + o figurino de cada tipo, pelas folhas v3.
import * as THREE from "three";
import { blob, box, lathe, mix, spike, torus, tube, type AddPart, type Bones, type P, type Remake } from "./kit";

export const BONE = 0xead6a6;
export const BONE_DARK = 0xc4ab78;
const SOCKET = 0x1c1410;

export interface SkelOpts {
  eyeGlow?: number; // brilho nos olhos (0 = órbitas vazias)
  skull?: number; // escala do crânio
}

/** Corpo de ossos: crânio grande, costelas, coluna, bacia, braços/pernas finos com juntas e mãos/pés. */
export function skeletonBody(B: Bones, add: AddPart, o: SkelOpts = {}) {
  const hips = B("hips"), chest = B("chest"), head = B("head");
  const bone = (_u: number, d: THREE.Vector3) => mix(BONE, BONE_DARK, Math.max(0, -d.y) * 0.5);
  // coluna e bacia
  add(tube([[0, hips.y, hips.z - 0.01], [0, B("spine").y, -0.012], [0, chest.y + 0.05, -0.01]], [0.018, 0.017, 0.018], (_u, _d, p) => (Math.sin(p.y * 260) > 0.3 ? BONE_DARK : BONE), { radial: 7, steps: 8 }), ["hips", "spine", "chest"]);
  add(lathe([[0.55, 1], [0.95, 0.75], [1, 0.3], [0.7, 0]], [0, hips.y - 0.035, 0], [0.085, 0.07, 0.06], () => BONE, { segs: 10 }), { hips: 1 });
  // caixa torácica: anéis de costela
  for (let i = 0; i < 4; i++) {
    const y = chest.y - 0.07 + i * 0.035, r = 0.095 - Math.abs(i - 1.5) * 0.008;
    add(torus([0, y, 0.0], r, 0.014, () => BONE, { scale: [1, 1, 0.75], seg: 14, tseg: 4 }), ["spine", "chest"]);
  }
  add(box([0, chest.y - 0.02, 0.06], [0.022, 0.13, 0.014], BONE), ["chest"]); // esterno
  add(tube([[-0.11, chest.y + 0.05, 0], [0.11, chest.y + 0.05, 0]], [0.014, 0.014], () => BONE, { radial: 6, steps: 3 }), ["chest"]); // clavículas
  // crânio grande, órbitas, nariz e dentes
  const k = o.skull ?? 1.55;
  const hb = { head: 1 };
  const hc = new THREE.Vector3(0, head.y + 0.11 * k, 0.01);
  add(blob(hc.toArray() as P, [0.12 * k, 0.115 * k, 0.12 * k], (d) => mix(BONE, BONE_DARK, Math.max(0, -d.y) * 0.4), { w: 14, h: 10 }), hb);
  add(blob([0, hc.y - 0.07 * k, hc.z + 0.04 * k], [0.085 * k, 0.05 * k, 0.08 * k], () => BONE, { w: 10, h: 7 }), hb); // maxilar
  for (const s of [1, -1]) {
    add(blob([s * 0.045 * k, hc.y + 0.0, hc.z + 0.1 * k], [0.034 * k, 0.036 * k, 0.02 * k], () => SOCKET, { w: 8, h: 6, rot: [0, s * 0.3, 0] }), hb);
    if (o.eyeGlow) add(blob([s * 0.045 * k, hc.y, hc.z + 0.112 * k], [0.012 * k, 0.014 * k, 0.008 * k], () => o.eyeGlow!, { w: 6, h: 4, noise: 0 }), hb, { glow: true });
    add(blob([s * 0.05 * k, hc.y + 0.04 * k, hc.z + 0.1 * k], [0.04 * k, 0.01 * k, 0.018 * k], () => BONE_DARK, { w: 8, h: 4, rot: [0, s * 0.3, s * 0.35] }), hb); // sobrancelha
  }
  add(spike([0, hc.y - 0.03 * k, hc.z + 0.115 * k], [0, hc.y - 0.05 * k, hc.z + 0.12 * k], 0.014 * k, SOCKET, SOCKET, { radial: 3 }), hb);
  for (let i = -3; i <= 3; i++) add(box([i * 0.017 * k, hc.y - 0.085 * k, hc.z + 0.11 * k], [0.013 * k, 0.022 * k, 0.01 * k], 0xfaf2dc), hb);
  // braços e mãos (pose T: ao longo de x)
  for (const s of [1, -1]) {
    const c = s > 0 ? "l" : "r";
    const up = B("upperarm" + c), lo = B("lowerarm" + c), wr = B("wrist" + c), ha = B("hand" + c);
    add(tube([up.toArray() as P, lo.toArray() as P, wr.toArray() as P], [0.024, 0.02, 0.019], bone, { radial: 7, steps: 8, capStart: 0.8, capEnd: 0.6 }), ["upperarm" + c, "lowerarm" + c, "wrist" + c]);
    add(blob(lo.toArray() as P, [0.024, 0.022, 0.022], () => BONE), { ["lowerarm" + c]: 1 });
    add(blob(ha.toArray() as P, [0.04, 0.016, 0.038], () => BONE), { ["hand" + c]: 1 });
    for (const t of [-1, 0, 1]) add(tube([[ha.x + s * 0.02, ha.y, ha.z + t * 0.016], [ha.x + s * 0.06, ha.y - 0.012, ha.z + t * 0.02]], [0.007, 0.005], () => BONE, { radial: 5, steps: 2, capEnd: 0.6 }), { ["hand" + c]: 1 });
    add(tube([[ha.x, ha.y, ha.z + 0.02], [ha.x + s * 0.025, ha.y - 0.005, ha.z + 0.045]], [0.007, 0.005], () => BONE, { radial: 5, steps: 2 }), { ["hand" + c]: 1 });
    // pernas e pés
    const ul = B("upperleg" + c), ll = B("lowerleg" + c), ft = B("foot" + c), to = B("toes" + c);
    add(tube([ul.toArray() as P, ll.toArray() as P, ft.toArray() as P], [0.027, 0.023, 0.02], bone, { radial: 7, steps: 8, capStart: 0.8, capEnd: 0.6 }), ["upperleg" + c, "lowerleg" + c, "foot" + c]);
    add(blob(ll.toArray() as P, [0.026, 0.025, 0.026], () => BONE), { ["lowerleg" + c]: 1 });
    add(blob([ft.x, ft.y - 0.035, ft.z + 0.02], [0.03, 0.02, 0.045], () => BONE), { ["foot" + c]: 0.6, ["toes" + c]: 0.4 });
    for (const t of [-1, 0, 1]) add(tube([[to.x + t * 0.014, to.y + 0.008, to.z], [to.x + t * 0.016, to.y + 0.005, to.z + 0.03]], [0.008, 0.006], () => BONE, { radial: 5, steps: 2, capEnd: 0.6 }), { ["toes" + c]: 1 });
  }
}

// peças de figurino reaproveitáveis
export function pauldron(add: AddPart, B: Bones, s: number, hex: number, spikeHex: number, size = 1) {
  const c = s > 0 ? "l" : "r";
  const up = B("upperarm" + c);
  add(lathe([[0, 1], [0.55, 0.85], [0.9, 0.45], [1, 0], [0.9, -0.1]], [up.x + s * 0.01, up.y + 0.01, up.z], [0.06 * size, 0.05 * size, 0.06 * size], () => hex, { segs: 10, rot: [0, 0, -s * 0.5] }), { ["upperarm" + c]: 1 });
  for (const t of [-1, 1]) add(spike([up.x + s * 0.02, up.y + 0.045 * size, up.z + t * 0.02], [up.x + s * 0.04, up.y + 0.1 * size, up.z + t * 0.025], 0.014 * size, spikeHex, spikeHex, { radial: 5 }), { ["upperarm" + c]: 1 }, { sharp: 8 });
}
export function bracer(add: AddPart, B: Bones, s: number, hex: number, r = 0.024) {
  const c = s > 0 ? "l" : "r";
  const lo = B("lowerarm" + c), wr = B("wrist" + c);
  const a = lo.clone().lerp(wr, 0.45), b = lo.clone().lerp(wr, 0.95);
  add(tube([a.toArray() as P, b.toArray() as P], [r, r * 1.1], () => hex, { radial: 9, steps: 2, capStart: 0.15, capEnd: 0.15 }), { ["lowerarm" + c]: 1 });
}
export function beltAndSkirt(add: AddPart, B: Bones, belt: number, skirt: number, skirtDark: number, len = 0.1) {
  const hips = B("hips");
  add(torus([0, hips.y + 0.02, 0], 0.085, 0.014, () => belt, { scale: [1, 1, 0.75], seg: 14, tseg: 4 }), { hips: 1 });
  add(torus([0, hips.y + 0.02, 0.064], 0.018, 0.006, () => 0xb8b0a0, { rot: [Math.PI / 2, 0, 0], seg: 8, tseg: 3 }), { hips: 1 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const x = Math.sin(a) * 0.085, z = Math.cos(a) * 0.065;
    add(spike([x, hips.y + 0.01, z], [x * 1.25, hips.y - len - (i % 2) * 0.02, z * 1.25], 0.03, i % 2 ? skirt : skirtDark, skirtDark, { radial: 4 }), ["hips", "upperlegl", "upperlegr"], { sharp: 6 });
  }
}

const esqueleto: Remake = {
  sculpt(B: Bones, add: AddPart) {
    skeletonBody(B, add);
    for (const s of [1, -1]) {
      pauldron(add, B, s, 0x6f6070, 0x9a8c98);
      bracer(add, B, s, 0x7a4a2a);
    }
    beltAndSkirt(add, B, 0x6a4026, 0x8a3e24, 0x6a2c18);
  },
};

// ---- guerreiro: armadura pesada escura com friso dourado, elmo de leque, tabardo roxo e espada
const ARMOR = 0x5c5468, ARMOR_DARK = 0x433d4f, GOLD = 0xd9a441, PURPLE = 0x8a3e9a, EYE_PURPLE = 0xc070ff;
const guerreiro: Remake = {
  glow: EYE_PURPLE,
  sculpt(B: Bones, add: AddPart) {
    skeletonBody(B, add, { eyeGlow: 0xd8a0ff });
    const chest = B("chest"), hips = B("hips"), head = B("head");
    // couraça
    add(lathe([[0.7, 1], [0.95, 0.8], [1, 0.45], [0.85, 0.1], [0.75, 0]], [0, chest.y - 0.1, 0.005], [0.12, 0.17, 0.1], (t) => (t < 0.08 || t > 0.92 ? GOLD : ARMOR), { segs: 12 }), ["spine", "chest"]);
    add(box([0, hips.y - 0.04, 0.07], [0.07, 0.11, 0.012], PURPLE, { taper: -0.3 }), { hips: 1 });
    add(box([0, hips.y - 0.04, 0.066], [0.082, 0.12, 0.008], GOLD, { taper: -0.3 }), { hips: 1 });
    add(torus([0, hips.y + 0.02, 0], 0.09, 0.016, () => ARMOR_DARK, { scale: [1, 1, 0.8], seg: 14, tseg: 4 }), { hips: 1 });
    // elmo com leque
    const hb = { head: 1 }, hy = head.y + 0.17;
    add(lathe([[0, 1], [0.6, 0.9], [0.95, 0.5], [1, 0.1], [0.95, 0]], [0, hy - 0.02, 0.0], [0.2, 0.17, 0.2], (t) => (t > 0.85 ? GOLD : ARMOR), { segs: 14 }), hb);
    for (let i = 0; i < 9; i++) {
      const a = -1.1 + (i / 8) * 2.2;
      add(box([Math.sin(a) * 0.12, hy + 0.13 + Math.cos(a) * 0.1, -0.03], [0.05, 0.13, 0.03], i % 2 ? GOLD : ARMOR_DARK, { rot: [0, 0, -a], taper: -0.4 }), hb);
    }
    for (const s of [1, -1]) {
      pauldron(add, B, s, ARMOR, GOLD, 1.6);
      bracer(add, B, s, ARMOR_DARK, 0.034);
      const c = s > 0 ? "l" : "r";
      const ll = B("lowerleg" + c), ft = B("foot" + c);
      add(tube([ll.toArray() as P, [ft.x, ft.y - 0.01, ft.z + 0.01]], [0.038, 0.042], (u) => (u > 0.85 ? GOLD : ARMOR), { radial: 9, steps: 3, capStart: 0.2, capEnd: 0.4 }), ["lowerleg" + c, "foot" + c]);
      add(blob([ft.x, ft.y - 0.035, ft.z + 0.03], [0.045, 0.03, 0.065], () => ARMOR_DARK), { ["foot" + c]: 0.6, ["toes" + c]: 0.4 });
      add(blob(B("hand" + c).toArray() as P, [0.05, 0.035, 0.045], () => ARMOR_DARK), { ["hand" + c]: 1 });
    }
    // espada curva na mão direita
    const h = B("handr");
    add(box([h.x - 0.03, h.y, h.z], [0.03, 0.024, 0.06], GOLD), { handr: 1 });
    add(tube([[h.x - 0.03, h.y, h.z + 0.03], [h.x - 0.035, h.y + 0.02, h.z + 0.14], [h.x - 0.02, h.y + 0.05, h.z + 0.24]], [[0.012, 0.03], [0.012, 0.034], [0.003, 0.008]], () => 0xd8dce4, { radial: 4, steps: 6, capStart: 0, capEnd: 0.2 }), { handr: 1 });
  },
};

// ---- ladino: capuz/bandana vermelha com pontas soltas, máscara, bolsas de couro e adagas
const RED = 0xa8402e, RED_DARK = 0x7a2a1e, LEATHER = 0x7a4a2a, CLOTH = 0x8a8a8e;
const ladino: Remake = {
  glow: EYE_PURPLE,
  sculpt(B: Bones, add: AddPart) {
    skeletonBody(B, add, { eyeGlow: 0xd8a0ff });
    const head = B("head"), hb = { head: 1 };
    const hy = head.y + 0.17;
    add(lathe([[0, 1], [0.6, 0.93], [0.95, 0.65], [1.05, 0.3], [1.0, 0.05], [0.9, 0]], [0, hy - 0.09, -0.035], [0.215, 0.29, 0.215], (t) => mix(RED, RED_DARK, t), { segs: 16, rot: [-0.12, 0, 0] }), hb);
    add(lathe([[0.95, 1], [1.02, 0.5], [0.85, 0]], [0, hy - 0.16, 0.035], [0.18, 0.1, 0.17], () => CLOTH, { segs: 14 }), hb); // máscara
    for (const s of [1, -1]) {
      add(tube([[s * 0.05, hy + 0.05, -0.17], [s * 0.15, hy + 0.08, -0.28], [s * 0.26, hy + 0.04, -0.33]], [[0.04, 0.012], [0.035, 0.01], [0.006, 0.004]], () => RED, { radial: 6, steps: 6, up: [0, 1, 0] }), hb, { sharp: 6 });
      bracer(add, B, s, LEATHER, 0.03);
      // adaga
      const h = B(s > 0 ? "handl" : "handr");
      const bn = { [s > 0 ? "handl" : "handr"]: 1 };
      add(box([h.x + s * 0.01, h.y, h.z + 0.02], [0.02, 0.018, 0.04], LEATHER), bn);
      add(tube([[h.x + s * 0.01, h.y, h.z + 0.04], [h.x + s * 0.012, h.y + 0.005, h.z + 0.13]], [[0.008, 0.022], [0.002, 0.004]], () => 0xd8dce4, { radial: 4, steps: 3, capStart: 0, capEnd: 0.2 }), bn);
    }
    add(tube([[-0.1, B("chest").y + 0.05, 0.06], [0.1, B("hips").y + 0.03, 0.06]], [0.012, 0.012], () => LEATHER, { radial: 5, steps: 2 }), ["chest", "spine"]);
    beltAndSkirt(add, B, LEATHER, RED_DARK, 0x5a2018, 0.08);
    add(box([0.07, B("hips").y - 0.0, 0.07], [0.05, 0.05, 0.03], LEATHER), { hips: 1 }); // bolsa
  },
};

// ---- mago: manto roxo comprido com friso dourado, gola alta, gema no peito, marca vermelha no crânio e cajado
const ROBE = 0x6a3a86, ROBE_DARK = 0x4e2a66, ROBE_LIGHT = 0xd8a6a0;
const mago: Remake = {
  glow: EYE_PURPLE,
  sculpt(B: Bones, add: AddPart) {
    skeletonBody(B, add, { eyeGlow: 0xd8a0ff });
    const chest = B("chest"), hips = B("hips"), head = B("head");
    // manto do peito até o chão (a parte de baixo segue as pernas)
    add(lathe([[0.55, 1], [0.7, 0.8], [0.85, 0.5], [1, 0.08], [1.02, 0]], [0, 0.0, 0.0], [0.17, chest.y + 0.06, 0.14], (t) => (t > 0.93 ? GOLD : t < 0.05 ? ROBE_LIGHT : t > 0.4 && Math.abs(Math.sin(t * 9)) > 0.97 ? ROBE_DARK : ROBE), { segs: 16 }),
      ["chest", "spine", "hips", "upperlegl", "upperlegr", "lowerlegl", "lowerlegr"], { sharp: 3 });
    add(box([0, hips.y - 0.04, 0.13], [0.06, 0.24, 0.01], GOLD, { taper: -0.3, rot: [-0.25, 0, 0] }), ["hips", "upperlegl", "upperlegr"]);
    // gola alta e gema
    add(lathe([[0.7, 1], [1, 0.6], [0.8, 0]], [0, chest.y + 0.03, -0.02], [0.14, 0.12, 0.12], (t) => (t < 0.2 ? ROBE_LIGHT : ROBE), { segs: 14 }), { chest: 1 });
    add(blob([0, chest.y - 0.02, 0.12], [0.025, 0.035, 0.012], () => 0xc45cff, { w: 6, h: 4, noise: 0 }), { chest: 1 }, { glow: true });
    // marca vermelha no crânio
    add(blob([0.03, head.y + 0.26, 0.11], [0.03, 0.04, 0.012], () => 0xb83a3a, { w: 6, h: 4, rot: [-0.6, 0, 0.3] }), { head: 1 });
    // mangas largas
    for (const s of [1, -1]) {
      const c = s > 0 ? "l" : "r";
      const up = B("upperarm" + c), lo = B("lowerarm" + c), wr = B("wrist" + c);
      add(tube([up.toArray() as P, lo.toArray() as P, wr.toArray() as P], [0.04, 0.045, 0.065], (u) => (u > 0.9 ? GOLD : ROBE), { radial: 10, steps: 8, capStart: 0.4, capEnd: 0.05 }), ["upperarm" + c, "lowerarm" + c, "wrist" + c]);
    }
    // cajado com gema na mão direita
    const h = B("handr"), bn = { handr: 1 };
    add(tube([[h.x, h.y - 0.25, h.z], [h.x, h.y, h.z], [h.x, h.y + 0.25, h.z]], [0.011, 0.012, 0.011], () => 0x7a4a2a, { radial: 6, steps: 6 }), bn);
    add(torus([h.x, h.y + 0.29, h.z], 0.035, 0.008, () => GOLD, { rot: [Math.PI / 2, 0, 0], seg: 12, tseg: 4 }), bn);
    add(blob([h.x, h.y + 0.29, h.z], [0.018, 0.026, 0.018], () => 0xc45cff, { w: 6, h: 4, noise: 0 }), bn, { glow: true });
  },
};

export const ESQUELETOS: Record<string, Remake> = { esqueleto, esqueleto_guerreiro: guerreiro, esqueleto_ladino: ladino, esqueleto_mago: mago };
