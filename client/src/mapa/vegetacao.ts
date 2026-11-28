// Dono: C — Fuzy (cliente 3D)
// Vegetação e objetos do cenário: tufos de grama e flores instanciados pelo chão, pedrinhas,
// árvores/arbustos com variação (tamanho, giro, inclinação, cor) e detalhes perto de ruínas, acampamento e covis.
// Tudo é só enfeite (o servidor não tem colisão) e usa InstancedMesh (1 desenho por tipo de peça).
// A grama é baixa e de cor parecida com o chão para não atrapalhar a leitura dos monstros e magias.
import * as THREE from "three";
import { getAsset } from "../render/assets";
import { WORLD } from "../../../shared/src/protocol";
import { aoMudarQualidade, porQualidade, QUALIDADE } from "./qualidade";
import { terrainHeight } from "./terreno";
import { comVento, tempoVento, ventoLigado } from "./vento";

const MODELOS = "/models/scenery/";
const glb = (n: string) => MODELOS + n + ".glb";

// modelos .glb extras usados só aqui (os outros já estão em SCENERY_FILES)
export const VEGETACAO_FILES = [
  "tree_3", "tree_4", "pine", "pine_4", "pine_5",
  "twisted_tree_2", "twisted_tree_3", "dead_tree_2", "dead_tree_3", "dead_tree_4",
  "tall_grass", "grass",
].map(glb);

// fração da grama/flores desenhada em cada qualidade (tudo é criado na "alta" e muda na hora com F8)
const fracaoGrama = () => porQualidade(0.3, 0.6, 1);

// ---------- locais registrados pelo cenário (ruínas, lagos, fogueiras) ----------

type TipoLocal = "ruina" | "lago" | "fogueira";
const locais: { tipo: TipoLocal; x: number; z: number; r: number }[] = [];

// stage.ts chama isto ao criar cada ruína/lago/fogueira, para a grama desviar e os detalhes aparecerem em volta
export function registrarLocal(tipo: TipoLocal, x: number, z: number, r: number) {
  locais.push({ tipo, x, z, r });
}

// ---------- utilidades ----------

// mesmo gerador com semente do stage.ts: todo mundo vê o mesmo cenário
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ruído suave (value noise) para a grama crescer em manchas, não espalhada por igual
function criarRuido(seed: number) {
  const r = rng(seed);
  const N = 64;
  const grade = Array.from({ length: N * N }, () => r());
  const v = (i: number, j: number) => grade[((j & (N - 1)) * N + (i & (N - 1))) | 0];
  const suave = (t: number) => t * t * (3 - 2 * t);
  return (x: number, z: number) => {
    const i = Math.floor(x);
    const j = Math.floor(z);
    const fx = suave(x - i);
    const fz = suave(z - j);
    const a = v(i, j) + (v(i + 1, j) - v(i, j)) * fx;
    const b = v(i, j + 1) + (v(i + 1, j + 1) - v(i, j + 1)) * fx;
    return a + (b - a) * fz;
  };
}

export type ItemVariado = {
  x: number;
  z: number;
  rot: number;
  scale: number;
  tint?: THREE.Color; // multiplica a cor do modelo
  tilt?: number; // inclinação em radianos (árvore torta)
};

