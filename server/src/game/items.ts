// Dono: Amigo B (gameplay: itens e inventário)
// Para um item novo: adicione uma linha em ITEM_BASES (com o slot onde ele é equipado).
import {
  BAG_SIZE,
  RARITY_INFO,
  SLOT_INFO,
  canEquip,
  heroClass,
  type EquipSlot,
  type HeroClass,
  type ItemSlot,
  type ItemState,
  type Rarity,
  type StatKey,
  type Stats,
} from "../../../shared/src/protocol";
import type { Player, World } from "./types";

// model = arquivo em client/public/models/items (aparece no chão e no inventário).
// cls = única classe que pode equipar (+25% nos bônus). Sem cls, todos usam.
const ITEM_BASES: { name: string; slot: ItemSlot; stat: StatKey; base: number; model?: string; cls?: HeroClass }[] = [
  // armas de guerreiro
  { name: "Espada Curta", slot: "arma", stat: "power", base: 10, model: "sword_1handed", cls: "guerreiro" },
  { name: "Montante", slot: "arma", stat: "power", base: 13, model: "sword_2handed", cls: "guerreiro" },
  { name: "Machado de Mão", slot: "arma", stat: "crit", base: 4, model: "axe_1handed", cls: "guerreiro" },
  { name: "Machado de Guerra", slot: "arma", stat: "power", base: 12, model: "axe_2handed", cls: "guerreiro" },
  { name: "Martelo de Guerra", slot: "arma", stat: "maxHp", base: 14, model: "hammer", cls: "guerreiro" },
  { name: "Lança", slot: "arma", stat: "power", base: 9, model: "spear", cls: "guerreiro" },
  // armas de mago
  { name: "Cajado de Carvalho", slot: "arma", stat: "power", base: 10, model: "staff", cls: "mago" },
  { name: "Varinha Rúnica", slot: "arma", stat: "crit", base: 4, model: "wand", cls: "mago" },
  { name: "Foice Sombria", slot: "arma", stat: "power", base: 12, model: "scythe", cls: "mago" },
  // armas de ladino
  { name: "Adaga Afiada", slot: "arma", stat: "crit", base: 5, model: "dagger", cls: "ladino" },
  { name: "Besta Leve", slot: "arma", stat: "haste", base: 7, model: "crossbow_1handed", cls: "ladino" },
  { name: "Arco de Madeira", slot: "arma", stat: "haste", base: 8, model: "wooden_bow", cls: "ladino" },
  // mão secundária
  { name: "Escudo Redondo", slot: "secundaria", stat: "armor", base: 5, model: "shield_round", cls: "guerreiro" },
  { name: "Escudo de Brasão", slot: "secundaria", stat: "armor", base: 6, model: "shield_badge_color", cls: "guerreiro" },
  { name: "Escudo Espinhoso", slot: "secundaria", stat: "power", base: 7, model: "shield_spikes", cls: "guerreiro" },
  { name: "Escudo Celta", slot: "secundaria", stat: "maxHp", base: 14, model: "shield_celtic", cls: "guerreiro" },
  { name: "Grimório Veloz", slot: "secundaria", stat: "haste", base: 7, model: "spellbook_closed", cls: "mago" },
  { name: "Aljava", slot: "secundaria", stat: "crit", base: 3, model: "quiver", cls: "ladino" },
  // armaduras e acessórios (servem para todos)
  { name: "Coroa Antiga", slot: "cabeca", stat: "crit", base: 3, model: "crown" },
  { name: "Elmo de Ferro", slot: "cabeca", stat: "maxHp", base: 12 },
  { name: "Armadura de Couro", slot: "peito", stat: "moveSpeed", base: 10, model: "armor_leather" },
  { name: "Cota de Malha", slot: "peito", stat: "armor", base: 6, model: "armor_metal" },
  { name: "Armadura Dourada", slot: "peito", stat: "maxHp", base: 18, model: "armor_golden" },
  { name: "Luvas Ligeiras", slot: "luvas", stat: "haste", base: 7, model: "glove" },
  { name: "Botas Velozes", slot: "botas", stat: "moveSpeed", base: 12 },
  { name: "Colar da Vida", slot: "amuleto", stat: "maxHp", base: 15, model: "necklace" },
  { name: "Coração de Musgo", slot: "amuleto", stat: "regen", base: 0.5 },
  { name: "Anel do Poder", slot: "anel", stat: "power", base: 8 },
  { name: "Anel Ímã", slot: "anel", stat: "pickup", base: 25 },
];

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

