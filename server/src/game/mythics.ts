// Dono: B — Leo (gameplay: itens míticos)
// Dois por classe, cada um com uma passiva única (PASSIVES em protocol.ts). Caem de chefe ou são
// comprados no mercador por um preço alto.
// Os efeitos das passivas ficam onde a ação acontece: spells.ts (dano), players.ts (apanhar) e heroes.ts (ataques).
import { MYTHIC_LEVEL, type HeroClass, type ItemSlot, type ItemState, type PassiveId, type Stats } from "../../../shared/src/protocol";
import { nextItemId } from "./itemId";
import type { Player } from "./types";

export const MYTHICS: { name: string; cls: HeroClass; slot: ItemSlot; model: string; passive: PassiveId; bonuses: Partial<Stats> }[] = [
  { name: "Ceifadora Rubra", cls: "guerreiro", slot: "arma", model: "axe_2handed", passive: "sede", bonuses: { power: 110, maxHp: 60 } },
  { name: "Muralha Imortal", cls: "guerreiro", slot: "secundaria", model: "shield_badge_color", passive: "bastiao", bonuses: { armor: 40, maxHp: 120 } },
  { name: "Cajado do Inverno", cls: "mago", slot: "arma", model: "staff", passive: "inverno", bonuses: { power: 120, crit: 10 } },
  { name: "Grimório do Eco", cls: "mago", slot: "secundaria", model: "spellbook_closed", passive: "eco", bonuses: { haste: 45, power: 40 } },
  { name: "Presa da Víbora", cls: "ladino", slot: "arma", model: "dagger", passive: "veneno", bonuses: { power: 90, crit: 22 } },
  { name: "Adaga Fantasma", cls: "ladino", slot: "secundaria", model: "dagger", passive: "tripla", bonuses: { haste: 35, power: 35 } },
  { name: "Arco do Caçador", cls: "arqueiro", slot: "arma", model: "wooden_bow", passive: "cacador", bonuses: { power: 110, crit: 15 } },
  { name: "Aljava Infernal", cls: "arqueiro", slot: "secundaria", model: "quiver", passive: "explosiva", bonuses: { crit: 18, haste: 30 } },
];

// um mítico qualquer daquela classe
export function makeMythic(cls: HeroClass): ItemState {
  const options = MYTHICS.filter((m) => m.cls === cls);
  return buildMythic(options[Math.floor(Math.random() * options.length)].passive);
}

// o mítico que tem essa passiva
export function buildMythic(passive: PassiveId): ItemState {
  const m = MYTHICS.find((x) => x.passive === passive)!;
  return {
    id: nextItemId(),
    name: m.name,
    slot: m.slot,
    rarity: "mitico",
    bonuses: { ...m.bonuses },
    model: m.model,
    cls: m.cls,
    level: MYTHIC_LEVEL,
    passive: m.passive,
  };
}

export const hasPassive = (p: Player, id: PassiveId) => Object.values(p.equipment).some((item) => item?.passive === id);
