// Dono: C — Fuzy (cliente / visual)
// Terreno do mapa: chão de grama estilizada com manchas, trilhas de terra, pedra e morros fora da arena.
// Só visual: o servidor continua achando o chão plano. Dentro da arena a altura varia no máximo uns 5 cm
// (invisível com a grama por cima); os morros de verdade ficam do lado de fora das pedras da borda.
//
// Como funciona:
//  - um mapa de cor (canvas) é "pintado" uma vez para o terreno inteiro, com ruído (manchas de grama),
//    trilhas, praça de terra no acampamento, covis dos chefes e a faixa de cascalho da borda;
//  - por cima, no shader, uma textura de detalhe pequena repetida dá o granulado da grama de perto;
//  - a malha tem altura (terrainHeight) para os morros em volta. Quem coloca coisa fora da arena
//    (árvores da floresta etc.) pode usar terrainHeight(x, z) para não enterrar nada.
import * as THREE from "three";
import { WORLD } from "../../../shared/src/protocol";
import { QUALIDADE } from "./qualidade";

const S = 1 / 20; // igual a render/stage.ts (px -> unidades 3D)
const W = WORLD.width * S;
const H = WORLD.height * S;
const CX = W / 2;
const CZ = H / 2;

// zonas do servidor (enemies.ts), em unidades: acampamento seguro < 26, zona 1 < 45, zona 2 < 65, zona 3 depois
const SAFE_R = 520 * S;
const ZONE2_R = 900 * S;
const ZONE3_R = 1300 * S;
// covis dos chefes: 380 px dos cantos (mesmo que render/scenery.ts)
const LAIR = 380 * S;
const LAIRS: [number, number][] = [
  [LAIR, LAIR],
  [W - LAIR, LAIR],
  [LAIR, H - LAIR],
  [W - LAIR, H - LAIR],
];
// vila fora do mapa, ao norte (render/scenery.ts VILLAGE): chão plano lá para as casas não afundarem
const VILLAGE = { x0: CX - 36, x1: CX + 36, z0: -32, z1: -2 };

// ---------- ruído (determinístico: todo mundo vê o mesmo chão) ----------

// tabela de valores aleatórios 256x256 (consultar a tabela é bem mais rápido que calcular um hash por ponto)
const LATTICE = (() => {
  const t = new Float32Array(256 * 256);
  let h = 12345;
  for (let i = 0; i < t.length; i++) {
    h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x9e3779b9;
    h = Math.imul(h ^ (h >>> 13), 3266489917);
    t[i] = ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  return t;
})();
const hash = (ix: number, iz: number, seed: number) => LATTICE[(((iz + seed * 57) & 255) << 8) | ((ix + seed * 31) & 255)];

function noise(x: number, z: number, seed: number) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const ux = fx * fx * (3 - 2 * fx);
  const uz = fz * fz * (3 - 2 * fz);
  const a = hash(ix, iz, seed);
  const b = hash(ix + 1, iz, seed);
  const c = hash(ix, iz + 1, seed);
  const d = hash(ix + 1, iz + 1, seed);
  return a + (b - a) * ux + (c - a) * uz + (a - b - c + d) * ux * uz;
}

function fbm(x: number, z: number, seed: number, octaves = 3) {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  for (let o = 0; o < octaves; o++) {
    sum += noise(x, z, seed + o * 17) * amp;
    norm += amp;
    amp *= 0.5;
    x = x * 2.03 + 11.7;
    z = z * 2.03 - 5.3;
  }
  return sum / norm;
}

// Math.hypot é lento no V8; este loop roda milhões de vezes
const len2 = (a: number, b: number) => Math.sqrt(a * a + b * b);
const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};

// distância até a borda da arena (0 dentro)
function outside(x: number, z: number) {
  const dx = Math.max(-x, x - W, 0);
  const dz = Math.max(-z, z - H, 0);
  return len2(dx, dz);
}

// ---------- altura ----------

/** Altura visual do chão em (x, z) no espaço 3D. Dentro da arena é ~0 (o servidor considera plano). */
export function terrainHeight(x: number, z: number) {
  const out = outside(x, z);
  if (out <= 0) {
    // ondulação mínima dentro da arena: só "afundadinhos", e nada perto do acampamento nem da borda
    const fade = smooth(SAFE_R * 0.8, SAFE_R + 8, len2(x - CX, z - CZ)) * smooth(0, 6, Math.min(x, z, W - x, H - z));
    return Math.min(0.02, (fbm(x / 9, z / 9, 3, 2) - 0.55) * 0.18) * fade;
  }
  // morros fora da arena: começam depois das pedras da borda e crescem para longe (escondem o fim do mapa)
  let h = smooth(3, 20, out) * (0.5 + fbm(x / 16, z / 16, 5, 3) * 2.2) + smooth(28, 55, out) * fbm(x / 30, z / 30, 9, 2) * 5;
  // vila plana
  const vx = Math.max(VILLAGE.x0 - x, x - VILLAGE.x1, 0);
  const vz = Math.max(VILLAGE.z0 - z, z - VILLAGE.z1, 0);
  h *= smooth(0, 8, len2(vx, vz));
  return h;
}

