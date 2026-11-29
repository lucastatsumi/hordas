// Dono: C — Fuzy (visual)
// Água estilizada dos lagos: cor por profundidade (rasa na borda, funda no meio), espuma na borda,
// ondulação leve e reflexo simples do céu (fresnel). Um único ShaderMaterial para todos os lagos.
// Espera uma CircleGeometry (UV 0..1 em círculo): a distância ao centro do UV vira a "profundidade".
import * as THREE from "three";
import type { Qualidade } from "./qualidade";

const vertex = /* glsl */ `
  #include <fog_pars_vertex>
  varying vec2 vUv;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    vec4 mvPosition = viewMatrix * world;
    gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }
`;

const fragment = /* glsl */ `
  #include <fog_pars_fragment>
  uniform float uTime;
  uniform vec3 uShallow;
  uniform vec3 uDeep;
  uniform vec3 uSky;
  uniform vec3 uFoam;
  varying vec2 vUv;
  varying vec3 vWorld;

  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float noise(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
  }

  void main() {
    vec2 c = vUv - 0.5;
    float d = length(c) * 2.0;                 // 0 no centro, 1 na borda
    float ang = atan(c.y, c.x);
    vec2 p = vWorld.xz;

    // ondulação: duas camadas de ruído andando em sentidos diferentes
    float n1 = noise(p * 0.9 + vec2(uTime * 0.35, uTime * 0.2));
    #ifdef ALTA
      float n2 = noise(p * 2.1 - vec2(uTime * 0.25, uTime * 0.45));
    #else
      float n2 = 0.5;
    #endif
    float wave = n1 * 0.65 + n2 * 0.35;

    // profundidade: rasa (clara) perto da borda, funda (escura) no meio
    float depth = smoothstep(1.0, 0.15, d);
    vec3 col = mix(uShallow, uDeep, depth);
    col *= 0.92 + wave * 0.16;

    // reflexo do céu: mais forte quando a câmera olha "de lado" para a água (fresnel)
    vec3 n = normalize(vec3((n1 - 0.5) * 0.35, 1.0, (n2 - 0.5) * 0.35));
    vec3 v = normalize(cameraPosition - vWorld);
    float fres = pow(1.0 - clamp(dot(v, n), 0.0, 1.0), 3.0);
    col = mix(col, uSky, clamp(0.18 + fres * 0.7, 0.0, 0.85));

    // faixas de brilho (estilo desenho) nas cristas da ondulação
    float bands = smoothstep(0.66, 0.70, wave) * (1.0 - smoothstep(0.70, 0.76, wave));
    col += bands * 0.1 * depth;
    #ifdef ALTA
      float sparkle = smoothstep(0.93, 0.97, noise(p * 4.0 + vec2(-uTime * 0.6, uTime * 0.5)) * (0.55 + n1 * 0.6));
      col += sparkle * 0.3 * depth;
    #endif

    // espuma na borda: contorno ondulado + um anel fino que entra e sai devagar
    float wobble = (noise(vec2(ang * 3.0, uTime * 0.6)) - 0.5) * 0.06 + (n1 - 0.5) * 0.04;
    float edge = smoothstep(0.93, 0.96, d + wobble);
    float ringPos = 0.84 + sin(uTime * 0.9) * 0.025;
    float ring = smoothstep(0.012, 0.0, abs(d + wobble * 0.7 - ringPos)) * (0.25 + 0.2 * sin(uTime * 0.9 + 1.5));
    ring *= smoothstep(0.45, 0.6, noise(vec2(ang * 6.0, uTime * 0.2))); // anel quebrado em pedaços
    float foam = max(edge, ring);
    col = mix(col, uFoam, foam * 0.8);

    float alpha = mix(0.82, 0.93, depth);
    alpha = mix(alpha, 1.0, foam) * smoothstep(1.0, 0.985, d); // bordinha macia
    gl_FragColor = vec4(col, alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <fog_fragment>
  }
`;

export interface Agua {
  material: THREE.ShaderMaterial;
  update(t: number, ceu?: THREE.Color): void;
  /** troca o detalhe da água na hora (a "baixa" tira a 2ª camada de ondas e o brilho) */
  setQualidade(q: Qualidade): void;
}

export function criarAgua(qualidade: Qualidade): Agua {
  const material = new THREE.ShaderMaterial({
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.fog,
      {
        uTime: { value: 0 },
        uShallow: { value: new THREE.Color(0x7fd8d0) },
        uDeep: { value: new THREE.Color(0x1f6fa3) },
        uSky: { value: new THREE.Color(0xa8d8f0) },
        uFoam: { value: new THREE.Color(0xf4fbff) },
      },
    ]),
    vertexShader: vertex,
    fragmentShader: fragment,
    defines: qualidade === "baixa" ? {} : { ALTA: "" },
    transparent: true,
    depthWrite: false,
    fog: true,
  });
  return {
    material,
    update(t, ceu) {
      material.uniforms.uTime.value = t;
      if (ceu) material.uniforms.uSky.value.copy(ceu);
    },
    setQualidade(q) {
      const alta = q !== "baixa";
      if (alta === "ALTA" in material.defines) return;
      material.defines = alta ? { ALTA: "" } : {};
      material.needsUpdate = true;
    },
  };
}
