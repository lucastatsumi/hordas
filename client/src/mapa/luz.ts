// Dono: C — Fuzy (visual)
// Atmosfera do mapa: céu em gradiente (com brilho do sol), neblina da mesma cor do horizonte,
// luz hemisférica + sol com sombras estáveis (sem tremer quando a câmera anda).
import * as THREE from "three";
import { aoMudarQualidade } from "./qualidade";

// paleta do dia (estilizada, combina com os heróis KayKit)
export const CEU = {
  zenite: new THREE.Color(0x3d8ad6),
  horizonte: new THREE.Color(0xcde7f0),
  baixo: new THREE.Color(0xbfdbe0), // abaixo do horizonte (quase nunca aparece)
  sol: new THREE.Color(0xfff1d6),
};

// direção de onde vem o sol (mesma inclinação de antes: um pouco à direita e "para baixo" no mapa)
const SOL_DIR = new THREE.Vector3(22, 45, 18).normalize();
const SOL_DIST = 60;
const SOMBRA_META = 34; // metade do lado da área com sombra, em unidades 3D

export interface Atmosfera {
  /** centraliza céu, sol e sombras no ponto que a câmera olha */
  follow(x: number, z: number): void;
}

export function criarAtmosfera(scene: THREE.Scene): Atmosfera {
  scene.background = CEU.horizonte.clone();
  scene.fog = new THREE.Fog(CEU.horizonte.clone(), 42, 105);

  // céu: esfera grande com gradiente, desenhada atrás de tudo e sem neblina
  const ceu = new THREE.Mesh(
    new THREE.SphereGeometry(190, 32, 16),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        zenite: { value: CEU.zenite },
        horizonte: { value: CEU.horizonte },
        baixo: { value: CEU.baixo },
        corSol: { value: CEU.sol },
        dirSol: { value: SOL_DIR },
      },
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          gl_Position = p.xyww; // sempre no fundo
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 zenite, horizonte, baixo, corSol, dirSol;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float h = d.y;
          vec3 c = h > 0.0 ? mix(horizonte, zenite, pow(smoothstep(0.0, 0.6, h), 0.8)) : mix(horizonte, baixo, smoothstep(0.0, -0.2, h));
          float s = max(dot(d, dirSol), 0.0);
          c += corSol * (pow(s, 600.0) * 1.6 + pow(s, 12.0) * 0.18); // disco do sol + halo
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  );
  ceu.renderOrder = -1;
  ceu.frustumCulled = false;
  scene.add(ceu);

  // luz do céu (azulada) e do chão (verde) — dá volume sem deixar as sombras pretas
  const hemi = new THREE.HemisphereLight(0xd8ecff, 0x5e6e3c, 1.15);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xffe9c7, 2.5);
  sun.castShadow = true;
  const cam = sun.shadow.camera;
  cam.left = -SOMBRA_META;
  cam.right = SOMBRA_META;
  cam.top = SOMBRA_META;
  cam.bottom = -SOMBRA_META;
  cam.near = 1;
  cam.far = SOL_DIST * 2.2;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.035;
  scene.add(sun, sun.target);

  aoMudarQualidade((q) => {
    const tam = q === "alta" ? 2048 : 1024;
    if (sun.shadow.mapSize.x !== tam) {
      sun.shadow.mapSize.set(tam, tam);
      sun.shadow.map?.dispose();
      sun.shadow.map = null as unknown as THREE.WebGLRenderTarget; // o three recria no próximo quadro
    }
  });

  // base do "espaço da luz" para encaixar o centro da sombra em múltiplos de 1 texel (evita o tremido)
  const eixoX = new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), SOL_DIR).normalize();
  const eixoY = new THREE.Vector3().crossVectors(SOL_DIR, eixoX).normalize();
  const centro = new THREE.Vector3();

  return {
    follow(x, z) {
      const texel = (SOMBRA_META * 2) / sun.shadow.mapSize.x;
      centro.set(x, 0, z);
      const a = Math.round(centro.dot(eixoX) / texel) * texel;
      const b = Math.round(centro.dot(eixoY) / texel) * texel;
      const c = centro.dot(SOL_DIR);
      centro.copy(eixoX).multiplyScalar(a).addScaledVector(eixoY, b).addScaledVector(SOL_DIR, c);
      sun.target.position.copy(centro);
      sun.position.copy(centro).addScaledVector(SOL_DIR, SOL_DIST);
      ceu.position.set(x, 0, z);
    },
  };
}
