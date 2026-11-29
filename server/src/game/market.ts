// Dono: B — Leo (gameplay: mercado online entre jogadores)
// Anunciar tira o item da mochila e guarda no anúncio. Quem compra paga na hora; o vendedor recebe mesmo
// desconectado. Tudo é conferido aqui; quem chama (room.ts) salva em disco depois.
import { BAG_SIZE, MARKET_MAX_LISTINGS, MARKET_MAX_PRICE, type MarketListing } from "../../../shared/src/protocol";
import type { Store } from "../accounts";
import { nearMerchant } from "./shop";
import type { Player, World } from "./types";

const FAR = "🛒 Chegue perto do mercador.";

// anúncios como o jogador `p` vê: os mais novos primeiro
export function marketView(store: Store, p: Player): MarketListing[] {
  return store.listings
    .map((l) => ({ id: l.id, price: l.price, item: l.item, seller: store.accounts.get(l.seller)?.name ?? "?", mine: l.seller === p.account }))
    .reverse()
    .filter((l, i) => l.mine || i < 200);
}

export function listItem(store: Store, p: Player, itemId: number, price: number): string {
  if (!nearMerchant(p) || !p.account) return FAR;
  if (!Number.isInteger(price) || price < 1 || price > MARKET_MAX_PRICE) return "🪙 Preço inválido.";
  if (store.listings.filter((l) => l.seller === p.account).length >= MARKET_MAX_LISTINGS) {
    return `📢 Você já tem ${MARKET_MAX_LISTINGS} anúncios. Cancele um.`;
  }
  const index = p.bag.findIndex((it) => it.id === itemId);
  if (index < 0) return "🛒 Esse item não está na mochila.";
  const [item] = p.bag.splice(index, 1);
  store.listings.push({ id: store.nextListingId++, seller: p.account, price, item });
  return `📢 ${item.name} anunciado por 🪙 ${price}`;
}

export function cancelListing(store: Store, p: Player, listingId: number): string {
  if (!nearMerchant(p)) return FAR;
  const index = store.listings.findIndex((l) => l.id === listingId && l.seller === p.account);
  if (index < 0) return "🛒 Esse anúncio não existe mais.";
  if (p.bag.length >= BAG_SIZE) return "🎒 Mochila cheia!";
  const [listing] = store.listings.splice(index, 1);
  p.bag.push(listing.item);
  return `↩️ ${listing.item.name} voltou para a mochila`;
}

export function buyListing(world: World, store: Store, p: Player, listingId: number): string {
  if (!nearMerchant(p) || !p.account) return FAR;
  const index = store.listings.findIndex((l) => l.id === listingId);
  if (index < 0) return "🛒 Esse item já foi vendido.";
  const listing = store.listings[index];
  if (listing.seller === p.account) return "🛒 Esse anúncio é seu.";
  if (p.gold < listing.price) return "🪙 Ouro insuficiente.";
  if (p.bag.length >= BAG_SIZE) return "🎒 Mochila cheia!";
  const online = [...world.players.values()].find((o) => o.account === listing.seller);
  const account = store.accounts.get(listing.seller);
  if (!online && !account) return "🛒 Vendedor não encontrado.";

  store.listings.splice(index, 1);
  p.gold -= listing.price;
  p.bag.push(listing.item);
  if (online) {
    online.gold += listing.price;
    world.notices.push({ playerId: online.id, text: `💰 ${p.name} comprou ${listing.item.name}: 🪙 +${listing.price}` });
  } else {
    account!.gold += listing.price;
  }
  return `🛒 Comprou ${listing.item.name} por 🪙 ${listing.price}`;
}
