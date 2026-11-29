// Dono: C — Fuzy (cliente 3D)
// Remakes da zona 3 pelas folhas v3: caveira, diabrete, orc, golem, yeti e dragãozinho (ver kit.ts).
// Os três esqueletos ficam em esqueletos.ts.
import * as THREE from "three";
import { blob, box, membrane, mix, rock, spike, torus, tube, type AddPart, type Bones, type P, type Remake } from "./kit";
import { eye } from "./zona1";

// asa de morcego genérica nas cadeias Wing1-4 (diabrete, dragãozinho)
function batWing(add: AddPart, B: Bones, k: string, s: number, inC: number, outC: number, bone: number, size = 1) {
  const w1 = B("Wing1" + k), w2 = B("Wing2" + k), w3 = B("Wing3" + k), w4 = B("Wing4" + k);
  const tip = w4.clone().add(w4.clone().sub(w3).multiplyScalar(0.9));
  const bones = ["Torso", "Wing1" + k, "Wing2" + k, "Wing3" + k, "Wing4" + k];
  add(tube([w1.toArray() as P, w2.toArray() as P, w3.toArray() as P, w4.toArray() as P, tip.toArray() as P], [0.02 * size, 0.017 * size, 0.013 * size, 0.009 * size, 0.003], () => bone, { radial: 6, steps: 10 }), bones);
  const ends: P[] = [
    [w2.x + s * 0.0, w2.y - 0.13 * size, w2.z - 0.08 * size],
    [w3.x + s * 0.03, w3.y - 0.15 * size, w3.z - 0.06 * size],
    [w4.x + s * 0.05, w4.y - 0.12 * size, w4.z - 0.04 * size],
  ];
  const outline: P[] = [w1.toArray() as P, w2.toArray() as P, w3.toArray() as P, w4.toArray() as P, tip.toArray() as P, ends[2],
    [(ends[2][0] + ends[1][0]) / 2, (ends[2][1] + ends[1][1]) / 2 + 0.04 * size, (ends[2][2] + ends[1][2]) / 2], ends[1],
    [(ends[1][0] + ends[0][0]) / 2, (ends[1][1] + ends[0][1]) / 2 + 0.04 * size, (ends[1][2] + ends[0][2]) / 2], ends[0],
    [w1.x + s * 0.02, w1.y - 0.08 * size, w1.z - 0.03]];
  const center = w2.clone().lerp(w3, 0.5).add(new THREE.Vector3(0, -0.06 * size, -0.04 * size));
  add(membrane(center.toArray() as P, outline, (t) => mix(inC, outC, t), -0.004), bones, { sharp: 3 });
}

