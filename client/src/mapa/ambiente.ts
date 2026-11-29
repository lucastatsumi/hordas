// Dono: C — Fuzy (visual)
// Água e efeitos ambientais do mapa (só visual, nada de jogabilidade):
//  - lagos com a água estilizada de agua.ts (malhas marcadas com userData.agua)
//  - fogueiras com chama animada, brasas subindo, brilho no chão e luz que tremula (userData.fogueira)
//  - cristais com brilho pulsante + halo (userData.cristal e cristais nos covis dos chefes)
//  - partículas de ambiente em volta da câmera: vaga-lumes, poeira/pólen e folhas caindo
// Tudo em poucos draw calls (geometria instanciada / Points) e animado na GPU.
// Quantidade de partículas e detalhes dependem da qualidade (qualidade.ts) e mudam na hora com F8.
// Chamas, brasas e halos usam brilhoBloom (posProcesso.ts) para acender no bloom quando ele está ligado.
import * as THREE from "three";
import { criarAgua } from "./agua";
import { brilhoBloom, saidaLinear } from "./posProcesso";
import { aoMudarQualidade, porQualidade, QUALIDADE } from "./qualidade";

/** Marca de fogueira: altura da base da chama e escala (x/z vêm da posição do objeto marcado). */
export interface MarcaFogueira {
  y: number;
  s: number;
}

export interface Ambiente {
  follow(x: number, z: number): void;
  update(t: number): void;
}

// escala de tamanho de ponto (px por unidade a 1 de distância), atualizada a cada frame
const pointScale = { value: 600 };
const updatePointScale = () => {
  const dpr = Math.min(window.devicePixelRatio, 2);
  pointScale.value = (window.innerHeight * dpr * 0.5) / Math.tan((45 * Math.PI) / 360);
};

const NOISE = /* glsl */ `
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }
`;

// cor de saída dos shaders daqui: com o pós ligado a cor vai para linear (ver saidaLinear em posProcesso.ts)
function comSaida<M extends THREE.ShaderMaterial>(mat: M): M {
  mat.uniforms.uSaidaLinear = saidaLinear;
  mat.fragmentShader =
    "uniform float uSaidaLinear;\nvec3 saida(vec3 c) { return uSaidaLinear > 0.5 ? pow(max(c, 0.0), vec3(2.2)) : c; }\n" +
    mat.fragmentShader;
  return mat;
}

