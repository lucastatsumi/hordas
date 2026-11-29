// Dono: C — Fuzy (cliente 3D)
// Remakes da zona 1 pelas folhas v3: slime, gosma, cogumelinho, rato e vespa (ver kit.ts).
import * as THREE from "three";
import { blob, lathe, membrane, mix, spike, torus, tube, type AddPart, type Bones, type P, type Remake } from "./kit";

const WHITE = 0xfbf6ee;
const PUPIL = 0x2a1a12;

// olho cartoon: esclera branca, pupila escura e brilho
export function eye(add: AddPart, bind: Record<string, number> | string[], at: P, r: number, look: THREE.Vector3, o: { iris?: number; lid?: number } = {}) {
  const c = new THREE.Vector3(...at);
  const yaw = Math.atan2(look.x, look.z);
  add(blob(at, [r, r * 1.1, r * 0.75], () => WHITE, { w: 10, h: 8, rot: [0, yaw, 0], noise: 0 }), bind);
  const pc = c.clone().addScaledVector(look, r * 0.62);
  if (o.iris !== undefined) add(blob(pc.toArray() as P, [r * 0.62, r * 0.7, r * 0.3], () => o.iris!, { w: 8, h: 6, rot: [0, yaw, 0], noise: 0 }), bind);
  const pp = c.clone().addScaledVector(look, r * 0.72);
  add(blob(pp.toArray() as P, [r * 0.4, r * 0.48, r * 0.25], () => PUPIL, { w: 8, h: 6, rot: [0, yaw, 0], noise: 0 }), bind);
  const hl = pp.clone().addScaledVector(look, r * 0.12).add(new THREE.Vector3(r * 0.15, r * 0.2, 0));
  add(blob(hl.toArray() as P, [r * 0.13, r * 0.13, r * 0.08], () => 0xffffff, { w: 6, h: 4, noise: 0 }), bind);
  if (o.lid !== undefined) add(blob(c.clone().add(new THREE.Vector3(0, r * 0.55, 0)).addScaledVector(look, r * 0.2).toArray() as P, [r * 1.08, r * 0.5, r * 0.85], () => o.lid!, { w: 10, h: 6, rot: [0, yaw, 0] }), bind);
}

// ---------------------------------------------------------------- slime
const slime: Remake = {
  sculpt(B: Bones, add: AddPart) {
    const cx = B("Head").x;
    const C = { pink: 0xec4f7c, dark: 0xc93763, light: 0xff86a6 };
    const chain = ["Body", "Head", "Head2", "Head3"];
    // corpo de gelatina: saia larga e ondulada subindo num bico enrolado
    add(lathe([[0, 0.5], [0.16, 0.48], [0.3, 0.38], [0.4, 0.22], [0.47, 0.1], [0.49, 0.03], [0.44, 0], [0, 0]], [cx, 0, 0.03], [1, 1, 1],
      (t, d) => (t > 0.75 ? C.dark : mix(C.light, C.pink, Math.min(1, t * 1.6 + (d.z < 0 ? 0.2 : 0)))), { segs: 18 }), chain);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.5;
      add(blob([cx + Math.sin(a) * 0.4, 0.07, 0.03 + Math.cos(a) * 0.38], [0.13, 0.08, 0.12], () => C.pink, { w: 8, h: 6 }), ["Body", "Head"]);
    }
    add(tube([[cx, 0.42, 0.0], [cx, 0.55, -0.07], [cx, 0.66, -0.06], [cx, 0.69, 0.03], [cx, 0.63, 0.08]], [0.17, 0.12, 0.08, 0.05, 0.025],
      (u) => mix(C.pink, C.light, u * 0.6), { radial: 10, steps: 14, capStart: 0.2, capEnd: 0.6, up: [0, 0, 1] }), ["Head2", "Head3"]);
    for (const s of [1, -1]) eye(add, ["Head", "Head2"], [cx + s * 0.15, 0.28, 0.33], 0.075, new THREE.Vector3(s * 0.25, 0, 1).normalize());
    add(torus([cx, 0.2, 0.37], 0.07, 0.008, () => C.dark, { rot: [Math.PI / 2 - 0.1, 0, 0], seg: 12, tseg: 3, scale: [1, 0.35, 1] }), ["Head"]);
  },
};

