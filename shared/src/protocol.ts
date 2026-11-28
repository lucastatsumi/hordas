// =====================================================================
// CONTRATO entre servidor e cliente.
// Mudou algo aqui? Combine com os 3 antes (dono: Amigo A arbitra).
// Todo campo novo deve ser opcional ou ser adicionado no servidor E no cliente no mesmo PR.
// =====================================================================

export const TICK_RATE = 20; // snapshots por segundo enviados pelo servidor
export const WORLD = { width: 3000, height: 3000 };
export const PLAYER_RADIUS = 16;

// ---------- raridades ----------

export type Rarity = "comum" | "incomum" | "raro" | "epico" | "lendario";

export const RARITY_INFO: Record<Rarity, { label: string; color: number; css: string; mult: number; weight: number }> = {
  comum: { label: "Comum", color: 0xd0d0d0, css: "#d0d0d0", mult: 1, weight: 55 },
  incomum: { label: "Incomum", color: 0x5be37a, css: "#5be37a", mult: 1.6, weight: 25 },
  raro: { label: "Raro", color: 0x4aa8ff, css: "#4aa8ff", mult: 2.4, weight: 12 },
  epico: { label: "Épico", color: 0xc06bff, css: "#c06bff", mult: 3.5, weight: 6 },
  lendario: { label: "Lendário", color: 0xffa726, css: "#ffa726", mult: 5, weight: 2 },
};

// ---------- atributos ----------

export type StatKey = "maxHp" | "power" | "haste" | "moveSpeed" | "armor" | "crit" | "regen" | "pickup";
export type Stats = Record<StatKey, number>;

export const STAT_INFO: Record<StatKey, { label: string; format: (v: number) => string }> = {
  maxHp: { label: "Vida", format: (v) => `${Math.round(v)}` },
  power: { label: "Poder", format: (v) => `${Math.round(v)}%` },
  haste: { label: "Recarga", format: (v) => `+${Math.round(v)}%` },
  moveSpeed: { label: "Velocidade", format: (v) => `${Math.round(v)}` },
  armor: { label: "Armadura", format: (v) => `${Math.round(v)}` },
  crit: { label: "Crítico", format: (v) => `${Math.round(v)}%` },
  regen: { label: "Regeneração", format: (v) => `${v.toFixed(1)}/s` },
  pickup: { label: "Coleta", format: (v) => `${Math.round(v)}` },
};

export function formatBonuses(b: Partial<Stats>): string {
  return (Object.entries(b) as [StatKey, number][])
    .map(([k, v]) => `+${k === "regen" ? v.toFixed(1) : Math.round(v)} ${STAT_INFO[k].label}`)
    .join(", ");
}

// ---------- magias ----------

export type SpellId = "arcano" | "fogo" | "raio" | "orbes" | "gelo";
export const MAX_SPELL_LEVEL = 5;

export const SPELL_INFO: Record<SpellId, { name: string; icon: string; desc: string }> = {
  arcano: { name: "Míssil Arcano", icon: "✨", desc: "Dispara no inimigo mais perto" },
  fogo: { name: "Bola de Fogo", icon: "🔥", desc: "Explode em área" },
  raio: { name: "Raio", icon: "⚡", desc: "Cai do céu em inimigos aleatórios" },
  orbes: { name: "Orbes Giratórios", icon: "🔮", desc: "Orbes giram à sua volta" },
  gelo: { name: "Nova de Gelo", icon: "❄️", desc: "Onda que causa dano e congela" },
};

// ---------- estado enviado ----------

// ---------- heróis (visual; por enquanto todos têm os mesmos atributos) ----------

export type HeroId =
  | "cavaleiro" | "barbaro" | "maga" | "ladina" | "encapuzado"
  | "aventureiro" | "aventureira" | "andarilha" | "rei" | "campones";

export const HEROES: { id: HeroId; name: string; icon: string; desc: string }[] = [
  { id: "cavaleiro", name: "Cavaleiro", icon: "🛡️", desc: "Armadura pesada e espada" },
  { id: "barbaro", name: "Bárbaro", icon: "🪓", desc: "Força bruta das montanhas" },
  { id: "maga", name: "Maga", icon: "🔮", desc: "Estudiosa das artes arcanas" },
  { id: "ladina", name: "Ladina", icon: "🗡️", desc: "Rápida e silenciosa" },
  { id: "encapuzado", name: "Encapuzado", icon: "🏹", desc: "Caçador das sombras" },
  { id: "aventureiro", name: "Aventureiro", icon: "🧭", desc: "Explorador de terras distantes" },
  { id: "aventureira", name: "Aventureira", icon: "🗺️", desc: "Sempre em busca de tesouros" },
  { id: "andarilha", name: "Andarilha", icon: "🌙", desc: "Viajante misteriosa" },
  { id: "rei", name: "Rei", icon: "👑", desc: "Defende o reino em pessoa" },
  { id: "campones", name: "Camponês", icon: "🌾", desc: "Herói improvável da vila" },
];
export const DEFAULT_HERO: HeroId = "cavaleiro";
export const isHeroId = (v: unknown): v is HeroId => HEROES.some((h) => h.id === v);

