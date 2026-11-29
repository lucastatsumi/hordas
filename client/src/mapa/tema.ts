// Dono: C — Fuzy (visual)
// Cenário de cada sala: muda as cores do chão, plantas, pedras e construções, mais céu, neblina e luz.
// O desenho do mapa (e a colisão) é o mesmo em todas; muda o visual. Mesma ordem de ROOMS (protocol.ts).
import * as THREE from "three";
import { CEU } from "./luz";

interface Tema {
  zenite: number;
  horizonte: number;
  sol: number;
  solForca: number;
  ceuLuz: number;
  chaoLuz: number;
  neblina: [perto: number, longe: number];
  // cor nova do cenário = base + tom * claridade da cor original; forca 0 = cores originais
  base: [number, number, number];
  tom: [number, number, number];
  forca: number;
}

const TEMAS: Tema[] = [
  // Floresta (o visual original)
  { zenite: 0x3d8ad6, horizonte: 0xcde7f0, sol: 0xffe9c7, solForca: 2.5, ceuLuz: 0xd8ecff, chaoLuz: 0x5e6e3c, neblina: [42, 105], base: [0, 0, 0], tom: [1, 1, 1], forca: 0 },
  // Deserto
  { zenite: 0x4f9bd9, horizonte: 0xf3d9a4, sol: 0xffd08a, solForca: 3, ceuLuz: 0xffedc9, chaoLuz: 0xa9793f, neblina: [38, 100], base: [0.12, 0.06, 0.01], tom: [1.9, 1.25, 0.55], forca: 0.85 },
  // Neve
  { zenite: 0x7fa6cf, horizonte: 0xe8f1f8, sol: 0xdfeaff, solForca: 1.8, ceuLuz: 0xd6e6fa, chaoLuz: 0x7d91ad, neblina: [36, 100], base: [0.17, 0.22, 0.31], tom: [1.25, 1.35, 1.5], forca: 0.85 },
  // Terras Sombrias
  { zenite: 0x140a24, horizonte: 0x5a2436, sol: 0xff8a5c, solForca: 2.6, ceuLuz: 0xc4aee8, chaoLuz: 0x5a3438, neblina: [34, 95], base: [0.018, 0.01, 0.035], tom: [0.85, 0.62, 0.95], forca: 0.85 },
];

/** Prepara o cenário já montado em `scene` (chame antes de entrar heróis e monstros) e devolve quem troca o tema. */
export function criarTemas(scene: THREE.Scene) {
  const uBase = { value: new THREE.Vector3() };
  const uTom = { value: new THREE.Vector3(1, 1, 1) };
  const uForca = { value: 0 };

  const materiais = new Set<THREE.Material>();
  let hemi: THREE.HemisphereLight | undefined;
  let sol: THREE.DirectionalLight | undefined;
  scene.traverse((o) => {
    if (o instanceof THREE.HemisphereLight) hemi = o;
    if (o instanceof THREE.DirectionalLight) sol = o;
    const m = (o as THREE.Mesh).material;
    if (!m) return;
    for (const mat of Array.isArray(m) ? m : [m]) if (!(mat instanceof THREE.ShaderMaterial)) materiais.add(mat);
  });

  // encaixa a troca de cor no shader de cada material, sem perder o que ele já fazia (vento, detalhe do chão)
  for (const mat of materiais) {
    const antes = mat.onBeforeCompile;
    const chave = mat.customProgramCacheKey();
    mat.onBeforeCompile = (shader, renderer) => {
      antes.call(mat, shader, renderer);
      shader.uniforms.uTemaBase = uBase;
      shader.uniforms.uTemaTom = uTom;
      shader.uniforms.uTemaForca = uForca;
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform vec3 uTemaBase;\nuniform vec3 uTemaTom;\nuniform float uTemaForca;")
        .replace(
          "#include <color_fragment>",
          `#include <color_fragment>
          {
            float claro = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
            diffuseColor.rgb = mix(diffuseColor.rgb, uTemaBase + uTemaTom * claro, uTemaForca);
          }`,
        );
    };
    mat.customProgramCacheKey = () => `${chave}|tema`;
    mat.needsUpdate = true;
  }

  return (indice: number) => {
    const t = TEMAS[indice] ?? TEMAS[0];
    uBase.value.set(...t.base);
    uTom.value.set(...t.tom);
    uForca.value = t.forca;
    CEU.zenite.setHex(t.zenite);
    CEU.horizonte.setHex(t.horizonte);
    CEU.baixo.setHex(t.horizonte);
    if (scene.background instanceof THREE.Color) scene.background.setHex(t.horizonte);
    if (scene.fog instanceof THREE.Fog) {
      scene.fog.color.setHex(t.horizonte);
      [scene.fog.near, scene.fog.far] = t.neblina;
    }
    hemi?.color.setHex(t.ceuLuz);
    hemi?.groundColor.setHex(t.chaoLuz);
    sol?.color.setHex(t.sol);
    if (sol) sol.intensity = t.solForca;
  };
}
