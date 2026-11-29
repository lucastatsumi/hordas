// Dono: C — Fuzy (cliente 3D)
// Remakes da zona 2 pelas folhas v3: goblin, aranha, cogumelo, cobra, slime grande e fantasma (ver kit.ts).
// O esqueleto fica em esqueletos.ts (o mesmo rig KayKit serve aos quatro tipos de esqueleto).
import * as THREE from "three";
import { blob, lathe, mix, rock, spike, torus, tube, type AddPart, type Bones, type P, type Remake } from "./kit";
import { eye } from "./zona1";

// ---------------------------------------------------------------- goblin (rig de bolha: Body/Head/Head2/Head3)
const goblin: Remake = {
  sculpt(B: Bones, add: AddPart) {
    const cx = B("Head").x, z0 = B("Head").z;
    const C = { skin: 0x9aae3a, skinDark: 0x77892a, ear: 0xe0958a, nose: 0xf0b13a, hair: 0x7a4426, hairDark: 0x5a2f1a, leather: 0x8a5230, leatherDark: 0x5e3520, wrap: 0xd9c49a, eye: 0xf6c62a };
    for (const s of [1, -1]) {
      // pernas magras com faixas e pés grandes
      add(tube([[cx + s * 0.055, 0.22, z0], [cx + s * 0.07, 0.12, z0 + 0.01], [cx + s * 0.07, 0.04, z0]], [0.03, 0.026, 0.026], (u, _d, p) => (u > 0.35 && Math.sin(p.y * 260) > 0 ? C.wrap : C.skin), { radial: 8, steps: 6 }), ["Body", "Head"]);
      add(blob([cx + s * 0.075, 0.025, z0 + 0.04], [0.05, 0.028, 0.075], () => C.skin, { w: 8, h: 6 }), { Body: 1 });
      // braços compridos, braceletes de couro e mãos de três dedos
      add(tube([[cx + s * 0.09, 0.38, z0], [cx + s * 0.15, 0.29, z0 + 0.02], [cx + s * 0.17, 0.2, z0 + 0.04]], [0.026, 0.022, 0.02], (u) => (u > 0.55 && u < 0.85 ? C.leather : C.skin), { radial: 8, steps: 8 }), ["Head", "Head2"]);
      const h: P = [cx + s * 0.175, 0.17, z0 + 0.05];
      add(blob(h, [0.035, 0.035, 0.03], () => C.skin, { w: 8, h: 6 }), ["Head"]);
      for (const t of [-1, 0, 1]) add(spike([h[0] + t * 0.012, h[1] - 0.02, h[2] + 0.01], [h[0] + t * 0.018, h[1] - 0.06, h[2] + 0.02], 0.01, C.skin, C.skinDark, { radial: 5 }), ["Head"], { sharp: 8 });
      // orelhonas
      add(tube([[cx + s * 0.08, 0.66, z0 - 0.01], [cx + s * 0.25, 0.7, z0 - 0.03], [cx + s * 0.45, 0.73, z0 - 0.05]], [[0.07, 0.025], [0.06, 0.02], [0.004, 0.003]], (_u, d) => (d.z > 0.2 ? C.ear : C.skin), { radial: 8, steps: 8, capStart: 0.3, capEnd: 0.1, up: [0, 0, 1] }), ["Head3"]);
      eye(add, ["Head3"], [cx + s * 0.04, 0.68, z0 + 0.1], 0.026, new THREE.Vector3(s * 0.3, 0, 1).normalize(), { iris: C.eye });
      add(blob([cx + s * 0.045, 0.71, z0 + 0.105], [0.035, 0.01, 0.014], () => C.hairDark, { w: 8, h: 4, rot: [0, s * 0.3, s * 0.4] }), ["Head3"]);
    }
    // tronco magro, cinto e saiote de couro
    add(tube([[cx, 0.2, z0], [cx, 0.3, z0], [cx, 0.42, z0 + 0.01]], [[0.075, 0.06], [0.07, 0.055], [0.085, 0.06]], () => C.skin, { radial: 10, steps: 6, up: [0, 0, 1] }), ["Body", "Head", "Head2"]);
    add(torus([cx, 0.24, z0], 0.078, 0.014, () => C.leather, { scale: [1, 1, 0.8], seg: 14, tseg: 4 }), ["Head"]);
    add(blob([cx, 0.24, z0 + 0.065], [0.022, 0.022, 0.01], () => 0xb8b0a0, { w: 8, h: 6 }), ["Head"]);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const x = cx + Math.sin(a) * 0.075, z = z0 + Math.cos(a) * 0.062;
      add(spike([x, 0.235, z], [x + Math.sin(a) * 0.02, 0.15, z + Math.cos(a) * 0.02], 0.025, i % 2 ? C.leather : C.leatherDark, C.leatherDark, { radial: 4 }), ["Body", "Head"], { sharp: 6 });
    }
    add(tube([[cx - 0.07, 0.42, z0 + 0.06], [cx + 0.07, 0.27, z0 + 0.06]], [0.01, 0.01], () => C.leatherDark, { radial: 5, steps: 2 }), ["Head", "Head2"]); // alça
    // cabeça, nariz em bico e cabelo espetado
    add(blob([cx, 0.65, z0 + 0.02], [0.085, 0.085, 0.085], (d) => (d.y < -0.5 ? C.skinDark : C.skin), { w: 12, h: 9 }), ["Head2", "Head3"]);
    add(tube([[cx, 0.66, z0 + 0.09], [cx, 0.64, z0 + 0.15], [cx, 0.6, z0 + 0.18]], [0.03, 0.02, 0.003], () => C.nose, { radial: 8, steps: 6, capStart: 0.3, capEnd: 0 }), ["Head3"]);
    add(torus([cx, 0.61, z0 + 0.09], 0.03, 0.006, () => C.skinDark, { rot: [Math.PI / 2 - 0.2, 0, 0], seg: 10, tseg: 3, scale: [1, 0.35, 1] }), ["Head3"]);
    for (let i = 0; i < 9; i++) {
      const a = -1.2 + (i / 8) * 2.4;
      add(spike([cx + Math.sin(a) * 0.05, 0.72, z0 - 0.02], [cx + Math.sin(a) * 0.12, 0.87 - Math.abs(a) * 0.04, z0 - 0.09], 0.03, C.hair, C.hairDark, { radial: 5, bend: [0, 0.02, -0.02] }), ["Head3"], { sharp: 6 });
    }
  },
};

