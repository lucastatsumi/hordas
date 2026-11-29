// =====================================================================
// CONTRATO entre servidor e cliente.
// Mudou algo aqui? Combine com os 3 antes (dono: Amigo A arbitra).
// Todo campo novo deve ser opcional ou ser adicionado no servidor E no cliente no mesmo PR.
// =====================================================================

export const TICK_RATE = 20; // snapshots por segundo enviados pelo servidor
export const WORLD = { width: 3000, height: 3000 };
export const PLAYER_RADIUS = 16;

// ---------- raridades ----------

export type Rarity = "comum" | "incomum" | "raro" | "epico" | "lendario" | "mitico";

export const RARITY_INFO: Record<Rarity, { label: string; color: number; css: string; mult: number; weight: number }> = {
  comum: { label: "Comum", color: 0xd0d0d0, css: "#d0d0d0", mult: 1, weight: 55 },
  incomum: { label: "Incomum", color: 0x5be37a, css: "#5be37a", mult: 1.6, weight: 25 },
  raro: { label: "Raro", color: 0x4aa8ff, css: "#4aa8ff", mult: 2.4, weight: 12 },
  epico: { label: "Épico", color: 0xc06bff, css: "#c06bff", mult: 3.5, weight: 6 },
  lendario: { label: "Lendário", color: 0xffa726, css: "#ffa726", mult: 5, weight: 2 },
  mitico: { label: "Mítico", color: 0xff2d55, css: "#ff4d6d", mult: 7, weight: 0 }, // nunca sai no sorteio comum: só de chefe
};

// ---------- itens míticos: cada um tem uma passiva única, que só vale com o item equipado ----------
export type PassiveId =
  | "sede" | "bastiao" // guerreiro
  | "inverno" | "eco" // mago
  | "veneno" | "tripla" // ladino
  | "cacador" | "explosiva" // arqueiro
  | "titan" | "escudo" | "esquiva" | "vento" // armaduras (guerreiro, mago, ladino, arqueiro)
  // cabeça, luvas, botas, amuleto e anel de cada classe
  | "carrasco" | "colosso" | "grevas" | "campeao" | "furia"
  | "arquimago" | "combustao" | "eter" | "vazio" | "tempo"
  | "assassino" | "ligeiros" | "vulto" | "ladrao" | "emboscada"
  | "falcao" | "certeiro" | "batedor" | "lobo" | "mira";

