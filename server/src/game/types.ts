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
  dashDirX: number; // direção do dash atual (Shift, Investida, Rolamento)
  dashDirY: number;
  basicCd: number; // recarga do ataque básico do kit
  qCd: number;
  qMax: number;
  qHeld: boolean;
  qPress: boolean; // apertou Q desde o último tick (não perde toque rápido)
  interactPress: boolean; // apertou F (abrir baú)
  respawnT: number; // caído: segundos até renascer no acampamento
  ePress: boolean;
  eCd: number;
  eMax: number;
  eHeld: boolean;
  invulnT: number;
  ult: number; // carga da super magia
  ultT: number; // tempo restante da super magia ativa
  ultTick: number;
  ultAim?: { x: number; y: number }; // centro das supers lançadas à distância
  ultKind?: string; // super em andamento: modelo da arma (ou a classe, sem arma)
  shots?: number; // flechadas básicas dadas (passiva Quarta Flecha)
  setBonus?: Partial<Stats>; // bônus de conjunto somado agora (sets.ts)
  hits?: number; // acertos dados (passiva Quinto Tiro)
  rush?: number; // s restantes correndo mais (passiva Passo do Vulto)
  rushSpeed?: number; // quanto de velocidade a corrida somou (tirado quando ela acaba)
  sinceHit?: number; // s sem tomar dano (passiva Fôlego do Titã)
  wardCd?: number; // recarga do Escudo Astral
  vx?: number; // velocidade atual em px/s (os monstros miram adiantado)
  vy?: number;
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
  gold: number; // ouro (moeda do mercado)
  attributes?: Partial<Record<import("../../../shared/src/protocol").AttrKey, number>>; // pontos de status gastos
  account?: string; // chave da conta salva (accounts.ts)
  orbAngle: number;
}

export interface Enemy {
  poison?: { time: number; next: number; damage: number }; // passiva Presa Venenosa
  blast?: number; // dano de uma explosão esperando para acontecer (passiva Combustão)
  killer?: string; // quem deu o último golpe (passivas "ao matar")
  lastHp?: number; // para notar que apanhou (acorda e chama o acampamento)
  dodgeT?: number; // s restantes desviando de um projétil
  dodgeCd?: number;
  dodgeX?: number; // direção do desvio
  dodgeY?: number;
  id: number;
  type: string;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  speed: number;
  damage: number; // dano do ataque (cada golpe)
  xpValue: number;
  radius: number;
  slowTimer: number;
  hitCooldown: number; // usado pelos orbes
  elite: boolean;
  boss: string | null; // nome do chefe
  attackTimer: number;
  slamTimer: number;
  slamPending: number; // < 0 = nenhum; senão segundos até a pancada
  // IA do RPG (enemies.ts)
  campId: number; // acampamento de onde veio (-1 = invocado, sem casa)
  homeX: number;
  homeY: number;
  state: "idle" | "chase" | "windup" | "charge" | "recover" | "return";
  stateT: number; // segundos no estado atual (ou até mudar)
  targetId: string | null;
  aimX: number; // direção do ataque (ou ponto de passeio quando parado)
  aimY: number;
  hitDone: boolean; // investida já acertou alguém
}

// grupo de monstros parado num lugar do mapa
export interface Camp {
  id: number;
  x: number;
  y: number;
  zone: number;
  members: string[];
  elite: boolean; // o primeiro é um líder elite
  boss: string | null; // covil de chefe (tipo do chefe)
}

export interface Chest {
  id: number;
  x: number;
  y: number;
  tier: 1 | 2 | 3;
  open: boolean;
  respawnAt: number;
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
  kind: "arcano" | "fogo" | "adaga" | "flecha";
  pierce?: number[]; // flecha que atravessa: ids de quem já acertou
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
  owner?: string; // item guardado para esse jogador
}

export interface World {
  players: Map<string, Player>;
  enemies: Enemy[];
  enemyShots: EnemyShot[];
  projectiles: Projectile[];
  gems: Gem[];
  drops: Drop[];
  camps: Camp[];
  chests: Chest[];
  fx: FxEvent[];
  notices: Notice[];
  elapsed: number;
  phase: number; // fase da partida (sobe a cada chefe derrotado; ver phases.ts)
  bossReleased: boolean; // o chefe da sala já apareceu
  nextRoomAt: number; // quando trocar de sala (0 = não está trocando)
  shop: ItemState[]; // à venda no mercador (shop.ts)
  shopLevel: number; // nível usado para sortear os materiais da loja
  spawnTimer: number;
  nextBossAt: number;
  bossCount: number;
  nextId: () => number;
}