// ---------- trilhas ----------

type Seg = { ax: number; az: number; bx: number; bz: number; w0: number; w1: number };

// trilhas saindo do acampamento: norte até o portão da vila, sul/leste/oeste até a floresta,
// e as diagonais até os covis dos chefes. Elas serpenteiam um pouco (ruído).
function makeTrails(): Seg[] {
  const segs: Seg[] = [];
  const targets: [number, number, number][] = [
    // [x, z, largura]
    [CX, -3, 2.1],
    [CX + 6, H + 4, 1.7],
    [W + 4, CZ - 5, 1.7],
    [-4, CZ + 7, 1.7],
    ...LAIRS.map(([x, z]): [number, number, number] => [x + Math.sign(CX - x) * 11, z + Math.sign(CZ - z) * 11, 1.5]),
  ];
  targets.forEach(([tx, tz, width], k) => {
    const n = 16;
    const len = len2(tx - CX, tz - CZ);
    const nx = -(tz - CZ) / len; // perpendicular
    const nz = (tx - CX) / len;
    let px = 0;
    let pz = 0;
    let pw = 0;
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const start = 7 / len; // sai da beira da praça
      const tt = start + (1 - start) * t;
      const wig = (fbm(k * 7.3, t * 3.1, 21, 2) - 0.5) * 14 * Math.sin(Math.PI * t);
      const x = CX + (tx - CX) * tt + nx * wig;
      const z = CZ + (tz - CZ) * tt + nz * wig;
      const w = width * (0.8 + fbm(k * 3.7, t * 5, 23, 2) * 0.5);
      if (i > 0) segs.push({ ax: px, az: pz, bx: x, bz: z, w0: pw, w1: w });
      px = x;
      pz = z;
      pw = w;
    }
  });
  return segs;
}

/**
 * Trilhas pintadas no chão, como linhas de pontos (unidades 3D; x -> x, z -> y do servidor ao dividir por S).
 * Uma lista por trilha (vila, sul, leste, oeste e os 4 covis). Serve para o minimapa desenhar as mesmas trilhas.
 */
export function terrainTrails(): { x: number; z: number }[][] {
  const segs = makeTrails();
  const porTrilha = 16; // makeTrails gera 16 segmentos por trilha
  const out: { x: number; z: number }[][] = [];
  for (let i = 0; i < segs.length; i += porTrilha) {
    const parte = segs.slice(i, i + porTrilha);
    out.push([{ x: parte[0].ax, z: parte[0].az }, ...parte.map((s) => ({ x: s.bx, z: s.bz }))]);
  }
  return out;
}

// ---------- pintura do mapa de cor ----------

type RGB = [number, number, number];
const hex = (h: number): RGB => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
// out = a + (b - a) * t (pode usar out === a)
function lerp(out: RGB, a: RGB, b: RGB, t: number) {
  out[0] = a[0] + (b[0] - a[0]) * t;
  out[1] = a[1] + (b[1] - a[1]) * t;
  out[2] = a[2] + (b[2] - a[2]) * t;
}

const C = {
  grass: hex(0x719b55),
  grassLight: hex(0xa3bd76),
  grassDark: hex(0x456b49),
  grassDry: hex(0xb0925c), // charneca dourada da zona 2
  grassDeep: hex(0x405b58), // bosque frio da zona 3
  forest: hex(0x30483d), // chão da floresta
  litter: hex(0x776044), // folhas secas
  dirt: hex(0xb18b60),
  dirtDark: hex(0x795a40),
  dirtWorn: hex(0xc6a16a),
  gravel: hex(0x918f84),
  stone: hex(0x9b9b8e),
  stoneDark: hex(0x5e6861),
  scorched: hex(0x4e4140),
};