export const PASSIVES: Record<PassiveId, { name: string; desc: string }> = {
  sede: { name: "Sede de Sangue", desc: "Parte do dano que você causa volta como vida" },
  bastiao: { name: "Último Bastião", desc: "Com menos de 35% de vida, você toma metade do dano" },
  inverno: { name: "Inverno Eterno", desc: "Todo ataque seu deixa o inimigo congelado e lento" },
  eco: { name: "Eco Arcano", desc: "30% de chance de Q ou E ficarem prontos quase na hora" },
  veneno: { name: "Presa Venenosa", desc: "Seus golpes envenenam: dano contínuo por 3 segundos" },
  tripla: { name: "Mão Tripla", desc: "O ataque básico arremessa 3 adagas" },
  cacador: { name: "Olho do Caçador", desc: "A flechada básica atravessa todos os inimigos" },
  explosiva: { name: "Quarta Flecha", desc: "A cada 4 flechadas, uma explode em área" },
  titan: { name: "Fôlego do Titã", desc: "4 segundos sem apanhar: recupera 3% da vida por segundo" },
  escudo: { name: "Escudo Astral", desc: "Bloqueia um golpe inteiro a cada 12 segundos" },
  esquiva: { name: "Passo das Sombras", desc: "25% de chance de não tomar dano" },
  vento: { name: "Passo do Vento", desc: "O dash recarrega na metade do tempo" },
  // guerreiro
  carrasco: { name: "Sentença do Carrasco", desc: "+60% de dano em quem tem menos de 30% de vida" },
  colosso: { name: "Quebra-Gigantes", desc: "+35% de dano em elites e chefes" },
  grevas: { name: "Avanço Implacável", desc: "A Investida (Q) recarrega 40% mais rápido" },
  campeao: { name: "Coração do Campeão", desc: "Cada monstro que você mata cura 4% da vida" },
  furia: { name: "Fúria Crescente", desc: "Quanto menos vida, mais dano (até +50%)" },
  // mago
  arquimago: { name: "Sabedoria do Arquimago", desc: "A super (R) carrega 50% mais rápido" },
  combustao: { name: "Combustão", desc: "15% de chance do golpe explodir em área" },
  eter: { name: "Foco Etéreo", desc: "Parado, você causa +30% de dano" },
  vazio: { name: "Olhar do Vazio", desc: "+35% de dano em inimigos lentos ou congelados" },
  tempo: { name: "Dobra do Tempo", desc: "Q e E recarregam 25% mais rápido" },
  // ladino
  assassino: { name: "Golpe Mortal", desc: "Acertos críticos causam o triplo de dano" },
  ligeiros: { name: "Dedos Ligeiros", desc: "O ataque básico é 30% mais rápido" },
  vulto: { name: "Passo do Vulto", desc: "Ao matar, você corre 30% mais por 3 segundos" },
  ladrao: { name: "Bolsa do Ladrão", desc: "+50% de ouro dos monstros" },
  emboscada: { name: "Emboscada", desc: "+50% de dano em quem está com a vida cheia" },
  // arqueiro
  falcao: { name: "Olho do Falcão", desc: "Quanto mais longe o alvo, mais dano (até +50%)" },
  certeiro: { name: "Quinto Tiro", desc: "Cada quinto acerto causa o dobro de dano" },
  batedor: { name: "Caça ao Rastro", desc: "Ao matar, o dash fica pronto na hora" },
  lobo: { name: "Instinto do Lobo", desc: "Cada monstro morto adianta Q e E em 1 segundo" },
  mira: { name: "Mira Tripla", desc: "O Tiro Perfurante (Q) solta 3 flechas" },
};
// míticos existem em um degrau para cada material; os mais fortes custam (e vendem por) mais
export const MYTHIC_PRICE = [0.4, 0.6, 0.8, 1, 1.3];

// upgrade de status: cada nível dá pontos que o jogador gasta no painel de Status (tecla C)
export const POINTS_PER_LEVEL = 2;
export type AttrKey = Exclude<StatKey, "pickup">;
// step = quanto cada ponto soma; max = limite de pontos no mesmo atributo
export const ATTRIBUTES: Record<AttrKey, { step: number; max: number }> = {
  maxHp: { step: 10, max: 30 },
  power: { step: 4, max: 30 },
  haste: { step: 3, max: 20 },
  moveSpeed: { step: 4, max: 15 },
  armor: { step: 2, max: 25 },
  crit: { step: 1.5, max: 20 },
  regen: { step: 0.3, max: 15 },
};
export type Attributes = Partial<Record<AttrKey, number>>; // pontos gastos em cada um
export const spentPoints = (attrs: Attributes) => Object.values(attrs).reduce((sum, n) => sum + n, 0);
export const freePoints = (level: number, attrs: Attributes) => Math.max(0, (level - 1) * POINTS_PER_LEVEL - spentPoints(attrs));

// ferreiro (NPC) no acampamento: melhora armas e mãos secundárias
export const BLACKSMITH = { x: 1343, y: 1581 };
export const BLACKSMITH_RANGE = 110;
export const UPGRADE_MAX = 10;
export const UPGRADE_STEP = 0.1; // cada melhoria soma 10% dos atributos originais
export const canUpgrade = (item: { slot: ItemSlot }) => item.slot === "arma" || item.slot === "secundaria";
export const itemTitle = (item: { name: string; upgrade?: number }) => (item.upgrade ? `${item.name} +${item.upgrade}` : item.name);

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

export type HeroId = "cavaleiro" | "barbaro" | "maga" | "ladina" | "encapuzado";

// classe = jeito de lutar (kit de habilidades). Cada herói usa o kit da sua classe.
export type HeroClass = "guerreiro" | "mago" | "ladino" | "arqueiro";