// Igual ao addInstanced de assets.ts, mas com cor por cópia, inclinação e vento.
// `vento` = quanto o topo balança (0 = parado).
export function addInstancedVariado(
  scene: THREE.Scene,
  path: string,
  items: ItemVariado[],
  height: number,
  opts: { sombra?: boolean; vento?: number } = {},
) {
  const asset = getAsset(path);
  if (!asset || items.length === 0) return false;
  asset.scene.updateMatrixWorld(true);
  const k = height / asset.height;
  const normalize = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(0, -asset.minY, 0));
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const place = items.map(({ x, z, rot, scale, tilt = 0 }) => {
    e.set(tilt * Math.cos(rot * 3.1), rot, tilt * Math.sin(rot * 3.1), "YXZ");
    // apoia no chão (fora da arena há morros: client/src/mapa/terreno.ts); afunda um tiquinho para não flutuar na encosta
    const y = terrainHeight(x, z) - 0.05 * scale;
    return new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q.setFromEuler(e), new THREE.Vector3(scale, scale, scale));
  });
  const temCor = items.some((i) => i.tint);
  const branco = new THREE.Color(1, 1, 1);
  const m = new THREE.Matrix4();
  const vento = opts.vento ?? 0;
  asset.scene.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = Array.isArray(mesh.material)
      ? mesh.material.map((mm) => comVento(mm, vento, height))
      : comVento(mesh.material, vento, height);
    const inst = new THREE.InstancedMesh(mesh.geometry, mat, items.length);
    place.forEach((p, i) => inst.setMatrixAt(i, m.copy(p).multiply(normalize).multiply(mesh.matrixWorld)));
    if (temCor) items.forEach((it, i) => inst.setColorAt(i, it.tint ?? branco));
    inst.castShadow = opts.sombra ?? true;
    inst.receiveShadow = true;
    inst.computeBoundingSphere();
    scene.add(inst);
  });
  return true;
}

// cor levemente diferente para cada cópia (mais seca/escura conforme `seco` vai de 0 a 1)
function tom(rand: () => number, seco = 0, forca = 1) {
  const c = new THREE.Color();
  const l = 0.88 + (rand() - 0.5) * 0.22 * forca - seco * 0.12;
  c.setRGB(l + seco * 0.06 + (rand() - 0.5) * 0.08 * forca, l + (rand() - 0.5) * 0.06 * forca, l - seco * 0.15 - rand() * 0.06 * forca);
  return c;
}

// ---------- árvores da arena (chamada por scenery.ts) ----------

const TIPOS_ARVORE: [string, number, number][] = [
  // [modelo, peso, altura]
  ["tree", 3, 6],
  ["tree_2", 3, 6.5],
  ["tree_3", 2, 6.2],
  ["tree_4", 2, 5.8],
  ["tree_5", 2, 5.5],
  ["pine", 2, 7.2],
  ["pine_2", 3, 7],
  ["pine_3", 2, 7.5],
  ["pine_4", 2, 6.8],
  ["pine_5", 1, 8],
  ["twisted_tree", 1, 6],
  ["twisted_tree_2", 1, 6.3],
  ["dead_tree", 1, 5],
  ["dead_tree_2", 1, 4.6],
];

export function addArvoresVariadas(scene: THREE.Scene, rand: () => number, positions: [number, number, number][]) {
  const W = WORLD.width / 20;
  const H = WORLD.height / 20;
  const tipos = TIPOS_ARVORE.filter(([n]) => getAsset(glb(n)));
  const total = tipos.reduce((s, k) => s + k[1], 0);
  const grupos = new Map<string, ItemVariado[]>();
  for (const [x, z, s] of positions) {
    let roll = rand() * total;
    const tipo = tipos.find((k) => (roll -= k[1]) <= 0) ?? tipos[0];
    const lista = grupos.get(tipo[0]) ?? [];
    // mais longe do centro = folhagem mais seca/escura (zonas perigosas)
    const seco = THREE.MathUtils.smoothstep(Math.hypot(x - W / 2, z - H / 2), 30, 75);
    lista.push({ x, z, rot: rand() * Math.PI * 2, scale: s * (0.85 + rand() * 0.35), tint: tom(rand, seco * 0.7), tilt: (rand() - 0.5) * 0.12 });
    grupos.set(tipo[0], lista);
  }
  for (const [nome, lista] of grupos) {
    const h = tipos.find((k) => k[0] === nome)![2];
    addInstancedVariado(scene, glb(nome), lista, h, { vento: nome.startsWith("dead") ? 0.05 : 0.14 });
  }
}

