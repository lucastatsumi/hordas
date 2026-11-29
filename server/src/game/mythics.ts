// Dono: B — Leo (gameplay: itens míticos)
// Armas, mãos secundárias e armaduras por classe, cada uma com uma passiva única (PASSIVES em protocol.ts).
// Caem de chefe ou são comprados no mercador por um preço alto.
// Os efeitos das passivas ficam onde a ação acontece: spells.ts (dano), players.ts (apanhar, correr) e heroes.ts.
import { MYTHIC_LEVEL, type HeroClass, type ItemSlot, type ItemState, type PassiveId, type Stats } from "../../../shared/src/protocol";
import { nextItemId } from "./itemId";
import type { Player } from "./types";

interface Mythic {
  name: string;
  cls: HeroClass;
  slot: ItemSlot;
  material: string;
  model: string;
  passive: PassiveId;
  bonuses: Partial<Stats>;
}

export const MYTHICS: Mythic[] = [
  // armas e mãos secundárias
  { name: "Ceifadora Rubra", cls: "guerreiro", slot: "arma", material: "Ferro de Sangue", model: "axe_2handed", passive: "sede", bonuses: { power: 110, maxHp: 60 } },
  { name: "Muralha Imortal", cls: "guerreiro", slot: "secundaria", material: "Adamantio Ancestral", model: "shield_badge_color", passive: "bastiao", bonuses: { armor: 40, maxHp: 120 } },
  { name: "Cajado do Inverno", cls: "mago", slot: "arma", material: "Gelo Eterno", model: "staff", passive: "inverno", bonuses: { power: 120, crit: 10 } },
  { name: "Grimório do Eco", cls: "mago", slot: "secundaria", material: "Pergaminho Astral", model: "spellbook_closed", passive: "eco", bonuses: { haste: 45, power: 40 } },
  { name: "Presa da Víbora", cls: "ladino", slot: "arma", material: "Presa de Serpente", model: "dagger", passive: "veneno", bonuses: { power: 90, crit: 22 } },
  { name: "Adaga Fantasma", cls: "ladino", slot: "secundaria", material: "Aço Espectral", model: "dagger", passive: "tripla", bonuses: { haste: 35, power: 35 } },
  { name: "Arco do Caçador", cls: "arqueiro", slot: "arma", material: "Madeira Lunar", model: "wooden_bow", passive: "cacador", bonuses: { power: 110, crit: 15 } },
  { name: "Aljava Infernal", cls: "arqueiro", slot: "secundaria", material: "Couro Infernal", model: "quiver", passive: "explosiva", bonuses: { crit: 18, haste: 30 } },
  // armaduras
  { name: "Couraça do Titã", cls: "guerreiro", slot: "peito", material: "Pedra de Titã", model: "armor_golden", passive: "titan", bonuses: { armor: 55, maxHp: 160 } },
  { name: "Manto Astral", cls: "mago", slot: "peito", material: "Seda Estelar", model: "armor_leather", passive: "escudo", bonuses: { armor: 25, maxHp: 90, power: 30 } },
  { name: "Couro das Sombras", cls: "ladino", slot: "peito", material: "Pele de Sombra", model: "armor_leather", passive: "esquiva", bonuses: { armor: 30, maxHp: 90, crit: 10 } },
  { name: "Cota do Vento", cls: "arqueiro", slot: "peito", material: "Pena de Grifo", model: "armor_metal", passive: "vento", bonuses: { armor: 30, maxHp: 90, moveSpeed: 30 } },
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
    material: m.material,
    level: MYTHIC_LEVEL,
    passive: m.passive,
  };
}

// míticos salvos antes de terem material
export function completeMythic(item: ItemState | undefined) {
  if (item?.passive && !item.material) item.material = MYTHICS.find((m) => m.passive === item.passive)?.material;
}

export const hasPassive = (p: Player, id: PassiveId) => Object.values(p.equipment).some((item) => item?.passive === id);