export const HEROES: { id: HeroId; name: string; icon: string; desc: string; cls: HeroClass }[] = [
  { id: "cavaleiro", name: "Cavaleiro", icon: "🛡️", desc: "Espada e escudo, luta de perto", cls: "guerreiro" },
  { id: "maga", name: "Maga", icon: "🔮", desc: "Magias de longe, frágil", cls: "mago" },
  { id: "ladina", name: "Ladina", icon: "🗡️", desc: "Arremessa adagas, muito ágil", cls: "ladino" },
  { id: "barbaro", name: "Bárbaro", icon: "🪓", desc: "Força bruta, luta de perto", cls: "guerreiro" },
  { id: "encapuzado", name: "Encapuzado", icon: "🏹", desc: "Arco e besta, atira de longe", cls: "arqueiro" },
];
export const heroClass = (h: HeroId): HeroClass => HEROES.find((x) => x.id === h)?.cls ?? "guerreiro";

export const CLASS_INFO: Record<HeroClass, { name: string; range: "Corpo a corpo" | "À distância" }> = {
  guerreiro: { name: "Guerreiro", range: "Corpo a corpo" },
  mago: { name: "Mago", range: "À distância" },
  ladino: { name: "Ladino", range: "À distância" },
  arqueiro: { name: "Arqueiro", range: "À distância" },
};

// magias que cada classe pode aprender ao subir de nível: quem luta de perto só aprende magia de perto
export const CLASS_SPELLS: Record<HeroClass, SpellId[]> = {
  guerreiro: ["orbes", "gelo"],
  ladino: ["arcano", "fogo", "raio"],
  mago: ["arcano", "fogo", "raio"],
  arqueiro: ["arcano", "fogo", "raio"],
};
// nome da magia do jeito que a classe usa
const MELEE_SPELLS = {
  orbes: { name: "Lâminas Orbitais", icon: "🗡️", desc: "Lâminas giram à sua volta" },
  gelo: { name: "Onda de Choque", icon: "💥", desc: "Onda em volta que causa dano e atordoa" },
};
const CLASS_SPELL_NAMES: Partial<Record<HeroClass, Partial<Record<SpellId, { name: string; icon: string; desc: string }>>>> = {
  guerreiro: MELEE_SPELLS,
  ladino: {
    arcano: { name: "Adaga Teleguiada", icon: "🗡️", desc: "Adagas extras no inimigo mais perto" },
    fogo: { name: "Adaga Explosiva", icon: "🔥", desc: "Explode em área" },
    raio: { name: "Adaga Relâmpago", icon: "⚡", desc: "Raios em inimigos aleatórios" },
  },
  arqueiro: {
    arcano: { name: "Flecha Teleguiada", icon: "🏹", desc: "Flechas extras no inimigo mais perto" },
    fogo: { name: "Flecha Explosiva", icon: "🔥", desc: "Explode em área" },
    raio: { name: "Flecha Trovão", icon: "⚡", desc: "Raios em inimigos aleatórios" },
  },
};
export const spellInfo = (cls: HeroClass, id: SpellId) => CLASS_SPELL_NAMES[cls]?.[id] ?? SPELL_INFO[id];

// habilidades de cada classe: ataque básico (automático) + Q e E (você aciona e mira com o mouse)
export type AbilityKey = "basic" | "q" | "e";
export const HERO_KITS: Record<HeroClass, Record<AbilityKey, { name: string; icon: string; desc: string }>> = {
  guerreiro: {
    basic: { name: "Golpe", icon: "⚔️", desc: "Corte curto na frente, empurra os inimigos" },
    q: { name: "Investida", icon: "🐎", desc: "Avança na direção da mira, ferindo quem estiver no caminho" },
    e: { name: "Redemoinho", icon: "🌀", desc: "Gira a arma: dano em volta e empurrão forte" },
  },
  mago: {
    basic: { name: "Orbe Arcano", icon: "✨", desc: "Dispara no inimigo mais perto" },
    q: { name: "Bola de Fogo", icon: "🔥", desc: "Lança na direção da mira; explode em área" },
    e: { name: "Nova Glacial", icon: "❄️", desc: "Explosão de gelo longe, na direção da mira: dano e congela" },
  },
  ladino: {
    basic: { name: "Adagas", icon: "🗡️", desc: "Arremessa adagas rápidas de alcance médio" },
    q: { name: "Rolamento", icon: "💨", desc: "Rola na direção da mira, invulnerável, e solta fumaça" },
    e: { name: "Leque de Lâminas", icon: "🌟", desc: "Lâminas para todos os lados" },
  },
  arqueiro: {
    basic: { name: "Flechada", icon: "🏹", desc: "Atira no inimigo mais perto, de longe" },
    q: { name: "Tiro Perfurante", icon: "🎯", desc: "Flecha forte na direção da mira que atravessa os inimigos" },
    e: { name: "Leque de Flechas", icon: "🌟", desc: "Cinco flechas abertas na direção da mira" },
  },
};
export const DEFAULT_HERO: HeroId = "cavaleiro";
export const isHeroId = (v: unknown): v is HeroId => HEROES.some((h) => h.id === v);

