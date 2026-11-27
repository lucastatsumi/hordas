// Dono: Amigo B (gameplay: itens)
// Para um item novo: adicione uma linha em ITEM_BASES.
import { RARITY_INFO, type ItemState, type Rarity, type StatKey, type Stats } from "../../../shared/src/protocol";
import type { Player } from "./types";

const ITEM_BASES: { name: string; stat: StatKey; base: number }[] = [
  { name: "Anel do Poder", stat: "power", base: 8 },
  { name: "Botas Velozes", stat: "moveSpeed", base: 12 },
  { name: "Amuleto da Vida", stat: "maxHp", base: 15 },
  { name: "Escudo de Casca", stat: "armor", base: 5 },
  { name: "Luvas Ligeiras", stat: "haste", base: 7 },
  { name: "Olho Afiado", stat: "crit", base: 3 },
  { name: "Coração de Musgo", stat: "regen", base: 0.5 },
  { name: "Ímã Antigo", stat: "pickup", base: 25 },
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

export function rollItem(minRarity: Rarity = "comum"): ItemState {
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
  return { name: base.name, rarity, bonuses };
}

export function applyItem(p: Player, item: ItemState) {
  for (const [k, v] of Object.entries(item.bonuses) as [StatKey, number][]) {
    p.stats[k] = round1(p.stats[k] + v);
    if (k === "maxHp") p.hp += v;
  }
  p.items.push(item);
}
