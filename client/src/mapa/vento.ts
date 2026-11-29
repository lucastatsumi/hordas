// Dono: C — Fuzy (cliente 3D)
// Balanço com vento no vertex shader (barato: só umas contas de seno por vértice, nada na CPU).
// Funciona com InstancedMesh: a base (y = 0) fica parada e o topo balança mais.
import * as THREE from "three";
import { QUALIDADE } from "./qualidade";

// tempo compartilhado por todos os materiais com vento (atualizado 1x por quadro)
export const tempoVento = { value: 0 };
// na "baixa" o vento fica parado (o tempo não anda); o shader continua o mesmo para dar para trocar com F8
export const ventoLigado = () => QUALIDADE !== "baixa";

const cache = new Map<string, THREE.Material>();

// Cópia do material com vento. `forca` = quanto o topo anda (em unidades); `altura` = altura do topo.
// Cópias iguais são reaproveitadas (mesmo programa de shader).
export function comVento<M extends THREE.Material>(mat: M, forca: number, altura: number): M {
  if (forca <= 0) return mat;
  const key = `${mat.uuid}|${forca}|${altura}`;
  const hit = cache.get(key);
  if (hit) return hit as M;
  const m = mat.clone() as M;
  const forcaU = { value: forca };
  const alturaU = { value: Math.max(0.01, altura) };
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uTempoVento = tempoVento;
    shader.uniforms.uForcaVento = forcaU;
    shader.uniforms.uAlturaVento = alturaU;
    shader.vertexShader = shader.vertexShader
      .replace(
        "#include <common>",
        "#include <common>\nuniform float uTempoVento;\nuniform float uForcaVento;\nuniform float uAlturaVento;",
      )
      .replace(
        "#include <project_vertex>",
        /* glsl */ `
vec4 mvPosition = vec4( transformed, 1.0 );
#ifdef USE_INSTANCING
  mvPosition = instanceMatrix * mvPosition;
  vec2 fase = vec2( instanceMatrix[3][0], instanceMatrix[3][2] );
#else
  vec2 fase = vec2( 0.0 );
#endif
{
  // rajadas que atravessam o mapa + tremidinha individual
  float h = clamp( mvPosition.y / uAlturaVento, 0.0, 1.5 );
  float onda = sin( uTempoVento * 1.3 + fase.x * 0.11 + fase.y * 0.07 );
  float rajada = 0.6 + 0.4 * sin( uTempoVento * 0.37 + fase.x * 0.02 );
  float tremor = sin( uTempoVento * 4.1 + fase.x * 1.7 + fase.y * 1.3 ) * 0.25;
  float d = ( onda * rajada + tremor ) * uForcaVento * h * h;
  mvPosition.x += d;
  mvPosition.z += d * 0.45;
}
mvPosition = modelViewMatrix * mvPosition;
gl_Position = projectionMatrix * mvPosition;
`,
      );
  };
  m.customProgramCacheKey = () => `vento|${forca}|${altura}`;
  cache.set(key, m);
  return m;
}