// ---------- super magia ----------

export const ULT_MAX = 100;
export const ULT_INFO: Record<HeroClass, { name: string; icon: string; desc: string }> = {
  guerreiro: { name: "Terremoto", icon: "🌋", desc: "Três pancadas no chão em volta" },
  ladino: { name: "Chuva de Adagas", icon: "🌪️", desc: "Rajadas de adagas em todas as direções" },
  mago: { name: "Chuva de Meteoros", icon: "☄️", desc: "Meteoros caem nos inimigos" },
  arqueiro: { name: "Chuva de Flechas", icon: "🏹", desc: "Flechas caem numa área na direção da mira" },
};

// super (R) de cada tipo de arma (chave = modelo do item). Sem arma, vale a super da classe (ULT_INFO)
export const WEAPON_ULTS: Record<string, { name: string; icon: string; desc: string }> = {
  sword_1handed: { name: "Corte Giratório", icon: "🌪️", desc: "Gira a espada, cortando em volta" },
  sword_2handed: { name: "Lâmina Colossal", icon: "🗡️", desc: "Três cortes enormes à frente" },
  axe_1handed: { name: "Fúria Sangrenta", icon: "🩸", desc: "Golpes frenéticos em volta que curam você" },
  axe_2handed: { name: "Guilhotina", icon: "🪓", desc: "Dois golpes devastadores em volta" },
  hammer: { name: "Terremoto", icon: "🌋", desc: "Três pancadas no chão que empurram" },
  spear: { name: "Mil Estocadas", icon: "🔱", desc: "Estocadas rápidas em linha, na direção da mira" },
  staff: { name: "Chuva de Meteoros", icon: "☄️", desc: "Meteoros caem nos inimigos" },
  wand: { name: "Tempestade Arcana", icon: "⚡", desc: "Raios acertam inimigos um atrás do outro" },
  scythe: { name: "Ceifa das Almas", icon: "💀", desc: "Explosões sombrias onde você mirar, que curam você" },
  dagger: { name: "Chuva de Adagas", icon: "🔪", desc: "Rajadas de adagas em todas as direções" },
  wooden_bow: { name: "Chuva de Flechas", icon: "🏹", desc: "Flechas caem numa área na direção da mira" },
  crossbow_1handed: { name: "Rajada de Virotes", icon: "🎯", desc: "Virotes perfurantes em sequência, seguindo a mira" },
};
export const ultInfo = (cls: HeroClass, weapon?: string) => (weapon ? WEAPON_ULTS[weapon] : undefined) ?? ULT_INFO[cls];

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
  q?: boolean; // habilidade Q
  e?: boolean; // habilidade E
  interact?: boolean; // F: abrir baú
  aim?: number; // direção da mira em radianos no mapa: (cos, sin) = (x, y). Sem ela, usa a direção que anda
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

export const BAG_SIZE = 60;

// salas das fases, em rodízio: nome e cenário (client/src/mapa/tema.ts na mesma ordem)
export const ROOMS = ["Floresta", "Deserto", "Neve", "Terras Sombrias", "Pântano", "Vulcão", "Cavernas de Cristal", "Cemitério"] as const;
export const roomIndex = (phase: number) => (phase - 1) % ROOMS.length;
export const BOSS_COUNT = 4; // um chefe por fase, em rodízio (mesma ordem dos covis no mapa)
export const bossIndex = (phase: number) => (phase - 1) % BOSS_COUNT;