// ---------------------------------------------------------------- caveira (crânio flutuante com chamas)
const caveira: Remake = {
  glow: 0xc070ff,
  sculpt(B: Bones, add: AddPart) {
    const C = { bone: 0xf0dcb4, boneDark: 0xc9ad80, socket: 0x24141e, rune: 0xb06ad0, flame: 0x7de8c0, flameDark: 0x3fb894 };
    const hd = B("Head"), head = { Head: 1 };
    const c = new THREE.Vector3(hd.x, hd.y + 0.05, hd.z + 0.03);
    add(blob(c.toArray() as P, [0.2, 0.19, 0.2], (d) => mix(C.bone, C.boneDark, Math.max(0, -d.y) * 0.5), { w: 14, h: 10 }), head);
    add(blob([c.x, c.y - 0.13, c.z + 0.07], [0.13, 0.08, 0.12], () => C.bone, { w: 12, h: 7 }), head);
    for (const s of [1, -1]) {
      add(blob([c.x + s * 0.075, c.y - 0.02, c.z + 0.17], [0.055, 0.06, 0.03], () => C.socket, { w: 8, h: 6, rot: [0, s * 0.3, 0] }), head);
      add(blob([c.x + s * 0.075, c.y - 0.02, c.z + 0.19], [0.022, 0.024, 0.01], () => 0xd8a0ff, { w: 6, h: 4, noise: 0 }), head, { glow: true });
    }
    add(spike([c.x, c.y - 0.08, c.z + 0.19], [c.x, c.y - 0.11, c.z + 0.2], 0.022, C.socket, C.socket, { radial: 3 }), head);
    for (let i = -3; i <= 3; i++) add(box([c.x + i * 0.026, c.y - 0.16, c.z + 0.175], [0.02, 0.035, 0.014], 0xfaf2dc), head);
    // espiral roxa na testa
    add(torus([c.x, c.y + 0.1, c.z + 0.17], 0.04, 0.008, () => C.rune, { rot: [Math.PI / 2 - 0.5, 0, 0], seg: 12, tseg: 3 }), head);
    add(torus([c.x + 0.01, c.y + 0.1, c.z + 0.175], 0.018, 0.007, () => C.rune, { rot: [Math.PI / 2 - 0.5, 0, 0], seg: 10, tseg: 3 }), head);
    // chamas fantasmas nos lados (seguem os "braços") e na cauda
    for (const s of [1, -1]) {
      const k = s > 0 ? "L" : "R";
      const up = B("UpperArm" + k), lo = B("LowerArm" + k);
      add(tube([[c.x + s * 0.15, c.y - 0.05, c.z], up.toArray() as P, [lo.x, lo.y + 0.08, lo.z], [lo.x - s * 0.04, lo.y + 0.2, lo.z], [lo.x - s * 0.1, lo.y + 0.22, lo.z]], [0.07, 0.06, 0.045, 0.025, 0.004],
        (u) => mix(C.flame, C.flameDark, u * 0.6), { radial: 8, steps: 14, capStart: 0.4, capEnd: 0.2 }), ["Torso", "Shoulder" + k, "UpperArm" + k, "LowerArm" + k], { sharp: 3 });
      add(tube([[c.x + s * 0.17, c.y + 0.05, c.z - 0.05], [c.x + s * 0.28, c.y + 0.16, c.z - 0.06], [c.x + s * 0.24, c.y + 0.27, c.z - 0.05]], [0.04, 0.025, 0.004], (u) => mix(C.flame, C.flameDark, u), { radial: 7, steps: 8 }), head, { sharp: 3 });
    }
    const b = ["Body1", "Body2", "Body3", "Body4"].map((n) => B(n));
    add(tube([[c.x, c.y - 0.12, c.z - 0.08], b[1].toArray() as P, b[2].toArray() as P, b[3].toArray() as P], [0.06, 0.045, 0.025, 0.004], (u) => mix(C.flame, C.flameDark, u), { radial: 7, steps: 10 }), ["Body1", "Body2", "Body3", "Body4"], { sharp: 3 });
  },
};