// arbustos espalhados com cor/tamanho variados e balançando um pouco (chamada por scenery.ts)
export function addArbustosVariados(scene: THREE.Scene, rand: () => number, positions: [number, number, number][]) {
  const tipos: [string, number, number][] = [
    // [modelo, peso, altura]
    ["bush", 3, 1.3],
    ["bush_with_flowers", 2, 1.3],
    ["fern", 3, 0.9],
    ["tall_grass", 2, 0.9],
  ].filter(([n]) => getAsset(glb(n as string))) as [string, number, number][];
  const total = tipos.reduce((s, k) => s + k[1], 0);
  const grupos: ItemVariado[][] = tipos.map(() => []);
  for (const [x, z, s] of positions) {
    let roll = rand() * total;
    const i = Math.max(0, tipos.findIndex((k) => (roll -= k[1]) <= 0));
    grupos[i].push({ x, z, rot: rand() * Math.PI * 2, scale: s * (0.8 + rand() * 0.5), tint: tom(rand, 0, 1.4) });
  }
  tipos.forEach(([n, , h], i) => addInstancedVariado(scene, glb(n), grupos[i], h, { sombra: false, vento: 0.12 }));
}

// ---------- grama e flores feitas em código ----------

// um tufo = 5 folhinhas (triângulos) abertas em leque; base escura, ponta clara (cor por vértice)
function geometriaTufo() {
  const pos: number[] = [];
  const cor: number[] = [];
  const n = 5;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + i * 0.7;
    const abre = 0.12 + (i % 2) * 0.08;
    const h = 0.75 + ((i * 37) % 10) / 30;
    const w = 0.13;
    const cx = Math.cos(a);
    const sz = Math.sin(a);
    // base (2 vértices perpendiculares à direção) e ponta inclinada para fora
    // o triângulo vai 2 vezes (frente e verso) em vez de DoubleSide: assim o verso não fica escuro
    const base1 = [-sz * w, 0, cx * w];
    const base2 = [sz * w, 0, -cx * w];
    const ponta = [cx * abre, h, sz * abre];
    pos.push(...base1, ...base2, ...ponta, ...base2, ...base1, ...ponta);
    for (let k = 0; k < 2; k++) cor.push(0.55, 0.62, 0.5, 0.55, 0.62, 0.5, 0.95, 1.0, 0.85);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(cor, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(new Array(pos.length).fill(0), 3));
  // normais para cima: a grama fica iluminada por igual (sem lado preto)
  const nrm = g.getAttribute("normal") as THREE.BufferAttribute;
  for (let i = 0; i < nrm.count; i++) nrm.setXYZ(i, 0, 1, 0);
  return g;
}

// flor = cabinho + 5 pétalas num disco (2 malhas: cabo verde e cabeça colorida por cópia)
function geometriaFlor() {
  const caule = new THREE.BufferGeometry();
  caule.setAttribute("position", new THREE.Float32BufferAttribute([-0.015, 0, 0, 0.015, 0, 0, 0, 0.3, 0, 0, 0, -0.015, 0, 0, 0.015, 0, 0.3, 0], 3));
  caule.computeVertexNormals();
  const cabeca = new THREE.CircleGeometry(0.075, 5).rotateX(-Math.PI / 2 + 0.25).translate(0, 0.3, 0);
  const miolo = new THREE.CircleGeometry(0.03, 5).rotateX(-Math.PI / 2 + 0.25).translate(0, 0.305, 0.002);
  return { caule, cabeca, miolo };
}

export interface Vegetacao {
  update(t: number): void;
}

