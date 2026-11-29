// Dono: C — Fuzy (cliente 3D)
// Kit dos "remakes" de monstros: a malha original do GLB é escondida e trocada por uma malha nova,
// esculpida em código (tubos, bolhas, espinhos, membranas, tornos) e presa ao MESMO esqueleto do GLB,
// com pesos de pele automáticos pela distância aos ossos. Animações, tamanho, piso e hitbox não mudam.
// Coordenadas da escultura: normalizadas (origem no centro da base, 1 = maior dimensão do GLB).
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type P = [number, number, number];
export type Radius = number | [number, number];
export type ColorFn = (u: number, dir: THREE.Vector3, pos: THREE.Vector3) => number;
// ossos candidatos: lista (peso automático pela distância) ou pesos fixos
export type Bind = string[] | Record<string, number>;
export interface Part { geo: THREE.BufferGeometry; bind: Bind; glow: boolean; sharp: number }
export type Bones = (name: string) => THREE.Vector3;
export type AddPart = (geo: THREE.BufferGeometry, bind: Bind, o?: { glow?: boolean; sharp?: number }) => void;
export interface Remake {
  sculpt: (B: Bones, add: AddPart) => void;
  glow?: number; // cor do brilho (olhos, cristais...)
  roughness?: number;
}

const col = new THREE.Color();
const col2 = new THREE.Color();
export function mix(a: number, b: number, t: number) {
  return col.setHex(a).lerp(col2.setHex(b), THREE.MathUtils.clamp(t, 0, 1)).getHex();
}
export function shade(hex: number, k: number) {
  return col.setHex(hex).multiplyScalar(k).getHex();
}
// variação leve e determinística por vértice (escamas "manchadas" sem textura)
export function noise(p: THREE.Vector3) {
  const s = Math.sin(p.x * 127.1 + p.y * 311.7 + p.z * 74.7) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

export const v3 = (p: P) => new THREE.Vector3(...p);

// ---------- primitivas (todas em coordenadas normalizadas: origem no centro da base, 1 = maior dimensão) ----------

export function paint(geo: THREE.BufferGeometry, fn: (i: number, pos: THREE.Vector3) => number) {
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
export function tube(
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
export function blob(at: P, size: P, color: (dir: THREE.Vector3, pos: THREE.Vector3) => number, o: { w?: number; h?: number; rot?: P; noise?: number } = {}) {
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
export function spike(base: P, tip: P, r: number, hex: number, tipHex: number, o: { bend?: P; radial?: number } = {}) {
  const b = v3(base), t = v3(tip);
  const mid = b.clone().lerp(t, 0.5).add(v3(o.bend ?? [0, 0, 0]));
  return tube([base, mid.toArray() as P, tip], [r, r * 0.58, r * 0.06], (u) => mix(hex, tipHex, u * u), {
    radial: o.radial ?? 5, steps: 3, capStart: 0.25, capEnd: 0.2, noise: 0,
  });
}

// membrana da asa: leque de anéis do centro até o contorno, dupla face, com leve "barriga" para trás
export function membrane(center: P, outline: P[], color: (t: number) => number, billow: number) {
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



// sólido de revolução (chapéu de cogumelo, coroa, vaso): perfil [raio, altura] de cima para baixo
export function lathe(
  profile: [number, number][],
  at: P,
  scale: P,
  color: (t: number, dir: THREE.Vector3, pos: THREE.Vector3) => number,
  o: { segs?: number; rot?: P; noise?: number } = {},
) {
  const pts = profile.map(([r, y]) => new THREE.Vector2(Math.max(r, 1e-4), y)).reverse(); // LatheGeometry quer de baixo para cima
  let geo: THREE.BufferGeometry = new THREE.LatheGeometry(pts, o.segs ?? 14);
  const n = profile.length;
  // t por vértice (posição no perfil) antes de soldar
  const tAttr = new Float32Array(geo.getAttribute("position").count);
  for (let i = 0; i < tAttr.length; i++) tAttr[i] = 1 - (i % n) / Math.max(1, n - 1);
  geo.setAttribute("tprof", new THREE.BufferAttribute(tAttr, 1));
  geo.deleteAttribute("normal");
  geo.deleteAttribute("uv");
  geo = mergeVertices(geo, 1e-5);
  const unit = geo.getAttribute("position").clone();
  geo.scale(...scale);
  const rot = o.rot ? new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.rot)) : null;
  if (rot) geo.applyMatrix4(rot);
  geo.translate(...at);
  const d = new THREE.Vector3();
  const tp = geo.getAttribute("tprof");
  paint(geo, (i, p) => {
    d.fromBufferAttribute(unit, i);
    d.y = 0;
    if (d.lengthSq() < 1e-8) d.set(0, 0, 1);
    d.normalize();
    if (rot) d.applyMatrix4(rot);
    return shade(color(tp.getX(i), d, p), 1 + noise(p) * (o.noise ?? 0.04));
  });
  geo.deleteAttribute("tprof");
  geo.computeVertexNormals();
  return geo;
}

// anel (manto de musgo, coleira, cinto)
export function torus(at: P, R: number, r: number, color: (dir: THREE.Vector3, pos: THREE.Vector3) => number, o: { scale?: P; rot?: P; seg?: number; tseg?: number } = {}) {
  let geo: THREE.BufferGeometry = new THREE.TorusGeometry(R, r, o.tseg ?? 7, o.seg ?? 18);
  geo.rotateX(Math.PI / 2);
  geo.deleteAttribute("normal");
  geo.deleteAttribute("uv");
  geo = mergeVertices(geo, 1e-5);
  if (o.scale) geo.scale(...o.scale);
  if (o.rot) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.rot)));
  geo.translate(...at);
  const c = v3(at);
  paint(geo, (_i, p) => shade(color(p.clone().sub(c).normalize(), p), 1 + noise(p) * 0.05));
  geo.computeVertexNormals();
  return geo;
}