export function criarAmbiente(scene: THREE.Scene): Ambiente {
  updatePointScale();
  const time = { value: 0 };
  const center = { value: new THREE.Vector3() };
  const updaters: ((t: number) => void)[] = [];

  // procura as marcas deixadas pelo cenário (stage.ts / scenery.ts)
  const aguas: THREE.Mesh[] = [];
  const fogueiras: { obj: THREE.Object3D; marca: MarcaFogueira }[] = [];
  const cristais: { obj: THREE.Object3D; cor: number }[] = [];
  scene.updateMatrixWorld(true);
  scene.traverse((o) => {
    if (o.userData.agua && (o as THREE.Mesh).isMesh) aguas.push(o as THREE.Mesh);
    if (o.userData.fogueira) fogueiras.push({ obj: o, marca: o.userData.fogueira as MarcaFogueira });
    if (o.userData.cristal !== undefined) cristais.push({ obj: o, cor: o.userData.cristal as number });
  });

  // ---------- água ----------
  const agua = criarAgua(QUALIDADE);
  aoMudarQualidade((q) => agua.setQualidade(q));
  for (const m of aguas) {
    m.material = agua.material;
    m.receiveShadow = false;
    m.renderOrder = 1; // desenha depois das manchas de terra (também transparentes) no chão
  }
  updaters.push((t) => agua.update(t, scene.background instanceof THREE.Color ? scene.background : undefined));

  // ---------- fogueiras ----------
  const fires = fogueiras.map(({ obj, marca }) => {
    const p = obj.getWorldPosition(new THREE.Vector3());
    // esconde a chama antiga feita de cones (se houver)
    obj.traverse((c) => {
      const mesh = c as THREE.Mesh;
      if (mesh.isMesh && mesh.geometry instanceof THREE.ConeGeometry && mesh.material instanceof THREE.MeshBasicMaterial) mesh.visible = false;
    });
    let light: THREE.PointLight | undefined;
    obj.traverse((c) => {
      if (!light && (c as THREE.PointLight).isPointLight) light = c as THREE.PointLight;
    });
    return { pos: new THREE.Vector3(p.x, marca.y, p.z), s: marca.s, light, base: light?.intensity ?? 0, phase: Math.random() * 100 };
  });
  if (fires.length) {
    scene.add(makeFlames(fires, time));
    // brasas: criadas na quantidade da "alta"; as outras qualidades desenham só o começo da lista
    const EMBERS = 12;
    const embers = makeEmbers(fires, EMBERS, time);
    const glows = makeGlows(fires, time);
    scene.add(embers, glows);
    aoMudarQualidade((q) => {
      const n = porQualidade(0, 6, EMBERS, q);
      embers.geometry.setDrawRange(0, n * fires.length);
      embers.visible = n > 0;
      glows.visible = q !== "baixa";
    });
    updaters.push((t) => {
      for (const f of fires) {
        if (!f.light) continue;
        // tremida irregular: soma de senos com frequências "quebradas"
        const k = Math.sin(t * 11 + f.phase) * 0.5 + Math.sin(t * 17.3 + f.phase * 1.7) * 0.3 + Math.sin(t * 4.1 + f.phase * 0.3) * 0.2;
        f.light.intensity = f.base * (0.85 + k * 0.15);
      }
    });
  }

  // ---------- cristais ----------
  const crystalSpots = cristais.map(({ obj, cor }) => {
    const p = obj.getWorldPosition(new THREE.Vector3());
    // deixa o cristal pulsar mais forte (os materiais emissivos do grupo)
    obj.traverse((c) => {
      const mat = (c as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (mat && "emissiveIntensity" in mat) mat.toneMapped = false;
    });
    return { x: p.x, z: p.z, y: 1, cor, size: 3.2 };
  });
  crystalSpots.push(...addLairCrystals(scene, updaters, porQualidade(3, 4, 5)));
  if (crystalSpots.length) scene.add(makeHalos(crystalSpots, time));

  // ---------- partículas de ambiente ----------
  // criadas na quantidade da "alta"; cada qualidade desenha só uma parte (drawRange)
  const particulas: [THREE.Points, [number, number, number]][] = [
    [makeFireflies(60, time, center), [0, 30, 60]],
    [makeDust(150, time, center), [0, 70, 150]],
    [makeLeaves(40, time, center), [8, 20, 40]],
  ];
  for (const [p] of particulas) scene.add(p);
  aoMudarQualidade((q) => {
    for (const [p, [b, m, a]] of particulas) {
      const n = porQualidade(b, m, a, q);
      p.geometry.setDrawRange(0, n);
      p.visible = n > 0;
    }
  });

  window.addEventListener("resize", updatePointScale);

  return {
    follow(x, z) {
      center.value.set(x, 0, z);
    },
    update(t) {
      time.value = t;
      for (const fn of updaters) fn(t);
    },
  };
}

// ---------- billboard instanciado (quad sempre virado para a câmera) ----------

function billboardGeometry(n: number, w: number, h: number, bottom: boolean) {
  const base = new THREE.PlaneGeometry(w, h);
  if (bottom) base.translate(0, h / 2, 0);
  const g = new THREE.InstancedBufferGeometry();
  g.index = base.index;
  g.setAttribute("position", base.getAttribute("position"));
  g.setAttribute("uv", base.getAttribute("uv"));
  g.instanceCount = n;
  return g;
}

const BILLBOARD_VERTEX = /* glsl */ `
  #include <fog_pars_vertex>
  attribute vec3 aCenter;
  attribute float aScale;
  attribute float aPhase;
  attribute vec3 aColor;
  varying vec2 vUv;
  varying float vPhase;
  varying vec3 vColor;
  void main() {
    vUv = uv;
    vPhase = aPhase;
    vColor = aColor;
    vec4 mvPosition = viewMatrix * vec4(aCenter, 1.0);
    mvPosition.xy += position.xy * aScale;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

function instAttrs(g: THREE.InstancedBufferGeometry, items: { pos: THREE.Vector3; s: number; phase: number; color?: THREE.Color }[]) {
  const c = new Float32Array(items.length * 3);
  const s = new Float32Array(items.length);
  const ph = new Float32Array(items.length);
  const col = new Float32Array(items.length * 3);
  items.forEach((it, i) => {
    it.pos.toArray(c, i * 3);
    s[i] = it.s;
    ph[i] = it.phase;
    (it.color ?? new THREE.Color(1, 1, 1)).toArray(col, i * 3);
  });
  g.setAttribute("aCenter", new THREE.InstancedBufferAttribute(c, 3));
  g.setAttribute("aScale", new THREE.InstancedBufferAttribute(s, 1));
  g.setAttribute("aPhase", new THREE.InstancedBufferAttribute(ph, 1));
  g.setAttribute("aColor", new THREE.InstancedBufferAttribute(col, 3));
}

function noCull<T extends THREE.Object3D>(o: T): T {
  o.frustumCulled = false; // posições vêm do shader
  return o;
}

// chama estilizada em 3 camadas (vermelho, laranja, amarelo) com bordas duras, subindo e balançando
function makeFlames(fires: { pos: THREE.Vector3; s: number; phase: number }[], time: { value: number }) {
  const g = billboardGeometry(fires.length, 1.1, 1.7, true);
  instAttrs(g, fires);
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
    vertexShader: BILLBOARD_VERTEX,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform float uBrilho;
      varying vec2 vUv;
      varying float vPhase;
      ${NOISE}
      void main() {
        float t = uTime * 1.0 + vPhase;
        float y = vUv.y;
        // balanço lateral que cresce para cima
        float sway = (noise(vec2(y * 2.5 - t * 2.2, vPhase)) - 0.5) * 0.55 * y;
        float x = (vUv.x - 0.5) * 2.0 + sway;
        // gota: larga embaixo, ponta em cima
        float width = 0.82 * pow(max(1.0 - y, 0.0), 0.75) * smoothstep(-0.05, 0.22, y);
        float shape = 1.0 - abs(x) / max(width, 0.001);
        float erosion = noise(vec2(vUv.x * 5.0, y * 4.0 - t * 4.5)) * 0.55 * (0.25 + y);
        float f = shape - erosion;
        if (f < 0.04) discard;
        vec3 col = vec3(0.95, 0.25, 0.08);
        col = mix(col, vec3(1.0, 0.55, 0.1), step(0.28, f));
        col = mix(col, vec3(1.0, 0.92, 0.45), step(0.55, f));
        // só metade do reforço: mais que isso o ACES lava a chama para branco e some o vermelho/laranja
        gl_FragColor = vec4(col * 1.15 * mix(1.0, uBrilho, 0.5), 1.0);
        gl_FragColor.rgb = saida(gl_FragColor.rgb);
        #include <fog_fragment>
      }
    `,
    fog: true,
    toneMapped: false,
  });
  mat.uniforms.uTime = time;
  mat.uniforms.uBrilho = brilhoBloom;
  return noCull(new THREE.Mesh(g, comSaida(mat)));
}