// ---------------------------------------------------------------- diabrete (bolinha vermelha com chifres, asas e cauda)
const diabrete: Remake = {
  sculpt(B: Bones, add: AddPart) {
    const C = { red: 0xd8584a, redDark: 0xa83a32, belly: 0xec8c74, horn: 0xe8cfa0, hornBase: 0xb89060, wing: 0xf0782e, wingOut: 0xd04a22, eye: 0xffd23a, mouth: 0x5a1a1a };
    const to = B("Torso"), hd = B("Head"), head = { Head: 1 };
    add(blob([to.x, to.y - 0.0, to.z], [0.12, 0.12, 0.11], (d, p) => (d.z > 0.5 ? C.belly : Math.sin(p.x * 140) * Math.sin(p.y * 120) > 0.7 ? C.redDark : C.red), { w: 12, h: 9 }), ["Torso", "Body1"]);
    add(blob([hd.x, hd.y - 0.01, hd.z + 0.01], [0.11, 0.095, 0.1], () => C.red, { w: 12, h: 9 }), head);
    for (const s of [1, -1]) {
      eye(add, head, [hd.x + s * 0.042, hd.y + 0.005, hd.z + 0.09], 0.028, new THREE.Vector3(s * 0.3, 0, 1).normalize(), { iris: C.eye });
      add(blob([hd.x + s * 0.045, hd.y + 0.036, hd.z + 0.095], [0.032, 0.009, 0.014], () => C.redDark, { w: 8, h: 4, rot: [0, s * 0.3, s * 0.4] }), head);
      add(tube([[hd.x + s * 0.07, hd.y + 0.05, hd.z - 0.02], [hd.x + s * 0.15, hd.y + 0.09, hd.z - 0.04], [hd.x + s * 0.17, hd.y + 0.16, hd.z - 0.02], [hd.x + s * 0.13, hd.y + 0.19, hd.z + 0.0]], [0.035, 0.028, 0.016, 0.003],
        (u) => mix(C.hornBase, C.horn, u), { radial: 8, steps: 10, capStart: 0.3, capEnd: 0.1 }), head, { sharp: 8 });
      // bracinhos e perninhas
      const k = s > 0 ? "L" : "R";
      const up = B("UpperArm" + k), lo = B("LowerArm" + k);
      add(tube([up.toArray() as P, up.clone().lerp(lo, 0.5).toArray() as P, lo.toArray() as P], [0.026, 0.022, 0.02], () => C.red, { radial: 7, steps: 6 }), ["Shoulder" + k, "UpperArm" + k, "LowerArm" + k]);
      add(blob(lo.toArray() as P, [0.028, 0.026, 0.026], () => C.redDark), { ["LowerArm" + k]: 1 });
      add(tube([[to.x + s * 0.05, to.y - 0.08, to.z], [to.x + s * 0.06, to.y - 0.15, to.z + 0.01]], [0.03, 0.026], () => C.red, { radial: 7, steps: 3, capEnd: 0.6 }), { Body1: 1 });
      batWing(add, B, k, s, C.wing, C.wingOut, C.redDark, 1.1);
    }
    add(torus([hd.x, hd.y - 0.04, hd.z + 0.09], 0.04, 0.008, () => C.mouth, { rot: [Math.PI / 2 - 0.2, 0, 0], seg: 10, tseg: 3, scale: [1, 0.4, 1] }), head);
    // cauda com ponta de seta
    const tail: P[] = [[to.x, to.y - 0.07, to.z - 0.08], [to.x, to.y - 0.16, to.z - 0.16], [to.x + 0.05, to.y - 0.2, to.z - 0.05], [to.x + 0.12, to.y - 0.17, to.z + 0.03]];
    add(tube(tail, [0.018, 0.015, 0.012, 0.01], () => C.redDark, { radial: 6, steps: 10 }), { Body1: 1 });
    const t3 = new THREE.Vector3(...tail[3]);
    add(spike(t3.toArray() as P, t3.clone().add(new THREE.Vector3(0.05, 0.02, 0.03)).toArray() as P, 0.03, C.wingOut, C.wing, { radial: 4 }), { Body1: 1 }, { sharp: 8 });
  },
};