// ---------------------------------------------------------------- aranha
const aranha: Remake = {
  sculpt(B: Bones, add: AddPart) {
    const C = { purple: 0x7e3a6c, purpleDark: 0x5a2550, pink: 0xd781b8, cream: 0xf2ddcc, fang: 0xf1e2c0, eye: 0x6a1e3e, eyeSmall: 0xb04ab0 };
    const ab = B("Abdomen"), hd = B("Head");
    // abdômen peludo enorme com listras
    add(blob([ab.x, ab.y + 0.035, ab.z - 0.05], [0.17, 0.155, 0.185], (d, p) => (Math.sin(Math.atan2(d.x, -d.z) * 5) > 0.3 && d.y > -0.2 ? C.purpleDark : d.y > 0.6 ? C.pink : C.purple), { w: 14, h: 10 }), { Abdomen: 1 });
    // cabeça/tórax
    add(blob([hd.x, hd.y - 0.01, hd.z + 0.06], [0.11, 0.095, 0.1], (d) => (d.y > 0.4 ? C.pink : C.purple), { w: 12, h: 9 }), { Head: 0.7, Thorax: 0.3 });
    const head = { Head: 1 };
    for (const s of [1, -1]) {
      eye(add, head, [hd.x + s * 0.045, hd.y + 0.005, hd.z + 0.14], 0.04, new THREE.Vector3(s * 0.25, 0, 1).normalize(), { iris: C.eye });
      // tufos creme (sobrancelhas fofas)
      for (const k of [0, 1, 2]) add(spike([hd.x + s * (0.03 + k * 0.025), hd.y + 0.06, hd.z + 0.09 - k * 0.02], [hd.x + s * (0.06 + k * 0.04), hd.y + 0.12 - k * 0.01, hd.z + 0.06 - k * 0.03], 0.022, C.cream, C.pink, { radial: 5 }), head, { sharp: 6 });
      add(spike([hd.x + s * 0.018, hd.y - 0.05, hd.z + 0.13], [hd.x + s * 0.014, hd.y - 0.1, hd.z + 0.14], 0.012, C.fang, C.fang, { radial: 5, bend: [s * -0.004, 0, 0.01] }), head, { sharp: 8 });
    }
    for (const t of [-1.5, -0.5, 0.5, 1.5]) add(blob([hd.x + t * 0.02, hd.y - 0.04, hd.z + 0.155], [0.011, 0.011, 0.008], () => C.eyeSmall, { w: 6, h: 4, noise: 0 }), head);
    // oito pernas com anéis rosados e pontas creme
    for (const s of ["L", "R"]) for (const leg of ["Front", "MidFront", "MidBack", "Back"]) {
      const a = B(leg + "Leg" + s), b = B(leg + "Leg2" + s), c = B(leg + "Leg3" + s);
      const foot = B((leg === "Front" && s === "R" ? "FrontFoot2" : leg + "Foot") + s);
      add(tube([a.toArray() as P, b.toArray() as P, c.toArray() as P], [0.032, 0.03, 0.024], (u) => (Math.floor(u * 6) % 2 ? C.pink : C.purple), { radial: 7, steps: 10, capStart: 0.5, capEnd: 0.4 }), ["Body", leg + "Leg" + s, leg + "Leg2" + s, leg + "Leg3" + s]);
      add(spike(c.toArray() as P, foot.clone().lerp(c, 0.15).toArray() as P, 0.022, C.purple, C.cream, { radial: 6 }), { [leg + "Leg3" + s]: 1 }, { sharp: 8 });
    }
  },
};

