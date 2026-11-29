// Dono: C — Fuzy (visual)
// Pós-processamento leve: bloom suave (magias, gemas, fogo, sol) + vinheta discreta + ACES.
// Qualidade "alta" e "media" usam o pós (a "media" sem retina); "baixa" desenha direto na tela, sem nada disso.
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { aoMudarQualidade, QUALIDADE, type Qualidade } from "./qualidade";

const BLOOM = { forca: 0.36, raio: 0.45, limiar: 0.95 };

// vinheta: escurece um pouco as bordas (em espaço linear, antes do tone mapping)
const VinhetaShader = {
  uniforms: { tDiffuse: { value: null }, forca: { value: 0.28 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float forca;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 d = vUv - 0.5;
      float v = 1.0 - forca * smoothstep(0.25, 0.85, dot(d, d) * 2.2);
      gl_FragColor = vec4(c.rgb * v, c.a);
    }`,
};

/** Bloom ligado nesta qualidade? */
export const temBloom = (q: Qualidade) => q !== "baixa";

/**
 * Multiplicador de brilho para shaders próprios (chamas, brasas, halos de ambiente.ts):
 * 1 sem bloom; > 1 com bloom, para passarem do limiar e "acenderem". Use direto como uniform.
 */
export const brilhoBloom = { value: 1 };

/**
 * 1 quando a cena vai pelo pós (alta/media): aí a tela é desenhada num alvo linear e o OutputPass converte para sRGB.
 * Shaders próprios que escrevem cor "pronta" (sem #include <colorspace_fragment>) precisam passar a cor para linear,
 * senão ela é convertida duas vezes e fica lavada (a chama da fogueira ficava quase branca).
 */
export const saidaLinear = { value: 0 };
const BRILHO_SHADER = 1.3;

// materiais que devem brilhar (o bloom só pega o que passa de ~1.0 de luz)
const brilhantes: { mat: THREE.Material; cor?: THREE.Color; emissivo?: number; k: number }[] = [];

function aplicarBrilho(ligado: boolean) {
  for (const b of brilhantes) {
    const k = ligado ? b.k : 1;
    if (b.cor && "color" in b.mat) (b.mat.color as THREE.Color).copy(b.cor).multiplyScalar(k);
    if (b.emissivo !== undefined && b.mat instanceof THREE.MeshStandardMaterial) b.mat.emissiveIntensity = b.emissivo * k;
  }
}

/**
 * Marca materiais que devem brilhar com o bloom (magias, gemas, fogo...).
 * Com bloom ligado a cor (ou o emissivo) é multiplicada por `k`; desligado, volta ao original.
 */
export function marcarBrilho(mats: THREE.Material[], k = 2.5) {
  for (const mat of mats) {
    if (mat instanceof THREE.MeshStandardMaterial) brilhantes.push({ mat, emissivo: mat.emissiveIntensity, k });
    else if ("color" in mat && mat.color instanceof THREE.Color) brilhantes.push({ mat, cor: mat.color.clone(), k });
  }
  aplicarBrilho(temBloom(QUALIDADE));
}

export interface PosProcesso {
  render(): void;
  setSize(w: number, h: number): void;
}

export function criarPosProcesso(renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.Camera): PosProcesso {
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  // alvo em HDR (meia precisão) com MSAA: o antisserrilhado do canvas não vale dentro do pós
  const alvo = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, alvo);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), BLOOM.forca, BLOOM.raio, BLOOM.limiar);
  composer.addPass(bloom);
  composer.addPass(new ShaderPass(VinhetaShader));
  composer.addPass(new OutputPass()); // ACES + sRGB

  let qual: Qualidade = QUALIDADE;
  const ajustar = () => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    renderer.setPixelRatio(qual === "alta" ? Math.min(window.devicePixelRatio, 2) : Math.min(window.devicePixelRatio, 1));
    renderer.setSize(w, h);
    // "media": o pós roda em 75% da resolução e sem MSAA (em placa integrada é o que mais pesa); "alta": cheio e MSAA 4x
    const media = qual === "media";
    const amostras = media ? 0 : 4;
    for (const rt of [composer.renderTarget1, composer.renderTarget2]) {
      if (rt.samples !== amostras) {
        rt.samples = amostras;
        rt.dispose(); // o three recria com o novo número de amostras
      }
    }
    composer.setPixelRatio(renderer.getPixelRatio() * (media ? 0.75 : 1));
    composer.setSize(w, h); // o bloom já trabalha em meia resolução
  };
  aoMudarQualidade((q) => {
    qual = q;
    aplicarBrilho(temBloom(q));
    brilhoBloom.value = temBloom(q) ? BRILHO_SHADER : 1;
    saidaLinear.value = temBloom(q) ? 1 : 0;
    ajustar();
  });

  return {
    render() {
      if (temBloom(qual)) composer.render();
      else renderer.render(scene, camera);
    },
    setSize() {
      ajustar();
    },
  };
}