// pedra facetada (golem, rochas): poliedro com faces chapadas
export function rock(at: P, size: P, hex: number, o: { rot?: P; detail?: number; jitter?: number; seed?: number } = {}) {
  const base = new THREE.IcosahedronGeometry(1, o.detail ?? 0);
  const pos = base.getAttribute("position");
  const seed = o.seed ?? 1;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    const k = 1 + (Math.sin(v.x * 12.9 * seed + v.y * 78.2 + v.z * 37.7) * 0.5) * (o.jitter ?? 0.18);
    pos.setXYZ(i, v.x * k, v.y * k, v.z * k);
  }
  const geo = base.index ? base.toNonIndexed() : base;
  geo.scale(...size);
  if (o.rot) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.rot)));
  geo.translate(...at);
  geo.deleteAttribute("uv");
  geo.deleteAttribute("normal");
  geo.computeVertexNormals(); // não indexada = faces chapadas
  const count = geo.getAttribute("position").count;
  geo.setIndex([...Array(count).keys()]);
  paint(geo, (i, p) => shade(hex, 1 + noise(p.clone().multiplyScalar(0.3).addScalar(Math.floor(i / 3))) * 0.06));
  return geo;
}


// bloco facetado (tijolo, ruína, punho de pedra), cantos levemente chanfrados pelo "taper"
export function box(at: P, size: P, hex: number, o: { rot?: P; taper?: number; seed?: number } = {}) {
  const base = new THREE.BoxGeometry(2, 2, 2);
  const pos = base.getAttribute("position");
  const taper = o.taper ?? 0;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    const k = 1 - taper * (y + 1) * 0.5; // afina para cima
    pos.setXYZ(i, pos.getX(i) * k, y, pos.getZ(i) * k);
  }
  const geo = base.toNonIndexed();
  geo.scale(size[0] / 2, size[1] / 2, size[2] / 2);
  if (o.rot) geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...o.rot)));
  geo.translate(...at);
  geo.deleteAttribute("uv");
  geo.deleteAttribute("normal");
  geo.computeVertexNormals();
  const count = geo.getAttribute("position").count;
  geo.setIndex([...Array(count).keys()]);
  const seed = o.seed ?? 0;
  paint(geo, (i) => shade(hex, 1 + Math.sin((Math.floor(i / 6) + 1) * 12.9898 + seed * 7.1) * 0.05));
  return geo;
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
const cache = new Map<string, Built>();

function build(root: THREE.Object3D, size: number, remake: Remake): Built {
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
  const parts: Part[] = [];
  remake.sculpt(B, (geo, bind, o = {}) => parts.push({ geo, bind, glow: o.glow ?? false, sharp: o.sharp ?? 4 }));
  for (const part of parts) {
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
  if (!glow.length) glow.push(emptyLike(body[0]));
  const geometry = mergeGeometries([mergeGeometries(body), mergeGeometries(glow)], true);
  return { geometry, bones, triangles: geometry.getIndex()!.count / 3 };
}


// geometria vazia com os mesmos atributos (para o grupo do brilho existir sempre)
function emptyLike(g: THREE.BufferGeometry) {
  const e = new THREE.BufferGeometry();
  for (const name of Object.keys(g.attributes)) {
    const a = g.getAttribute(name);
    e.setAttribute(name, new THREE.BufferAttribute(new (a.array.constructor as Float32ArrayConstructor)(0), a.itemSize));
  }
  e.setIndex([]);
  return e;
}

const bodyMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0 });
const glowMaterial = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, emissive: 0xff8a1a, emissiveIntensity: 1.1 });

/** Troca a malha do monstro pela do remake. `id` = chave do cache (tipo + arquivo). */
export function applyRemake(
  id: string,
  remake: Remake,
  inst: { root: THREE.Object3D; size: number; materials: THREE.MeshStandardMaterial[] },
) {
  const { root } = inst;
  root.updateMatrixWorld(true);
  let built = cache.get(id);
  if (!built) {
    built = build(root, inst.size, remake);
    cache.set(id, built);
  }
  const bones = built.bones.map((name) => root.getObjectByName(name));
  if (!bones.every((b): b is THREE.Bone => b instanceof THREE.Bone)) return null;
  // esconde a malha antiga (os ossos continuam lá, animando a nova)
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) o.visible = false;
  });
  inst.materials.length = 0;
  const body = bodyMaterial.clone();
  if (remake.roughness !== undefined) body.roughness = remake.roughness;
  const glow = glowMaterial.clone();
  if (remake.glow !== undefined) glow.emissive.setHex(remake.glow);
  const mats = [body, glow];
  inst.materials.push(...mats);
  const mesh = new THREE.SkinnedMesh(built.geometry, mats);
  mesh.name = "MobRemake";
  mesh.frustumCulled = false;
  root.add(mesh);
  mesh.bind(new THREE.Skeleton(bones));
  return { mesh, triangles: built.triangles };
}
