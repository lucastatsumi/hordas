// Dono: C — Fuzy (cliente 3D)
// Remake do chefe Dragão Ancião (dragao_anciao). A malha original do GLB é escondida e trocada por uma
// malha nova, esculpida aqui em código e presa ao MESMO esqueleto (mesmos ossos, mesmas animações).
// Tamanho, piso e hitbox continuam vindo do GLB original (fit em gltfModels.ts) — nada de gameplay muda.
// Referência de arte: art/concepts/mobs/chefes-conceitos.png (dragão verde-azulado, barriga creme em placas,
// asas laranja/vermelho, chifres creme, espinhos vermelhos nas costas). Aqui em versão "chibi" arredondada.
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

type P = [number, number, number];
type Radius = number | [number, number];
type ColorFn = (u: number, dir: THREE.Vector3, pos: THREE.Vector3) => number;
// ossos candidatos: lista (peso automático pela distância) ou pesos fixos
type Bind = string[] | Record<string, number>;
interface Part { geo: THREE.BufferGeometry; bind: Bind; glow: boolean; sharp: number }

// ---------- paleta (tirada da prancha) ----------
const C = {
  teal: 0x2f8a7e,
  tealDark: 0x1b5450,
  tealDeep: 0x143f3e,
  tealLight: 0x4fb39c,
  belly: 0xf3d6a0,
  bellyLine: 0xcfa86c,
  horn: 0xf4e0b0,
  hornBase: 0xb98a52,
  claw: 0xf6e8c4,
  spike: 0xe2512a,
  spikeTip: 0xffb04a,
  wingIn: 0xffa033,
  wingOut: 0xd8401f,
  wingEdge: 0x9c2a1a,
  wingBone: 0x23423f,
  mouth: 0x7a1414,
  tooth: 0xfff6e2,
  eye: 0xffc93a,
  ember: 0xff6a1a,
  nostril: 0x0f2826,
};