// biped genérico de musculoso (orc e yeti): pernas, tronco, braços e mãos grandes seguindo os ossos
function brute(B: Bones, add: AddPart, c: { skin: (u: number, d: THREE.Vector3, p: THREE.Vector3) => number; hand: number; leg: (u: number, d: THREE.Vector3, p: THREE.Vector3) => number; chest: [number, number]; arm: number }) {
  const to = B("Torso");
  add(tube([[to.x, 0.23, to.z - 0.01], [to.x, 0.33, to.z - 0.02], [to.x, 0.44, to.z], [to.x, 0.53, to.z + 0.02], [to.x, B("Neck").y, to.z + 0.05]],
    [[0.12, 0.1], [0.125, 0.105], c.chest, [c.chest[0] * 1.03, c.chest[1]], [0.09, 0.085]], c.skin, { radial: 14, steps: 12, capStart: 0.6, capEnd: 0.4, up: [0, 0, 1] }), ["Hips", "Body", "Abdomen", "Torso", "Neck"]);
  for (const s of [1, -1]) {
    const k = s > 0 ? "L" : "R";
    const up = B("UpperArm" + k), el = B("LowerArm" + k);
    const hand = el.clone().add(el.clone().sub(up).normalize().multiplyScalar(0.15));
    add(blob(up.toArray() as P, [c.arm * 1.2, c.arm * 1.05, c.arm * 1.1], (d) => c.skin(0, d, up)), ["Torso", "Shoulder" + k, "UpperArm" + k]);
    add(tube([[up.x - s * 0.02, up.y, up.z], [(up.x + el.x) / 2, (up.y + el.y) / 2 + 0.01, (up.z + el.z) / 2], el.toArray() as P, hand.toArray() as P], [c.arm, c.arm * 0.88, c.arm * 0.75, c.arm * 0.7],
      c.skin, { radial: 11, steps: 12, capStart: 0.4, capEnd: 0.3 }), ["Shoulder" + k, "UpperArm" + k, "LowerArm" + k]);
    add(blob([hand.x, hand.y - 0.03, hand.z + 0.01], [c.arm * 0.9, c.arm * 0.85, c.arm * 0.85], () => c.hand, { w: 10, h: 8 }), { ["LowerArm" + k]: 1 });
    const hip = B("UpperLeg" + k), knee = B("LowerLeg" + k), foot = B("Foot" + k);
    add(tube([[hip.x, hip.y + 0.01, hip.z], [knee.x, knee.y, knee.z + 0.01], [foot.x, foot.y + 0.05, foot.z]], [0.075, 0.062, 0.055], c.leg, { radial: 10, steps: 9, capStart: 0.5, capEnd: 0.4, up: [0, 0, 1] }), ["Hips", "UpperLeg" + k, "LowerLeg" + k, "Foot" + k]);
    add(blob([foot.x, foot.y + 0.025, foot.z + 0.025], [0.065, 0.035, 0.085], () => c.hand), { ["Foot" + k]: 1 });
  }
}

