// Dono: B — Leo (gameplay: mercador do acampamento)
// O NPC vende itens (estoque novo a cada sala). Vender o que está na mochila vale em qualquer lugar.
// Tudo é conferido no servidor.
import {
  BAG_SIZE,
  MERCHANT,
  MERCHANT_RANGE,
  buyPrice,
  equipLock,
  tiersUnlocked,
  sellPrice,
  heroClass,
  MATERIAL_TIERS,
  type HeroClass,
  type ItemState,
} from "../../../shared/src/protocol";
import { rollItem } from "./items";
import { MYTHICS, buildMythic } from "./mythics";
import type { Player, World } from "./types";

// quantos itens de cada grupo ficam à venda (undefined = serve para todas as classes)
const STOCK: (HeroClass | undefined)[] = ["guerreiro", "mago", "ladino", "arqueiro", undefined].flatMap(
  (cls) => Array<HeroClass | undefined>(3).fill(cls as HeroClass | undefined),
);

// o mercador não vende lendário (esses só caindo de monstro e baú), mas vende os míticos, bem caros
function stockItem(world: World, cls: HeroClass | undefined): ItemState {
  let item = rollItem(world, "comum", world.shopLevel);
  for (let i = 0; i < 400 && (item.cls !== cls || item.rarity === "lendario"); i++) item = rollItem(world, "comum", world.shopLevel);
  return item;
}

const topLevel = (world: World) => Math.max(1, ...[...world.players.values()].map((p) => p.level));

// os materiais da loja acompanham o maior nível de quem está jogando
export function makeStock(world: World) {
  world.shopLevel = topLevel(world);
  // os míticos ficam todos guardados (cada um nos 5 materiais); cada jogador vê os dele (shopFor)
  const mythics = MYTHICS.flatMap((m) => MATERIAL_TIERS.map((_, tier) => buildMythic(m.passive, tier)));
  return [...STOCK.map((cls) => stockItem(world, cls)), ...mythics];
}

// o que um jogador vê: a mercadoria comum e os míticos da classe dele, no material que o nível libera
export function shopFor(world: World, p: Player): ItemState[] {
  const level = MATERIAL_TIERS[tiersUnlocked(p.level) - 1].level;
  return world.shop.filter((it) => it.rarity !== "mitico" || (it.cls === heroClass(p.hero) && it.level === level));
}

// alguém liberou um material novo: a loja renova a mercadoria
export function refreshStock(world: World) {
  if (tiersUnlocked(topLevel(world)) > tiersUnlocked(world.shopLevel)) world.shop = makeStock(world);
}

export const nearMerchant = (p: Player) => p.alive && Math.hypot(p.x - MERCHANT.x, p.y - MERCHANT.y) <= MERCHANT_RANGE;

// as duas devolvem o aviso para mostrar ao jogador
export function buyItem(world: World, p: Player, itemId: number): string {
  if (!nearMerchant(p)) return "🛒 Chegue perto do mercador.";
  const index = world.shop.findIndex((it) => it.id === itemId);
  if (index < 0) return "🛒 Esse item já foi vendido.";
  const item = world.shop[index];
  const price = buyPrice(item);
  const lock = equipLock(p.hero, p.level, item);
  if (lock) return `🔒 Você não pode usar esse item: ${lock}`;
  if (p.gold < price) return "🪙 Ouro insuficiente.";
  if (p.bag.length >= BAG_SIZE) return "🎒 Mochila cheia!";
  p.gold -= price;
  p.bag.push(item); // vai para a mochila: equipar é com o jogador
  // repõe a prateleira
  world.shop[index] = item.passive ? buildMythic(item.passive, tiersUnlocked(item.level ?? 1) - 1) : stockItem(world, item.cls);
  return `🛒 Comprou ${item.name} por 🪙 ${price}`;
}

// vender dá para fazer de qualquer lugar (botão no inventário ou na janela do mercador)
export function sellItems(p: Player, itemIds: number[]): string {
  if (!p.alive) return "💀 Você precisa estar de pé para vender.";
  const wanted = new Set(itemIds);
  const sold = p.bag.filter((it) => wanted.has(it.id));
  if (!sold.length) return "🛒 Nenhum desses itens está na mochila.";
  p.bag = p.bag.filter((it) => !wanted.has(it.id));
  const price = sold.reduce((sum, it) => sum + sellPrice(it), 0);
  p.gold += price;
  return `🪙 Vendeu ${sold.length} ${sold.length === 1 ? "item" : "itens"} por ${price}`;
}

export function sellItem(p: Player, itemId: number): string {
  if (!p.alive) return "💀 Você precisa estar de pé para vender.";
  const index = p.bag.findIndex((it) => it.id === itemId);
  if (index < 0) return "🛒 Esse item não está na mochila.";
  const [item] = p.bag.splice(index, 1);
  const price = sellPrice(item);
  p.gold += price;
  return `🪙 Vendeu ${item.name} por ${price}`;
}