// mercador (NPC) no acampamento central, na frente de uma banca. Posição em px
export const MERCHANT = { x: 1631, y: 1581 };
export const MERCHANT_RANGE = 110;
const SELL_PRICE: Record<Rarity, number> = { comum: 10, incomum: 25, raro: 60, epico: 150, lendario: 400, mitico: 1500 };
// item melhorado no ferreiro vende um pouco mais caro (bem menos do que custou melhorar)
// mítico: o preço acompanha o degrau do material (míticos antigos, de nível 10, valem o preço cheio)
const tierPrice = (item: { rarity: Rarity; level?: number }) => {
  const tier = item.rarity === "mitico" ? MATERIAL_TIERS.findIndex((t) => t.level === item.level) : -1;
  return tier < 0 ? 1 : MYTHIC_PRICE[tier];
};
export const sellPrice = (item: { rarity: Rarity; upgrade?: number; level?: number }) =>
  Math.round(SELL_PRICE[item.rarity] * tierPrice(item) * (1 + 0.2 * (item.upgrade ?? 0)));
export const buyPrice = (item: { rarity: Rarity; level?: number }) => Math.round(SELL_PRICE[item.rarity] * tierPrice(item) * 4);
// ouro para a próxima melhoria: sobe a cada nível e com a raridade
export const upgradeCost = (item: { rarity: Rarity; upgrade?: number }) =>
  Math.max(25, SELL_PRICE[item.rarity]) * ((item.upgrade ?? 0) + 1);

// contas
export const PASSWORD_MIN = 4;
export const PASSWORD_MAX = 64;

// mercado online (entre jogadores)
export const MARKET_MAX_PRICE = 1_000_000;
export const MARKET_MAX_LISTINGS = 10; // anúncios por conta
export interface MarketListing {
  id: number;
  seller: string; // nome de quem anunciou
  mine: boolean;
  price: number;
  item: ItemState;
}

// materiais dos itens: cada degrau é liberado num nível e deixa os atributos maiores
export const MATERIAL_TIERS = [
  { level: 1, mult: 1 },
  { level: 4, mult: 1.25 },
  { level: 8, mult: 1.55 },
  { level: 13, mult: 1.9 },
  { level: 19, mult: 2.3 },
];
export type MaterialFamily = "metal" | "madeira" | "couro" | "joia";
// um nome para cada degrau
export const MATERIAL_NAMES: Record<MaterialFamily, string[]> = {
  metal: ["Bronze", "Ferro", "Aço", "Mithril", "Adamantio"],
  madeira: ["Pinho", "Carvalho", "Freixo", "Teixo", "Ébano"],
  couro: ["Trapo", "Couro", "Couro Batido", "Seda Élfica", "Escama de Dragão"],
  joia: ["Cobre", "Prata", "Ouro", "Rubi", "Diamante"],
};
// cor de cada material: é a cor do item na mão, no corpo, no chão e no ícone
export const MATERIAL_COLORS: Record<string, number> = {
  Bronze: 0xb8742f, Ferro: 0x7d8590, "Aço": 0xcfdcea, Mithril: 0x55d8e6, Adamantio: 0x8a4fe0,
  Pinho: 0xd2a868, Carvalho: 0x8a5526, Freixo: 0xe6dcc0, Teixo: 0xb8442a, "Ébano": 0x3a2a48,
  Trapo: 0x9a8a6a, Couro: 0x9a4e24, "Couro Batido": 0x5c3418, "Seda Élfica": 0x58d890, "Escama de Dragão": 0xd0322c,
  Cobre: 0xd07c48, Prata: 0xdde6f0, Ouro: 0xffcf30, Rubi: 0xe82850, Diamante: 0xa8f0ff,
};