// ---------------------------------------------------------------- gosma
const gosma: Remake = {
  sculpt(B: Bones, add: AddPart) {
    const cx = B("Head").x, z0 = B("Head").z;
    const C = { lime: 0xb8dc3a, limeDark: 0x8db52a, leaf: 0x4f8a22, leafLight: 0x6fae2e, foot: 0xf3e7c8 };
    const chain = ["Body", "Head", "Head2", "Head3"];
    // corpo em gomos (lagartinha gorda)
    add(blob([cx, 0.3, z0 + 0.1], [0.3, 0.28, 0.27], (d) => mix(C.lime, C.limeDark, Math.max(0, -d.y) * 0.6), { w: 14, h: 10 }), chain);
    add(blob([cx, 0.27, z0 - 0.14], [0.28, 0.26, 0.22], (d) => mix(C.lime, C.limeDark, 0.15 + Math.max(0, -d.y) * 0.5), { w: 12, h: 9 }), ["Body", "Head", "Head2"]);
    add(blob([cx, 0.23, z0 - 0.33], [0.22, 0.21, 0.17], (d) => mix(C.lime, C.limeDark, 0.25 + Math.max(0, -d.y) * 0.5), { w: 12, h: 8 }), ["Body", "Head"]);
    // pezinhos
    for (const s of [1, -1]) for (const z of [0.16, -0.26]) add(blob([cx + s * 0.16, 0.04, z0 + z], [0.07, 0.05, 0.08], () => C.foot, { w: 8, h: 5 }), { Body: 1 });
    // chifres curvos para trás
    for (const s of [1, -1]) {
      add(tube([[cx + s * 0.09, 0.53, z0 + 0.05], [cx + s * 0.12, 0.7, z0 + 0.0], [cx + s * 0.11, 0.8, z0 - 0.1], [cx + s * 0.09, 0.79, z0 - 0.2]], [0.05, 0.035, 0.02, 0.004],
        (u) => mix(C.leafLight, C.leaf, u), { radial: 8, steps: 10, capStart: 0.3, capEnd: 0.2 }), ["Head2", "Head3"]);
      // sobrancelha de folha, brava
      add(blob([cx + s * 0.1, 0.45, z0 + 0.33], [0.12, 0.022, 0.05], (d) => (d.y > 0 ? C.leafLight : C.leaf), { w: 10, h: 5, rot: [0.2, s * 0.3, s * 0.38] }), ["Head", "Head2"]);
      eye(add, ["Head", "Head2"], [cx + s * 0.1, 0.36, z0 + 0.34], 0.07, new THREE.Vector3(s * 0.25, 0, 1).normalize());
    }
    add(torus([cx, 0.25, z0 + 0.37], 0.05, 0.008, () => C.leaf, { rot: [Math.PI / 2 - 0.2, 0, 0], seg: 10, tseg: 3, scale: [1, 0.35, 1] }), ["Head"]);
  },
};

