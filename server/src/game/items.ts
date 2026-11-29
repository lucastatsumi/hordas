// Dono: Amigo B (gameplay: itens e inventário)
// Para um item novo: adicione uma linha em ITEM_BASES (com o slot onde ele é equipado).
import {
  BAG_SIZE,
  RARITY_INFO,
  SLOT_INFO,
  canEquip,
  heroClass,
  tiersUnlocked,
  MATERIAL_NAMES,
  MATERIAL_TIERS,
  type MaterialFamily,
  type EquipSlot,
  type HeroClass,
  type ItemSlot,
  type ItemState,
  type Rarity,
  type StatKey,
  type Stats,
} from "../../../shared/src/protocol";
import { nextItemId } from "./itemId";
import { refreshSets } from "./sets";
import type { Player, World } from "./types";

// model = arquivo em client/public/models/items (aparece no chão e no inventário).
// cls = única classe que pode equipar (+25% nos bônus). Sem cls, todos usam.
// made = família do material (o nome final fica "Montante de Aço")
const ITEM_BASES: { name: string; slot: ItemSlot; stat: StatKey; base: number; made: MaterialFamily; model?: string; cls?: HeroClass }[] = [
  // armas de guerreiro
  { name: "Espada Curta", slot: "arma", stat: "power", base: 10, made: "metal", model: "sword_1handed", cls: "guerreiro" },
  { name: "Montante", slot: "arma", stat: "power", base: 13, made: "metal", model: "sword_2handed", cls: "guerreiro" },
  { name: "Machadinha", slot: "arma", stat: "crit", base: 4, made: "metal", model: "axe_1handed", cls: "guerreiro" },
  { name: "Machado Pesado", slot: "arma", stat: "power", base: 12, made: "metal", model: "axe_2handed", cls: "guerreiro" },
  { name: "Martelo Pesado", slot: "arma", stat: "maxHp", base: 14, made: "metal", model: "hammer", cls: "guerreiro" },
  { name: "Lança", slot: "arma", stat: "power", base: 9, made: "metal", model: "spear", cls: "guerreiro" },
  // armas de mago
  { name: "Cajado", slot: "arma", stat: "power", base: 10, made: "madeira", model: "staff", cls: "mago" },
  { name: "Varinha Rúnica", slot: "arma", stat: "crit", base: 4, made: "madeira", model: "wand", cls: "mago" },
  { name: "Foice Sombria", slot: "arma", stat: "power", base: 12, made: "metal", model: "scythe", cls: "mago" },
  // armas de ladino
  { name: "Adaga Afiada", slot: "arma", stat: "crit", base: 5, made: "metal", model: "dagger", cls: "ladino" },
  { name: "Punhal Veloz", slot: "arma", stat: "haste", base: 8, made: "metal", model: "dagger", cls: "ladino" },
  // armas de arqueiro
  { name: "Besta Leve", slot: "arma", stat: "power", base: 11, made: "madeira", model: "crossbow_1handed", cls: "arqueiro" },
  { name: "Arco", slot: "arma", stat: "haste", base: 8, made: "madeira", model: "wooden_bow", cls: "arqueiro" },
  // mão secundária
  { name: "Escudo Redondo", slot: "secundaria", stat: "armor", base: 5, made: "metal", model: "shield_round", cls: "guerreiro" },
  { name: "Escudo Brasonado", slot: "secundaria", stat: "armor", base: 6, made: "metal", model: "shield_badge_color", cls: "guerreiro" },
  { name: "Escudo Espinhoso", slot: "secundaria", stat: "power", base: 7, made: "metal", model: "shield_spikes", cls: "guerreiro" },
  { name: "Escudo Celta", slot: "secundaria", stat: "maxHp", base: 14, made: "metal", model: "shield_celtic", cls: "guerreiro" },
  { name: "Grimório Veloz", slot: "secundaria", stat: "haste", base: 7, made: "couro", model: "spellbook_closed", cls: "mago" },
  { name: "Adaga de Aparar", slot: "secundaria", stat: "haste", base: 6, made: "metal", model: "dagger", cls: "ladino" },
  { name: "Aljava", slot: "secundaria", stat: "crit", base: 3, made: "couro", model: "quiver", cls: "arqueiro" },
  // armaduras e acessórios (servem para todos)
  { name: "Coroa Antiga", slot: "cabeca", stat: "crit", base: 3, made: "joia", model: "crown" },
  { name: "Elmo", slot: "cabeca", stat: "maxHp", base: 12, made: "metal" },
  { name: "Armadura Leve", slot: "peito", stat: "moveSpeed", base: 10, made: "couro", model: "armor_leather" },
  { name: "Cota", slot: "peito", stat: "armor", base: 6, made: "metal", model: "armor_metal" },
  { name: "Armadura Real", slot: "peito", stat: "maxHp", base: 18, made: "metal", model: "armor_golden" },
  { name: "Luvas Ligeiras", slot: "luvas", stat: "haste", base: 7, made: "couro", model: "glove" },
  { name: "Botas Velozes", slot: "botas", stat: "moveSpeed", base: 12, made: "couro" },
  { name: "Colar da Vida", slot: "amuleto", stat: "maxHp", base: 15, made: "joia", model: "necklace" },
  { name: "Talismã de Musgo", slot: "amuleto", stat: "regen", base: 0.5, made: "joia" },
  { name: "Anel do Poder", slot: "anel", stat: "power", base: 8, made: "joia" },
  { name: "Anel Ímã", slot: "anel", stat: "pickup", base: 25, made: "joia" },
];

