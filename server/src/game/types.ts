// =====================================================================
// CONTRATO interno do servidor (A — Herculano + B — Leo).
// Estado completo do mundo. Mudanças aqui: avise o outro dono antes.
// =====================================================================
import type { EquipSlot, FxEvent, HeroId, InputState, ItemState, Notice, SpellId, Stats } from "../../../shared/src/protocol";

export interface Player {
  id: string;
  name: string;
  hero: HeroId; // só visual (por enquanto)
  x: number;
  y: number;
  z: number; // altura do pulo
  dirX: number; // última direção andada (para o dash)
  dirY: number;
  jumpT: number; // tempo restante do pulo (0 = no chão)
  jumpCd: number;
  jumpHeld: boolean;
  dashT: number; // tempo restante do dash
  dashCd: number;
  dashCdMax: number;
  dashHeld: boolean;
  invulnT: number;
  ult: number; // carga da super magia
  ultT: number; // tempo restante da super magia ativa
  ultTick: number;
  ultHeld: boolean;
  hp: number;
  level: number;
  xp: number;
  xpToNext: number;
  alive: boolean;
  input: InputState;
  stats: Stats;
  spells: Partial<Record<SpellId, number>>; // magia -> nível
  cooldowns: Partial<Record<SpellId, number>>;
  equipment: Partial<Record<EquipSlot, ItemState>>; // o que está equipado (soma nos stats)
  bag: ItemState[]; // mochila: não soma nos stats
  orbAngle: number;
}

export interface Enemy {
  id: number;
  type: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number; // dano por segundo de contato
  xpValue: number;
  radius: number;
  slowTimer: number;
  hitCooldown: number; // usado pelos orbes
  elite: boolean;
  boss: string | null; // nome do chefe
  attackTimer: number;
  slamTimer: number;
  slamPending: number; // < 0 = nenhum; senão segundos até a pancada
}

export interface EnemyShot {
  id: number;
  kind: "esporo" | "pedra";
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  life: number;
  radius: number;
}

export interface Projectile {
  id: number;
  ownerId: string;
  kind: "arcano" | "fogo";
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number; // dano base (antes de Poder/crítico)
  life: number;
  aoe: number; // raio da explosão (0 = sem explosão)
}

export interface Gem {
  id: number;
  x: number;
  y: number;
  value: number;
}

export interface Drop {
  id: number;
  kind: "item" | "pocao";
  x: number;
  y: number;
  item?: ItemState;
}

export interface World {
  players: Map<string, Player>;
  enemies: Enemy[];
  enemyShots: EnemyShot[];
  projectiles: Projectile[];
  gems: Gem[];
  drops: Drop[];
  fx: FxEvent[];
  notices: Notice[];
  elapsed: number;
  spawnTimer: number;
  nextBossAt: number;
  bossCount: number;
  nextId: () => number;
}