// ---------------------------------------------------------------- cogumelinho
const cogumelinho: Remake = {
  sculpt(B: Bones, add: AddPart) {
    const cx = B("Head").x;
    const C = { cap: 0xdd6a35, capDark: 0xb44a2a, spot: 0xf6dfae, skin: 0xf3d7ad, skinDark: 0xd8b585, gill: 0xe9c48c, leg: 0xc0703a, shoe: 0xb45a2e, sole: 0xf3e3c3 };
    // pernas finas e sapatinhos (presos ao corpo)
    for (const s of [1, -1]) {
      add(tube([[cx + s * 0.06, 0.24, 0], [cx + s * 0.07, 0.12, 0.0], [cx + s * 0.075, 0.05, 0.01]], [0.028, 0.025, 0.024], () => C.leg, { radial: 7, steps: 5 }), ["Body", "Head"]);
      add(blob([cx + s * 0.078, 0.032, 0.035], [0.05, 0.032, 0.07], (d) => (d.y < -0.3 ? C.sole : C.shoe), { w: 8, h: 6 }), { Body: 1 });
      // bracinhos e punhos
      add(tube([[cx + s * 0.08, 0.33, 0.0], [cx + s * 0.15, 0.27, 0.02], [cx + s * 0.18, 0.22, 0.04]], [0.022, 0.02, 0.019], () => C.skin, { radial: 6, steps: 5 }), ["Head"]);
      add(blob([cx + s * 0.185, 0.21, 0.045], [0.04, 0.04, 0.04], () => C.skin, { w: 8, h: 6 }), ["Head"]);
    }
    // corpinho + cabeça redonda
    add(blob([cx, 0.31, 0.0], [0.1, 0.09, 0.09], () => C.skin, { w: 10, h: 7 }), ["Body", "Head"]);
    add(blob([cx, 0.46, 0.02], [0.17, 0.155, 0.16], (d) => (d.y < -0.5 ? C.skinDark : C.skin), { w: 14, h: 10 }), ["Head", "Head2"]);
    for (const s of [1, -1]) eye(add, ["Head", "Head2"], [cx + s * 0.065, 0.48, 0.15], 0.045, new THREE.Vector3(s * 0.2, 0, 1).normalize(), { iris: 0xc8741e });
    add(torus([cx, 0.42, 0.165], 0.035, 0.007, () => 0x8a3a1e, { rot: [Math.PI / 2 - 0.3, 0, 0], seg: 10, tseg: 3, scale: [1, 0.4, 1] }), ["Head"]);
    // chapéu com pintas, lamelas e a ponta enrolada
    const capBind = ["Head2", "Head3"];
    add(lathe([[0, 1], [0.35, 0.95], [0.65, 0.78], [0.88, 0.5], [1, 0.18], [0.98, 0.04], [0.9, 0]], [cx, 0.56, 0.0], [0.38, 0.3, 0.36], (t) => (t > 0.85 ? C.capDark : C.cap), { segs: 18, rot: [-0.08, 0, 0] }), capBind);
    add(lathe([[0.9, 0], [0.6, -0.04], [0.3, -0.06], [0, -0.06]], [cx, 0.56, 0.0], [0.38, 0.3, 0.36], (t) => mix(C.gill, C.skinDark, t * 0.5), { segs: 18, rot: [-0.08, 0, 0] }), capBind);
    for (const [a, rr, sz] of [[0.4, 0.45, 0.07], [1.8, 0.6, 0.08], [3.0, 0.4, 0.06], [4.3, 0.62, 0.075], [5.4, 0.35, 0.06], [0, 0.0, 0.065]] as const) {
      const y = 0.56 + Math.sqrt(1 - rr * rr) * 0.29;
      add(blob([cx + Math.sin(a) * rr * 0.36, y, Math.cos(a) * rr * 0.34], [sz, 0.02, sz * 0.85], () => C.spot, { w: 6, h: 3, rot: [Math.cos(a) * rr * 0.9, 0, -Math.sin(a) * rr * 0.9] }), capBind);
    }
    add(tube([[cx + 0.3, 0.66, -0.02], [cx + 0.39, 0.62, 0.0], [cx + 0.42, 0.68, 0.02], [cx + 0.37, 0.72, 0.02], [cx + 0.34, 0.68, 0.02]], [0.07, 0.055, 0.04, 0.025, 0.012],
      (u) => mix(C.cap, C.capDark, u), { radial: 8, steps: 12, capStart: 0.3, capEnd: 0.4, up: [0, 0, 1] }), capBind);
  },
};

