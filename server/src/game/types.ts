// =====================================================================
// CONTRATO interno do servidor (Amigo A + Amigo B).
// Estado completo do mundo. Mudanças aqui: avise o outro dono antes.
// =====================================================================
import type { InputState } from "../../../shared/src/protocol";

export interface Player {
  id: string;
  name: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  level: number;
  xp: number;
  xpToNext: number;
  alive: boolean;
  input: InputState;
  // stats de combate (Amigo B usa)
  damage: number;
  fireRate: number; // segundos entre tiros
  weaponCooldown: number;
}

export interface Enemy {
  id: number;
  type: string;
  x: number;
  y: number;
  hp: number;
  speed: number;
  damage: number; // dano por segundo de contato
  xpValue: number;
  radius: number;
}

export interface Projectile {
  id: number;
  ownerId: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  life: number; // segundos restantes
}

export interface Gem {
  id: number;
  x: number;
  y: number;
  value: number;
}

export interface World {
  players: Map<string, Player>;
  enemies: Enemy[];
  projectiles: Projectile[];
  gems: Gem[];
  elapsed: number;
  spawnTimer: number;
  nextId: () => number;
}
