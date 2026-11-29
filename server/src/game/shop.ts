// Dono: B — Leo (gameplay: mercador do acampamento)
// O NPC vende itens (estoque novo a cada sala). Vender o que está na mochila vale em qualquer lugar.
// Tudo é conferido no servidor.
import {
  BAG_SIZE,
  MERCHANT,
  MERCHANT_RANGE,
  buyPrice,
  canEquip,
  sellPrice,
  type HeroClass,
  type ItemState,
} from "../../../shared/src/protocol";
import { rollItem } from "./items";
import type { Player, World } from "./types";

// quantos itens de cada grupo ficam à venda (undefined = serve para todas as classes)
const STOCK: (HeroClass | undefined)[] = ["guerreiro", "mago", "ladino", undefined].flatMap(
  (cls) => Array<HeroClass | undefined>(3).fill(cls as HeroClass | undefined),
);

// o mercador não vende lendário (esses só caindo de monstro e baú)
function stockItem(world: World, cls: HeroClass | undefined): ItemState {
  let item = rollItem(world);
  for (let i = 0; i < 200 && (item.cls !== cls || item.rarity === "lendario"); i++) item = rollItem(world);
  return item;
}

export const makeStock = (world: World) => STOCK.map((cls) => stockItem(world, cls));

export const nearMerchant = (p: Player) => p.alive && Math.hypot(p.x - MERCHANT.x, p.y - MERCHANT.y) <= MERCHANT_RANGE;

// as duas devolvem o aviso para mostrar ao jogador
export function buyItem(world: World, p: Player, itemId: number): string {
  if (!nearMerchant(p)) return "🛒 Chegue perto do mercador.";
  const index = world.shop.findIndex((it) => it.id === itemId);
  if (index < 0) return "🛒 Esse item já foi vendido.";
  const item = world.shop[index];
  const price = buyPrice(item);
  if (!canEquip(p.hero, item)) return "🔒 Sua classe não usa esse item!";
  if (p.gold < price) return "🪙 Ouro insuficiente.";
  if (p.bag.length >= BAG_SIZE) return "🎒 Mochila cheia!";
  p.gold -= price;
  p.bag.push(item); // vai para a mochila: equipar é com o jogador
  world.shop[index] = stockItem(world, item.cls); // repõe a prateleira
  return `🛒 Comprou ${item.name} por 🪙 ${price}`;
}

// vender dá para fazer de qualquer lugar (botão no inventário ou na janela do mercador)
export function sellItem(p: Player, itemId: number): string {
  if (!p.alive) return "💀 Você precisa estar de pé para vender.";
  const index = p.bag.findIndex((it) => it.id === itemId);
  if (index < 0) return "🛒 Esse item não está na mochila.";
  const [item] = p.bag.splice(index, 1);
  const price = sellPrice(item);
  p.gold += price;
  return `🪙 Vendeu ${item.name} por ${price}`;
}