// ---------- super magia ----------

export const ULT_MAX = 100;
export const ULT_INFO = { name: "Chuva de Meteoros", icon: "☄️" };

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  jump: boolean;
  dash: boolean;
  ult: boolean;
  // ângulo da câmera em radianos (câmera em 3ª pessoa). 0 = W anda para cima no mapa.
  // Opcional: sem ele o movimento é o de sempre.
  yaw?: number;
}

// ---------- equipamentos ----------

// tipo do item (onde ele pode ser equipado)
export type ItemSlot = "arma" | "secundaria" | "cabeca" | "peito" | "luvas" | "botas" | "amuleto" | "anel";
// lugares no corpo (anel tem 2)
export type EquipSlot = Exclude<ItemSlot, "anel"> | "anel1" | "anel2";

export const EQUIP_SLOTS: EquipSlot[] = ["arma", "secundaria", "cabeca", "peito", "luvas", "botas", "amuleto", "anel1", "anel2"];

export const SLOT_INFO: Record<EquipSlot, { label: string; icon: string; accepts: ItemSlot }> = {
  arma: { label: "Arma principal", icon: "🪄", accepts: "arma" },
  secundaria: { label: "Arma secundária", icon: "🛡️", accepts: "secundaria" },
  cabeca: { label: "Cabeça", icon: "🎩", accepts: "cabeca" },
  peito: { label: "Peito", icon: "🧥", accepts: "peito" },
  luvas: { label: "Luvas", icon: "🧤", accepts: "luvas" },
  botas: { label: "Botas", icon: "👢", accepts: "botas" },
  amuleto: { label: "Amuleto", icon: "📿", accepts: "amuleto" },
  anel1: { label: "Anel 1", icon: "💍", accepts: "anel" },
  anel2: { label: "Anel 2", icon: "💍", accepts: "anel" },
};

export const BAG_SIZE = 12;

export interface ItemState {
  id: number;
  name: string;
  slot: ItemSlot;
  rarity: Rarity;
  bonuses: Partial<Stats>;
}

export interface PlayerState {
  id: string;
  name: string;
  hero: HeroId;
  x: number;
  y: number;
  z: number; // altura do pulo (px)
  hp: number;
  maxHp: number;
  level: number;
  xp: number;
  xpToNext: number;
  alive: boolean;
  stats: Stats;
  spells: Partial<Record<SpellId, number>>;
  equipment: Partial<Record<EquipSlot, ItemState>>; // o que está equipado
  bag: ItemState[]; // mochila (até BAG_SIZE)
  ult: number; // carga da super magia (0..ULT_MAX)
  ultActive: boolean;
  dashReady: number; // 0..1 (1 = pronto)
  dashing: boolean;
}

export interface EnemyState {
  id: number;
  type: string;
  x: number;
  y: number;
  hp: number;
  radius: number;
  slowed: boolean;
  elite: boolean;
  boss: boolean;
}

export interface BossState {
  id: number;
  name: string;
  hp: number;
  maxHp: number;
}

export interface EnemyShotState {
  id: number;
  kind: "esporo" | "pedra";
  x: number;
  y: number;
}

export interface ProjectileState {
  id: number;
  kind: "arcano" | "fogo";
  x: number;
  y: number;
}

export interface GemState {
  id: number;
  x: number;
  y: number;
  value: number;
}

export interface OrbState {
  id: string;
  x: number;
  y: number;
}

export interface DropState {
  id: number;
  kind: "item" | "pocao";
  rarity?: Rarity;
  x: number;
  y: number;
}

// efeitos de um tick só (explosão, raio caindo, etc.)
export interface FxEvent {
  kind: "explosao" | "raio" | "nova" | "meteoro" | "aviso" | "impacto" | "dash" | "ult";
  x: number;
  y: number;
  radius?: number;
  delay?: number; // "aviso": segundos até o impacto
}

// mensagens (loot, magia nova). playerId "*" = para todos
export interface Notice {
  playerId: string;
  text: string;
  rarity?: Rarity;
}

export interface Snapshot {
  elapsed: number; // segundos desde o começo da rodada
  players: PlayerState[];
  enemies: EnemyState[];
  projectiles: ProjectileState[];
  gems: GemState[];
  orbs: OrbState[];
  drops: DropState[];
  enemyShots: EnemyShotState[];
  boss: BossState | null;
  fx: FxEvent[];
  notices: Notice[];
}

// Eventos que o CLIENTE manda para o SERVIDOR
export interface ClientToServer {
  join: (name: string, hero?: HeroId) => void;
  input: (input: InputState) => void;
  equip: (itemId: number, slot?: EquipSlot) => void; // da mochila para o corpo (troca se ocupado)
  unequip: (slot: EquipSlot) => void; // do corpo para a mochila
  discard: (itemId: number) => void; // joga fora um item da mochila
}

// Eventos que o SERVIDOR manda para o CLIENTE
export interface ServerToClient {
  welcome: (playerId: string) => void;
  snapshot: (snapshot: Snapshot) => void;
}