// ---------------------------------------------------------------- orc
const orc: Remake = {
  sculpt(B: Bones, add: AddPart) {
    const C = { skin: 0x8aa03a, skinDark: 0x6a7c2a, paint: 0xb8402e, hair: 0x2a1e18, tusk: 0xf3e3c3, leather: 0x7a4a2a, leatherDark: 0x5a3420, cloth: 0xd8c39a, gold: 0xe0a73e, eye: 0xf6c62a };
    const skin = (_u: number, d: THREE.Vector3) => (d.y > 0.4 ? mix(C.skin, 0xa4b84a, 0.3) : d.y < -0.5 ? C.skinDark : C.skin);
    brute(B, add, { skin, hand: C.skin, leg: (u) => (u > 0.55 ? C.leather : C.leatherDark), chest: [0.17, 0.125], arm: 0.07 });
    const hd = B("Head"), head = { Head: 1 }, to = B("Torso");
    // pintura de guerra nos ombros, braçadeiras e bota
    for (const s of [1, -1]) {
      const k = s > 0 ? "L" : "R";
      const up = B("UpperArm" + k), el = B("LowerArm" + k);
      add(blob([up.x + s * 0.03, up.y + 0.02, up.z + 0.05], [0.035, 0.05, 0.012], () => C.paint, { w: 6, h: 4, rot: [0, s * 0.5, s * 0.3] }), { ["UpperArm" + k]: 1 });
      const dir = el.clone().sub(up).normalize();
      const a = el.clone().addScaledVector(dir, 0.03), b2 = el.clone().addScaledVector(dir, 0.1);
      add(tube([a.toArray() as P, b2.toArray() as P], [0.058, 0.055], (u) => (u < 0.15 || u > 0.85 ? C.leatherDark : C.leather), { radial: 10, steps: 2, capStart: 0.1, capEnd: 0.1 }), { ["LowerArm" + k]: 1 });
      eye(add, head, [hd.x + s * 0.035, hd.y + 0.035, hd.z + 0.085], 0.02, new THREE.Vector3(s * 0.3, 0, 1).normalize(), { iris: C.eye });
      add(blob([hd.x + s * 0.038, hd.y + 0.058, hd.z + 0.09], [0.032, 0.01, 0.016], () => C.skinDark, { w: 8, h: 4, rot: [0, s * 0.3, s * 0.4] }), head);
      add(spike([hd.x + s * 0.03, hd.y - 0.02, hd.z + 0.1], [hd.x + s * 0.035, hd.y + 0.02, hd.z + 0.11], 0.012, C.tusk, C.tusk, { radial: 5 }), head, { sharp: 8 }); // presas
      add(spike([hd.x + s * 0.075, hd.y + 0.04, hd.z + 0.0], [hd.x + s * 0.13, hd.y + 0.07, hd.z - 0.03], 0.022, C.skin, C.skinDark, { radial: 5 }), head, { sharp: 8 }); // orelha
      add(torus([hd.x + s * 0.11, hd.y + 0.04, hd.z - 0.01], 0.012, 0.003, () => C.gold, { rot: [0, 0, Math.PI / 2], seg: 8, tseg: 3 }), head);
    }
    // cabeça com mandíbula larga e coque
    add(blob([hd.x, hd.y + 0.03, hd.z + 0.02], [0.085, 0.085, 0.085], (d) => skin(0, d), { w: 12, h: 9 }), head);
    add(blob([hd.x, hd.y - 0.025, hd.z + 0.05], [0.075, 0.045, 0.065], () => C.skin, { w: 10, h: 7 }), head);
    add(blob([hd.x, hd.y + 0.12, hd.z - 0.04], [0.035, 0.05, 0.035], () => C.hair, { w: 8, h: 6 }), head);
    for (let i = 0; i < 5; i++) add(spike([hd.x, hd.y + 0.15, hd.z - 0.05], [hd.x + (i - 2) * 0.05, hd.y + 0.22 - Math.abs(i - 2) * 0.03, hd.z - 0.1], 0.02, C.hair, C.hair, { radial: 5 }), head, { sharp: 6 });
    // colar de presas, cinto e saiote
    add(torus([to.x, B("Neck").y - 0.02, to.z + 0.03], 0.09, 0.008, () => C.leatherDark, { scale: [1, 1, 0.8], rot: [0.3, 0, 0], seg: 14, tseg: 3 }), ["Torso", "Neck"]);
    for (let i = 0; i < 5; i++) {
      const a = -0.9 + i * 0.45;
      const b0: P = [to.x + Math.sin(a) * 0.09, B("Neck").y - 0.04 - Math.cos(a) * 0.01, to.z + 0.03 + Math.cos(a) * 0.08];
      add(spike(b0, [b0[0], b0[1] - 0.04, b0[2] + 0.01], 0.01, C.tusk, C.tusk, { radial: 4 }), { Torso: 1 }, { sharp: 8 });
    }
    add(torus([to.x, 0.25, to.z - 0.01], 0.125, 0.02, () => C.leather, { scale: [1, 1, 0.85], seg: 16, tseg: 4 }), { Hips: 1 });
    add(box([to.x, 0.25, to.z + 0.105], [0.05, 0.04, 0.015], C.gold), { Hips: 1 });
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const x = to.x + Math.sin(a) * 0.125, z = to.z - 0.01 + Math.cos(a) * 0.105;
      add(spike([x, 0.24, z], [x + Math.sin(a) * 0.025, 0.15, z + Math.cos(a) * 0.025], 0.04, i % 2 ? C.cloth : 0xb8a07a, 0xa08a66, { radial: 4 }), ["Hips", "UpperLegL", "UpperLegR"], { sharp: 6 });
    }
  },
};