// bônus de conjunto: peças equipadas do mesmo DEGRAU de material (ex.: Aço, Freixo, Couro Batido e Ouro são o
// 3º degrau). Cada marca alcançada soma; o valor cresce com o degrau (MATERIAL_TIERS.mult)
export const SET_BONUSES: { pieces: number; bonuses: Partial<Stats> }[] = [
  { pieces: 3, bonuses: { maxHp: 40 } },
  { pieces: 5, bonuses: { power: 20, haste: 8 } },
  { pieces: 8, bonuses: { armor: 15, crit: 8, maxHp: 60, moveSpeed: 15 } },
];
export interface MaterialSet {
  tier: number; // 0 a 4
  count: number; // peças equipadas desse degrau
  bonuses: Partial<Stats>; // o que está valendo
  next?: number; // peças para o próximo bônus
}
export function materialSets(equipment: Partial<Record<EquipSlot, ItemState>>): MaterialSet[] {
  const counts = new Map<number, number>();
  for (const item of Object.values(equipment)) {
    if (!item) continue;
    const tier = MATERIAL_TIERS.findIndex((t) => t.level === (item.level ?? 1));
    if (tier >= 0) counts.set(tier, (counts.get(tier) ?? 0) + 1);
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1] || b[0] - a[0])
    .map(([tier, count]) => {
      const bonuses: Partial<Stats> = {};
      for (const step of SET_BONUSES) {
        if (count < step.pieces) continue;
        for (const [key, value] of Object.entries(step.bonuses) as [StatKey, number][]) {
          bonuses[key] = Math.round(((bonuses[key] ?? 0) + value * MATERIAL_TIERS[tier].mult) * 10) / 10;
        }
      }
      return { tier, count, bonuses, next: SET_BONUSES.find((s) => count < s.pieces)?.pieces };
    });
}
export const setName = (tier: number) => Object.values(MATERIAL_NAMES).map((names) => names[tier]).join(" / ");

// quantos degraus estão liberados nesse nível (1 a 5)
export const tiersUnlocked = (level: number) => MATERIAL_TIERS.filter((t) => level >= t.level).length;

// por que o herói não pode usar o item (null = pode). Item com classe é só dela; o material pede nível
export function equipLock(hero: HeroId, level: number, item: { cls?: HeroClass; level?: number }): string | null {
  if (item.cls && item.cls !== heroClass(hero)) return `Só ${CLASS_INFO[item.cls].name}`;
  if ((item.level ?? 1) > level) return `Nível ${item.level}`;
  return null;
}
export const canEquip = (hero: HeroId, level: number, item: { cls?: HeroClass; level?: number }) => !equipLock(hero, level, item);

export type HandSlot = "arma" | "secundaria";
export type BodySlot = "cabeca" | "peito" | "luvas" | "botas";