// ---------------------------------------------------------------- rato
const rato: Remake = {
  sculpt(B: Bones, add: AddPart) {
    const C = { fur: 0x8a5634, furDark: 0x5e3820, belly: 0xe2b98e, pink: 0xe8877a, pinkLight: 0xf4a99a, tooth: 0xfbf3df, eye: 0xf0a21e, claw: 0xf3e3c8 };
    const body = ["Hips", "Torso", "Shoulders", "Neck", "Body", "Back"];
    const sh = B("Shoulders"), hp = B("Hips"), nk = B("Neck"), hd = B("Head");
    add(tube([[0, hp.y - 0.005, hp.z - 0.06], [0, hp.y + 0.005, hp.z + 0.03], [0, B("Torso").y + 0.01, B("Torso").z + 0.04], [0, sh.y + 0.005, sh.z], [0, nk.y, nk.z + 0.02]],
      [[0.105, 0.095], [0.12, 0.11], [0.12, 0.112], [0.1, 0.095], [0.07, 0.068]],
      (_u, d, p) => (d.y < -0.45 ? C.belly : Math.sin(p.z * 160 + d.x * 5) > 0.55 && d.y > 0 ? C.furDark : C.fur), { radial: 12, steps: 14, capStart: 0.8, capEnd: 0.3, up: [0, 1, 0] }), body);
    // tufos espetados nas costas
    for (let i = 0; i < 7; i++) {
      const z = hp.z - 0.02 + i * ((sh.z - hp.z) / 6);
      add(spike([0, 0.29, z], [0, 0.34, z - 0.04], 0.03, C.fur, C.furDark, { radial: 5 }), body, { sharp: 6 });
      for (const s of [1, -1]) add(spike([s * 0.07, 0.27, z], [s * 0.12, 0.29, z - 0.03], 0.024, C.fur, C.furDark, { radial: 5 }), body, { sharp: 6 });
    }
    // cabeça
    const head = { Head: 1 };
    add(blob([0, hd.y + 0.01, hd.z + 0.0], [0.09, 0.085, 0.095], (d) => (d.y < -0.5 ? C.belly : C.fur), { w: 12, h: 9 }), head);
    add(tube([[0, hd.y, hd.z + 0.05], [0, hd.y - 0.012, hd.z + 0.12]], [[0.06, 0.05], [0.035, 0.03]], (_u, d) => (d.y < -0.4 ? C.belly : C.fur), { radial: 10, steps: 4, capStart: 0, capEnd: 0.5, up: [0, 1, 0] }), head);
    add(blob([0, hd.y - 0.005, hd.z + 0.14], [0.03, 0.022, 0.02], () => C.pink, { w: 8, h: 6 }), head);
    for (const s of [1, -1]) {
      add(blob([s * 0.012, hd.y - 0.045, hd.z + 0.118], [0.011, 0.022, 0.006], () => C.tooth, { w: 4, h: 4 }), head); // dentões
      eye(add, head, [s * 0.045, hd.y + 0.035, hd.z + 0.065], 0.024, new THREE.Vector3(s * 0.35, 0, 1).normalize(), { iris: C.eye });
      add(blob([s * 0.046, hd.y + 0.062, hd.z + 0.07], [0.03, 0.009, 0.014], () => C.furDark, { w: 8, h: 4, rot: [0, s * 0.3, s * 0.35] }), head);
      add(blob([s * 0.07, hd.y + 0.075, hd.z - 0.03], [0.04, 0.045, 0.014], () => C.fur, { w: 8, h: 6, rot: [0, s * 0.5, 0] }), head);
      add(blob([s * 0.071, hd.y + 0.075, hd.z - 0.022], [0.028, 0.032, 0.008], () => C.pink, { w: 8, h: 6, rot: [0, s * 0.5, 0] }), head);
    }
    // pernas e patas rosadas
    for (const s of [1, -1]) {
      const k = s > 0 ? "L" : "R";
      for (const [up, low, foot, r] of [["FrontUpLeg" + k, "FrontLowLeg" + k, "FrontFoot" + k, 0.036], ["BackUpLeg" + k, "BackLowLeg" + k, "BackFoot" + k, 0.048]] as const) {
        const a = B(up), b = B(low), f = B(foot);
        add(tube([[a.x, a.y + 0.02, a.z], [b.x, b.y, b.z], [f.x, f.y + 0.03, f.z - 0.01]], [r * 1.3, r, r * 0.7], () => C.fur, { radial: 8, steps: 6, capStart: 0.5, capEnd: 0.4 }), [up, low, foot, "Body"]);
        add(blob([f.x, f.y + 0.015, f.z + 0.02], [0.032, 0.016, 0.045], () => C.pink, { w: 8, h: 5 }), { [foot]: 1 });
        for (const t of [-1, 0, 1]) add(spike([f.x + t * 0.016, f.y + 0.01, f.z + 0.055], [f.x + t * 0.02, f.y + 0.003, f.z + 0.075], 0.007, C.claw, C.claw, { radial: 4 }), { [foot]: 1 }, { sharp: 8 });
      }
    }
    // cauda rosada em anéis, enrolando para cima na ponta
    const t7 = B("Tail7"), t6 = B("Tail6");
    const ext = t7.clone().sub(t6).normalize();
    const pts: P[] = [B("Back"), B("Tail1"), B("Tail2"), B("Tail3"), B("Tail4"), B("Tail5"), t6, t7].map((v) => v.toArray() as P);
    pts.push(t7.clone().addScaledVector(ext, 0.05).add(new THREE.Vector3(0, 0.06, 0)).toArray() as P);
    pts.push(t7.clone().addScaledVector(ext, 0.02).add(new THREE.Vector3(0, 0.11, 0.03)).toArray() as P);
    add(tube(pts, [0.04, 0.032, 0.028, 0.024, 0.02, 0.017, 0.014, 0.012, 0.009, 0.006], (u) => (Math.round(u * 40) % 2 ? C.pink : C.pinkLight), { radial: 7, steps: 40, capStart: 0.3, capEnd: 0.5 }),
      ["Back", "Tail1", "Tail2", "Tail3", "Tail4", "Tail5", "Tail6", "Tail7"]);
  },
};