// atributo fixo que todo item daquele lugar tem, além do próprio
const SLOT_STAT: Record<ItemSlot, { stat: StatKey; base: number }> = {
  arma: { stat: "power", base: 5 },
  secundaria: { stat: "armor", base: 2 },
  cabeca: { stat: "armor", base: 1.5 },
  peito: { stat: "armor", base: 3 },
  luvas: { stat: "power", base: 2 },
  botas: { stat: "armor", base: 1 },
  amuleto: { stat: "maxHp", base: 6 },
  anel: { stat: "power", base: 2 },
};

// degrau do material: só os liberados pelo nível, e os melhores saem mais
function rollTier(level: number) {
  const n = tiersUnlocked(level);
  let roll = Math.random() * Array.from({ length: n }, (_, i) => (i + 1) ** 2).reduce((a, b) => a + b, 0);
  for (let i = 0; i < n; i++) {
    roll -= (i + 1) ** 2;
    if (roll <= 0) return i;
  }
  return n - 1;
}

const RARITIES = Object.keys(RARITY_INFO) as Rarity[];

// minRarity: garante raridade mínima (elites, chefões)
export function rollRarity(minRarity: Rarity = "comum"): Rarity {
  const options = RARITIES.slice(RARITIES.indexOf(minRarity));
  const total = options.reduce((s, r) => s + RARITY_INFO[r].weight, 0);
  let roll = Math.random() * total;
  for (const r of options) {
    roll -= RARITY_INFO[r].weight;
    if (roll <= 0) return r;
  }
  return minRarity;
}

const round1 = (n: number) => Math.round(n * 10) / 10;

// level = nível de quem ganhou o item: decide até que material pode sair
export function rollItem(_world: World, minRarity: Rarity = "comum", level = 1): ItemState {
  const rarity = rollRarity(minRarity);
  const mult = RARITY_INFO[rarity].mult;
  const base = ITEM_BASES[Math.floor(Math.random() * ITEM_BASES.length)];
  const tier = rollTier(level);
  const material = MATERIAL_NAMES[base.made][tier];
  const power = MATERIAL_TIERS[tier].mult;
  const bonuses: Partial<Stats> = {};
  const add = (stat: StatKey, value: number) => (bonuses[stat] = round1((bonuses[stat] ?? 0) + value));
  const slot = SLOT_STAT[base.slot];
  add(slot.stat, slot.base * mult * power);
  add(base.stat, base.base * mult * (1 + (power - 1) / 2)); // o atributo próprio cresce com metade da força do material

  // épico e lendário ganham mais um atributo
  if (rarity === "epico" || rarity === "lendario") {
    const others = ITEM_BASES.filter((b) => !(b.stat in bonuses));
    const extra = others[Math.floor(Math.random() * others.length)];
    add(extra.stat, extra.base * mult * 0.5);
  }
  return {
    id: nextItemId(),
    name: `${base.name} de ${material}`,
    slot: base.slot,
    rarity,
    bonuses,
    model: base.model,
    cls: base.cls,
    material,
    level: MATERIAL_TIERS[tier].level,
  };
}

