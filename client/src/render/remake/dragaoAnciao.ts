// Dono: C — Fuzy (cliente 3D)
// Remake do chefe Dragão Ancião (dragao_anciao): malha nova no esqueleto do dragon_evolved.glb (ver kit.ts).
import * as THREE from "three";
import { blob, membrane, mix, shade, spike, tube, v3, type AddPart, type Bind, type Bones, type P, type Radius, type Remake } from "./kit";

// ---------- paleta (tirada da prancha) ----------
const C = {
  teal: 0x4a736c,
  tealDark: 0x2c4744,
  tealDeep: 0x1d2f2d,
  tealLight: 0x679088,
  spot: 0xe0a33a,
  belly: 0xd2a467,
  bellyLine: 0xa97b45,
  limb: 0x5e4c3c,
  horn: 0xf0d9ad,
  hornBase: 0xd4b583,
  hornPore: 0xa88a5e,
  claw: 0xf3dfb4,
  spike: 0xcf4f25,
  spikeTip: 0xff8f2e,
  wingIn: 0xffb040,
  wingOut: 0xe56a1d,
  wingEdge: 0xb5481a,
  wingBone: 0x3a5550,
  mouth: 0x7a1414,
  tooth: 0xfff6e2,
  eye: 0xffc93a,
  ember: 0xff6a1a,
  nostril: 0x0f2826,
};


