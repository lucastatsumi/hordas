// Dono: C — Fuzy (cliente 3D)
// Remake do chefe Rei Cogumelo (rei_cogumelo) pela folha v3: corpo de tronco com casca, manto de musgo,
// rosto de velho bravo com bigodão creme, cachos de chapéus com lamelas brilhando e três brasas no alto.
// Malha nova no esqueleto do mushroom_king.glb (ver kit.ts).
import * as THREE from "three";
import { blob, lathe, mix, shade, spike, torus, tube, type AddPart, type Bones, type P, type Remake } from "./kit";

const C = {
  cap: 0xd2643c,
  capDark: 0x9c3b28,
  spot: 0xf6e2b8,
  gill: 0xffc24a,
  bark: 0x8a5e3c,
  barkDark: 0x5e3d25,
  barkLight: 0xa77a50,
  fur: 0x9a6a42,
  cream: 0xecd3a6,
  creamDark: 0xc9a77a,
  moss: 0x86a83a,
  mossDark: 0x5e7d26,
  eye: 0xffd23a,
  brow: 0x4a2e1a,
  rune: 0xf0c060,
  mini: 0xe0773a,
};

// casca: sulcos verticais pelo ângulo
const bark = (dir: THREE.Vector3, p: THREE.Vector3, base = C.bark) => {
  const a = Math.atan2(dir.x, dir.z);
  const groove = Math.sin(a * 11 + p.y * 40) > 0.62;
  return groove ? C.barkDark : mix(base, C.barkLight, Math.max(0, dir.y) * 0.4);
};

// chapéu de cogumelo: cúpula (corpo) + lamelas por baixo (brilho) + pintas creme
function mushroomCap(add: AddPart, bind: Record<string, number>, at: P, r: number, h: number, tilt: P = [0, 0, 0]) {
  const top: [number, number][] = [[0, 1], [0.32, 0.96], [0.6, 0.82], [0.82, 0.58], [0.96, 0.28], [1.0, 0.06], [0.97, 0]];
  add(lathe(top, at, [r, h, r], (t) => (t > 0.86 ? C.capDark : mix(C.cap, C.capDark, t * 0.5)), { segs: 16, rot: tilt }), bind);
  const gills: [number, number][] = [[0.97, 0.005], [0.7, -0.03], [0.35, -0.05], [0.12, -0.06], [0, -0.06]];
  add(lathe(gills, at, [r, h, r], (t) => mix(C.gill, 0xd98a2a, t), { segs: 16, rot: tilt }), bind, { glow: true });
  // pintas: em cima da cúpula
  const rot = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...tilt));
  const spots: [number, number, number][] = [[0.3, 0.3, 0.13], [1.9, 0.5, 0.14], [3.3, 0.35, 0.12], [4.6, 0.6, 0.13], [5.6, 0.7, 0.1]];
  for (const [a, rr, s] of spots) {
    const y = Math.sqrt(Math.max(0, 1 - rr * rr)) * 0.95;
    const local = new THREE.Vector3(Math.sin(a) * rr * r, y * h, Math.cos(a) * rr * r).applyMatrix4(rot);
    const n = new THREE.Vector3(Math.sin(a) * rr / r, y / h, Math.cos(a) * rr / r).normalize().applyMatrix4(rot);
    const c = local.add(new THREE.Vector3(...at));
    const yaw = Math.atan2(n.x, n.z), pitch = Math.acos(THREE.MathUtils.clamp(n.y, -1, 1));
    add(blob(c.toArray() as P, [s * r, 0.02, s * r * 0.8], () => C.spot, { w: 6, h: 3, rot: [pitch * Math.cos(yaw), 0, -pitch * Math.sin(yaw)] }), bind);
  }
}