// ---------------------------------------------------------------- cogumelo (rig de bolha)
const cogumelo: Remake = {
  sculpt(B: Bones, add: AddPart) {
    const cx = B("Head").x, z0 = B("Head").z;
    const C = { wood: 0xc99a68, woodDark: 0x9a6c42, moss: 0x8ca83a, cap: 0xc8483a, capDark: 0x9a3328, spot: 0xf2dcae, gill: 0xe8b886, eye: 0xffd23a };
    const wood = (d: THREE.Vector3, p: THREE.Vector3) => (Math.sin(Math.atan2(d.x, d.z) * 3 + p.y * 45) > 0.55 ? C.woodDark : C.wood); // fibras torcidas
    // pernas de raiz
    for (const s of [1, -1]) {
      add(tube([[cx + s * 0.07, 0.3, z0], [cx + s * 0.1, 0.15, z0], [cx + s * 0.13, 0.03, z0 + 0.02]], [0.06, 0.055, 0.07], (_u, d, p) => wood(d, p), { radial: 9, steps: 7, capStart: 0.3, capEnd: 0.5, up: [0, 0, 1] }), ["Body", "Head"]);
      for (const t of [-1, 0, 1]) add(spike([cx + s * 0.13 + t * 0.03, 0.03, z0 + 0.03], [cx + s * 0.13 + t * 0.06, 0.01, z0 + 0.1 - Math.abs(t) * 0.03], 0.025, C.wood, C.woodDark, { radial: 5 }), { Body: 1 }, { sharp: 8 });
    }
    // tronco torcido
    add(tube([[cx, 0.24, z0], [cx, 0.38, z0 - 0.01], [cx, 0.52, z0 + 0.01]], [[0.13, 0.11], [0.12, 0.1], [0.14, 0.12]], (_u, d, p) => (d.y > 0.3 && Math.sin(p.x * 80) > 0.3 ? C.moss : wood(d, p)), { radial: 12, steps: 8, up: [0, 0, 1] }), ["Body", "Head", "Head2"]);
    // braços de madeira e mãos grandes
    for (const s of [1, -1]) {
      add(tube([[cx + s * 0.12, 0.5, z0], [cx + s * 0.24, 0.42, z0 + 0.02], [cx + s * 0.28, 0.3, z0 + 0.05]], [0.05, 0.045, 0.045], (_u, d, p) => wood(d, p), { radial: 9, steps: 8 }), ["Head", "Head2"]);
      add(blob([cx + s * 0.29, 0.25, z0 + 0.06], [0.06, 0.06, 0.055], () => C.wood, { w: 9, h: 7 }), ["Head", "Head2"]);
      for (const t of [-1, 0, 1]) add(tube([[cx + s * 0.29 + t * 0.025, 0.22, z0 + 0.09], [cx + s * 0.3 + t * 0.03, 0.18, z0 + 0.1]], [0.018, 0.015], () => C.wood, { radial: 5, steps: 2, capEnd: 0.6 }), ["Head"]);
      // chapéu de prateleira no ombro
      add(lathe([[0, 1], [0.5, 0.85], [0.85, 0.45], [1, 0.1], [0.95, 0]], [cx + s * 0.2, 0.55, z0 - 0.02], [0.12, 0.09, 0.12], (t) => (t > 0.8 ? C.capDark : C.cap), { segs: 12, rot: [0, 0, -s * 0.4] }), ["Head2"]);
      eye(add, ["Head3"], [cx + s * 0.05, 0.64, z0 + 0.11], 0.026, new THREE.Vector3(s * 0.25, 0, 1).normalize(), { iris: C.eye });
      add(blob([cx + s * 0.055, 0.667, z0 + 0.12], [0.038, 0.012, 0.016], () => C.woodDark, { w: 8, h: 4, rot: [0, s * 0.3, s * 0.4] }), ["Head3"]);
    }
    // rosto de casca
    add(blob([cx, 0.62, z0 + 0.04], [0.12, 0.1, 0.1], (d, p) => wood(d, p), { w: 12, h: 8 }), ["Head2", "Head3"]);
    add(blob([cx, 0.6, z0 + 0.135], [0.02, 0.03, 0.02], () => C.woodDark, { w: 6, h: 5 }), ["Head3"]);
    // cacho de chapéus com pintas
    const capBind = ["Head3"];
    const caps: [number, number, number, number, number][] = [[0, 0.72, 0, 0.3, 0.16], [-0.12, 0.84, -0.06, 0.2, 0.11], [0.11, 0.88, -0.04, 0.17, 0.1]];
    for (const [dx, y, dz, r, h] of caps) {
      add(lathe([[0, 1], [0.4, 0.92], [0.72, 0.68], [0.92, 0.32], [1, 0.06], [0.96, 0]], [cx + dx, y, z0 + dz], [r, h, r], (t) => (t > 0.85 ? C.capDark : C.cap), { segs: 16, rot: [-0.1, 0, -dx] }), capBind);
      add(lathe([[0.96, 0], [0.5, -0.05], [0, -0.06]], [cx + dx, y, z0 + dz], [r, h, r], () => C.gill, { segs: 16, rot: [-0.1, 0, -dx] }), capBind);
      for (const [a, rr] of [[0.5, 0.5], [2.2, 0.6], [3.7, 0.45], [5.1, 0.6], [0, 0.1]] as const) {
        add(blob([cx + dx + Math.sin(a) * rr * r, y + Math.sqrt(1 - rr * rr) * h * 0.95, z0 + dz + Math.cos(a) * rr * r], [r * 0.14, 0.012, r * 0.12], () => C.spot, { w: 6, h: 3, rot: [Math.cos(a) * rr, 0, -Math.sin(a) * rr] }), capBind);
      }
    }
  },
};