function sculpt(B: Bones, add: AddPart) {
  const parts: { geo: THREE.BufferGeometry }[] = [];
  const add0 = add;
  add = (geo, bind, o) => { parts.push({ geo }); add0(geo, bind, o); };
  const P_ = (v: THREE.Vector3, dx = 0, dy = 0, dz = 0): P => [v.x + dx, v.y + dy, v.z + dz];

  // ---- corpo inteiro: ponta da cauda -> quadril -> peito -> pescoço -> base da cabeça (um tubo só, sem emendas)
  const b2 = B("Body2"), b3 = B("Body3"), b4 = B("Body4");
  const spine: P[] = [
    [-0.075, 0.03, -0.235], // ponta da cauda (enrolada para trás)
    [-0.03, 0.022, -0.19],
    [0.03, 0.03, -0.13],
    P_(b4, 0, 0.0, -0.005),
    P_(b3, 0, 0, 0),
    P_(b2, 0, 0, 0.005),
    [0, 0.195, -0.04], // quadril/barriga
    [0, 0.255, -0.03], // peito
    [0, 0.315, -0.035], // base do pescoço
    [0, 0.365, -0.015],
    [0, 0.41, 0.0], // dentro do crânio
  ];
  const spineR: Radius[] = [0.006, 0.014, 0.022, 0.032, 0.048, [0.072, 0.07], [0.098, 0.088], [0.104, 0.094], [0.072, 0.066], [0.056, 0.054], [0.05, 0.05]];
  const BELLY_FROM = 0.4, BELLY_TO = 0.93;
  add(
    tube(spine, spineR, (u, dir, p) => {
      const front = dir.z;
      if (u > BELLY_FROM && u < BELLY_TO && front > 0.28 && Math.abs(dir.x) < 0.8) {
        // placas da barriga: faixas horizontais
        const band = Math.sin(p.y * 260) > 0.55;
        return band ? C.bellyLine : C.belly;
      }
      if (u <= BELLY_FROM && front > 0.55) return mix(C.belly, C.teal, 0.25); // parte de baixo da cauda
      if (front < -0.35) return Math.sin(u * 95) > 0.2 ? C.tealDark : mix(C.tealDark, C.teal, 0.45); // costas em faixas
      if (Math.sin(p.x * 210 + p.y * 170) * Math.sin(p.z * 190 - p.y * 90) > 0.3 && dir.z < 0.3) return C.spot; // pintas ocre
      return mix(C.teal, C.tealLight, Math.max(0, dir.y) * 0.35);
    }, { radial: 11, steps: 28, capStart: 1, capEnd: 0.6, up: [0, 0, 1] }),
    ["Body4", "Body3", "Body2", "Body1", "Torso", "Neck", "Head"],
  );
  // ombros fortes (onde as asas e os braços nascem)
  for (const s of [1, -1]) {
    add(blob([s * 0.068, 0.272, -0.035], [0.05, 0.048, 0.055], (d) => (d.z < -0.3 ? C.tealDark : C.teal)), ["Torso", "Shoulder" + (s > 0 ? "L" : "R")]);
  }

  // ---- espinhos das costas: da cabeça até a ponta da cauda
  const spineCurve = new THREE.CatmullRomCurve3(spine.map(v3), false, "centripetal");
  const dorsal: { u: number; h: number }[] = [];
  for (let i = 0; i < 12; i++) {
    const u = 0.06 + i * 0.072;
    const h = 0.018 + Math.sin(Math.min(1, u / 0.82) * Math.PI) * 0.034;
    dorsal.push({ u, h });
  }
  for (const { u, h } of dorsal) {
    const c = spineCurve.getPointAt(u);
    const T = spineCurve.getTangentAt(u);
    const back = new THREE.Vector3(0, 0.35, -1).addScaledVector(T, -new THREE.Vector3(0, 0.35, -1).dot(T)).normalize();
    // raio do corpo naquele ponto (aprox.)
    const rad = u < 0.4 ? 0.012 + u * 0.1 : u < 0.8 ? 0.085 : 0.06;
    const base = c.clone().addScaledVector(back, rad * 0.8);
    const tip = base.clone().addScaledVector(back, h).addScaledVector(T, -h * 0.55);
    add(spike(base.toArray() as P, tip.toArray() as P, h * 0.42, C.spike, C.spikeTip, { radial: 5 }), ["Body4", "Body3", "Body2", "Body1", "Torso", "Neck", "Head"], { sharp: 8 });
  }
  // ponta da cauda: barbatanas de chama laranja
  {
    const tipV = v3(spine[0]);
    const dir = tipV.clone().sub(v3(spine[2])).normalize();
    const sideV = new THREE.Vector3(0, 1, 0).cross(dir).normalize();
    for (let i = 0; i < 7; i++) {
      const t = i / 6;
      const from = v3(spine[2]).lerp(tipV, 0.3 + t * 0.7);
      for (const s of [1, -1]) {
        const tip = from.clone().addScaledVector(sideV, s * (0.03 + t * 0.02)).addScaledVector(dir, 0.04 + t * 0.03).add(new THREE.Vector3(0, 0.01, 0));
        add(spike(from.toArray() as P, tip.toArray() as P, 0.013, C.spike, C.spikeTip, { radial: 4, bend: [0, 0.006, 0] }), ["Body4", "Body3"], { sharp: 8 });
      }
    }
    add(spike(tipV.toArray() as P, tipV.clone().addScaledVector(dir, 0.08).toArray() as P, 0.02, C.spike, C.spikeTip, { radial: 5 }), { Body4: 1 }, { sharp: 8 });
  }

  // ---- cabeça (toda presa ao osso Head)
  const head: Bind = { Head: 1 };
  const HEAD_SCALE = 1.25;
  const headStart = parts.length;
  // crânio
  add(blob([0, 0.448, 0.012], [0.074, 0.064, 0.072], (d) => (d.y > 0.55 ? C.tealDark : d.y < -0.4 && d.z > 0 ? C.belly : C.teal), { w: 14, h: 10 }), head);
  // focinho (largo e arredondado)
  add(tube([[0, 0.446, 0.04], [0, 0.438, 0.11], [0, 0.428, 0.16]], [[0.054, 0.044], [0.046, 0.036], [0.038, 0.03]], (u, d) => (d.y > 0.5 ? mix(C.teal, C.tealDark, 0.35) : d.y < -0.55 ? C.belly : C.teal), { radial: 12, steps: 8, capStart: 0, capEnd: 0.7, up: [0, 1, 0] }), head);
  // narinas
  for (const s of [1, -1]) add(blob([s * 0.019, 0.447, 0.183], [0.009, 0.006, 0.006], () => C.nostril, { w: 6, h: 4, noise: 0 }), head);
  // mandíbula aberta (rugindo)
  add(tube([[0, 0.412, 0.03], [0, 0.4, 0.095], [0, 0.386, 0.145]], [[0.046, 0.022], [0.04, 0.018], [0.032, 0.015]], (u, d) => (d.y > 0.4 ? C.mouth : d.y < -0.3 ? C.belly : C.teal), { radial: 10, steps: 7, capStart: 0, capEnd: 0.7, up: [0, 1, 0] }), head);
  // boca por dentro (brasa)
  add(blob([0, 0.411, 0.11], [0.032, 0.012, 0.05], () => C.ember, { w: 10, h: 6, noise: 0 }), head, { glow: true });
  // dentes
  for (const s of [1, -1]) {
    for (const [z, y0, len] of [[0.163, 0.418, 0.017], [0.128, 0.421, 0.014]] as const) {
      add(spike([s * (0.024 + (0.17 - z) * 0.25), y0, z], [s * (0.022 + (0.17 - z) * 0.25), y0 - len, z + 0.002], 0.0055, C.tooth, C.tooth, { radial: 4 }), head, { sharp: 8 });
    }
    add(spike([s * 0.022, 0.392, 0.135], [s * 0.021, 0.406, 0.137], 0.005, C.tooth, C.tooth, { radial: 4 }), head, { sharp: 8 });
  }
  // olhos brilhando + sobrancelha brava
  for (const s of [1, -1]) {
    const eye: P = [s * 0.045, 0.46, 0.07];
    const look = new THREE.Vector3(s * Math.sin(0.55), 0.05, Math.cos(0.55));
    add(blob(eye, [0.024, 0.02, 0.013], () => C.eye, { w: 10, h: 7, rot: [0, s * 0.55, 0], noise: 0 }), head, { glow: true });
    add(blob(v3(eye).addScaledVector(look, 0.012).toArray() as P, [0.0045, 0.015, 0.004], () => 0x1a0d05, { w: 6, h: 5, rot: [0, s * 0.55, 0], noise: 0 }), head);
    // sobrancelha brava (ponta de dentro mais baixa)
    add(blob([s * 0.047, 0.481, 0.074], [0.03, 0.008, 0.016], () => C.tealDeep, { w: 8, h: 5, rot: [0, s * 0.5, s * 0.32] }), head);
    // bochechas com barbatanas
    add(spike([s * 0.058, 0.425, 0.0], [s * 0.112, 0.42, -0.055], 0.015, C.spike, C.spikeTip, { bend: [s * 0.006, 0.01, 0] }), head, { sharp: 8 });
    add(spike([s * 0.05, 0.402, 0.02], [s * 0.098, 0.39, -0.03], 0.011, C.spike, C.spikeTip), head, { sharp: 8 });
    // chifres em galhada (osso poroso creme)
    const hornCol = (_u: number, _d: THREE.Vector3, p: THREE.Vector3) => (Math.sin(p.x * 400) * Math.sin(p.y * 380 + p.z * 300) > 0.6 ? C.hornPore : mix(C.hornBase, C.horn, 0.6));
    add(tube(
      [[s * 0.036, 0.482, -0.005], [s * 0.07, 0.52, -0.03], [s * 0.115, 0.545, -0.045], [s * 0.15, 0.575, -0.04], [s * 0.155, 0.61, -0.03]],
      [[0.03, 0.022], [0.034, 0.024], [0.032, 0.022], [0.026, 0.018], [0.016, 0.012]], hornCol, { radial: 7, steps: 12, capStart: 0.3, capEnd: 0.5, noise: 0.02 },
    ), head, { sharp: 8 });
    for (const [bx, by, bz, tx, ty, tz] of [[0.08, 0.527, -0.032, 0.072, 0.575, -0.045], [0.125, 0.552, -0.045, 0.135, 0.592, -0.065]] as const) {
      add(tube([[s * bx, by, bz], [s * tx, ty, tz]], [0.02, 0.013], hornCol, { radial: 6, steps: 3, capStart: 0.2, capEnd: 0.6 }), head, { sharp: 8 });
    }
    // babados laranja nas bochechas (orelhas de membrana)
    add(membrane([s * 0.075, 0.44, -0.02], [[s * 0.06, 0.47, 0.0], [s * 0.13, 0.5, -0.05], [s * 0.115, 0.46, -0.05], [s * 0.15, 0.44, -0.07], [s * 0.115, 0.425, -0.05], [s * 0.13, 0.39, -0.05], [s * 0.06, 0.41, 0.0]],
      (t) => mix(C.wingIn, C.wingOut, t), 0), head, { sharp: 8 });
    // chifres menores, para os lados

  }
  // crista no alto da cabeça
  for (const [y, z, h] of [[0.508, -0.01, 0.022], [0.5, -0.045, 0.018]] as const) {
    add(spike([0, y, z], [0, y + h * 0.5, z - h], h * 0.4, C.spike, C.spikeTip, { radial: 5 }), head, { sharp: 8 });
  }

  // cabeça maior (leitura de chefe em tamanho pequeno), escalada em volta da base do crânio
  const pivot = new THREE.Matrix4().makeTranslation(0, 0.41, 0.0)
    .multiply(new THREE.Matrix4().makeScale(HEAD_SCALE, HEAD_SCALE, HEAD_SCALE))
    .multiply(new THREE.Matrix4().makeTranslation(0, -0.41, 0.0));
  for (let i = headStart; i < parts.length; i++) parts[i].geo.applyMatrix4(pivot);

  // ---- braços (patas da frente) e asas, espelhados
  for (const s of [1, -1]) {
    const k = s > 0 ? "L" : "R";
    const sh = B("Shoulder" + k), elbow = B("LowerArm" + k), hand = B("Middle1" + k);
    // braço inteiro: ombro -> cotovelo -> pulso (um tubo, dobra suave)
    add(tube(
      [P_(sh, s * 0.02, 0.03, -0.005), [ (sh.x + elbow.x) / 2 + s * 0.005, (sh.y + elbow.y) / 2 + 0.035, -0.02], P_(elbow, 0, 0.004, 0), P_(hand, 0, 0, -0.012)],
      [0.046, 0.044, 0.034, 0.029],
      (u, d) => (u > 0.55 ? (d.y > 0.5 ? shade(C.limb, 0.85) : C.limb) : d.y > 0.55 ? C.tealDark : C.teal),
      { radial: 10, steps: 13, capStart: 0.6, capEnd: 0.4 },
    ), ["Torso", "Shoulder" + k, "UpperArm" + k, "LowerArm" + k, "Middle1" + k]);
    // espinho do cotovelo
    add(spike(P_(elbow, s * 0.02, 0.012, -0.02), P_(elbow, s * 0.055, 0.03, -0.055), 0.012, C.spike, C.spikeTip), ["LowerArm" + k], { sharp: 8 });
    // pata
    add(blob(P_(hand, s * 0.002, -0.004, 0.02), [0.036, 0.028, 0.042], () => C.limb), ["LowerArm" + k, "Middle1" + k, "Index1" + k, "Pinky1" + k], { sharp: 6 });
    // dedos com garras
    for (const f of ["Index", "Middle", "Pinky", "Thumb"]) {
      const f1 = B(f + "1" + k), f2 = B(f + "2" + k), f3 = B(f + "3" + k);
      const dir = f3.clone().sub(f2).normalize();
      const tip = f3.clone().addScaledVector(dir, 0.032);
      tip.y -= 0.008;
      add(tube([P_(f1.clone().lerp(f2, 0.5)), P_(f3)], [0.014, 0.011], () => C.limb, { radial: 5, steps: 2, capStart: 0.3, capEnd: 0.3 }), [f + "1" + k, f + "2" + k, f + "3" + k]);
      add(spike(P_(f3), tip.toArray() as P, 0.013, C.claw, C.claw, { bend: [0, 0.003, 0], radial: 5 }), { [f + "3" + k]: 1 }, { sharp: 8 });
    }

    // patas de trás (presas ao quadril; o rig voador não tem pernas, então elas seguem o corpo)
    const hip: Bind = { Body1: 0.75, Body2: 0.25 };
    add(blob([s * 0.075, 0.165, -0.025], [0.05, 0.062, 0.058], (d) => (d.y > 0.5 ? C.tealDark : mix(C.teal, C.tealLight, Math.max(0, d.z) * 0.3)), { rot: [0.3, 0, -s * 0.25] }), hip);
    add(tube([[s * 0.088, 0.14, -0.012], [s * 0.098, 0.09, -0.03], [s * 0.098, 0.05, -0.008]], [0.034, 0.026, 0.022], () => C.limb, { radial: 8, steps: 6, capStart: 0.5, capEnd: 0.5, up: [0, 0, 1] }), hip);
    add(blob([s * 0.099, 0.04, 0.015], [0.032, 0.022, 0.042], () => C.limb), hip);
    for (const t of [-1, 0, 1]) {
      const bx = s * 0.099 + t * 0.016;
      add(spike([bx, 0.036, 0.04], [bx + t * 0.006, 0.02, 0.08], 0.012, C.claw, C.claw, { radial: 5 }), hip, { sharp: 8 });
    }

    // ---- asa
    const w1 = B("Wing1" + k), w2 = B("Wing2" + k), w3 = B("Wing3" + k), w4 = B("Wing4" + k);
    const ext = w4.clone().sub(w3);
    const tip = w4.clone().addScaledVector(ext, 1.55).add(new THREE.Vector3(0, 0.03, -0.01));
    const wingBones = ["Torso", "Wing1" + k, "Wing2" + k, "Wing3" + k, "Wing4" + k];
    // braço da asa (osso grosso no alto)
    add(tube([P_(w1, -s * 0.01, -0.005, 0.01), P_(w2, 0, 0.012, 0), P_(w3, 0, 0.01, 0), P_(w4, 0, 0.012, 0), tip.toArray() as P], [0.03, 0.024, 0.018, 0.013, 0.004],
      (u, d) => (d.y < -0.3 ? mix(C.wingBone, C.wingOut, 0.25) : u < 0.25 ? C.tealDark : C.wingBone), { radial: 8, steps: 13, capStart: 0.6, capEnd: 0.3 }), wingBones);
    // garra do "polegar" da asa (no punho) e da ponta
    add(spike(P_(w2, 0, 0.02, 0.004), P_(w2, s * 0.015, 0.095, 0.035), 0.021, C.hornBase, C.horn, { bend: [0, 0.006, -0.012] }), { ["Wing2" + k]: 1 }, { sharp: 8 });
    add(spike(tip.toArray() as P, tip.clone().add(new THREE.Vector3(s * 0.035, 0.03, -0.004)).toArray() as P, 0.008, C.hornBase, C.horn), { ["Wing4" + k]: 1 }, { sharp: 8 });
    // dedos da asa (varetas) e membrana
    const sparEnds: P[] = [
      [s * 0.19, 0.4, -0.31],
      [s * 0.325, 0.445, -0.35],
      [s * 0.465, 0.43, -0.29],
    ];
    const sparFrom = [w2, w3, w4];
    sparEnds.forEach((end, i) => {
      add(tube([P_(sparFrom[i], 0, 0.004, 0), end], [0.012, 0.0055], () => C.wingBone, { radial: 5, steps: 3, capStart: 0.3, capEnd: 0.3, noise: 0.02 }), wingBones, { sharp: 6 });
    });
    const tipP = tip.toArray() as P;
    const outline: P[] = [
      [s * 0.07, 0.335, -0.055],
      P_(w1.clone().lerp(w2, 0.5), 0, 0.016, 0),
      P_(w2, 0, 0.018, 0),
      P_(w3, 0, 0.014, 0),
      P_(w4, 0, 0.014, 0),
      tipP,
      [s * 0.505, 0.4, -0.24], // bico entre ponta e vareta 3
      sparEnds[2],
      [s * 0.4, 0.405, -0.29], // recortes da borda
      sparEnds[1],
      [s * 0.255, 0.385, -0.29],
      sparEnds[0],
      [s * 0.12, 0.35, -0.2],
      [s * 0.07, 0.32, -0.1],
    ];
    add(membrane([s * 0.27, 0.38, -0.225], outline, (t) => (t > 0.93 ? C.wingEdge : mix(C.wingIn, C.wingOut, t * t)), -0.004), wingBones, { sharp: 3 });
  }
}


export const dragaoAnciao: Remake = { sculpt, glow: 0xff8a1a };