function sculpt(B: Bones, add: AddPart) {
  const cx = B("Torso").x;
  const head = { Head: 1 };

  // ---- corpo: barril de tronco
  add(tube(
    [[cx, 0.17, -0.15], [cx, 0.27, -0.155], [cx, 0.39, -0.14], [cx, 0.5, -0.125], [cx, 0.575, -0.11]],
    [[0.14, 0.13], [0.17, 0.155], [0.19, 0.165], [0.18, 0.15], [0.12, 0.11]],
    (u, d, p) => (d.z > 0.55 && u < 0.55 ? mix(bark(d, p), C.barkLight, 0.35) : bark(d, p)),
    { radial: 14, steps: 12, capStart: 0.7, capEnd: 0.3, up: [0, 0, 1] },
  ), ["Hips", "Body", "Abdomen", "Torso", "Neck"]);
  // runas em espiral no peito e na barriga (brilham)
  for (const [x, y, z, s] of [[cx - 0.085, 0.43, 0.005, 0.042], [cx + 0.1, 0.33, -0.0, 0.034]] as const) {
    add(blob([x, y, z], [s, s, 0.012], () => C.barkLight, { w: 10, h: 6, rot: [0, x > cx ? 0.5 : -0.5, 0] }), ["Torso", "Abdomen"]);
    add(torus([x, y, z + 0.01], s * 0.55, s * 0.16, () => C.rune, { rot: [Math.PI / 2, x > cx ? 0.5 : -0.5, 0], seg: 12, tseg: 4 }), ["Torso", "Abdomen"], { glow: true });
  }

  // ---- manto de musgo nos ombros, com pingos e cogumelinhos
  const mantle: P = [cx, 0.515, -0.13];
  add(torus(mantle, 0.16, 0.045, (d) => (d.y > 0.2 ? C.moss : C.mossDark), { scale: [1.2, 1, 1.05], seg: 20, tseg: 7 }), ["Torso", "Neck"]);
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const x = cx + Math.sin(a) * 0.2, z = -0.13 + Math.cos(a) * 0.17;
    const len = 0.04 + (i % 3) * 0.018;
    add(spike([x, 0.49, z], [x * 1.0 + Math.sin(a) * 0.012, 0.48 - len, z + Math.cos(a) * 0.012], 0.028, C.moss, C.mossDark, { radial: 5 }), ["Torso"], { sharp: 8 });
  }
  for (const [a, s] of [[0.9, 1], [1.5, 0.8], [-1.1, 0.9], [-1.7, 0.7], [2.6, 0.8], [-2.5, 0.9], [0.4, 0.6]] as const) {
    const x = cx + Math.sin(a) * 0.2, z = -0.13 + Math.cos(a) * 0.17;
    add(tube([[x, 0.54, z], [x, 0.57 + 0.01 * s, z]], [0.008 * s, 0.007 * s], () => C.cream, { radial: 5, steps: 2, capStart: 0.2, capEnd: 0 }), ["Torso"]);
    add(lathe([[0, 1], [0.6, 0.75], [1, 0.2], [0.9, 0]], [x, 0.575 + 0.01 * s, z], [0.022 * s, 0.016 * s, 0.022 * s], () => C.mini, { segs: 8 }), ["Torso"]);
  }

  // ---- rosto
  add(blob([cx, 0.615, -0.02], [0.145, 0.105, 0.13], (d) => (d.y > 0.4 ? shade(C.fur, 0.85) : C.fur), { w: 14, h: 9 }), head);
  // bigodão/bochechas creme com sulcos
  for (const s of [1, -1]) {
    add(blob([cx + s * 0.064, 0.575, 0.085], [0.08, 0.058, 0.06], (d, p) => (Math.sin((p.y - 0.575) * 160 + d.x * 3) > 0.7 ? C.creamDark : C.cream), { w: 12, h: 8, rot: [0, 0, s * 0.25] }), head);
    // olhos brilhando + sobrancelha brava
    add(blob([cx + s * 0.05, 0.643, 0.092], [0.024, 0.019, 0.012], () => C.eye, { w: 8, h: 6, rot: [0, s * 0.4, 0], noise: 0 }), head, { glow: true });
    add(blob([cx + s * 0.05, 0.641, 0.104], [0.007, 0.012, 0.004], () => 0x2a1408, { w: 6, h: 4, rot: [0, s * 0.4, 0], noise: 0 }), head);
    add(blob([cx + s * 0.052, 0.667, 0.095], [0.042, 0.014, 0.022], () => C.brow, { w: 8, h: 5, rot: [0, s * 0.35, s * 0.4] }), head);
    // franja de barba
    for (const k of [0, 1, 2]) add(spike([cx + s * (0.03 + k * 0.035), 0.535, 0.08 - k * 0.02], [cx + s * (0.032 + k * 0.04), 0.49, 0.07 - k * 0.02], 0.02, C.cream, C.creamDark, { radial: 5 }), head, { sharp: 8 });
  }
  add(blob([cx, 0.606, 0.125], [0.03, 0.026, 0.026], () => shade(C.fur, 0.8)), head); // nariz

  // ---- chapéus (cacho) e brasas
  mushroomCap(add, head, [cx, 0.7, -0.06], 0.27, 0.13, [-0.12, 0, 0]);
  mushroomCap(add, head, [cx - 0.15, 0.78, -0.13], 0.17, 0.09, [-0.15, 0, 0.3]);
  mushroomCap(add, head, [cx + 0.15, 0.775, -0.1], 0.165, 0.09, [-0.1, 0, -0.32]);
  mushroomCap(add, head, [cx + 0.01, 0.86, -0.12], 0.15, 0.085, [-0.18, 0, -0.05]);
  for (const [x, y, z, s] of [[cx, 0.985, -0.1, 1], [cx - 0.1, 0.955, -0.12, 0.75], [cx + 0.1, 0.955, -0.1, 0.75]] as const) {
    add(blob([x, y, z], [0.022 * s, 0.03 * s, 0.022 * s], () => C.eye, { w: 8, h: 6, noise: 0 }), head, { glow: true });
  }

  // ---- braços grossos e mãos grandes
  for (const s of [1, -1]) {
    const k = s > 0 ? "L" : "R";
    const up = B("UpperArm" + k), el = B("LowerArm" + k), hand = B("Index1" + k), i2 = B("Index2" + k), i3 = B("Index3" + k);
    add(tube(
      [[up.x - s * 0.03, up.y + 0.01, up.z], [(up.x + el.x) / 2, (up.y + el.y) / 2 + 0.015, (up.z + el.z) / 2], [el.x, el.y, el.z], [hand.x, hand.y + 0.01, hand.z]],
      [0.075, 0.07, 0.062, 0.058],
      (u, d, p) => (u < 0.3 && d.y > 0.3 ? C.moss : bark(d, p)),
      { radial: 11, steps: 12, capStart: 0.5, capEnd: 0.3 },
    ), ["Torso", "Shoulder" + k, "UpperArm" + k, "LowerArm" + k, "Index1" + k]);
    // musgo no ombro
    add(blob([up.x, up.y + 0.035, up.z], [0.08, 0.04, 0.075], (d) => (d.y > 0 ? C.moss : C.mossDark)), ["Shoulder" + k, "UpperArm" + k]);
    // mão: palma + dedões
    const palm = hand.clone().lerp(i2, 0.45);
    add(blob(palm.toArray() as P, [0.07, 0.065, 0.07], (d) => (d.y < -0.3 ? C.barkLight : C.bark)), ["LowerArm" + k, "Index1" + k, "Index2" + k]);
    const fd = i3.clone().sub(hand).normalize();
    for (const off of [-0.035, 0, 0.035]) {
      const base = palm.clone().add(new THREE.Vector3(0, 0, off)).addScaledVector(fd, 0.04);
      add(tube([base.toArray() as P, base.clone().addScaledVector(fd, 0.05).add(new THREE.Vector3(0, -0.01, off * 0.3)).toArray() as P], [0.024, 0.02], () => C.barkLight, { radial: 6, steps: 2, capStart: 0.4, capEnd: 0.6 }), ["Index2" + k, "Index3" + k]);
    }
    add(tube([palm.clone().add(new THREE.Vector3(-s * 0.04, 0.02, 0.04)).toArray() as P, palm.clone().add(new THREE.Vector3(-s * 0.05, 0.04, 0.08)).toArray() as P], [0.024, 0.02], () => C.barkLight, { radial: 6, steps: 2, capStart: 0.4, capEnd: 0.6 }), ["Index1" + k]);
  }

  // ---- cajado (mão direita): bastão de raiz com botão de cogumelo fechado
  {
    const h = B("Index1R").clone().lerp(B("Index2R"), 0.45);
    const bot: P = [h.x - 0.01, h.y - 0.16, h.z + 0.03];
    const top: P = [h.x + 0.005, h.y + 0.25, h.z + 0.01];
    add(tube([bot, [h.x, h.y, h.z + 0.02], top], [0.016, 0.019, 0.017], (_u, d, p) => bark(d, p, 0x7a5232), { radial: 7, steps: 8, capStart: 0.5, capEnd: 0.2, noise: 0.06 }), { Index1R: 1 });
    const bud: P = [top[0], top[1] + 0.05, top[2]];
    add(blob(bud, [0.05, 0.065, 0.05], (d) => (Math.sin(Math.atan2(d.x, d.z) * 4) > 0 && d.y < 0.5 ? C.cream : C.cap), { w: 10, h: 8 }), { Index1R: 1 });
    add(torus([top[0], top[1] + 0.005, top[2]], 0.04, 0.016, () => C.moss, { seg: 12, tseg: 5 }), { Index1R: 1 });
  }

  // ---- pernas curtas com pés de raiz
  for (const s of [1, -1]) {
    const k = s > 0 ? "L" : "R";
    const hip = B("UpperLeg" + k), knee = B("LowerLeg" + k), foot = B("Foot" + k);
    add(tube([[hip.x, hip.y + 0.02, hip.z], [knee.x, knee.y, knee.z + 0.01], [foot.x, foot.y + 0.05, foot.z + 0.01]], [0.085, 0.075, 0.068], (_u, d, p) => bark(d, p),
      { radial: 11, steps: 9, capStart: 0.5, capEnd: 0.4, up: [0, 0, 1] }), ["Hips", "UpperLeg" + k, "LowerLeg" + k, "Foot" + k]);
    add(blob([foot.x, foot.y + 0.03, foot.z + 0.02], [0.085, 0.04, 0.095], (_d, p) => bark(new THREE.Vector3(0, 0, 1), p)), { ["Foot" + k]: 1 });
    for (const t of [-1, 0, 1]) {
      add(blob([foot.x + t * 0.045, foot.y + 0.025, foot.z + 0.095 - Math.abs(t) * 0.02], [0.028, 0.028, 0.04], () => C.cream, { w: 8, h: 6 }), { ["Foot" + k]: 1 });
    }
  }
}

export const reiCogumelo: Remake = { sculpt, glow: 0xffa126 };