export interface ItemState {
  id: number;
  name: string;
  slot: ItemSlot;
  model?: string; // modelo 3D (client/public/models/items/<model>.glb) para o chão e o ícone
  cls?: HeroClass; // só essa classe pode equipar (e os bônus valem +25%)
  rarity: Rarity;
  bonuses: Partial<Stats>;
  material?: string;
  level?: number; // nível mínimo para equipar (vem do material)
  passive?: PassiveId; // só nos míticos
  upgrade?: number; // melhorias feitas no ferreiro (0 a UPGRADE_MAX)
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
  gold: number; // ouro (moeda do mercado)
  attributes: Attributes; // pontos de status já gastos
  // o que aparece no corpo (vai para todos os jogadores; `equipment` só vai para o dono).
  // Mãos: modelo e raridade. cabeca/peito: tem algo equipado? (sem nada, o herói parece um mendigo)
  held: Partial<Record<HandSlot, { model: string; rarity: Rarity; upgrade?: number; material?: string }>> & {
    cabeca?: boolean;
    peito?: boolean;
    parts?: Partial<Record<BodySlot, string>>; // material do que cobre cada parte do corpo (cor)
  };
  ult: number; // carga da super magia (0..ULT_MAX)
  ultActive: boolean;
  dashReady: number; // 0..1 (1 = pronto)
  abilityQ: number; // 0..1 (1 = pronta)
  abilityE: number;
  dashing: boolean;
  respawnIn: number; // segundos até renascer no acampamento (0 = vivo)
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

// baú no mapa: tier 1 = madeira, 2 = reforçado, 3 = dourado (loot melhor nas áreas perigosas)
export interface ChestState {
  id: number;
  x: number;
  y: number;
  tier: 1 | 2 | 3;
  open: boolean;
}

export interface EnemyShotState {
  id: number;
  kind: "esporo" | "pedra";
  x: number;
  y: number;
}

export interface ProjectileState {
  id: number;
  kind: "arcano" | "fogo" | "adaga" | "flecha";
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
  model?: string; // modelo 3D do item (ver ItemState.model)
  material?: string; // cor do item no chão
  x: number;
  y: number;
}

// efeitos de um tick só (explosão, raio caindo, etc.)
export interface FxEvent {
  kind: "explosao" | "raio" | "nova" | "meteoro" | "aviso" | "impacto" | "dash" | "ult" | "golpe" | "giro" | "investida" | "rolamento" | "lancar" | "linha" | "bau" | "ouro" | "flechas";
  amount?: number; // "ouro": quanto o jogador `owner` ganhou
  x: number;
  y: number;
  radius?: number;
  delay?: number; // "aviso": segundos até o impacto
  owner?: string; // jogador que fez (para tocar a animação de ataque dele)
  angle?: number; // direção do golpe em radianos no mapa
  anim?: AbilityKey; // qual habilidade (basic/q/e) — o cliente escolhe a animação
  enemyId?: number; // monstro que está atacando (para a animação de ataque dele)
  length?: number; // "linha": comprimento do aviso de investida (px)
}

// mensagens (loot, magia nova). playerId "*" = para todos
export interface Notice {
  playerId: string;
  text: string;
  rarity?: Rarity;
}

export interface Snapshot {
  elapsed: number; // segundos desde o começo da rodada
  phase: number; // fase da partida (1, 2, 3...): sobe a cada chefe derrotado
  mobsLeft: number; // monstros que faltam para o chefe aparecer
  nextRoomIn: number; // s até a troca de sala (0 = não está trocando)
  players: PlayerState[];
  enemies: EnemyState[];
  projectiles: ProjectileState[];
  gems: GemState[];
  orbs: OrbState[];
  drops: DropState[];
  chests: ChestState[];
  enemyShots: EnemyShotState[];
  boss: BossState | null;
  fx: FxEvent[];
  notices: Notice[];
}

// Eventos que o CLIENTE manda para o SERVIDOR
export interface ClientToServer {
  join: (name: string, hero: HeroId | undefined, password: string) => void; // nome novo cria a conta
  // mercado online: o ack devolve os anúncios atualizados
  market: (ack: (listings: MarketListing[]) => void) => void;
  marketList: (itemId: number, price: number, ack: (listings: MarketListing[]) => void) => void;
  marketBuy: (listingId: number, ack: (listings: MarketListing[]) => void) => void;
  marketCancel: (listingId: number, ack: (listings: MarketListing[]) => void) => void;
  input: (input: InputState) => void;
  equip: (itemId: number, slot?: EquipSlot) => void; // da mochila para o corpo (troca se ocupado)
  unequip: (slot: EquipSlot) => void; // do corpo para a mochila
  discard: (itemId: number) => void; // joga fora um item da mochila
  // mercador: o ack devolve o que está à venda
  shop: (ack: (stock: ItemState[]) => void) => void;
  buy: (itemId: number, ack: (stock: ItemState[]) => void) => void;
  sell: (itemId: number) => void; // vende um item da mochila
  sellMany: (itemIds: number[]) => void; // vende vários de uma vez
  upgrade: (itemId: number) => void; // ferreiro: melhora uma arma equipada ou da mochila
  attribute: (key: AttrKey) => void; // gasta um ponto de status
  attributeReset: () => void; // devolve todos os pontos de status
  // medidor de ping (só diagnóstico): o servidor chama `ack` na hora e o cliente mede o tempo de ida e volta.
  // O nome não é "ping" porque ping/pong são do próprio Engine.io.
  // O ack devolve o relógio do servidor (Date.now()) para o cliente medir a idade dos snapshots.
  latency: (clientTime: number, ack: (serverTime?: number) => void) => void;
}

// Eventos que o SERVIDOR manda para o CLIENTE
export interface ServerToClient {
  welcome: (playerId: string) => void;
  joinError: (message: string) => void; // não entrou (senha errada...) ou a conta entrou em outro lugar
  // texto JSON no formato WireSnapshot (shared/src/wire.ts): delta por cliente.
  // O cliente decodifica em net.ts (`onSnapshot`) e o jogo recebe o `Snapshot` de sempre.
  snapshot: (data: string) => void;
}