// ---------- inventário ----------
// Só os itens EQUIPADOS somam nos atributos. A mochila só guarda.

// item da classe do herói vale +25% (o herói não muda durante a partida, então tirar = colocar ao contrário)
export const classBonus = (p: Player, item: ItemState) => (item.cls && item.cls === heroClass(p.hero) ? 1.25 : 1);

export function applyBonuses(p: Player, item: ItemState, sign: 1 | -1) {
  const mult = classBonus(p, item);
  for (const [k, v] of Object.entries(item.bonuses) as [StatKey, number][]) {
    // arredonda o bônus antes de somar: pôr e tirar tem de se anular (senão os atributos cresceriam a cada troca)
    p.stats[k] = round1(p.stats[k] + round1(v * mult) * sign);
  }
  p.hp = Math.min(p.hp, p.stats.maxHp);
}

// recoloca o equipamento salvo num herói recém-criado, já com o nível dele (o que não puder usar vai para a mochila)
export function restoreEquipment(p: Player, saved: Player["equipment"]) {
  for (const [slot, item] of Object.entries(saved) as [EquipSlot, ItemState][]) {
    if (!canEquip(p.hero, p.level, item)) {
      p.bag.push(item);
      continue;
    }
    p.equipment[slot] = item;
    applyBonuses(p, item, 1);
  }
  refreshSets(p);
  p.hp = p.stats.maxHp;
}

// onde o item entra: o slot dele, ou o primeiro anel livre
function defaultSlot(p: Player, item: ItemState): EquipSlot {
  if (item.slot !== "anel") return item.slot;
  if (!p.equipment.anel1) return "anel1";
  if (!p.equipment.anel2) return "anel2";
  return "anel1";
}

// há onde guardar o item? (lugar vazio no corpo que ele possa usar, ou espaço na mochila)
export const canCarry = (p: Player, item: ItemState) =>
  p.bag.length < BAG_SIZE || (!p.equipment[defaultSlot(p, item)] && canEquip(p.hero, p.level, item));

export type PickupResult = "equipado" | "mochila" | "cheia";

// Item pego do chão: equipa se o lugar estiver vazio (e a classe puder usar), senão vai para a mochila
export function pickupItem(p: Player, item: ItemState): PickupResult {
  const slot = defaultSlot(p, item);
  if (!p.equipment[slot] && canEquip(p.hero, p.level, item)) {
    p.equipment[slot] = item;
    applyBonuses(p, item, 1);
    if (item.bonuses.maxHp) p.hp += item.bonuses.maxHp * classBonus(p, item); // cura só ao pegar (não dá para repetir trocando)
    refreshSets(p);
    return "equipado";
  }
  if (p.bag.length >= BAG_SIZE) return "cheia";
  p.bag.push(item);
  return "mochila";
}

// Da mochila para o corpo. Se já tiver algo no lugar, troca (o antigo volta para a mochila)
// Retorna false se o herói não puder usar o item (classe ou nível)
export function equipItem(p: Player, itemId: number, slot?: EquipSlot): boolean {
  const index = p.bag.findIndex((it) => it.id === itemId);
  if (index < 0) return true;
  const item = p.bag[index];
  if (!canEquip(p.hero, p.level, item)) return false;
  const target = slot && SLOT_INFO[slot]?.accepts === item.slot ? slot : defaultSlot(p, item);
  const old = p.equipment[target];
  if (old) {
    applyBonuses(p, old, -1);
    p.bag[index] = old;
  } else {
    p.bag.splice(index, 1);
  }
  // a troca é feita sem mexer no conjunto no meio: ele é recalculado no fim
  p.equipment[target] = item;
  applyBonuses(p, item, 1);
  refreshSets(p);
  return true;
}

// Do corpo para a mochila. Retorna false se a mochila estiver cheia
export function unequipItem(p: Player, slot: EquipSlot): boolean {
  const item = p.equipment[slot];
  if (!item) return true;
  if (p.bag.length >= BAG_SIZE) return false;
  delete p.equipment[slot];
  applyBonuses(p, item, -1);
  refreshSets(p);
  p.bag.push(item);
  return true;
}

export function discardItem(p: Player, itemId: number) {
  p.bag = p.bag.filter((it) => it.id !== itemId);
}