const col = new THREE.Color();
const col2 = new THREE.Color();
function mix(a: number, b: number, t: number) {
  return col.setHex(a).lerp(col2.setHex(b), THREE.MathUtils.clamp(t, 0, 1)).getHex();
}
function shade(hex: number, k: number) {
  return col.setHex(hex).multiplyScalar(k).getHex();
}
// variação leve e determinística por vértice (escamas "manchadas" sem textura)
function noise(p: THREE.Vector3) {
  const s = Math.sin(p.x * 127.1 + p.y * 311.7 + p.z * 74.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

const v3 = (p: P) => new THREE.Vector3(...p);

// ---------- primitivas (todas em coordenadas normalizadas: origem no centro da base, 1 = maior dimensão) ----------

function paint(geo: THREE.BufferGeometry, fn: (i: number, pos: THREE.Vector3) => number) {
  const pos = geo.getAttribute("position");
  const colors = new Float32Array(pos.count * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i);
    col.setHex(fn(i, p)).toArray(colors, i * 3);
  }
  geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
}

// tubo orgânico por uma curva (corpo, pescoço, cauda, membros, chifres). Pontas arredondadas.
function tube(
  points: P[],
  radii: Radius[],
  color: ColorFn,
  o: { radial?: number; steps?: number; up?: P; capStart?: number; capEnd?: number; noise?: number } = {},
) {
  const radial = o.radial ?? 10;
  const steps = o.steps ?? Math.max(4, (points.length - 1) * 5);
  const pts = points.map(v3);
  const curve = new THREE.CatmullRomCurve3(pts, false, "centripetal");
  // raio por trecho: índice do ponto pelo comprimento das cordas
  const chord = [0];
  for (let i = 1; i < pts.length; i++) chord.push(chord[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const total = chord[chord.length - 1] || 1;
  const radiusAt = (u: number): [number, number] => {
    const s = u * total;
    let k = 0;
    while (k < chord.length - 2 && chord[k + 1] < s) k++;
    const t = THREE.MathUtils.smoothstep((s - chord[k]) / Math.max(1e-6, chord[k + 1] - chord[k]), 0, 1);
    const a = radii[Math.min(k, radii.length - 1)];
    const b = radii[Math.min(k + 1, radii.length - 1)];
    const ax = typeof a === "number" ? a : a[0];
    const ay = typeof a === "number" ? a : a[1];
    const bx = typeof b === "number" ? b : b[0];
    const by = typeof b === "number" ? b : b[1];
    return [ax + (bx - ax) * t, ay + (by - ay) * t];
  };

  const positions: number[] = [];
  const colors: number[] = [];
  const index: number[] = [];
  const push = (p: THREE.Vector3, dir: THREE.Vector3, u: number) => {
    positions.push(p.x, p.y, p.z);
    let hex = color(u, dir, p);
    if (o.noise !== 0) hex = shade(hex, 1 + noise(p) * (o.noise ?? 0.05));
    col.setHex(hex).toArray(colors, colors.length);
    return positions.length / 3 - 1;
  };

  // referencial transportado ao longo da curva (sem torção)
  let nrm = v3(o.up ?? [0, 1, 0]);
  const rings: { c: THREE.Vector3; T: THREE.Vector3; side: THREE.Vector3; nrm: THREE.Vector3; r: [number, number]; u: number }[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const c = curve.getPointAt(u);
    const T = curve.getTangentAt(u).normalize();
    nrm = nrm.clone().sub(T.clone().multiplyScalar(nrm.dot(T)));
    if (nrm.lengthSq() < 1e-6) nrm = new THREE.Vector3(1, 0, 0).sub(T.clone().multiplyScalar(T.x));
    nrm.normalize();
    const side = T.clone().cross(nrm).normalize();
    rings.push({ c, T, side, nrm: nrm.clone(), r: radiusAt(u), u });
  }
  const ringVerts = (c: THREE.Vector3, side: THREE.Vector3, n: THREE.Vector3, r: [number, number], u: number) => {
    const first = positions.length / 3;
    for (let j = 0; j < radial; j++) {
      const a = (j / radial) * Math.PI * 2;
      const dir = side.clone().multiplyScalar(Math.cos(a)).addScaledVector(n, Math.sin(a));
      const p = c.clone().addScaledVector(side, Math.cos(a) * r[0]).addScaledVector(n, Math.sin(a) * r[1]);
      push(p, dir.normalize(), u);
    }
    return first;
  };
  const ringStarts: number[] = [];
  const first = rings[0];
  const last = rings[rings.length - 1];
  const capS = o.capStart ?? 1;
  const capE = o.capEnd ?? 1;
  // tampa inicial
  const r0 = Math.max(first.r[0], first.r[1]);
  const poleS = push(first.c.clone().addScaledVector(first.T, -r0 * capS), first.T.clone().negate(), 0);
  if (capS > 0) ringStarts.push(ringVerts(first.c.clone().addScaledVector(first.T, -r0 * capS * 0.62), first.side, first.nrm, [first.r[0] * 0.78, first.r[1] * 0.78], 0));
  for (const r of rings) ringStarts.push(ringVerts(r.c, r.side, r.nrm, r.r, r.u));
  const r1 = Math.max(last.r[0], last.r[1]);
  if (capE > 0) ringStarts.push(ringVerts(last.c.clone().addScaledVector(last.T, r1 * capE * 0.62), last.side, last.nrm, [last.r[0] * 0.78, last.r[1] * 0.78], 1));
  const poleE = push(last.c.clone().addScaledVector(last.T, r1 * capE), last.T.clone(), 1);

  for (let j = 0; j < radial; j++) {
    const j1 = (j + 1) % radial;
    index.push(poleS, ringStarts[0] + j, ringStarts[0] + j1);
    for (let k = 0; k < ringStarts.length - 1; k++) {
      const a = ringStarts[k], b = ringStarts[k + 1];
      index.push(a + j, b + j, a + j1, a + j1, b + j, b + j1);
    }
    const e = ringStarts[ringStarts.length - 1];
    index.push(poleE, e + j1, e + j);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// elipsoide (crânio, coxas, patas, olhos)
function blob(at: P, size: P, color: (dir: THREE.Vector3, pos: THREE.Vector3) => number, o: { w?: number; h?: number; rot?: P; noise?: number } = {}) {
  let geo: THREE.BufferGeometry = new THREE.SphereGeometry(1, o.w ?? 10, o.h ?? 7);
  geo.deleteAttribute("normal");
  geo.deleteAttribute("uv");
  geo = mergeVertices(geo);
  const unit = geo.getAttribute("position").clone();
  geo.scale(...size);
  if (o.rot) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.rot)));
  geo.translate(...at);
  const d = new THREE.Vector3();
  const rot = o.rot ? new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.rot)) : null;
  paint(geo, (i, p) => {
    d.fromBufferAttribute(unit, i);
    if (rot) d.applyMatrix4(rot);
    return shade(color(d, p), 1 + noise(p) * (o.noise ?? 0.04));
  });
  geo.computeVertexNormals();
  return geo;
}