// ---------------------------------------------------------------- golem (rocha com rachaduras de lava; rig voador baixo)
const golem: Remake = {
  glow: 0xff8a1a,
  sculpt(B: Bones, add: AddPart) {
    const C = { stone: 0x7a6e68, stoneB: 0x6a5e58, moss: 0x8ca83a, lava: 0xffa62a };
    const to = B("Torso"), hd = B("Head");
    const torso = { Torso: 1 }, head = { Head: 1 };
    // corpo: bloco de pedra largo
    add(rock([to.x, to.y + 0.14, to.z - 0.02], [0.2, 0.15, 0.15], C.stone, { jitter: 0.12, seed: 2 }), torso);
    add(rock([to.x, to.y + 0.06, to.z + 0.02], [0.13, 0.08, 0.11], C.stoneB, { jitter: 0.12, seed: 5 }), torso);
    // rachaduras de lava no peito
    for (const [x, y, rz, l] of [[0, 0.16, 0.3, 0.1], [-0.07, 0.12, -0.6, 0.07], [0.08, 0.1, 0.8, 0.06], [0.02, 0.07, -0.2, 0.06]] as const) {
      add(box([to.x + x, to.y + y, to.z + 0.14], [l, 0.008, 0.01], C.lava, { rot: [0, 0, rz] }), torso, { glow: true });
    }
    add(torus([to.x, to.y + 0.13, to.z + 0.145], 0.03, 0.006, () => C.lava, { rot: [Math.PI / 2, 0, 0], seg: 8, tseg: 3 }), torso, { glow: true });
    // cabeça baixa com olhos amarelos e musgo
    add(rock([hd.x, hd.y + 0.02, hd.z - 0.02], [0.085, 0.07, 0.075], C.stone, { jitter: 0.1, seed: 7 }), head);
    for (const s of [1, -1]) add(box([hd.x + s * 0.03, hd.y + 0.02, hd.z + 0.05], [0.025, 0.012, 0.01], 0xffd23a, { rot: [0, 0, s * 0.2] }), head, { glow: true });
    add(blob([hd.x, hd.y + 0.08, hd.z - 0.02], [0.06, 0.015, 0.05], () => C.moss, { w: 8, h: 4 }), head);
    add(blob([to.x - 0.05, to.y + 0.25, to.z - 0.03], [0.07, 0.018, 0.06], () => C.moss, { w: 8, h: 4 }), torso);
    // braços de pedra (cadeias Wing) e punhos
    for (const s of [1, -1]) {
      const k = s > 0 ? "L" : "R";
      const w1 = B("Wing1" + k), w2 = B("Wing2" + k), w3 = B("Wing3" + k), w4 = B("Wing4" + k);
      add(rock(w1.clone().lerp(w2, 0.5).toArray() as P, [0.095, 0.085, 0.085], C.stoneB, { jitter: 0.15, seed: 11 + s }), { ["Wing1" + k]: 0.5, ["Wing2" + k]: 0.5 });
      add(rock(w2.clone().lerp(w3, 0.6).toArray() as P, [0.085, 0.08, 0.08], C.stone, { jitter: 0.15, seed: 13 + s }), { ["Wing2" + k]: 0.4, ["Wing3" + k]: 0.6 });
      add(rock(w4.clone().lerp(w3, 0.3).toArray() as P, [0.1, 0.095, 0.095], C.stone, { jitter: 0.12, seed: 17 + s }), { ["Wing4" + k]: 1 });
      add(box([w3.x, w3.y + 0.0, w3.z + 0.05], [0.04, 0.008, 0.01], C.lava, { rot: [0, 0, s * 0.5] }), { ["Wing3" + k]: 1 }, { glow: true });
      // pernas curtas (seguem o corpo)
      add(rock([to.x + s * 0.08, 0.04, to.z], [0.06, 0.045, 0.06], C.stoneB, { jitter: 0.12, seed: 19 + s }), { Body1: 0.6, Torso: 0.4 });
    }
  },
};

