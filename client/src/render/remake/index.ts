// Dono: C — Fuzy (cliente 3D)
// Monstros com malha refeita (remake). Para adicionar um: crie remake/<tipo>.ts e registre aqui.
import type * as THREE from "three";
import { applyRemake, type Remake } from "./kit";
import { dragaoAnciao } from "./dragaoAnciao";
import { reiCogumelo } from "./reiCogumelo";
import { golemAncestral } from "./golemAncestral";
import { lordeDemonio } from "./lordeDemonio";
import { ZONA1 } from "./zona1";
import { ZONA2 } from "./zona2";
import { ESQUELETOS } from "./esqueletos";
import { ZONA3 } from "./zona3";

export const REMAKES: Record<string, Remake> = {
  dragao_anciao: dragaoAnciao,
  rei_cogumelo: reiCogumelo,
  golem_ancestral: golemAncestral,
  lorde_demonio: lordeDemonio,
  ...ZONA1,
  ...ZONA2,
  ...ESQUELETOS,
  ...ZONA3,
};

export function remakeEnemy(
  type: string,
  file: string,
  inst: { root: THREE.Object3D; size: number; materials: THREE.MeshStandardMaterial[] },
) {
  const remake = REMAKES[type];
  return remake ? applyRemake(type + ":" + file, remake, inst) : null;
}