// Cria toda a vegetação do chão. Chame DEPOIS do resto do cenário (para os locais já estarem registrados).
export function addVegetacao(scene: THREE.Scene, W: number, H: number): Vegetacao {
  const cx = W / 2;
  const cz = H / 2;
  const ruido = criarRuido(91);
  const ruidoFlor = criarRuido(313);
  const covis: [number, number][] = [
    [19, 19],
    [W - 19, 19],
    [19, H - 19],
    [W - 19, H - 19],
  ];

  // 0 = sem grama, 1 = grama cheia
  const densidade = (x: number, z: number) => {
    let d = 0.25 + ruido(x * 0.09, z * 0.09) * 0.95;
    const dc = Math.hypot(x - cx, z - cz);
    if (dc < 12) d *= 0.35; // miolo do acampamento: chão mais limpo (todo mundo nasce aqui)
    for (const l of locais) {
      const dl = Math.hypot(x - l.x, z - l.z);
      if (l.tipo === "lago" && dl < l.r) return 0;
      if (l.tipo === "fogueira" && dl < l.r) return 0;
      if (l.tipo === "ruina") {
        if (dl < 4.5) d *= 0.25; // piso de pedra
        else if (dl < l.r + 1.5) d *= 1.5; // mato crescendo em volta das ruínas
      }
    }
    for (const [lx, lz] of covis) if (Math.hypot(x - lx, z - lz) < 9) d *= 0.3; // arena do chefe: terra batida
    return d;
  };

  // --- tufos de grama ---
  const rand = rng(2024);
  const qtdGrama = 16000;
  const grama = new THREE.InstancedMesh(
    geometriaTufo(),
    comVento(new THREE.MeshLambertMaterial({ vertexColors: true }), 0.09, 0.45),
    qtdGrama,
  );
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const v = new THREE.Vector3();
  const sc = new THREE.Vector3();
  const cor = new THREE.Color();
  let n = 0;
  for (let tent = 0; n < qtdGrama && tent < qtdGrama * 6; tent++) {
    const x = 1 + rand() * (W - 2);
    const z = 1 + rand() * (H - 2);
    if (rand() > densidade(x, z)) continue;
    const s = 0.34 + rand() * 0.24;
    m.compose(v.set(x, terrainHeight(x, z), z), q.setFromAxisAngle(up, rand() * Math.PI * 2), sc.set(s * (0.9 + rand() * 0.4), s, s * (0.9 + rand() * 0.4)));
    grama.setMatrixAt(n, m);
    // verde vivo no centro, mais seco/oliva nas zonas de fora (mesmas distâncias das zonas do servidor)
    const seco = THREE.MathUtils.smoothstep(Math.hypot(x - cx, z - cz), 26, 70);
    cor.setHSL(0.27 - seco * 0.07 + (rand() - 0.5) * 0.04, 0.58 - seco * 0.12, 0.4 + rand() * 0.08 - seco * 0.05);
    grama.setColorAt(n, cor);
    n++;
  }
  const totalGrama = n;
  grama.count = n;
  grama.receiveShadow = true;
  grama.computeBoundingSphere();
  scene.add(grama);

  // --- flores em manchinhas ---
  const { caule, cabeca, miolo } = geometriaFlor();
  const qtdFlor = 2600;
  const matCaule = comVento(new THREE.MeshLambertMaterial({ color: 0x5f9a3c, side: THREE.DoubleSide }), 0.06, 0.3);
  const matCabeca = comVento(new THREE.MeshLambertMaterial({ side: THREE.DoubleSide }), 0.06, 0.3);
  const matMiolo = comVento(new THREE.MeshLambertMaterial({ color: 0xffd54f }), 0.06, 0.3);
  const caules = new THREE.InstancedMesh(caule, matCaule, qtdFlor);
  const cabecas = new THREE.InstancedMesh(cabeca, matCabeca, qtdFlor);
  const miolos = new THREE.InstancedMesh(miolo, matMiolo, qtdFlor);
  const coresFlor = [0xff8fb1, 0xffe066, 0xffffff, 0xb39ddb, 0x81d4fa, 0xff8a65];
  const rf = rng(77);
  n = 0;
  for (let tent = 0; n < qtdFlor && tent < qtdFlor * 12; tent++) {
    const x = 1 + rf() * (W - 2);
    const z = 1 + rf() * (H - 2);
    const mancha = ruidoFlor(x * 0.14, z * 0.14);
    if (mancha < 0.6 || rf() > densidade(x, z)) continue;
    // cada mancha tem uma cor predominante
    const ci = rf() < 0.75 ? Math.floor(mancha * 97) % coresFlor.length : Math.floor(rf() * coresFlor.length);
    const s = 0.8 + rf() * 0.6;
    m.compose(v.set(x, terrainHeight(x, z), z), q.setFromAxisAngle(up, rf() * Math.PI * 2), sc.set(s, s, s));
    caules.setMatrixAt(n, m);
    cabecas.setMatrixAt(n, m);
    miolos.setMatrixAt(n, m);
    cabecas.setColorAt(n, cor.setHex(coresFlor[ci]));
    n++;
  }
  const totalFlor = n;
  for (const f of [caules, cabecas, miolos]) {
    f.count = n;
    f.computeBoundingSphere();
    scene.add(f);
  }
  // as posições foram sorteadas em ordem aleatória: desenhar só as primeiras N continua espalhado por igual
  aoMudarQualidade(() => {
    const k = fracaoGrama();
    grama.count = Math.round(totalGrama * k);
    for (const f of [caules, cabecas, miolos]) f.count = Math.round(totalFlor * k);
  });

  // --- pedrinhas variadas (modelos de pedra em miniatura, com tons diferentes) ---
  const rp = rng(555);
  const pedras = ["rock_medium", "rock_medium_2", "rock_medium_3"];
  const pedrinhas: ItemVariado[][] = pedras.map(() => []);
  for (let i = 0; i < 150 * porQualidade(0.3, 0.6, 1, QUALIDADE); i++) {
    const x = 2 + rp() * (W - 4);
    const z = 2 + rp() * (H - 4);
    if (densidade(x, z) === 0 || Math.hypot(x - cx, z - cz) < 10) continue;
    const g = 0.25 + rp() * 0.25;
    pedrinhas[Math.floor(rp() * 3)].push({
      x,
      z,
      rot: rp() * 6.3,
      scale: 0.25 + rp() * 0.35,
      tint: new THREE.Color(0.9 + g, 0.9 + g, 0.86 + g),
      tilt: (rp() - 0.5) * 0.5,
    });
  }
  pedras.forEach((p, i) => addInstancedVariado(scene, glb(p), pedrinhas[i], 1.2, { sombra: false }));

  addDetalhes(scene, W, H, covis);

  return {
    update(t) {
      if (ventoLigado()) tempoVento.value = t; // na "baixa" o vento para
    },
  };
}

