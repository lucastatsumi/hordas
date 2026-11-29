// Dono: C — Fuzy (cliente 3D)
// Remake do chefe Golem Ancestral (golem_ancestral) pela folha v3: corpo em anel de pedras com um olho
// dourado no meio, ruínas no alto, musgo escorrendo, punhos de blocos e pernas de pilar com runas.
// Malha nova no esqueleto do goleling_evolved.glb (rig voador: os "braços" são as cadeias Wing1-4).
import * as THREE from "three";
import { blob, box, lathe, spike, torus, tube, type AddPart, type Bones, type P, type Remake } from "./kit";

const C = {
  stone: 0xb59c78,
  stoneB: 0xa58b68,
  stoneDark: 0x7c6750,
  moss: 0x9cb53a,
  mossDark: 0x6f8a25,
  rune: 0xffd24a,
  eye: 0xffc22e,
  pupil: 0x2a1606,
  bud: 0xe8822a,
  gold: 0xd9a441,
};

function sculpt(B: Bones, add: AddPart) {
  const torso = { Torso: 1 };
  const head = { Head: 1 };
  const O = new THREE.Vector3(0, 0.33, 0.0); // centro do anel
  const R = 0.15;

  // ---- anel de pedras (10 blocos facetados)
  const N = 10;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2 + 0.31;
    const c: P = [O.x + Math.cos(a) * R, O.y + Math.sin(a) * R, O.z];
    add(box(c, [0.075, 0.088, 0.085], i % 2 ? C.stone : C.stoneB, { rot: [0, 0, a], taper: -0.25, seed: i + 1 }), torso);
    // runa brilhando em blocos da frente
    if (i % 2 === 0) {
      add(torus([c[0] + Math.cos(a) * 0.01, c[1] + Math.sin(a) * 0.01, O.z + 0.068], 0.016, 0.005, () => C.rune, { rot: [Math.PI / 2, 0, 0], seg: 6, tseg: 3 }), torso, { glow: true });
    }
  }
  // anel interno escuro (moldura do olho)
  add(torus([O.x, O.y, O.z], 0.088, 0.024, () => C.stoneDark, { rot: [Math.PI / 2, 0, 0], seg: 16, tseg: 6 }), torso);
  // olho: globo dourado, pupila em fenda e quatro pontas de ouro (preso à cabeça)
  add(blob([O.x, O.y, O.z + 0.02], [0.07, 0.07, 0.045], () => C.eye, { w: 14, h: 10, noise: 0 }), head, { glow: true });
  add(blob([O.x, O.y, O.z + 0.064], [0.011, 0.052, 0.006], () => C.pupil, { w: 8, h: 6, noise: 0 }), head);
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 2;
    const b = O.clone().add(new THREE.Vector3(Math.cos(a) * 0.072, Math.sin(a) * 0.072, 0.03));
    const t = O.clone().add(new THREE.Vector3(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0.03));
    add(spike(b.toArray() as P, t.toArray() as P, 0.012, C.gold, C.gold, { radial: 4 }), head, { sharp: 8 });
  }

  // ---- musgo por cima do anel, escorrendo
  for (let i = 0; i < 9; i++) {
    const a = Math.PI * (0.12 + (i / 8) * 0.76);
    const c: P = [O.x + Math.cos(a) * (R + 0.02), O.y + Math.sin(a) * (R + 0.03), O.z];
    add(blob(c, [0.052, 0.026, 0.085], (d) => (d.y > 0 ? C.moss : C.mossDark), { w: 8, h: 5, rot: [0, 0, a - Math.PI / 2] }), torso);
    if (i % 2 === 1) {
      const z = O.z + (i % 4 === 1 ? 0.07 : -0.07);
      add(spike([c[0], c[1] - 0.01, z], [c[0] * 1.05, c[1] - 0.06 - (i % 3) * 0.02, z], 0.014, C.moss, C.mossDark, { radial: 5 }), torso, { sharp: 8 });
    }
  }
  // folhas
  for (const s of [1, -1]) {
    for (const [dx, dy] of [[0.12, 0.47], [0.17, 0.43]] as const) {
      add(blob([s * dx, dy, 0.02], [0.03, 0.008, 0.016], () => C.moss, { w: 6, h: 3, rot: [0, 0, s * 0.7] }), torso);
    }
  }

  // ---- ruínas no alto: pilares com arco
  for (const [x, h, w] of [[0, 0.1, 0.06], [-0.08, 0.072, 0.048], [0.08, 0.075, 0.048], [0.135, 0.05, 0.036]] as const) {
    const base = O.y + R + 0.03;
    for (const s of [1, -1]) add(box([x + s * w * 0.36, base + h * 0.45, 0], [w * 0.3, h * 0.9, w * 0.55], C.stone, { seed: 3 + s }), torso);
    add(box([x, base + h, 0], [w, h * 0.22, w * 0.6], C.stoneB, { taper: 0.25, seed: 7 }), torso);
    add(box([x, base + h * 1.2, 0], [w * 0.5, h * 0.2, w * 0.45], C.stoneB, { taper: 0.5, seed: 9 }), torso);
  }

  // ---- braços (cadeias Wing1-4): haste fina, broto laranja e punho de blocos
  for (const s of [1, -1]) {
    const k = s > 0 ? "L" : "R";
    const w1 = B("Wing1" + k), w2 = B("Wing2" + k), w3 = B("Wing3" + k), w4 = B("Wing4" + k);
    const bones = ["Torso", "Wing1" + k, "Wing2" + k, "Wing3" + k, "Wing4" + k];
    add(tube([[s * 0.17, O.y + 0.02, O.z], [w2.x, w2.y, w2.z], [w3.x, w3.y, w3.z]], [0.022, 0.018, 0.018], () => C.stoneDark, { radial: 7, steps: 8, capStart: 0.5, capEnd: 0.5 }), bones);
    add(blob([w2.x, w2.y, w2.z], [0.03, 0.03, 0.03], () => C.stone), { ["Wing2" + k]: 1 });
    // broto na haste
    add(tube([[w2.x, w2.y + 0.02, w2.z], [w2.x, w2.y + 0.06, w2.z]], [0.006, 0.005], () => C.mossDark, { radial: 5, steps: 2 }), { ["Wing2" + k]: 1 });
    add(blob([w2.x, w2.y + 0.075, w2.z], [0.014, 0.022, 0.014], () => C.bud, { w: 7, h: 5 }), { ["Wing2" + k]: 1 }, { glow: false });
    // punho
    const f = w3.clone().lerp(w4, 0.6);
    const fist = { ["Wing3" + k]: 0.3, ["Wing4" + k]: 0.7 };
    add(box([f.x, f.y, f.z], [0.12, 0.1, 0.11], C.stone, { seed: 11 }), fist);
    for (let j = 0; j < 4; j++) {
      add(box([f.x + (j - 1.5) * 0.029, f.y - 0.06, f.z + 0.025], [0.026, 0.035, 0.05], C.stoneB, { seed: 30 + j }), fist);
    }
    add(box([f.x - s * 0.06, f.y - 0.01, f.z + 0.035], [0.025, 0.05, 0.035], C.stoneB, { seed: 40 }), fist);
    add(box([f.x, f.y + 0.012, f.z + 0.056], [0.1, 0.012, 0.004], C.rune, { seed: 1 }), fist, { glow: true });
    add(torus([f.x, f.y + 0.012, f.z + 0.058], 0.014, 0.004, () => C.rune, { rot: [Math.PI / 2, 0, 0], seg: 6, tseg: 3 }), fist, { glow: true });
    add(blob([f.x, f.y + 0.055, f.z], [0.07, 0.022, 0.065], (d) => (d.y > 0 ? C.moss : C.mossDark), { w: 8, h: 5 }), fist);

    // ---- pernas: haste + pilar de pedra (seguem o corpo; o rig voador não tem pernas)
    const legs = { Body1: 0.6, Torso: 0.4 };
    const x = s * 0.115;
    add(tube([[x * 0.8, O.y - R + 0.01, 0], [x, 0.14, 0]], [0.016, 0.014], () => C.stoneDark, { radial: 6, steps: 3 }), legs);
    add(blob([x, 0.145, 0], [0.024, 0.02, 0.024], () => C.stone), legs);
    add(lathe([[0.62, 1], [0.7, 0.92], [1, 0.04], [0.98, 0]], [x, 0, 0], [0.075, 0.13, 0.068], () => C.stone, { segs: 6, rot: [0, Math.PI / 6, 0], noise: 0.07 }), legs);
    add(torus([x, 0.0675, 0.06], 0.017, 0.005, () => C.rune, { rot: [Math.PI / 2, 0, 0], seg: 6, tseg: 3 }), legs, { glow: true });
    add(blob([x, 0.13, 0], [0.055, 0.016, 0.05], (d) => (d.y > 0 ? C.moss : C.mossDark), { w: 8, h: 5 }), legs);
    add(blob([x, 0.012, 0.0], [0.085, 0.014, 0.075], () => C.mossDark, { w: 8, h: 4 }), legs);
  }
}

export const golemAncestral: Remake = { sculpt, glow: 0xffb627, roughness: 0.8 };