function paintColorMap(size: number, pad: number) {
  const L = W + pad * 2;
  const k = L / size; // unidades por pixel
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!;
  const img = g.createImageData(size, size);
  const px = img.data;

  // trilhas: carimba a "força" da trilha só nos pixels perto de cada segmento (barato)
  const trail = new Float32Array(size * size);
  const trailShoulder = new Float32Array(size * size);
  for (const s of makeTrails()) {
    const wMax = Math.max(s.w0, s.w1) + 1.5;
    const i0 = Math.max(0, Math.floor((Math.min(s.ax, s.bx) - wMax + pad) / k));
    const i1 = Math.min(size - 1, Math.ceil((Math.max(s.ax, s.bx) + wMax + pad) / k));
    const j0 = Math.max(0, Math.floor((Math.min(s.az, s.bz) - wMax + pad) / k));
    const j1 = Math.min(size - 1, Math.ceil((Math.max(s.az, s.bz) + wMax + pad) / k));
    const dx = s.bx - s.ax;
    const dz = s.bz - s.az;
    const l2 = dx * dx + dz * dz || 1;
    for (let j = j0; j <= j1; j++) {
      const z = -pad + (j + 0.5) * k;
      for (let i = i0; i <= i1; i++) {
        const x = -pad + (i + 0.5) * k;
        const t = clamp01(((x - s.ax) * dx + (z - s.az) * dz) / l2);
        const d = len2(x - (s.ax + dx * t), z - (s.az + dz * t));
        const w = s.w0 + (s.w1 - s.w0) * t;
        const idx = j * size + i;
        const v = 1 - smooth(w * 0.45, w, d);
        if (v > trail[idx]) trail[idx] = v;
        const shoulder = smooth(w, w + 0.35, d) * (1 - smooth(w + 0.35, w + 1.45, d));
        if (shoulder > trailShoulder[idx]) trailShoulder[idx] = shoulder;
      }
    }
  }

  // cores em arrays reaproveitados (sem criar objeto por pixel: o loop roda ~1 milhão de vezes)
  const c: RGB = [0, 0, 0];
  const t1: RGB = [0, 0, 0];
  const t2: RGB = [0, 0, 0];
  for (let j = 0; j < size; j++) {
    const z = -pad + (j + 0.5) * k;
    for (let i = 0; i < size; i++) {
      const x = -pad + (i + 0.5) * k;
      const dc = len2(x - CX, z - CZ);
      const out = outside(x, z);

      // ruídos base
      const big = fbm(x / 22, z / 22, 1, 2); // manchas grandes
      const mid = fbm(x / 7, z / 7, 2, 2); // manchas médias
      const fine = noise(x / 1.6, z / 1.6, 4); // granulado
      const edgeN = (noise(x / 2.2, z / 2.2, 6) - 0.5) * 2; // deixa as bordas das transições irregulares

      // --- grama: base + manchas claras/escuras, mudando com a zona ---
      lerp(c, C.grass, C.grassLight, smooth(0.5, 0.78, big));
      lerp(c, c, C.grassDark, smooth(0.55, 0.8, mid) * 0.7);
      const zone2 = smooth(ZONE2_R - 18, ZONE2_R + 18, dc + edgeN * 7);
      const zone3 = smooth(ZONE3_R - 20, ZONE3_R + 22, dc + edgeN * 7);
      const heath = zone2 * (1 - zone3) * smooth(0.25, 0.7, big);
      lerp(c, c, C.grassDry, heath * 0.78);
      const deepWood = zone3 * (0.58 + (1 - smooth(0.38, 0.72, mid)) * 0.28);
      lerp(c, c, C.grassDeep, deepWood);
      // grama pisada (mais clara e amarelada) em volta das tendas do acampamento
      lerp(c, c, C.grassDry, (1 - smooth(10, 17, dc + edgeN * 2)) * 0.35);

      // --- pedra aflorando: nada no acampamento, mais comum longe do centro ---
      const far = smooth(SAFE_R, ZONE3_R + 10, dc);
      const rockMask = smooth(SAFE_R - 2, SAFE_R + 8, dc) * (out > 6 ? 0 : 1);
      if (rockMask > 0) {
        const r = fbm(x / 4.5, z / 4.5, 8, 2) + edgeN * 0.025;
        const rockAmt = smooth(0.74 - far * 0.08, 0.8 - far * 0.08, r) * rockMask;
        if (rockAmt > 0) {
          lerp(t1, C.stone, C.stoneDark, fine * 0.7);
          lerp(t2, C.gravel, t1, smooth(0.35, 0.9, rockAmt));
          lerp(c, c, t2, rockAmt * 0.85);
        }
      }

      // --- fora da arena: chão de floresta com folhas secas ---
      const forestT = smooth(1, 7, out + edgeN * 1.5);
      if (forestT > 0) {
        lerp(t1, C.forest, C.litter, smooth(0.5, 0.8, mid) * 0.7);
        lerp(c, c, t1, forestT * 0.9);
      }

      // --- faixa de cascalho sob as pedras da borda (some aos poucos para dentro e para fora) ---
      const toEdge = out > 0 ? out : Math.min(x, z, W - x, H - z);
      if (toEdge < 7) {
        const band = (1 - smooth(1.5, 4.5, toEdge + edgeN * 1.4 + (mid - 0.5) * 2)) * (out > 0 ? 1 - smooth(1, 5, out) : 1);
        lerp(t1, C.dirtDark, C.gravel, fine);
        lerp(c, c, t1, band * 0.75);
      }

      // --- covis dos chefes: chão queimado e pedra ---
      for (let q = 0; q < 4; q++) {
        const lx = LAIRS[q][0];
        const lz = LAIRS[q][1];
        const dl = len2(x - lx, z - lz) + edgeN * 1.8;
        if (dl < 18) {
          lerp(t1, C.dirtDark, C.gravel, fine);
          lerp(c, c, t1, 1 - smooth(12, 17, dl));
          lerp(t1, C.scorched, C.stoneDark, mid);
          lerp(c, c, t1, (1 - smooth(5, 11, dl)) * 0.85);
        }
      }

      // --- trilhas e praça de terra batida em volta da fogueira ---
      const dirt = Math.max(trail[j * size + i], 1 - smooth(4.5, 8, dc + edgeN * 1.4 + (mid - 0.5) * 2.5));
      const shoulder = trailShoulder[j * size + i];
      if (shoulder > 0.01) lerp(c, c, C.dirtDark, shoulder * 0.62);
      if (dirt > 0.01) {
        lerp(t1, C.dirt, C.dirtDark, smooth(0.4, 0.75, mid));
        lerp(t1, t1, C.dirtWorn, smooth(0.7, 1, dirt) * 0.5 * fine);
        // tufinhos de grama nas bordas da trilha
        const t = clamp01(dirt + (fine - 0.5) * 0.6 * (1 - dirt));
        lerp(c, c, t1, smooth(0.15, 0.6, t));
      }

      // granulado fino (variação por pixel, bem leve)
      const v = 0.95 + fine * 0.1;
      const p = (j * size + i) * 4;
      px[p] = Math.min(255, c[0] * v);
      px[p + 1] = Math.min(255, c[1] * v);
      px[p + 2] = Math.min(255, c[2] * v);
      px[p + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = QUALIDADE === "baixa" ? 2 : 8;
  return tex;
}

// textura de detalhe repetida (cinza, ~0.5 = neutro): folhinhas e pontinhos de grama vistos de perto
function makeDetailTexture() {
  const n = 128;
  const c = document.createElement("canvas");
  c.width = c.height = n;
  const g = c.getContext("2d")!;
  g.fillStyle = "rgb(128,128,128)";
  g.fillRect(0, 0, n, n);
  let seed = 99;
  const r = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) | 0;
    return (seed >>> 0) / 4294967296;
  };
  // folhinhas em "V" (traços curtos), claras e escuras; desenha com wrap para a textura emendar sem costura
  for (let i = 0; i < 520; i++) {
    const x = r() * n;
    const y = r() * n;
    const len = 2 + r() * 4;
    const a = -Math.PI / 2 + (r() - 0.5) * 1.1;
    const l = r() < 0.55 ? 150 + r() * 60 : 70 + r() * 40;
    g.strokeStyle = `rgba(${l},${l},${l},${0.35 + r() * 0.4})`;
    g.lineWidth = 0.8 + r() * 0.8;
    for (const ox of [-n, 0, n]) {
      for (const oy of [-n, 0, n]) {
        g.beginPath();
        g.moveTo(x + ox, y + oy);
        g.lineTo(x + ox + Math.cos(a) * len, y + oy + Math.sin(a) * len);
        g.stroke();
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = QUALIDADE === "baixa" ? 2 : 8;
  return t;
}

// ---------- malha ----------

/** Cria o chão do mapa (substitui o plano verde antigo). `pad` = quanto o chão passa da arena em cada lado. */
export function createTerrain(scene: THREE.Scene, pad = 60) {
  const L = W + pad * 2;
  const seg = QUALIDADE === "baixa" ? 110 : QUALIDADE === "media" ? 160 : 220;
  const geo = new THREE.PlaneGeometry(L, L, seg, seg).rotateX(-Math.PI / 2).translate(CX, 0, CZ);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) pos.setY(i, terrainHeight(pos.getX(i), pos.getZ(i)));
  geo.computeVertexNormals();

  const detail = makeDetailTexture();
  const mat = new THREE.MeshStandardMaterial({
    map: paintColorMap(QUALIDADE === "baixa" ? 512 : QUALIDADE === "media" ? 640 : 768, pad),
    roughness: 1,
  });
  // granulado de perto: multiplica a cor pela textura de detalhe em duas escalas (quebra a repetição)
  const reps = L / 3.2;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.detailMap = { value: detail };
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D detailMap;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        {
          vec2 duv = vMapUv * ${reps.toFixed(2)};
          float d1 = texture2D(detailMap, duv).r;
          float d2 = texture2D(detailMap, mat2(0.8, -0.6, 0.6, 0.8) * duv * 0.43 + 0.37).r;
          diffuseColor.rgb *= 0.72 + (d1 * 0.6 + d2 * 0.4) * 0.56;
        }`,
      );
  };

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;
  mesh.name = "terreno";
  scene.add(mesh);
  return mesh;
}