// ---------------------------------------------------------------- vespa (o rig olha para +X)
const vespa: Remake = {
  sculpt(B: Bones, add: AddPart) {
    const C = { yellow: 0xf2b51c, yellowDark: 0xd8921a, brown: 0x6a3f22, brownDark: 0x4a2a16, eye: 0x2a1a14, wing: 0xf3e3bf, wingVein: 0xc9a86c, sting: 0xf1e2bc };
    const th = B("Thorax"), nk = B("Neck"), hd = B("Head");
    // tórax peludo marrom
    add(blob([th.x + 0.02, th.y + 0.03, th.z], [0.07, 0.062, 0.062], (d) => (d.y > 0.5 ? C.yellowDark : C.brown), { w: 12, h: 9 }), ["Thorax", "Neck"]);
    // cabeça amarela com olhos grandes e bravos
    const head = { Head: 1 };
    add(blob([hd.x + 0.03, hd.y + 0.01, hd.z], [0.06, 0.06, 0.068], () => C.yellow, { w: 12, h: 9 }), head);
    add(blob([hd.x + 0.085, hd.y - 0.035, hd.z], [0.03, 0.025, 0.04], () => C.yellowDark, { w: 8, h: 6 }), head); // mandíbula
    for (const s of [1, -1]) {
      add(blob([hd.x + 0.07, hd.y + 0.01, hd.z + s * 0.045], [0.032, 0.03, 0.026], () => C.eye, { w: 8, h: 6, rot: [s * 0.4, 0, -0.5] }), head);
      add(blob([hd.x + 0.09, hd.y + 0.02, hd.z + s * 0.05], [0.007, 0.007, 0.006], () => 0xffffff, { w: 5, h: 4, noise: 0 }), head);
      add(blob([hd.x + 0.07, hd.y + 0.045, hd.z + s * 0.04], [0.035, 0.01, 0.022], () => C.brownDark, { w: 8, h: 4, rot: [s * 0.2, 0, -0.45] }), head); // sobrancelha
      add(tube([[hd.x + 0.05, hd.y + 0.06, hd.z + s * 0.02], [hd.x + 0.07, hd.y + 0.13, hd.z + s * 0.05], [hd.x + 0.11, hd.y + 0.15, hd.z + s * 0.07]], [0.007, 0.006, 0.005], () => C.brownDark, { radial: 5, steps: 6 }), head);
    }
    // cintura fina + abdômen listrado com ferrão
    const ab = ["Abdomen", "Abdomen2", "Abdomen3", "Sting"].map((n) => B(n));
    add(tube([[nk.x - 0.08, nk.y - 0.08, 0], ab[0].toArray() as P], [0.02, 0.022], () => C.brownDark, { radial: 6, steps: 3 }), ["Thorax", "Abdomen"]);
    add(tube([ab[0].toArray() as P, ab[1].toArray() as P, ab[2].toArray() as P, ab[3].toArray() as P], [[0.05, 0.05], [0.08, 0.08], [0.07, 0.07], [0.026, 0.026]],
      (u) => (Math.floor(u * 7) % 2 ? C.brown : C.yellow), { radial: 12, steps: 14, capStart: 0.6, capEnd: 0.3, up: [0, 0, 1] }), ["Abdomen", "Abdomen2", "Abdomen3", "Sting"]);
    const sd = ab[3].clone().sub(ab[2]).normalize();
    add(spike(ab[3].toArray() as P, ab[3].clone().addScaledVector(sd, 0.07).toArray() as P, 0.022, C.sting, C.sting, { radial: 6 }), { Sting: 1 }, { sharp: 8 });
    // seis pernas finas
    for (const s of [1, -1]) {
      const k = s > 0 ? "R" : "L";
      for (const leg of ["Top", "Mid", "Bottom"]) {
        const a = B(leg + "Leg1" + k), b = B(leg + "Leg2" + k), c = B(leg + "Leg3" + k);
        const tip = c.clone().add(c.clone().sub(b).multiplyScalar(0.6));
        add(tube([a.toArray() as P, b.toArray() as P, c.toArray() as P, tip.toArray() as P], [0.012, 0.01, 0.008, 0.005], () => C.brown, { radial: 5, steps: 6 }), [leg + "Leg1" + k, leg + "Leg2" + k, leg + "Leg3" + k]);
      }
      // asas grandes (membrana creme)
      const w = B("Wing" + k);
      const wb = { ["Wing" + k]: 1 };
      add(membrane([w.x - 0.06, w.y + 0.07, w.z + s * 0.2], [
        [w.x, w.y, w.z], [w.x + 0.04, w.y + 0.05, w.z + s * 0.12], [w.x + 0.02, w.y + 0.12, w.z + s * 0.3], [w.x - 0.06, w.y + 0.15, w.z + s * 0.38],
        [w.x - 0.14, w.y + 0.11, w.z + s * 0.32], [w.x - 0.15, w.y + 0.05, w.z + s * 0.18], [w.x - 0.08, w.y + 0.01, w.z + s * 0.06],
      ], (t) => (t > 0.9 ? C.wingVein : mix(0xfbf0d6, C.wing, t)), 0.004), wb, { sharp: 8 });
      add(membrane([w.x - 0.1, w.y + 0.0, w.z + s * 0.14], [
        [w.x - 0.02, w.y - 0.01, w.z], [w.x - 0.1, w.y + 0.02, w.z + s * 0.1], [w.x - 0.2, w.y + 0.01, w.z + s * 0.22], [w.x - 0.24, w.y - 0.03, w.z + s * 0.18], [w.x - 0.12, w.y - 0.03, w.z + s * 0.06],
      ], (t) => (t > 0.9 ? C.wingVein : mix(0xfbf0d6, C.wing, t)), 0.003), wb, { sharp: 8 });
    }
  },
};

export const ZONA1: Record<string, Remake> = { slime, gosma, cogumelinho, rato, vespa };