export function rollItem(world: World, minRarity: Rarity = "comum"): ItemState {
  const rarity = rollRarity(minRarity);
  const mult = RARITY_INFO[rarity].mult;
  const base = ITEM_BASES[Math.floor(Math.random() * ITEM_BASES.length)];
  const bonuses: Partial<Stats> = { [base.stat]: round1(base.base * mult) };

  // épico e lendário ganham um segundo atributo
  if (rarity === "epico" || rarity === "lendario") {
    const others = ITEM_BASES.filter((b) => b.stat !== base.stat);
    const extra = others[Math.floor(Math.random() * others.length)];
    bonuses[extra.stat] = round1(extra.base * mult * 0.5);
  }
  return { id: world.nextId(), name: base.name, slot: base.slot, rarity, bonuses, model: base.model, cls: base.cls };
}

// ---------- inventário ----------
// Só os itens EQUIPADOS somam nos atributos. A mochila só guarda.

// item da classe do herói vale +25% (o herói não muda durante a partida, então tirar = colocar ao contrário)
export const classBonus = (p: Player, item: ItemState) => (item.cls && item.cls === heroClass(p.hero) ? 1.25 : 1);

function applyBonuses(p: Player, item: ItemState, sign: 1 | -1) {
  const mult = classBonus(p, item);
  for (const [k, v] of Object.entries(item.bonuses) as [StatKey, number][]) {
    p.stats[k] = round1(p.stats[k] + v * mult * sign);
  }
  p.hp = Math.min(p.hp, p.stats.maxHp);
}

// onde o item entra: o slot dele, ou o primeiro anel livre
function defaultSlot(p: Player, item: ItemState): EquipSlot {
  if (item.slot !== "anel") return item.slot;
  if (!p.equipment.anel1) return "anel1";
  if (!p.equipment.anel2) return "anel2";
  return "anel1";
}

export type PickupResult = "equipado" | "mochila" | "cheia";

// Item pego do chão: equipa se o lugar estiver vazio (e a classe puder usar), senão vai para a mochila
export function pickupItem(p: Player, item: ItemState): PickupResult {
  const slot = defaultSlot(p, item);
  if (!p.equipment[slot] && canEquip(p.hero, item)) {
    p.equipment[slot] = item;
    applyBonuses(p, item, 1);
    if (item.bonuses.maxHp) p.hp += item.bonuses.maxHp * classBonus(p, item); // cura só ao pegar (não dá para repetir trocando)
    return "equipado";
  }
  if (p.bag.length >= BAG_SIZE) return "cheia";
  p.bag.push(item);
  return "mochila";
}

// Da mochila para o corpo. Se já tiver algo no lugar, troca (o antigo volta para a mochila)
// Retorna false se a classe do herói não puder usar o item
export function equipItem(p: Player, itemId: number, slot?: EquipSlot): boolean {
  const index = p.bag.findIndex((it) => it.id === itemId);
  if (index < 0) return true;
  const item = p.bag[index];
  if (!canEquip(p.hero, item)) return false;
  const target = slot && SLOT_INFO[slot]?.accepts === item.slot ? slot : defaultSlot(p, item);
  const old = p.equipment[target];
  if (old) {
    applyBonuses(p, old, -1);
    p.bag[index] = old;
  } else {
    p.bag.splice(index, 1);
  }
  p.equipment[target] = item;
  applyBonuses(p, item, 1);
  return true;
}

// Do corpo para a mochila. Retorna false se a mochila estiver cheia
export function unequipItem(p: Player, slot: EquipSlot): boolean {
  const item = p.equipment[slot];
  if (!item) return true;
  if (p.bag.length >= BAG_SIZE) return false;
  delete p.equipment[slot];
  applyBonuses(p, item, -1);
  p.bag.push(item);
  return true;
}

export function discardItem(p: Player, itemId: number) {
  p.bag = p.bag.filter((it) => it.id !== itemId);
}