// mancha de luz alaranjada no chão em volta da fogueira (aditiva, pulsando com a chama)
function makeGlows(fires: { pos: THREE.Vector3; s: number; phase: number }[], time: { value: number }) {
  const n = fires.length;
  const geo = new THREE.InstancedBufferGeometry();
  const base = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  geo.index = base.index;
  geo.setAttribute("position", base.getAttribute("position"));
  geo.setAttribute("uv", base.getAttribute("uv"));
  geo.instanceCount = n;
  instAttrs(
    geo,
    fires.map((f) => ({ pos: new THREE.Vector3(f.pos.x, 0.03, f.pos.z), s: 7 * f.s, phase: f.phase })),
  );
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: time },
    vertexShader: /* glsl */ `
      attribute vec3 aCenter;
      attribute float aScale;
      attribute float aPhase;
      varying vec2 vUv;
      varying float vPhase;
      void main() {
        vUv = uv;
        vPhase = aPhase;
        gl_Position = projectionMatrix * viewMatrix * vec4(aCenter + position * aScale, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      varying float vPhase;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float k = 0.85 + 0.15 * sin(uTime * 11.0 + vPhase) * sin(uTime * 4.1 + vPhase * 0.3);
        float a = pow(max(1.0 - d, 0.0), 2.2) * 0.35 * k;
        gl_FragColor = vec4(vec3(1.0, 0.55, 0.2) * a, 1.0);
        gl_FragColor.rgb = saida(gl_FragColor.rgb);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  return noCull(new THREE.Mesh(geo, comSaida(mat)));
}

// brasas subindo de cada fogueira (Points; ciclo de vida calculado no shader)
function makeEmbers(fires: { pos: THREE.Vector3; s: number }[], perFire: number, time: { value: number }) {
  const n = fires.length * perFire;
  const pos = new Float32Array(n * 3);
  const seed = new Float32Array(n);
  // intercaladas (fogueira 0, 1, 2..., de novo 0, 1, 2...): cortar o fim da lista tira brasas de todas por igual
  for (let j = 0; j < perFire; j++) {
    fires.forEach((f, i) => {
      const k = j * fires.length + i;
      f.pos.toArray(pos, k * 3);
      seed[k] = Math.random();
    });
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: time, uScale: pointScale, uBrilho: brilhoBloom },
    vertexShader: /* glsl */ `
      uniform float uTime;
      uniform float uScale;
      attribute float aSeed;
      varying float vLife;
      void main() {
        float life = fract(uTime * (0.35 + aSeed * 0.3) + aSeed * 7.0);
        vLife = life;
        float a = aSeed * 40.0;
        vec3 p = position;
        p.x += sin(a + uTime * 2.0) * 0.35 * life + cos(a) * 0.15;
        p.z += cos(a * 1.3 + uTime * 1.7) * 0.35 * life + sin(a) * 0.15;
        p.y += 0.3 + life * 3.2;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (0.13 + aSeed * 0.08) * (1.0 - life * 0.6) * uScale / -mv.z;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBrilho;
      varying float vLife;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        vec3 col = mix(vec3(1.0, 0.85, 0.35), vec3(1.0, 0.3, 0.05), vLife);
        gl_FragColor = vec4(col * (1.0 - d * 0.5) * uBrilho, 1.0 - smoothstep(0.6, 1.0, vLife));
        gl_FragColor.rgb = saida(gl_FragColor.rgb);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  });
  return noCull(new THREE.Points(g, comSaida(mat)));
}

