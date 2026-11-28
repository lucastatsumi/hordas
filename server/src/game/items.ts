// Dono: Amigo B (gameplay: itens e inventário)
// Para um item novo: adicione uma linha em ITEM_BASES (com o slot onde ele é equipado).
import {
  BAG_SIZE,
  RARITY_INFO,
  SLOT_INFO,
  type EquipSlot,
  type ItemSlot,
  type ItemState,
  type Rarity,
  type StatKey,
  type Stats,
} from "../../../shared/src/protocol";
import type { Player, World } from "./types";

const ITEM_BASES: { name: string; slot: ItemSlot; stat: StatKey; base: number }[] = [
  { name: "Cajado de Carvalho", slot: "arma", stat: "power", base: 10 },
  { name: "Varinha Rúnica", slot: "arma", stat: "crit", base: 4 },
  { name: "Escudo de Casca", slot: "secundaria", stat: "armor", base: 5 },
  { name: "Grimório Veloz", slot: "secundaria", stat: "haste", base: 7 },
  { name: "Capuz do Olho Afiado", slot: "cabeca", stat: "crit", base: 3 },
  { name: "Elmo de Ferro", slot: "cabeca", stat: "maxHp", base: 12 },
  { name: "Manto de Couro", slot: "peito", stat: "armor", base: 6 },
  { name: "Túnica de Musgo", slot: "peito", stat: "regen", base: 0.5 },
  { name: "Luvas Ligeiras", slot: "luvas", stat: "haste", base: 7 },
  { name: "Botas Velozes", slot: "botas", stat: "moveSpeed", base: 12 },
  { name: "Amuleto da Vida", slot: "amuleto", stat: "maxHp", base: 15 },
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
  return { id: world.nextId(), name: base.name, slot: base.slot, rarity, bonuses };
}

// ---------- inventário ----------
// Só os itens EQUIPADOS somam nos atributos. A mochila só guarda.

function applyBonuses(p: Player, item: ItemState, sign: 1 | -1) {
  for (const [k, v] of Object.entries(item.bonuses) as [StatKey, number][]) {
    p.stats[k] = round1(p.stats[k] + v * sign);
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

// Item pego do chão: equipa se o lugar estiver vazio, senão vai para a mochila
export function pickupItem(p: Player, item: ItemState): PickupResult {
  const slot = defaultSlot(p, item);
  if (!p.equipment[slot]) {
    p.equipment[slot] = item;
    applyBonuses(p, item, 1);
    if (item.bonuses.maxHp) p.hp += item.bonuses.maxHp; // cura só ao pegar (não dá para repetir trocando)
    return "equipado";
  }
  if (p.bag.length >= BAG_SIZE) return "cheia";
  p.bag.push(item);
  return "mochila";
}

// Da mochila para o corpo. Se já tiver algo no lugar, troca (o antigo volta para a mochila)
export function equipItem(p: Player, itemId: number, slot?: EquipSlot) {
  const index = p.bag.findIndex((it) => it.id === itemId);
  if (index < 0) return;
  const item = p.bag[index];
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