// ---------------------------------------------------------------- cobra (ergue o corpo; capuz de folhas)
const cobra: Remake = {
  sculpt(B: Bones, add: AddPart) {
    const C = { green: 0x2f8a52, greenDark: 0x1f6038, belly: 0xf2cf52, bellyDark: 0xd9a83a, spot: 0xe8d040, hood: 0x3f9e5c, hoodEdge: 0xf3e2b0, eye: 0xf6c62a, tongue: 0xd83a3a };
    const pts = ["Tail3", "Tail2", "Tail1", "Tail", "Chest", "Neck", "Head"].map((n) => B(n));
    const mouth = B("Mouth");
    const path: P[] = pts.map((v) => v.toArray() as P);
    path.push([mouth.x, mouth.y - 0.08, mouth.z - 0.03]);
    add(tube(path, [0.02, 0.045, 0.065, 0.075, 0.07, 0.06, 0.055, 0.05],
      (u, d, p) => (d.z > 0.45 && u > 0.45 ? (Math.sin(p.y * 160) > 0.6 ? C.bellyDark : C.belly) : Math.sin(p.x * 120 + p.y * 90) * Math.sin(p.z * 110) > 0.45 ? C.spot : d.y > 0.3 ? C.green : C.greenDark),
      { radial: 11, steps: 30, capStart: 0.5, capEnd: 0.4 }), ["Tail3", "Tail2", "Tail1", "Tail", "Root", "Body", "Chest", "Neck", "Head", "Mouth"]);
    // rodilha no chão
    add(torus([pts[3].x, 0.05, pts[3].z - 0.08], 0.16, 0.055, (d) => (d.y > 0.3 ? C.green : C.greenDark), { seg: 22, tseg: 8, scale: [1, 0.7, 1] }), ["Root", "Tail", "Tail1"]);
    // capuz: leque de placas atrás da cabeça
    for (let i = 0; i < 7; i++) {
      const a = -1.2 + (i / 6) * 2.4;
      const base: P = [mouth.x + Math.sin(a) * 0.03, mouth.y - 0.13, mouth.z - 0.07];
      const tip: P = [mouth.x + Math.sin(a) * 0.2, mouth.y - 0.08 + Math.cos(a) * 0.12, mouth.z - 0.12];
      add(tube([base, [(base[0] + tip[0]) / 2, (base[1] + tip[1]) / 2 + 0.03, (base[2] + tip[2]) / 2], tip], [[0.05, 0.012], [0.055, 0.012], [0.006, 0.004]], (u, d) => (u > 0.7 ? C.hoodEdge : d.z > 0 ? C.belly : C.hood),
        { radial: 6, steps: 6, capStart: 0.3, capEnd: 0.2, up: [0, 0, 1] }), ["Neck", "Head", "Mouth"], { sharp: 6 });
    }
    // cabeça (presa à boca) e mandíbula
    const head = { Mouth: 1 };
    add(blob([mouth.x, mouth.y - 0.02, mouth.z + 0.01], [0.085, 0.06, 0.1], (d) => (d.y < -0.4 ? C.belly : C.green), { w: 12, h: 9 }), head);
    add(blob([mouth.x, mouth.y - 0.06, mouth.z + 0.04], [0.06, 0.02, 0.07], () => C.belly, { w: 10, h: 6 }), { LowerMouth: 1 });
    for (const s of [1, -1]) {
      eye(add, head, [mouth.x + s * 0.05, mouth.y + 0.015, mouth.z + 0.06], 0.026, new THREE.Vector3(s * 0.5, 0, 1).normalize(), { iris: C.eye });
      add(blob([mouth.x + s * 0.05, mouth.y + 0.04, mouth.z + 0.065], [0.034, 0.01, 0.014], () => C.greenDark, { w: 8, h: 4, rot: [0, s * 0.4, s * 0.4] }), head);
    }
    add(tube([[mouth.x, mouth.y - 0.05, mouth.z + 0.1], [mouth.x, mouth.y - 0.06, mouth.z + 0.16]], [0.006, 0.004], () => C.tongue, { radial: 4, steps: 2 }), { LowerMouth: 1 });
  },
};