// ---------------------------------------------------------------- yeti
const yeti: Remake = {
  glow: 0xa8f0ff,
  sculpt(B: Bones, add: AddPart) {
    const C = { fur: 0xf2e8ec, furShade: 0xd8c8d4, skin: 0x5a78b0, skinDark: 0x445f94, horn: 0x3f78c8, ice: 0xbfefff, eye: 0xffffff };
    const fur = (_u: number, d: THREE.Vector3, p: THREE.Vector3) => (Math.sin(p.y * 180 + Math.atan2(d.x, d.z) * 4) > 0.55 ? C.furShade : C.fur);
    brute(B, add, { skin: fur, hand: C.skin, leg: fur, chest: [0.19, 0.14], arm: 0.075 });
    // tufos de pelo por todo o corpo
    const to = B("Torso");
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      for (const y of [0.3, 0.42]) {
        const b0: P = [to.x + Math.sin(a) * 0.17, y, to.z + Math.cos(a) * 0.13];
        add(spike(b0, [b0[0] + Math.sin(a) * 0.04, y - 0.06, b0[2] + Math.cos(a) * 0.03], 0.035, C.fur, C.furShade, { radial: 5 }), ["Hips", "Abdomen", "Torso"], { sharp: 6 });
      }
    }
    const hd = B("Head"), head = { Head: 1 };
    add(blob([hd.x, hd.y + 0.04, hd.z - 0.01], [0.11, 0.1, 0.1], (d, p) => fur(0, d, p), { w: 12, h: 9 }), head);
    add(blob([hd.x, hd.y + 0.02, hd.z + 0.06], [0.07, 0.065, 0.05], () => C.skin, { w: 10, h: 8 }), head); // rosto azul
    for (const s of [1, -1]) {
      add(blob([hd.x + s * 0.028, hd.y + 0.04, hd.z + 0.105], [0.014, 0.012, 0.008], () => C.eye, { w: 6, h: 4, noise: 0 }), head, { glow: true });
      add(blob([hd.x + s * 0.03, hd.y + 0.06, hd.z + 0.105], [0.026, 0.009, 0.012], () => C.skinDark, { w: 8, h: 4, rot: [0, s * 0.3, s * 0.4] }), head);
      add(tube([[hd.x + s * 0.08, hd.y + 0.1, hd.z - 0.02], [hd.x + s * 0.15, hd.y + 0.14, hd.z - 0.03], [hd.x + s * 0.15, hd.y + 0.21, hd.z]], [0.03, 0.022, 0.004], (u) => mix(C.horn, 0x8ac0f0, u), { radial: 7, steps: 8, capStart: 0.3, capEnd: 0.1 }), head, { sharp: 8 });
    }
    // barba de cristais de gelo
    for (let i = 0; i < 5; i++) {
      const x = hd.x + (i - 2) * 0.03;
      add(spike([x, hd.y - 0.02, hd.z + 0.08], [x, hd.y - 0.09 + Math.abs(i - 2) * 0.02, hd.z + 0.1], 0.016, C.ice, 0xffffff, { radial: 4 }), head, { glow: true, sharp: 8 });
    }
    for (const [x, y] of [[-0.06, 0.48], [0.05, 0.5], [0.0, 0.45]] as const) add(rock([to.x + x, y, to.z + 0.13], [0.025, 0.04, 0.015], C.ice, { jitter: 0.2, seed: x * 40 + 3 }), { Torso: 1 }, { glow: true });
  },
};