// espinho/garra/dente curvo: base -> (curva) -> ponta
function spike(base: P, tip: P, r: number, hex: number, tipHex: number, o: { bend?: P; radial?: number } = {}) {
  const b = v3(base), t = v3(tip);
  const mid = b.clone().lerp(t, 0.5).add(v3(o.bend ?? [0, 0, 0]));
  return tube([base, mid.toArray() as P, tip], [r, r * 0.58, r * 0.06], (u) => mix(hex, tipHex, u * u), {
    radial: o.radial ?? 5, steps: 3, capStart: 0.25, capEnd: 0.2, noise: 0,
  });
}

// membrana da asa: leque de anéis do centro até o contorno, dupla face, com leve "barriga" para trás
function membrane(center: P, outline: P[], color: (t: number) => number, billow: number) {
  const c = v3(center);
  const out = outline.map(v3);
  // normal do plano (Newell)
  const n = new THREE.Vector3();
  for (let i = 0; i < out.length; i++) {
    const a = out[i], b = out[(i + 1) % out.length];
    n.x += (a.y - b.y) * (a.z + b.z);
    n.y += (a.z - b.z) * (a.x + b.x);
    n.z += (a.x - b.x) * (a.y + b.y);
  }
  n.normalize();
  const rings = 3;
  const build = (sideSign: number) => {
    const positions: number[] = [];
    const colors: number[] = [];
    const index: number[] = [];
    const add = (p: THREE.Vector3, t: number) => {
      const q = p.clone().addScaledVector(n, sideSign * 0.0025 + Math.sin(Math.PI * t) * billow);
      positions.push(q.x, q.y, q.z);
      col.setHex(shade(color(t), 1 + noise(q) * 0.03)).toArray(colors, colors.length);
    };
    add(c, 0);
    for (let r = 1; r <= rings; r++) for (const p of out) add(c.clone().lerp(p, r / rings), r / rings);
    const N = out.length;
    for (let k = 0; k < N; k++) {
      const k1 = (k + 1) % N;
      const tri = (a: number, b: number, d: number) => (sideSign > 0 ? index.push(a, b, d) : index.push(a, d, b));
      tri(0, 1 + k, 1 + k1);
      for (let r = 1; r < rings; r++) {
        const a = 1 + (r - 1) * N, b = 1 + r * N;
        tri(a + k, b + k, a + k1);
        tri(a + k1, b + k, b + k1);
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
    geo.setIndex(index);
    geo.computeVertexNormals();
    // garante que a face "+" aponte para n
    const nn = geo.getAttribute("normal");
    if (new THREE.Vector3().fromBufferAttribute(nn, 0).dot(n) * sideSign < 0) {
      const idx = geo.getIndex()!.array as unknown as number[];
      for (let i = 0; i < idx.length; i += 3) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
      geo.getIndex()!.needsUpdate = true;
      geo.computeVertexNormals();
    }
    return geo;
  };
  return mergeGeometries([build(1), build(-1)]);
}

// ---------- escultura ----------

type Bones = (name: string) => THREE.Vector3;

function sculpt(B: Bones): Part[] {
  const parts: Part[] = [];
  const add = (geo: THREE.BufferGeometry, bind: Bind, o: { glow?: boolean; sharp?: number } = {}) =>
    parts.push({ geo, bind, glow: o.glow ?? false, sharp: o.sharp ?? 4 });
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
  // ponta da cauda em forma de lança (três lâminas)
  {
    const base: P = spine[1];
    const tipV = v3(spine[0]);
    const dir = tipV.clone().sub(v3(base)).normalize();
    const sideV = new THREE.Vector3(0, 1, 0).cross(dir).normalize();
    for (const t of [-1, 0, 1]) {
      const d = dir.clone().multiplyScalar(t === 0 ? 0.05 : 0.034).addScaledVector(sideV, t * 0.026);
      add(spike(spine[1].map((x, i) => x * 0.35 + tipV.getComponent(i) * 0.65) as P, tipV.clone().add(d).toArray() as P, t === 0 ? 0.016 : 0.012, C.spike, C.spikeTip, { radial: 5 }), { Body4: 1 }, { sharp: 8 });
    }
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
    // chifres principais: para trás e para cima, com anéis
    add(tube(
      [[s * 0.034, 0.484, 0.0], [s * 0.056, 0.535, -0.03], [s * 0.082, 0.565, -0.085], [s * 0.098, 0.575, -0.15], [s * 0.094, 0.565, -0.19]],
      [0.027, 0.021, 0.015, 0.008, 0.0015],
      (u) => {
        const base = mix(C.hornBase, C.horn, Math.min(1, u * 1.5));
        return Math.round(u * 15) % 3 === 0 && u < 0.7 ? shade(base, 0.82) : base; // anéis
      },
      { radial: 7, steps: 12, capStart: 0.3, capEnd: 0.1, noise: 0.02 },
    ), head, { sharp: 8 });
    // chifres menores, para os lados
    add(spike([s * 0.062, 0.462, -0.025], [s * 0.118, 0.476, -0.085], 0.011, C.hornBase, C.horn, { bend: [s * 0.006, 0.012, 0] }), head, { sharp: 8 });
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
      (u, d) => (d.y < -0.45 && u > 0.55 ? mix(C.belly, C.teal, 0.4) : d.y > 0.55 ? C.tealDark : C.teal),
      { radial: 10, steps: 13, capStart: 0.6, capEnd: 0.4 },
    ), ["Torso", "Shoulder" + k, "UpperArm" + k, "LowerArm" + k, "Middle1" + k]);
    // espinho do cotovelo
    add(spike(P_(elbow, s * 0.02, 0.012, -0.02), P_(elbow, s * 0.055, 0.03, -0.055), 0.012, C.spike, C.spikeTip), ["LowerArm" + k], { sharp: 8 });
    // pata
    add(blob(P_(hand, s * 0.002, -0.004, 0.02), [0.036, 0.028, 0.042], (d) => (d.y < -0.3 ? mix(C.belly, C.teal, 0.3) : C.teal)), ["LowerArm" + k, "Middle1" + k, "Index1" + k, "Pinky1" + k], { sharp: 6 });
    // dedos com garras
    for (const f of ["Index", "Middle", "Pinky", "Thumb"]) {
      const f1 = B(f + "1" + k), f2 = B(f + "2" + k), f3 = B(f + "3" + k);
      const dir = f3.clone().sub(f2).normalize();
      const tip = f3.clone().addScaledVector(dir, 0.022);
      tip.y -= 0.008;
      add(tube([P_(f1.clone().lerp(f2, 0.5)), P_(f3)], [0.013, 0.01], () => C.teal, { radial: 5, steps: 2, capStart: 0.3, capEnd: 0.3 }), [f + "1" + k, f + "2" + k, f + "3" + k]);
      add(spike(P_(f3), tip.toArray() as P, 0.009, C.claw, C.claw, { bend: [0, 0.003, 0], radial: 5 }), { [f + "3" + k]: 1 }, { sharp: 8 });
    }

    // patas de trás (presas ao quadril; o rig voador não tem pernas, então elas seguem o corpo)
    const hip: Bind = { Body1: 0.75, Body2: 0.25 };
    add(blob([s * 0.075, 0.165, -0.025], [0.05, 0.062, 0.058], (d) => (d.y > 0.5 ? C.tealDark : mix(C.teal, C.tealLight, Math.max(0, d.z) * 0.3)), { rot: [0.3, 0, -s * 0.25] }), hip);
    add(tube([[s * 0.088, 0.14, -0.012], [s * 0.098, 0.09, -0.03], [s * 0.098, 0.05, -0.008]], [0.034, 0.026, 0.022], () => C.teal, { radial: 8, steps: 6, capStart: 0.5, capEnd: 0.5, up: [0, 0, 1] }), hip);
    add(blob([s * 0.099, 0.04, 0.015], [0.03, 0.02, 0.04], () => C.teal), hip);
    for (const t of [-1, 0, 1]) {
      const bx = s * 0.099 + t * 0.016;
      add(spike([bx, 0.036, 0.04], [bx + t * 0.006, 0.022, 0.07], 0.009, C.claw, C.claw, { radial: 5 }), hip, { sharp: 8 });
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
  return parts;
}

// ---------- pesos de pele automáticos ----------

function segments(root: THREE.Object3D, toN: THREE.Matrix4) {
  const seg = new Map<string, [THREE.Vector3, THREE.Vector3]>();
  root.traverse((o) => {
    if (!(o as THREE.Bone).isBone) return;
    const a = o.getWorldPosition(new THREE.Vector3()).applyMatrix4(toN);
    const kids = o.children.filter((c) => (c as THREE.Bone).isBone);
    let b: THREE.Vector3 | undefined;
    for (const kid of kids) {
      const p = kid.getWorldPosition(new THREE.Vector3()).applyMatrix4(toN);
      if (p.distanceTo(a) > 1e-4) { b = p; break; }
    }
    if (!b) {
      const parent = o.parent && (o.parent as THREE.Bone).isBone ? o.parent.getWorldPosition(new THREE.Vector3()).applyMatrix4(toN) : a.clone().add(new THREE.Vector3(0, -0.01, 0));
      b = a.clone().add(a.clone().sub(parent).multiplyScalar(0.6));
    }
    seg.set(o.name, [a, b]);
  });
  return seg;
}

function segDist(p: THREE.Vector3, a: THREE.Vector3, b: THREE.Vector3) {
  const ab = b.clone().sub(a);
  const t = THREE.MathUtils.clamp(p.clone().sub(a).dot(ab) / Math.max(1e-9, ab.lengthSq()), 0, 1);
  return p.distanceTo(a.clone().addScaledVector(ab, t));
}

interface Built { geometry: THREE.BufferGeometry; bones: string[]; triangles: number }
const cache = new WeakMap<object, Built>();

function build(root: THREE.Object3D, size: number): Built {
  root.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(root, true);
  const center = bounds.getCenter(new THREE.Vector3());
  center.y = bounds.min.y;
  const fromN = new THREE.Matrix4().makeTranslation(...center.toArray()).scale(new THREE.Vector3(size, size, size));
  const toN = fromN.clone().invert();
  const toLocal = root.matrixWorld.clone().invert().multiply(fromN);
  const seg = segments(root, toN);
  const B: Bones = (name) => {
    const s = seg.get(name);
    if (!s) throw new Error("osso não encontrado: " + name);
    return s[0].clone();
  };

  const bones: string[] = [];
  const boneIndex = (name: string) => {
    let i = bones.indexOf(name);
    if (i < 0) i = bones.push(name) - 1;
    return i;
  };
  const body: THREE.BufferGeometry[] = [];
  const glow: THREE.BufferGeometry[] = [];
  const p = new THREE.Vector3();
  for (const part of sculpt(B)) {
    const geo = part.geo;
    const pos = geo.getAttribute("position");
    const n = pos.count;
    const si = new Uint16Array(n * 4);
    const sw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      let pairs: [number, number][];
      if (Array.isArray(part.bind)) {
        p.fromBufferAttribute(pos, i);
        pairs = part.bind.map((name) => {
          const [a, b] = seg.get(name)!;
          return [boneIndex(name), 1 / Math.pow(segDist(p, a, b) + 0.006, part.sharp)] as [number, number];
        });
      } else {
        pairs = Object.entries(part.bind).map(([name, w]) => [boneIndex(name), w]);
      }
      pairs.sort((x, y) => y[1] - x[1]);
      pairs = pairs.slice(0, 4);
      const sum = pairs.reduce((acc, x) => acc + x[1], 0);
      pairs.forEach(([bi, w], j) => {
        si[i * 4 + j] = bi;
        sw[i * 4 + j] = w / sum;
      });
    }
    geo.setAttribute("skinIndex", new THREE.BufferAttribute(si, 4));
    geo.setAttribute("skinWeight", new THREE.BufferAttribute(sw, 4));
    geo.applyMatrix4(toLocal);
    (part.glow ? glow : body).push(geo);
  }
  const geometry = mergeGeometries([mergeGeometries(body), mergeGeometries(glow)], true);
  return { geometry, bones, triangles: geometry.getIndex()!.count / 3 };
}

const bodyMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 });
const glowMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: 0xff8a1a, emissiveIntensity: 1.1 });

/** Troca a malha do dragão pela do remake. `key` = objeto do asset (cache da geometria por arquivo). */
export function remakeDragon(
  key: object,
  inst: { root: THREE.Object3D; size: number; materials: THREE.MeshStandardMaterial[] },
) {
  const { root } = inst;
  root.updateMatrixWorld(true);
  let built = cache.get(key);
  if (!built) {
    built = build(root, inst.size);
    cache.set(key, built);
  }
  const bones = built.bones.map((name) => root.getObjectByName(name));
  if (!bones.every((b): b is THREE.Bone => b instanceof THREE.Bone)) return null;
  // esconde a malha antiga (os ossos continuam lá, animando a nova)
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.visible = false;
  });
  inst.materials.length = 0;
  const mats = [bodyMaterial.clone(), glowMaterial.clone()];
  inst.materials.push(...mats);
  const mesh = new THREE.SkinnedMesh(built.geometry, mats);
  mesh.name = "DragaoRemake";
  mesh.frustumCulled = false;
  root.add(mesh);
  mesh.bind(new THREE.Skeleton(bones));
  return { mesh, triangles: built.triangles };
}