// cristais roxos em volta dos covis dos chefes (mesmas posições do servidor: 380 px dos cantos)
function addLairCrystals(scene: THREE.Scene, updaters: ((t: number) => void)[], perCluster: number) {
  const W = 3000 / 20;
  const m = 380 / 20;
  const lairs: [number, number][] = [
    [m, m],
    [W - m, m],
    [m, W - m],
    [W - m, W - m],
  ];
  const clustersPerLair = 3;
  const total = lairs.length * clustersPerLair * perCluster;
  const color = 0xb388ff;
  const mat = new THREE.MeshStandardMaterial({
    color,
    emissive: color,
    emissiveIntensity: 0.8,
    roughness: 0.2,
    flatShading: true,
    toneMapped: false,
  });
  const mesh = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), mat, total);
  const spots: { x: number; z: number; y: number; cor: number; size: number }[] = [];
  const mtx = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  let k = 0;
  // posições fixas (mesmas para todos os jogadores)
  let seed = 9001;
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (const [cx, cz] of lairs) {
    for (let c = 0; c < clustersPerLair; c++) {
      const a = (c / clustersPerLair) * Math.PI * 2 + 0.5 + rand() * 0.4;
      const px = cx + Math.cos(a) * 9.5;
      const pz = cz + Math.sin(a) * 9.5;
      for (let i = 0; i < perCluster; i++) {
        const h = 0.6 + rand() * (i === 0 ? 1.4 : 0.8);
        e.set((rand() - 0.5) * 0.7, rand() * 3, (rand() - 0.5) * 0.7);
        mtx.compose(
          new THREE.Vector3(px + (rand() - 0.5) * 1.3, h * 0.6, pz + (rand() - 0.5) * 1.3),
          q.setFromEuler(e),
          new THREE.Vector3(0.22 + rand() * 0.15, h, 0.22 + rand() * 0.15),
        );
        mesh.setMatrixAt(k++, mtx);
      }
      spots.push({ x: px, z: pz, y: 0.9, cor: color, size: 3.4 });
    }
  }
  mesh.castShadow = true;
  scene.add(mesh);
  updaters.push((t) => (mat.emissiveIntensity = (0.7 + Math.sin(t * 2.2) * 0.3) * brilhoBloom.value));
  return spots;
}

