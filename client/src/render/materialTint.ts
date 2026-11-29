// Dono: C — Fuzy (cliente 3D)
// Pinta um item com a cor do material, mantendo o claro e escuro da textura original.
import * as THREE from "three";
import { MATERIAL_COLORS } from "../../../shared/src/protocol";

export const materialColor = (material?: string) => (material ? MATERIAL_COLORS[material] : undefined);

// trecho de shader: usa a claridade da cor original (`claro`) para recolorir
export const TINT_GLSL = (color: string, strength: string, claro: string) =>
  `diffuseColor.rgb = mix(diffuseColor.rgb, ${color} * (${claro} * 1.5 + 0.14), ${strength});`;

/** Recolore `mat` (já clonado: não use no material compartilhado do modelo). Sem cor conhecida, não faz nada. */
export function tintMaterial(mat: THREE.Material, material?: string, strength = 0.82) {
  const hex = materialColor(material);
  if (hex === undefined) return false;
  const color = { value: new THREE.Color(hex) };
  const k = { value: strength };
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uMatColor = color;
    shader.uniforms.uMatStrength = k;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform vec3 uMatColor;\nuniform float uMatStrength;")
      .replace(
        "#include <color_fragment>",
        `#include <color_fragment>
        {
          float claro = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
          ${TINT_GLSL("uMatColor", "uMatStrength", "claro")}
        }`,
      );
  };
  mat.customProgramCacheKey = () => "material";
  mat.needsUpdate = true;
  return true;
}

/** Troca os materiais de um objeto por cópias pintadas. Devolve as cópias (para descartar depois). */
export function tintObject(object: THREE.Object3D, material?: string) {
  const copies: THREE.Material[] = [];
  if (materialColor(material) === undefined) return copies;
  object.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const copy = (mesh.material as THREE.Material).clone();
    tintMaterial(copy, material);
    mesh.material = copy;
    copies.push(copy);
  });
  return copies;
}