// ---------------------------------------------------------------- slime grande (rig de bolha)
const slimeGrande: Remake = {
  sculpt(B: Bones, add: AddPart) {
    const cx = B("Head").x;
    const C = { green: 0x9cb83a, greenDark: 0x6f8c26, light: 0xc8dc5a, mouth: 0x3a4a14, eye: 0xffe14a, crystal: 0xe88a2a };
    const chain = ["Body", "Head", "Head2", "Head3"];
    add(lathe([[0, 0.78], [0.2, 0.76], [0.34, 0.66], [0.42, 0.45], [0.46, 0.2], [0.47, 0.05], [0.4, 0], [0, 0]], [cx, 0, 0], [1, 1, 1.1],
      (t, d) => (t > 0.8 ? C.greenDark : mix(C.light, C.green, Math.min(1, t * 1.3 + (d.z < 0 ? 0.15 : 0)))), { segs: 20 }), chain);
    // pingos e poça na base
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      add(blob([cx + Math.sin(a) * 0.43, 0.05 + (i % 3) * 0.04, Math.cos(a) * 0.47], [0.07, 0.09 + (i % 2) * 0.04, 0.07], () => C.green, { w: 8, h: 6 }), ["Body", "Head"]);
    }
    // boca aberta enorme
    add(blob([cx, 0.27, 0.45], [0.17, 0.085, 0.05], () => C.mouth, { w: 14, h: 8 }), ["Head", "Head2"]);
    add(torus([cx, 0.27, 0.46], 0.17, 0.03, () => C.greenDark, { rot: [Math.PI / 2, 0, 0], scale: [1, 0.55, 1], seg: 20, tseg: 6 }), ["Head", "Head2"]);
    // olhos amarelos em cima de calombos
    for (const s of [1, -1]) {
      add(blob([cx + s * 0.15, 0.64, 0.28], [0.1, 0.1, 0.08], () => C.green, { w: 10, h: 8 }), ["Head2", "Head3"]);
      add(blob([cx + s * 0.15, 0.665, 0.345], [0.06, 0.06, 0.03], () => C.eye, { w: 8, h: 6, noise: 0 }), ["Head2", "Head3"], { glow: true });
      add(blob([cx + s * 0.15, 0.665, 0.372], [0.016, 0.036, 0.008], () => 0x2a2a0a, { w: 6, h: 4, noise: 0 }), ["Head2", "Head3"]);
    }
    // cristais laranja presos nas costas
    for (const [x, y, z, s] of [[0.22, 0.62, -0.1, 0.07], [-0.24, 0.58, -0.08, 0.08], [0.04, 0.78, -0.08, 0.06], [-0.08, 0.76, 0.1, 0.05], [0.33, 0.45, 0.1, 0.055], [-0.34, 0.42, 0.14, 0.05], [0.12, 0.72, 0.16, 0.045]] as const) {
      add(rock([cx + x, y, z], [s, s * 1.3, s], C.crystal, { jitter: 0.25, seed: x * 10 + 3 }), ["Head2", "Head3"]);
    }
  },
};

