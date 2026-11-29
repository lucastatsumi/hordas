// Dono: C — Fuzy (cliente 3D)
// Remake do chefe Lorde Demônio (lorde_demonio) pela folha v3: brutamontes roxo com juba vinho que vira
// capa, chifres creme curvos, coroa de ouro, barba escura, braceletes de ouro com gemas, cinto com
// gema roxa e tabardo, patas de garra e tridente. Malha nova no esqueleto do blue_demon.glb.
import * as THREE from "three";
import { blob, box, spike, torus, tube, mix, type AddPart, type Bones, type P, type Remake } from "./kit";

const C = {
  skin: 0x6a4a9c,
  skinDark: 0x4e3577,
  skinLight: 0x8466b8,
  fur: 0x3b2d44,
  furDark: 0x2a2031,
  mane: 0x8a2a5a,
  maneLight: 0xb04478,
  maneDark: 0x58183a,
  horn: 0xeed3a0,
  hornBase: 0xc29a62,
  gold: 0xe0a73e,
  goldDark: 0xa8742a,
  gem: 0xc45cff,
  tattoo: 0x4fb6ea,
  cloth: 0x7a2450,
  claw: 0xd8c8c0,
  eye: 0xe07bff,
};

function sculpt(B: Bones, add: AddPart) {
  const cx = B("Torso").x;
  const head = { Head: 1 };
  const z0 = B("Torso").z;

  // ---- tronco musculoso
  add(tube(
    [[cx, 0.24, z0 - 0.01], [cx, 0.32, z0 - 0.02], [cx, 0.42, z0], [cx, 0.5, z0 + 0.01], [cx, 0.575, z0 + 0.04]],
    [[0.12, 0.1], [0.125, 0.105], [0.165, 0.12], [0.175, 0.125], [0.09, 0.085]],
    (u, d, p) => {
      if (d.z > 0.4 && u > 0.2 && u < 0.62) return Math.sin(p.y * 150) > 0.75 || Math.abs(p.x - cx) < 0.004 ? C.skinDark : C.skin; // gomos
      if (d.z < -0.3) return C.skinDark;
      return mix(C.skin, C.skinLight, Math.max(0, d.y) * 0.4);
    },
    { radial: 14, steps: 12, capStart: 0.6, capEnd: 0.4, up: [0, 0, 1] },
  ), ["Hips", "Body", "Abdomen", "Torso", "Neck"]);
  for (const s of [1, -1]) add(blob([cx + s * 0.07, 0.47, z0 + 0.085], [0.075, 0.055, 0.045], (d) => (d.y < -0.4 ? C.skinDark : C.skin), { w: 10, h: 7, rot: [0, 0, s * 0.2] }), ["Torso"]);

  // ---- cinto, gema e tabardo
  add(torus([cx, 0.27, z0], 0.125, 0.022, () => C.goldDark, { scale: [1, 1, 0.85], seg: 18, tseg: 5 }), { Hips: 1 });
  add(box([cx, 0.27, z0 + 0.11], [0.065, 0.065, 0.02], C.gold, { rot: [0, 0, Math.PI / 4] }), { Hips: 1 });
  add(blob([cx, 0.27, z0 + 0.122], [0.024, 0.03, 0.014], () => C.gem, { w: 6, h: 4, noise: 0 }), { Hips: 1 }, { glow: true });
  add(box([cx, 0.165, z0 + 0.1], [0.1, 0.17, 0.012], C.cloth, { taper: -0.25, rot: [-0.12, 0, 0] }), { Hips: 1 });
  add(box([cx, 0.165, z0 + 0.094], [0.115, 0.18, 0.008], C.gold, { taper: -0.25, rot: [-0.12, 0, 0] }), { Hips: 1 });
  add(box([cx, 0.2, z0 - 0.12], [0.18, 0.12, 0.012], C.maneDark, { taper: -0.2, rot: [0.15, 0, 0] }), { Hips: 1 });

  // ---- juba/capa: cortina de mechas atrás e em volta da cabeça
  const capeBind = ["Neck", "Torso", "Abdomen", "Hips"];
  for (let i = 0; i < 11; i++) {
    const t = i / 10 - 0.5;
    const x = cx + t * 0.36;
    const top: P = [x, 0.62 - Math.abs(t) * 0.1, z0 - 0.08];
    const mid: P = [x * 1.08 - cx * 0.08, 0.4, z0 - 0.16 - (1 - Math.abs(t)) * 0.03];
    const bot: P = [x * 1.15 - cx * 0.15, 0.08 + Math.abs(t) * 0.12, z0 - 0.15];
    add(tube([top, mid, bot], [[0.05, 0.035], [0.045, 0.03], [0.008, 0.006]], (u, d) => (d.y > 0.2 || d.z < -0.5 ? mix(C.mane, C.maneLight, 0.4 * (1 - u)) : C.maneDark),
      { radial: 7, steps: 8, capStart: 0.5, capEnd: 0.2, up: [0, 0, -1] }), capeBind, { sharp: 3 });
  }
  // juba em volta do rosto
  for (let i = 0; i < 12; i++) {
    const a = -Math.PI * 0.95 + (i / 11) * Math.PI * 1.9;
    const base = new THREE.Vector3(cx + Math.sin(a) * 0.075, 0.635 + Math.cos(a) * 0.06, -0.075);
    const tip = base.clone().add(new THREE.Vector3(Math.sin(a) * 0.08, Math.cos(a) * 0.05 - 0.02, -0.05));
    add(spike(base.toArray() as P, tip.toArray() as P, 0.04, C.mane, C.maneLight, { radial: 6, bend: [0, -0.015, 0] }), head, { sharp: 6 });
  }

  // ---- cabeça
  add(blob([cx, 0.625, -0.115], [0.095, 0.075, 0.065], (d) => (d.y > 0.3 ? C.maneLight : C.mane), { w: 12, h: 8 }), head); // juba atrás
  add(blob([cx, 0.63, -0.035], [0.07, 0.075, 0.07], (d) => (d.y > 0.5 ? C.skinDark : C.skin), { w: 12, h: 9 }), head);
  add(blob([cx, 0.64, 0.025], [0.06, 0.018, 0.025], () => C.skinDark, { w: 8, h: 5 }), head); // testa pesada
  add(blob([cx, 0.618, 0.035], [0.017, 0.022, 0.018], () => C.skinDark, { w: 6, h: 5 }), head); // nariz
  // barba
  for (let i = 0; i < 7; i++) {
    const t = i / 6 - 0.5;
    add(spike([cx + t * 0.09, 0.6, 0.02 - Math.abs(t) * 0.04], [cx + t * 0.06, 0.53 - (0.5 - Math.abs(t)) * 0.06, 0.03 - Math.abs(t) * 0.03], 0.026, C.fur, C.furDark, { radial: 6 }), head, { sharp: 6 });
  }
  for (const s of [1, -1]) {
    add(blob([cx + s * 0.03, 0.631, 0.03], [0.02, 0.012, 0.01], () => C.eye, { w: 6, h: 4, rot: [0, s * 0.3, -s * 0.3], noise: 0 }), head, { glow: true });
    add(spike([cx + s * 0.065, 0.635, -0.03], [cx + s * 0.1, 0.65, -0.05], 0.017, C.skin, C.skinLight, { radial: 5 }), head, { sharp: 8 }); // orelha
    // chifres
    add(tube(
      [[cx + s * 0.05, 0.68, -0.05], [cx + s * 0.12, 0.7, -0.06], [cx + s * 0.165, 0.76, -0.06], [cx + s * 0.16, 0.825, -0.05], [cx + s * 0.13, 0.85, -0.04]],
      [0.03, 0.026, 0.02, 0.012, 0.002],
      (u) => (Math.round(u * 16) % 3 === 0 && u < 0.8 ? mix(C.hornBase, C.horn, u * 0.8) : mix(C.hornBase, C.horn, Math.min(1, u * 1.4))),
      { radial: 8, steps: 14, capStart: 0.3, capEnd: 0.1 },
    ), head, { sharp: 8 });
  }
  // coroa
  add(torus([cx, 0.695, -0.04], 0.045, 0.01, () => C.gold, { seg: 14, tseg: 4 }), head);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    const b: P = [cx + Math.sin(a) * 0.045, 0.7, -0.04 + Math.cos(a) * 0.045];
    add(spike(b, [b[0] * 1.0, 0.74 - (i ? 0.01 : 0), b[2]], 0.012, C.gold, C.gold, { radial: 4 }), head, { sharp: 8 });
  }
  add(blob([cx, 0.71, 0.005], [0.01, 0.013, 0.006], () => C.gem, { w: 6, h: 4, noise: 0 }), head, { glow: true });

  // ---- braços, braceletes e mãos
  for (const s of [1, -1]) {
    const k = s > 0 ? "L" : "R";
    const up = B("UpperArm" + k), el = B("LowerArm" + k), hand = B("Middle1" + k);
    add(blob([up.x, up.y, up.z], [0.085, 0.075, 0.08], (d, p) => (Math.sin(p.x * 120 + p.y * 90) > 0.6 && d.z > -0.2 ? C.tattoo : C.skin), { w: 10, h: 8 }), ["Torso", "Shoulder" + k, "UpperArm" + k]);
    add(tube(
      [[up.x - s * 0.02, up.y, up.z], [(up.x + el.x) / 2, (up.y + el.y) / 2 + 0.01, (up.z + el.z) / 2], [el.x, el.y, el.z], [hand.x, hand.y, hand.z]],
      [0.07, 0.062, 0.052, 0.046],
      (u, d, p) => (u < 0.45 && Math.sin(p.x * 110 + p.y * 140 + d.z * 2) > 0.65 ? C.tattoo : d.y > 0.5 ? C.skinLight : C.skin),
      { radial: 11, steps: 12, capStart: 0.4, capEnd: 0.3 },
    ), ["Shoulder" + k, "UpperArm" + k, "LowerArm" + k, "Middle1" + k]);
    // braceletes
    const a1 = up.clone().lerp(el, 0.55), a2 = el.clone().lerp(hand, 0.55);
    const dir1 = el.clone().sub(up).normalize(), dir2 = hand.clone().sub(el).normalize();
    for (const [c, dir, r, bone] of [[a1, dir1, 0.066, "UpperArm" + k], [a2, dir2, 0.056, "LowerArm" + k]] as const) {
      add(tube([c.clone().addScaledVector(dir, -0.025).toArray() as P, c.clone().addScaledVector(dir, 0.025).toArray() as P], [r, r], (_u, d) => (d.y > 0.3 ? C.gold : C.goldDark), { radial: 12, steps: 2, capStart: 0.15, capEnd: 0.15, noise: 0.02 }), { [bone]: 1 });
      const front = c.clone().add(new THREE.Vector3(s * 0.01, 0.0, r + 0.004));
      add(blob(front.toArray() as P, [0.016, 0.022, 0.01], () => C.gem, { w: 6, h: 4, noise: 0 }), { [bone]: 1 }, { glow: true });
    }
    // mão grande
    add(blob([hand.x + s * 0.02, hand.y - 0.03, hand.z + 0.01], [0.06, 0.055, 0.055], () => C.skin), ["LowerArm" + k, "Middle1" + k, "Index1" + k]);
    for (const f of ["Index", "Middle", "Pinky"]) {
      const f2 = B(f + "2" + k), f3 = B(f + "3" + k);
      add(tube([f2.toArray() as P, f3.toArray() as P], [0.02, 0.016], () => C.skin, { radial: 6, steps: 2, capStart: 0.4, capEnd: 0.6 }), [f + "2" + k, f + "3" + k]);
    }
    const t2 = B("Thumb2" + k);
    add(tube([hand.clone().lerp(t2, 0.4).toArray() as P, t2.toArray() as P], [0.02, 0.018], () => C.skin, { radial: 6, steps: 2, capStart: 0.4, capEnd: 0.6 }), ["Thumb1" + k, "Thumb2" + k]);

    // ---- pernas peludas e patas de garra
    const hip = B("UpperLeg" + k), knee = B("LowerLeg" + k), foot = B("Foot" + k);
    add(tube([[hip.x, hip.y + 0.01, hip.z], [knee.x, knee.y, knee.z + 0.01], [foot.x, foot.y + 0.055, foot.z - 0.01]], [0.075, 0.06, 0.05], (_u, d, p) => (Math.sin(p.y * 220 + d.x * 4) > 0.6 ? C.furDark : C.fur),
      { radial: 10, steps: 9, capStart: 0.5, capEnd: 0.4, up: [0, 0, 1] }), ["Hips", "UpperLeg" + k, "LowerLeg" + k, "Foot" + k]);
    add(blob([foot.x, foot.y + 0.025, foot.z + 0.02], [0.06, 0.035, 0.07], () => C.fur), { ["Foot" + k]: 1 });
    for (const t of [-1, 0, 1]) {
      add(spike([foot.x + t * 0.03, foot.y + 0.02, foot.z + 0.07], [foot.x + t * 0.038, foot.y + 0.002, foot.z + 0.11], 0.014, C.claw, C.claw, { radial: 5 }), { ["Foot" + k]: 1 }, { sharp: 8 });
    }
  }

  // ---- tridente na mão direita
  {
    const h = B("Middle1R");
    const bind = { Middle1R: 0.5, Index1R: 0.5 };
    const g: P = [h.x - 0.02, h.y - 0.035, h.z + 0.02];
    add(tube([[g[0], g[1] - 0.2, g[2]], g, [g[0], g[1] + 0.36, g[2]]], [0.012, 0.013, 0.012], () => 0x6a4426, { radial: 6, steps: 6 }), bind);
    const top = g[1] + 0.36;
    add(box([g[0], top + 0.01, g[2]], [0.08, 0.016, 0.016], C.gold), bind);
    for (const dx of [-0.035, 0, 0.035]) add(spike([g[0] + dx, top + 0.012, g[2]], [g[0] + dx * 1.2, top + (dx ? 0.075 : 0.095), g[2]], 0.01, C.gold, C.gold, { radial: 4 }), bind, { sharp: 8 });
    add(blob([g[0], top + 0.035, g[2] + 0.005], [0.012, 0.018, 0.008], () => C.gem, { w: 6, h: 4, noise: 0 }), bind, { glow: true });
  }
}

export const lordeDemonio: Remake = { sculpt, glow: 0xb04dff };
