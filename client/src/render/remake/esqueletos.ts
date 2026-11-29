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

export const ESQUELETOS: Record<string, Remake> = { esqueleto };