// ---------------------------------------------------------------- dragãozinho (filhote verde-água, barriga creme, asas laranja)
const dragaozinho: Remake = {
  sculpt(B: Bones, add: AddPart) {
    const C = { teal: 0x2f9a8e, tealDark: 0x1f6e66, belly: 0xf3d6a0, bellyLine: 0xd8b07a, orange: 0xf08a2e, orangeDark: 0xd0601e, horn: 0xf2d29a, eye: 0xf6b81a };
    const to = B("Torso"), nk = B("Neck"), hd = B("Head");
    // corpo sentado: barriga em placas
    add(tube([[to.x, 0.08, to.z - 0.02], [to.x, to.y - 0.02, to.z], [to.x, to.y + 0.08, to.z + 0.0], [nk.x, nk.y + 0.04, nk.z + 0.02]], [[0.11, 0.1], [0.12, 0.11], [0.09, 0.085], [0.06, 0.06]],
      (_u, d, p) => (d.z > 0.35 && Math.abs(d.x) < 0.75 ? (Math.sin(p.y * 220) > 0.6 ? C.bellyLine : C.belly) : d.z < -0.4 ? C.tealDark : C.teal), { radial: 12, steps: 10, capStart: 0.8, capEnd: 0.3, up: [0, 0, 1] }), ["Body1", "Torso", "Neck"]);
    // cabeça grande e fofa
    const head = { Head: 1 };
    add(blob([hd.x, hd.y + 0.02, hd.z + 0.0], [0.1, 0.09, 0.1], (d) => (d.y < -0.5 ? C.belly : C.teal), { w: 12, h: 9 }), head);
    add(blob([hd.x, hd.y - 0.01, hd.z + 0.085], [0.07, 0.05, 0.06], (d) => (d.y < -0.3 ? C.belly : C.teal), { w: 10, h: 7 }), head);
    for (const s of [1, -1]) {
      eye(add, head, [hd.x + s * 0.045, hd.y + 0.04, hd.z + 0.075], 0.026, new THREE.Vector3(s * 0.35, 0, 1).normalize(), { iris: C.eye });
      add(spike([hd.x + s * 0.045, hd.y + 0.08, hd.z - 0.02], [hd.x + s * 0.07, hd.y + 0.15, hd.z - 0.06], 0.022, C.horn, C.horn, { radial: 6, bend: [0, 0.01, -0.01] }), head, { sharp: 8 });
      add(spike([hd.x + s * 0.08, hd.y + 0.02, hd.z - 0.02], [hd.x + s * 0.13, hd.y + 0.03, hd.z - 0.06], 0.018, C.orange, C.orangeDark, { radial: 5 }), head, { sharp: 8 });
      add(blob([hd.x + s * 0.02, hd.y + 0.005, hd.z + 0.14], [0.006, 0.005, 0.004], () => C.tealDark, { w: 5, h: 4 }), head);
      // patinhas
      add(tube([[to.x + s * 0.07, to.y + 0.03, to.z + 0.05], [to.x + s * 0.09, to.y - 0.04, to.z + 0.09]], [0.025, 0.022], () => C.teal, { radial: 7, steps: 3, capEnd: 0.6 }), ["Torso"]);
      add(blob([to.x + s * 0.08, 0.06, to.z + 0.07], [0.05, 0.045, 0.07], () => C.teal), { Body1: 1 });
      add(blob([to.x + s * 0.085, 0.025, to.z + 0.12], [0.035, 0.022, 0.035], () => C.teal), { Body1: 1 });
      batWing(add, B, s > 0 ? "L" : "R", s, C.orange, C.orangeDark, C.tealDark, 1.0);
    }
    // espinhos laranja nas costas e cauda com barbatana
    for (let i = 0; i < 4; i++) {
      const y = nk.y + 0.06 - i * 0.08;
      add(spike([to.x, y, to.z - 0.085], [to.x, y + 0.02, to.z - 0.14], 0.02, C.orange, C.orangeDark, { radial: 5 }), ["Torso", "Neck", "Body1"], { sharp: 6 });
    }
    const tail: P[] = [[to.x, 0.08, to.z - 0.1], [to.x + 0.04, 0.04, to.z - 0.2], [to.x + 0.14, 0.03, to.z - 0.22], [to.x + 0.22, 0.05, to.z - 0.15]];
    add(tube(tail, [0.05, 0.035, 0.022, 0.01], (_u, d) => (d.y < -0.3 ? C.belly : C.teal), { radial: 8, steps: 10 }), { Body1: 1 });
    const tt = new THREE.Vector3(...tail[3]);
    add(spike(tt.toArray() as P, tt.clone().add(new THREE.Vector3(0.05, 0.05, 0.03)).toArray() as P, 0.03, C.orange, C.orangeDark, { radial: 4 }), { Body1: 1 }, { sharp: 8 });
  },
};

export const ZONA3: Record<string, Remake> = { caveira, diabrete, orc, golem, yeti, dragaozinho };
