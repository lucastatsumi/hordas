// Dono: B — Leo (gameplay: itens míticos)
// Cada classe tem um mítico para cada peça (arma, mão secundária, cabeça, peito, luvas, botas, amuleto e anel),
// cada um com uma passiva única (PASSIVES em protocol.ts). Todos existem nos 5 degraus de material: o degrau
// segue o nível de quem ganha ou compra. Caem de chefe ou são comprados no mercador por um preço alto.
// Os efeitos das passivas ficam onde a ação acontece: spells.ts (dano), players.ts (apanhar, correr),
// heroes.ts (ataques e recargas) e progression.ts (ao matar).
import {
  MATERIAL_NAMES,
  MATERIAL_TIERS,
  tiersUnlocked,
  type HeroClass,
  type ItemSlot,
  type ItemState,
  type MaterialFamily,
  type PassiveId,
  type StatKey,
  type Stats,
} from "../../../shared/src/protocol";
import { nextItemId } from "./itemId";
import type { Player } from "./types";

interface Mythic {
  name: string;
  cls: HeroClass;
  slot: ItemSlot;
  made: MaterialFamily;
  model?: string;
  passive: PassiveId;
  bonuses: Partial<Stats>; // no 4º degrau; os outros crescem ou encolhem por TIER_POWER
}

const TIER_POWER = [0.45, 0.65, 0.85, 1.1, 1.4];

const m = (cls: HeroClass, slot: ItemSlot, name: string, made: MaterialFamily, passive: PassiveId, bonuses: Partial<Stats>, model?: string): Mythic => ({
  cls,
  slot,
  name,
  made,
  passive,
  bonuses,
  model,
});

export const MYTHICS: Mythic[] = [
  // guerreiro
  m("guerreiro", "arma", "Ceifadora Rubra", "metal", "sede", { power: 110, maxHp: 60 }, "axe_2handed"),
  m("guerreiro", "secundaria", "Muralha Imortal", "metal", "bastiao", { armor: 40, maxHp: 120 }, "shield_badge_color"),
  m("guerreiro", "cabeca", "Elmo do Carrasco", "metal", "carrasco", { armor: 25, power: 30 }, "crown"),
  m("guerreiro", "peito", "Couraça do Titã", "metal", "titan", { armor: 55, maxHp: 160 }, "armor_golden"),
  m("guerreiro", "luvas", "Manoplas do Colosso", "metal", "colosso", { power: 35, crit: 8 }, "glove"),
  m("guerreiro", "botas", "Grevas do Avanço", "metal", "grevas", { moveSpeed: 35, armor: 18 }),
  m("guerreiro", "amuleto", "Medalhão do Campeão", "joia", "campeao", { maxHp: 120, regen: 2 }, "necklace"),
  m("guerreiro", "anel", "Anel da Fúria", "joia", "furia", { power: 35, maxHp: 40 }),
  // mago
  m("mago", "arma", "Cajado do Inverno", "madeira", "inverno", { power: 120, crit: 10 }, "staff"),
  m("mago", "secundaria", "Grimório do Eco", "couro", "eco", { haste: 45, power: 40 }, "spellbook_closed"),
  m("mago", "cabeca", "Coroa do Arquimago", "joia", "arquimago", { power: 45, haste: 20 }, "crown"),
  m("mago", "peito", "Manto Astral", "couro", "escudo", { armor: 25, maxHp: 90, power: 30 }, "armor_leather"),
  m("mago", "luvas", "Luvas Incandescentes", "couro", "combustao", { power: 35, haste: 15 }, "glove"),
  m("mago", "botas", "Passos do Éter", "couro", "eter", { moveSpeed: 35, power: 25 }),
  m("mago", "amuleto", "Olho do Vazio", "joia", "vazio", { power: 45, maxHp: 50 }, "necklace"),
  m("mago", "anel", "Anel do Tempo", "joia", "tempo", { haste: 30, power: 20 }),
  // ladino
  m("ladino", "arma", "Presa da Víbora", "metal", "veneno", { power: 90, crit: 22 }, "dagger"),
  m("ladino", "secundaria", "Adaga Fantasma", "metal", "tripla", { haste: 35, power: 35 }, "dagger"),
  m("ladino", "cabeca", "Máscara do Assassino", "couro", "assassino", { crit: 18, power: 25 }, "crown"),
  m("ladino", "peito", "Couro das Sombras", "couro", "esquiva", { armor: 30, maxHp: 90, crit: 10 }, "armor_leather"),
  m("ladino", "luvas", "Dedos do Gatuno", "couro", "ligeiros", { haste: 20, crit: 12 }, "glove"),
  m("ladino", "botas", "Botas do Vulto", "couro", "vulto", { moveSpeed: 45, crit: 8 }),
  m("ladino", "amuleto", "Bolsa do Ladrão", "joia", "ladrao", { pickup: 80, power: 30 }, "necklace"),
  m("ladino", "anel", "Anel da Emboscada", "joia", "emboscada", { crit: 14, power: 25 }),
  // arqueiro
  m("arqueiro", "arma", "Arco do Caçador", "madeira", "cacador", { power: 110, crit: 15 }, "wooden_bow"),
  m("arqueiro", "secundaria", "Aljava Infernal", "couro", "explosiva", { crit: 18, haste: 30 }, "quiver"),
  m("arqueiro", "cabeca", "Capuz do Falcão", "couro", "falcao", { crit: 12, power: 35 }, "crown"),
  m("arqueiro", "peito", "Cota do Vento", "metal", "vento", { armor: 30, maxHp: 90, moveSpeed: 30 }, "armor_metal"),
  m("arqueiro", "luvas", "Luvas do Atirador", "couro", "certeiro", { crit: 14, haste: 18 }, "glove"),
  m("arqueiro", "botas", "Botas do Batedor", "couro", "batedor", { moveSpeed: 45, haste: 15 }),
  m("arqueiro", "amuleto", "Presa do Lobo", "joia", "lobo", { power: 35, maxHp: 60 }, "necklace"),
  m("arqueiro", "anel", "Anel da Mira", "joia", "mira", { crit: 12, power: 30 }),
];

// um mítico qualquer daquela classe, no melhor material que o nível libera
export function makeMythic(cls: HeroClass, level: number): ItemState {
  const options = MYTHICS.filter((x) => x.cls === cls);
  return buildMythic(options[Math.floor(Math.random() * options.length)].passive, tiersUnlocked(level) - 1);
}

// o mítico que tem essa passiva, no degrau `tier` (0 a 4)
export function buildMythic(passive: PassiveId, tier: number): ItemState {
  const def = MYTHICS.find((x) => x.passive === passive)!;
  const material = MATERIAL_NAMES[def.made][tier];
  const bonuses: Partial<Stats> = {};
  for (const [key, value] of Object.entries(def.bonuses) as [StatKey, number][]) bonuses[key] = Math.round(value * TIER_POWER[tier] * 10) / 10;
  return {
    id: nextItemId(),
    name: `${def.name} de ${material}`,
    slot: def.slot,
    rarity: "mitico",
    bonuses,
    model: def.model,
    cls: def.cls,
    material,
    level: MATERIAL_TIERS[tier].level,
    passive: def.passive,
  };
}

// míticos salvos antes de terem material
export function completeMythic(item: ItemState | undefined) {
  if (!item?.passive || item.material) return;
  const def = MYTHICS.find((x) => x.passive === item.passive);
  if (def) item.material = MATERIAL_NAMES[def.made][tiersUnlocked(item.level ?? 1) - 1];
}

export const hasPassive = (p: Player, id: PassiveId) => Object.values(p.equipment).some((item) => item?.passive === id);