// ---------------------------------------------------------------- fantasma (rig voador com cauda Body1-4)
const fantasma: Remake = {
  sculpt(B: Bones, add: AddPart) {
    const C = { robe: 0xc8f0d8, robeMid: 0x9fd8b8, robeDark: 0x6aa888, face: 0x183a2a, eye: 0xe8fff0 };
    const hd = B("Head"), nk = B("Neck"), to = B("Torso");
    // manto: do peito até a ponta da cauda, abrindo em fiapos
    const b = ["Body1", "Body2", "Body3", "Body4"].map((n) => B(n));
    const tip = b[3].clone().add(b[3].clone().sub(b[2]).multiplyScalar(0.8));
    add(tube([[to.x, nk.y, to.z], [to.x, to.y, to.z], b[1].toArray() as P, b[2].toArray() as P, b[3].toArray() as P, tip.toArray() as P], [[0.12, 0.1], [0.18, 0.13], [0.19, 0.14], [0.15, 0.11], [0.08, 0.06], [0.01, 0.01]],
      (u, d) => mix(C.robe, C.robeDark, Math.min(1, u * 0.9 + (d.z < 0 ? 0.15 : 0))), { radial: 12, steps: 18, capStart: 0.6, capEnd: 0.3, up: [0, 0, 1] }), ["Torso", "Neck", "Body1", "Body2", "Body3", "Body4"]);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const from = b[1].clone().add(new THREE.Vector3(Math.sin(a) * 0.12, 0, Math.cos(a) * 0.09));
      const to2 = from.clone().add(new THREE.Vector3(Math.sin(a) * 0.12, -0.12 - (i % 3) * 0.03, Math.cos(a) * 0.06));
      add(tube([from.toArray() as P, from.clone().lerp(to2, 0.5).add(new THREE.Vector3(Math.cos(a) * 0.04, 0.01, 0)).toArray() as P, to2.toArray() as P, to2.clone().add(new THREE.Vector3(-Math.cos(a) * 0.03, 0.04, 0)).toArray() as P],
        [0.035, 0.028, 0.015, 0.004], (u) => mix(C.robeMid, C.robeDark, u), { radial: 6, steps: 10 }), ["Body1", "Body2", "Body3"], { sharp: 3 });
    }
    // capuz pontudo com rosto escuro e olhos brilhando
    const head = { Head: 1 };
    add(lathe([[0, 1], [0.25, 0.85], [0.6, 0.55], [0.95, 0.2], [1, 0], [0.85, -0.05]], [hd.x, hd.y - 0.06, hd.z - 0.02], [0.13, 0.2, 0.13], (t) => mix(C.robe, C.robeMid, t), { segs: 14, rot: [-0.25, 0, 0] }), head);
    add(tube([[hd.x, hd.y + 0.12, hd.z - 0.07], [hd.x, hd.y + 0.16, hd.z - 0.17], [hd.x, hd.y + 0.1, hd.z - 0.25]], [0.03, 0.018, 0.003], () => C.robe, { radial: 6, steps: 6, capStart: 0.3, capEnd: 0.1 }), head);
    add(blob([hd.x, hd.y + 0.0, hd.z + 0.075], [0.075, 0.075, 0.04], () => C.face, { w: 10, h: 8 }), head);
    for (const s of [1, -1]) add(blob([hd.x + s * 0.03, hd.y + 0.01, hd.z + 0.11], [0.017, 0.014, 0.008], () => C.eye, { w: 6, h: 4, noise: 0 }), head, { glow: true });
    // braços: mangas que abrem no pulso e mãos de garra
    for (const s of [1, -1]) {
      const k = s > 0 ? "L" : "R";
      const up = B("UpperArm" + k), el = B("LowerArm" + k), hand = B("Middle1" + k);
      add(tube([[up.x - s * 0.02, up.y, up.z], [(up.x + el.x) / 2, (up.y + el.y) / 2 + 0.02, (up.z + el.z) / 2], el.toArray() as P, el.clone().lerp(hand, 0.8).toArray() as P], [0.04, 0.038, 0.05, 0.07],
        (u) => mix(C.robe, C.robeMid, u), { radial: 9, steps: 10, capStart: 0.4, capEnd: 0.1 }), ["Torso", "Shoulder" + k, "UpperArm" + k, "LowerArm" + k]);
      for (const f of ["Index", "Middle", "Pinky", "Thumb"]) {
        const f1 = B(f + "1" + k), f3 = B(f + "3" + k);
        add(tube([f1.toArray() as P, f3.toArray() as P, f3.clone().add(f3.clone().sub(f1).multiplyScalar(0.4)).toArray() as P], [0.013, 0.01, 0.002], () => C.robeMid, { radial: 5, steps: 4, capEnd: 0 }), [f + "1" + k, f + "2" + k, f + "3" + k]);
      }
    }
  },
};

export const ZONA2: Record<string, Remake> = { goblin, aranha, cogumelo, cobra, slime_grande: { ...slimeGrande, glow: 0xffd23a }, fantasma: { ...fantasma, glow: 0xb8ffd8 } };