// halo brilhante (aditivo) em cima de cada grupo de cristais, pulsando devagar
function makeHalos(spots: { x: number; z: number; y: number; cor: number; size: number }[], time: { value: number }) {
  const g = billboardGeometry(spots.length, 1, 1, false);
  instAttrs(
    g,
    spots.map((s, i) => ({ pos: new THREE.Vector3(s.x, s.y, s.z), s: s.size, phase: i * 1.7, color: new THREE.Color(s.cor) })),
  );
  const mat = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
    vertexShader: BILLBOARD_VERTEX,
    fragmentShader: /* glsl */ `
      #include <fog_pars_fragment>
      uniform float uTime;
      uniform float uBrilho;
      varying vec2 vUv;
      varying float vPhase;
      varying vec3 vColor;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float pulse = 0.75 + 0.25 * sin(uTime * 2.2 + vPhase);
        float a = pow(max(1.0 - d, 0.0), 2.5) * 0.55 * pulse;
        gl_FragColor = vec4(vColor * a * mix(1.0, uBrilho, 0.5), 1.0);
        gl_FragColor.rgb = saida(gl_FragColor.rgb);
        #include <fog_fragment>
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true,
    toneMapped: false,
  });
  mat.uniforms.uTime = time;
  mat.uniforms.uBrilho = brilhoBloom;
  return noCull(new THREE.Mesh(g, comSaida(mat)));
}

// ---------- partículas em volta da câmera ----------
// Cada partícula tem uma posição "semente" numa caixa de BOX x BOX; o shader dá a volta (mod) em torno do
// centro da câmera, então as partículas acompanham o jogador sem nunca serem recriadas.
const BOX = 48;
const WRAP = /* glsl */ `
  uniform vec3 uCenter;
  vec3 wrapAround(vec3 p) {
    p.xz = uCenter.xz + mod(p.xz - uCenter.xz + ${(BOX / 2).toFixed(1)}, ${BOX.toFixed(1)}) - ${(BOX / 2).toFixed(1)};
    return p;
  }
`;

function seedPoints(n: number, yMin: number, yMax: number) {
  const pos = new Float32Array(n * 3);
  const seed = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    pos[i * 3] = Math.random() * BOX;
    pos[i * 3 + 1] = yMin + Math.random() * (yMax - yMin);
    pos[i * 3 + 2] = Math.random() * BOX;
    seed[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
  return g;
}

function particleMaterial(vertex: string, fragment: string, time: { value: number }, center: { value: THREE.Vector3 }, additive: boolean) {
  return comSaida(new THREE.ShaderMaterial({
    uniforms: { uTime: time, uCenter: center, uScale: pointScale },
    vertexShader: vertex,
    fragmentShader: fragment,
    transparent: true,
    depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
    toneMapped: false,
  }));
}

// vaga-lumes: pontinhos amarelo-esverdeados que vagam e piscam
function makeFireflies(n: number, time: { value: number }, center: { value: THREE.Vector3 }) {
  const mat = particleMaterial(
    /* glsl */ `
      uniform float uTime;
      uniform float uScale;
      attribute float aSeed;
      varying float vBlink;
      ${WRAP}
      void main() {
        float a = aSeed * 60.0;
        vec3 p = position;
        p.x += sin(uTime * 0.45 + a) * 1.8 + sin(uTime * 1.3 + a * 2.0) * 0.3;
        p.z += cos(uTime * 0.38 + a * 1.4) * 1.8;
        p.y += sin(uTime * 0.8 + a) * 0.4;
        p = wrapAround(p);
        vBlink = smoothstep(0.2, 1.0, sin(uTime * (1.2 + aSeed) + a) * 0.5 + 0.5);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = 0.32 * uScale / -mv.z;
      }
    `,
    /* glsl */ `
      varying float vBlink;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        float core = smoothstep(0.35, 0.0, d);
        float glow = pow(max(1.0 - d, 0.0), 2.0) * 0.6;
        gl_FragColor = vec4(vec3(0.85, 1.0, 0.35) * (core + glow) * vBlink, 1.0);
        gl_FragColor.rgb = saida(gl_FragColor.rgb);
      }
    `,
    time,
    center,
    true,
  );
  return noCull(new THREE.Points(seedPoints(n, 0.4, 2.2), mat));
}

// poeira/pólen: grãozinhos claros flutuando com o vento
function makeDust(n: number, time: { value: number }, center: { value: THREE.Vector3 }) {
  const mat = particleMaterial(
    /* glsl */ `
      uniform float uTime;
      uniform float uScale;
      attribute float aSeed;
      varying float vAlpha;
      ${WRAP}
      void main() {
        float a = aSeed * 50.0;
        vec3 p = position;
        p.x += uTime * (0.25 + aSeed * 0.2) + sin(uTime * 0.7 + a) * 0.5;
        p.z += uTime * 0.12 + cos(uTime * 0.6 + a) * 0.5;
        p.y += sin(uTime * 0.5 + a) * 0.3;
        p = wrapAround(p);
        vAlpha = 0.35 + 0.35 * sin(uTime * 0.9 + a);
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (0.07 + aSeed * 0.06) * uScale / -mv.z;
      }
    `,
    /* glsl */ `
      varying float vAlpha;
      void main() {
        float d = length(gl_PointCoord - 0.5) * 2.0;
        if (d > 1.0) discard;
        gl_FragColor = vec4(vec3(1.0, 0.97, 0.85), vAlpha * (1.0 - d));
        gl_FragColor.rgb = saida(gl_FragColor.rgb);
      }
    `,
    time,
    center,
    false,
  );
  return noCull(new THREE.Points(seedPoints(n, 0.3, 4.5), mat));
}

// folhas caindo: cada uma desce girando e balançando, e volta lá para cima quando chega no chão
function makeLeaves(n: number, time: { value: number }, center: { value: THREE.Vector3 }) {
  const mat = particleMaterial(
    /* glsl */ `
      uniform float uTime;
      uniform float uScale;
      attribute float aSeed;
      varying float vAngle;
      varying vec3 vColor;
      varying float vAlpha;
      ${WRAP}
      void main() {
        float a = aSeed * 80.0;
        float fall = fract(uTime * (0.06 + aSeed * 0.04) + aSeed * 13.0); // 0 = topo, 1 = chão
        vec3 p = position;
        p.y = 9.0 * (1.0 - fall);
        p.x += sin(uTime * 1.4 + a) * 0.8 + uTime * 0.3;
        p.z += cos(uTime * 1.1 + a) * 0.5;
        p = wrapAround(p);
        vAngle = uTime * (1.5 + aSeed * 2.0) + a;
        vAlpha = smoothstep(0.0, 0.08, fall) * (1.0 - smoothstep(0.92, 1.0, fall));
        float c = fract(aSeed * 7.31);
        vColor = c < 0.5 ? vec3(0.42, 0.68, 0.22) : (c < 0.8 ? vec3(0.85, 0.7, 0.2) : vec3(0.85, 0.4, 0.15));
        vec4 mv = viewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (0.35 + aSeed * 0.15) * uScale / -mv.z;
      }
    `,
    /* glsl */ `
      varying float vAngle;
      varying vec3 vColor;
      varying float vAlpha;
      void main() {
        vec2 q = gl_PointCoord - 0.5;
        float c = cos(vAngle), s = sin(vAngle);
        q = vec2(c * q.x - s * q.y, s * q.x + c * q.y);
        // folha: elipse pontuda, "achatada" pelo giro para parecer que vira no ar
        q.x /= 0.35 + 0.65 * abs(sin(vAngle * 0.7));
        float leaf = length(vec2(q.x * 2.3, q.y)) + abs(q.y) * 0.4;
        if (leaf > 0.48) discard;
        float vein = smoothstep(0.03, 0.0, abs(q.x)) * 0.25;
        gl_FragColor = vec4(vColor * (1.0 - vein), vAlpha);
        gl_FragColor.rgb = saida(gl_FragColor.rgb);
      }
    `,
    time,
    center,
    false,
  );
  return noCull(new THREE.Points(seedPoints(n, 0, 1), mat));
}