// ---------- detalhes perto de ruínas, acampamento e covis ----------

function addDetalhes(scene: THREE.Scene, W: number, H: number, covis: [number, number][]) {
  const r = rng(808);
  const lotes = new Map<string, ItemVariado[]>();
  const por = (nome: string, item: ItemVariado) => {
    const l = lotes.get(nome) ?? [];
    l.push(item);
    lotes.set(nome, l);
  };
  const emVolta = (x: number, z: number, r0: number, r1: number) => {
    const a = r() * Math.PI * 2;
    const d = r0 + r() * (r1 - r0);
    return { x: x + Math.cos(a) * d, z: z + Math.sin(a) * d, rot: r() * Math.PI * 2 };
  };

  // ruínas: mato, samambaias, flores e cogumelos crescendo entre os pilares
  for (const l of locais) {
    if (l.tipo !== "ruina") continue;
    for (let i = 0; i < 5; i++) por("tall_grass", { ...emVolta(l.x, l.z, 4.8, 7.5), scale: 0.8 + r() * 0.5, tint: tom(r) });
    for (let i = 0; i < 3; i++) por("fern", { ...emVolta(l.x, l.z, 5, 7.5), scale: 0.8 + r() * 0.5, tint: tom(r) });
    for (let i = 0; i < 2; i++) por("flower_group", { ...emVolta(l.x, l.z, 4.5, 7), scale: 0.8 + r() * 0.4 });
    for (let i = 0; i < 3; i++) por("pedra", { ...emVolta(l.x, l.z, 3, 7), scale: 0.3 + r() * 0.3, tint: new THREE.Color(0.8, 0.85, 0.75) });
    if (r() < 0.7) por("mushroom", { ...emVolta(l.x, l.z, 5, 7), scale: 0.7 + r() * 0.5 });
  }

  // fogueiras soltas: um pouco de lenha cortada e pedras por perto
  for (const l of locais) {
    if (l.tipo !== "fogueira") continue;
    if (r() < 0.6) por("crate", { ...emVolta(l.x, l.z, 2.6, 3.4), scale: 0.8 });
    for (let i = 0; i < 2; i++) por("tall_grass", { ...emVolta(l.x, l.z, 3, 4.5), scale: 0.8 + r() * 0.4, tint: tom(r) });
  }

  // acampamento do centro: canteiros de flores e mato na beirada (o miolo fica livre)
  const cx = W / 2;
  const cz = H / 2;
  for (let i = 0; i < 14; i++) por("bush_with_flowers", { ...emVolta(cx, cz, 16, 21), scale: 0.7 + r() * 0.4, tint: tom(r) });
  for (let i = 0; i < 10; i++) por("flower_group_2", { ...emVolta(cx, cz, 15, 22), scale: 0.8 + r() * 0.5 });
  for (let i = 0; i < 16; i++) por("tall_grass", { ...emVolta(cx, cz, 15, 23), scale: 0.8 + r() * 0.5, tint: tom(r) });
  for (let i = 0; i < 4; i++) por("hay", { ...emVolta(cx, cz, 14, 17), scale: 0.9 });

  // covis: cada chefe com seu clima (cogumelos / pedras / árvores queimadas / mato morto)
  covis.forEach(([lx, lz], k) => {
    for (let i = 0; i < 6; i++) {
      const p = emVolta(lx, lz, 16, 22);
      if (k === 0) por("mushroom", { ...p, scale: 1.4 + r() * 1.4, tint: tom(r, 0, 1.5) });
      else if (k === 1) por("pedra", { ...p, scale: 0.9 + r() * 0.9, tint: new THREE.Color(0.75, 0.75, 0.8) });
      else por(r() < 0.5 ? "dead_tree_3" : "dead_tree_4", { ...p, scale: 0.8 + r() * 0.4, tint: k === 3 ? new THREE.Color(0.75, 0.55, 0.5) : tom(r, 1), tilt: (r() - 0.5) * 0.25 });
    }
    for (let i = 0; i < 10; i++) {
      const p = emVolta(lx, lz, 10, 18);
      if (k === 0) por("mushroom", { ...p, scale: 0.6 + r() * 0.6, tint: tom(r, 0, 1.5) });
      else por("pedra", { ...p, scale: 0.3 + r() * 0.4, tint: k === 3 ? new THREE.Color(0.7, 0.55, 0.52) : new THREE.Color(0.8, 0.78, 0.74), tilt: (r() - 0.5) * 0.6 });
    }
    for (let i = 0; i < 6; i++) por("tall_grass", { ...emVolta(lx, lz, 15, 22), scale: 0.8 + r() * 0.5, tint: tom(r, 1) });
  });

  const alturas: Record<string, [number, number, boolean]> = {
    // [altura, vento, sombra]
    tall_grass: [0.9, 0.12, false],
    fern: [0.9, 0.1, false],
    flower_group: [0.6, 0.06, false],
    flower_group_2: [0.6, 0.06, false],
    bush_with_flowers: [1.3, 0.1, false],
    mushroom: [0.7, 0, true],
    crate: [0.9, 0, true],
    hay: [0.9, 0, true],
    dead_tree_3: [4.8, 0.05, true],
    dead_tree_4: [4.4, 0.05, true],
  };
  for (const [nome, itens] of lotes) {
    if (nome === "pedra") {
      ["rock_medium", "rock_medium_2", "rock_medium_3"].forEach((p, i) =>
        addInstancedVariado(scene, glb(p), itens.filter((_, j) => j % 3 === i), 1.3),
      );
      continue;
    }
    const [h, vento, sombra] = alturas[nome];
    addInstancedVariado(scene, glb(nome), itens, h, { vento, sombra });
  }
}
