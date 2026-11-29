// Dono: C — Fuzy (cliente)
// Janela do mercador (tecla F perto do NPC): loja do NPC, vender para ele, mercado online entre jogadores
// e anunciar itens. Quem decide cada compra e venda é o servidor.
import "./shop.css";
import {
  BAG_SIZE,
  equipLock,
  heroClass,
  itemTitle,
  MARKET_MAX_LISTINGS,
  MARKET_MAX_PRICE,
  RARITY_INFO,
  buyPrice,
  canEquip,
  formatBonuses,
  sellPrice,
  type ItemState,
  type MarketListing,
  type PlayerState,
} from "../../../shared/src/protocol";
import { esc, glowStyle, iconHtml, materialText, passiveHtml } from "./hud";

type Tab = "buy" | "sell" | "market" | "list";
const MARKET_REFRESH_MS = 3000; // os anúncios dos outros aparecem sozinhos
// vender estes pede confirmação
const isValuable = (it: ItemState) => it.rarity === "epico" || it.rarity === "lendario" || it.rarity === "mitico" || !!it.upgrade;
const total = (items: ItemState[]) => items.reduce((sum, it) => sum + sellPrice(it), 0);

export interface ShopActions {
  buy(id: number): void;
  sell(id: number): void;
  sellMany(ids: number[]): void;
  market(): void;
  list(id: number, price: number): void;
  marketBuy(listingId: number): void;
  cancel(listingId: number): void;
}

export class Shop {
  private el = document.createElement("div");
  private stock: ItemState[] = [];
  private listings: MarketListing[] = [];
  private tab: Tab = "buy";
  private me: PlayerState | null = null;
  private confirm: string | null = null; // botão esperando o segundo clique ("venda:12", "compra:3")
  private pricing: number | null = null; // item que está recebendo preço para anunciar
  private last = "";
  private timer: ReturnType<typeof setInterval> | undefined;
  private selected = new Set<number>(); // marcados para vender de uma vez
  open = false;
  remote = false; // aberta pelo inventário, longe do mercador: só a venda

  constructor(
    parent: HTMLElement,
    private actions: ShopActions,
  ) {
    this.el.className = "shop";
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="shop-head"><b>🛒 MERCADOR</b><span class="shop-gold"></span><button type="button" data-close>✕</button></div>
      <div class="shop-tabs">
        <button type="button" data-tab="buy">Loja</button>
        <button type="button" data-tab="sell">Vender</button>
        <button type="button" data-tab="market">🌐 Mercado</button>
        <button type="button" data-tab="list">📢 Anunciar</button>
      </div>
      <form class="shop-price" hidden>
        <span></span>
        <input type="number" min="1" max="${MARKET_MAX_PRICE}" step="1" required aria-label="Preço em ouro">
        <button type="submit">Publicar</button>
        <button type="button" data-cancel-price>Cancelar</button>
      </form>
      <div class="shop-bulk" hidden>
        <button type="button" data-bulk="all">☑ Marcar tudo</button>
        <button type="button" data-bulk="junk">Marcar comuns e incomuns</button>
        <button type="button" data-bulk="none">Limpar</button>
        <button type="button" class="sell" data-bulk="selected"></button>
        <button type="button" class="cancel" data-bulk="everything"></button>
      </div>
      <div class="shop-list"></div>`;
    parent.appendChild(this.el);
    this.el.addEventListener("click", (e) => this.click(e));

    const form = this.el.querySelector("form")!;
    form.addEventListener("submit", (e) => {
      e.preventDefault();
      const price = Math.floor(Number(form.querySelector("input")!.value));
      if (this.pricing === null || !(price >= 1 && price <= MARKET_MAX_PRICE)) return;
      this.actions.list(this.pricing, price);
      this.closePrice();
      this.render();
    });
    // digitando o preço, as teclas não podem mexer no jogo (andar, fechar a loja, abrir inventário)
    form.addEventListener("keydown", (e) => {
      e.stopPropagation();
      if (e.key === "Escape") this.closePrice();
    });
  }

  // botões de venda em quantidade
  private bulk(action: string) {
    const bag = this.me?.bag ?? [];
    if (action === "all" || action === "junk") {
      this.selected = new Set(bag.filter((it) => action === "all" || it.rarity === "comum" || it.rarity === "incomum").map((it) => it.id));
      this.confirm = null;
    } else if (action === "none") {
      this.selected.clear();
      this.confirm = null;
    } else {
      const items = action === "everything" ? bag : bag.filter((it) => this.selected.has(it.id));
      if (!items.length) return;
      // "vender tudo" sempre confirma; os marcados, quando há item valioso no meio
      const ask = action === "everything" || items.some(isValuable);
      if (ask && this.confirm !== action) this.confirm = action;
      else {
        this.actions.sellMany(items.map((it) => it.id));
        this.selected.clear();
        this.confirm = null;
      }
    }
  }

  private toggle(id: number) {
    if (!this.selected.delete(id)) this.selected.add(id);
    this.confirm = null;
    this.render();
  }

  private click(e: Event) {
    const t = (e.target as HTMLElement).closest("button");
    if (!t) {
      // clique na linha marca / desmarca o item
      const row = (e.target as HTMLElement).closest<HTMLElement>("[data-pick]");
      if (row) this.toggle(Number(row.dataset.pick));
      return;
    }
    if (t.type === "submit") return;
    t.blur(); // senão Espaço (pular) clicaria de novo no botão
    const data = t.dataset;
    if (t.hasAttribute("data-close")) return this.hide();
    if (t.hasAttribute("data-cancel-price")) return this.closePrice();
    if (data.tab) {
      this.tab = data.tab as Tab;
      this.confirm = null;
      this.closePrice();
      if (this.tab === "market" || this.tab === "list") this.actions.market();
    } else if (data.bulk) {
      this.bulk(data.bulk);
    } else if (data.buy) {
      this.actions.buy(Number(data.buy));
    } else if (data.sell) {
      const id = Number(data.sell);
      const item = this.me?.bag.find((it) => it.id === id);
      if (item && isValuable(item) && this.confirm !== `venda:${id}`) this.confirm = `venda:${id}`;
      else this.actions.sell(id);
    } else if (data.market) {
      // compra de outro jogador pede confirmação: o preço é ele quem escolhe
      const id = Number(data.market);
      if (this.confirm !== `compra:${id}`) this.confirm = `compra:${id}`;
      else {
        this.confirm = null;
        this.actions.marketBuy(id);
      }
    } else if (data.cancel) {
      this.actions.cancel(Number(data.cancel));
    } else if (data.price) {
      this.openPrice(Number(data.price));
    }
    this.render();
  }

  private openPrice(id: number) {
    const item = this.me?.bag.find((it) => it.id === id);
    if (!item) return;
    this.pricing = id;
    const form = this.el.querySelector("form")!;
    form.querySelector("span")!.textContent = `Preço de ${item.name} (o NPC paga ${sellPrice(item)}):`;
    const input = form.querySelector("input")!;
    input.value = String(sellPrice(item) * 2);
    form.hidden = false;
    input.focus();
    input.select();
  }

  private closePrice() {
    this.pricing = null;
    this.el.querySelector("form")!.hidden = true;
  }

  show(remote = false) {
    this.open = true;
    this.remote = remote;
    this.tab = remote ? "sell" : "buy";
    this.selected.clear();
    this.confirm = null;
    this.last = "";
    this.el.querySelector<HTMLElement>(".shop-tabs")!.hidden = remote;
    this.el.querySelector(".shop-head b")!.textContent = remote ? "💰 VENDER ITENS" : "🛒 MERCADOR";
    this.el.hidden = false;
    if (document.pointerLockElement) document.exitPointerLock(); // solta o mouse para clicar
    clearInterval(this.timer);
    this.timer = setInterval(() => {
      if (this.tab === "market" || this.tab === "list") this.actions.market();
    }, MARKET_REFRESH_MS);
    this.render();
  }

  hide() {
    this.open = false;
    this.closePrice();
    clearInterval(this.timer);
    this.el.hidden = true;
  }

  setStock(stock: ItemState[]) {
    this.stock = stock;
    this.render();
  }

  setListings(listings: MarketListing[]) {
    this.listings = listings;
    this.render();
  }

  update(me: PlayerState | null) {
    this.me = me;
    if (this.open) this.render();
  }

  private row(it: ItemState, button: string, extra = "", pick = false) {
    const r = RARITY_INFO[it.rarity];
    const reason = this.me ? equipLock(this.me.hero, this.me.level, it) : null;
    const lock = reason ? ` · 🔒 ${reason}` : "";
    const on = pick && this.selected.has(it.id);
    const attrs = pick ? ` data-pick="${it.id}"` : "";
    const check = pick ? `<span class="check">${on ? "✔" : ""}</span>` : "";
    return `<div class="shop-row${pick ? " pickable" : ""}${on ? " on" : ""}"${attrs} style="--c:${r.css}">${check}<span class="ico"${glowStyle(it)}>${iconHtml(it)}</span><span class="info"><b>${esc(itemTitle(it))}</b><small>${r.label} · ${esc(materialText(it))}</small><small>${formatBonuses(it.bonuses)}${lock}${extra}</small>${passiveHtml(it)}</span>${button}</div>`;
  }

  private rows(me: PlayerState): string[] {
    const full = me.bag.length >= BAG_SIZE;
    if (this.tab === "sell") {
      return me.bag.map((it) => {
        const label = this.confirm === `venda:${it.id}` ? "Confirmar?" : `Vender 🪙 ${sellPrice(it)}`;
        return this.row(it, `<button type="button" class="sell" data-sell="${it.id}">${label}</button>`, "", true);
      });
    }
    if (this.tab === "list") {
      const limit = this.listings.filter((l) => l.mine).length >= MARKET_MAX_LISTINGS;
      return me.bag.map((it) => this.row(it, `<button type="button" data-price="${it.id}"${limit ? " disabled" : ""}>📢 Anunciar</button>`));
    }
    if (this.tab === "market") {
      // os meus primeiro (para cancelar), depois os dos outros
      return [...this.listings]
        .sort((a, b) => Number(b.mine) - Number(a.mine))
        .map((l) => {
          if (l.mine) {
            return this.row(l.item, `<button type="button" class="cancel" data-cancel="${l.id}"${full ? " disabled" : ""}>Cancelar</button>`, ` · <b>seu anúncio: 🪙 ${l.price}</b>`);
          }
          const off = full || me.gold < l.price ? " disabled" : "";
          const label = this.confirm === `compra:${l.id}` ? "Confirmar?" : `Comprar 🪙 ${l.price}`;
          return this.row(l.item, `<button type="button" data-market="${l.id}"${off}>${label}</button>`, ` · de ${esc(l.seller)}`);
        });
    }
    // loja do NPC: míticos da minha classe no topo, depois o que consigo usar
    const order = (it: ItemState) =>
      (it.rarity === "mitico" && it.cls === heroClass(me.hero) ? 2 : 0) + Number(canEquip(me.hero, me.level, it));
    return [...this.stock]
      .sort((a, b) => order(b) - order(a))
      .map((it) => {
        const usable = canEquip(me.hero, me.level, it);
        const off = !usable || full || me.gold < buyPrice(it) ? " disabled" : "";
        return this.row(it, `<button type="button" data-buy="${it.id}"${off}>${usable ? "Comprar" : "🔒"} 🪙 ${buyPrice(it)}</button>`);
      });
  }

  private render() {
    const me = this.me;
    if (!me) return;
    // só refaz o HTML quando algo muda (senão o clique se perde)
    const key = JSON.stringify([
      this.tab,
      me.gold,
      me.level,
      me.bag.map((it) => [it.id, it.upgrade ?? 0]),
      this.confirm,
      [...this.selected],
      this.stock.map((it) => it.id),
      this.listings.map((l) => l.id),
    ]);
    if (key === this.last) return;
    this.last = key;

    // barra de venda em quantidade
    const bulk = this.el.querySelector<HTMLElement>(".shop-bulk")!;
    bulk.hidden = this.tab !== "sell" || me.bag.length === 0;
    const chosen = me.bag.filter((it) => this.selected.has(it.id));
    const set = (action: string, items: ItemState[], label: string) => {
      const button = bulk.querySelector<HTMLButtonElement>(`[data-bulk="${action}"]`)!;
      const rare = items.filter(isValuable).length;
      button.disabled = items.length === 0;
      button.textContent =
        this.confirm === action
          ? `Confirmar ${items.length} itens${rare ? ` (⚠ ${rare} valiosos)` : ""}: 🪙 ${total(items)}`
          : `${label} (${items.length}) 🪙 ${total(items)}`;
    };
    set("selected", chosen, "Vender marcados");
    set("everything", me.bag, "Vender tudo");

    this.el.querySelector(".shop-gold")!.textContent = `🪙 ${me.gold} · mochila ${me.bag.length}/${BAG_SIZE}`;
    for (const b of this.el.querySelectorAll<HTMLElement>("[data-tab]")) b.classList.toggle("on", b.dataset.tab === this.tab);
    const empty = {
      buy: "Carregando...",
      sell: "Sua mochila está vazia.",
      market: "Nenhum anúncio ainda.",
      list: "Sua mochila está vazia.",
    }[this.tab];
    const list = this.el.querySelector<HTMLElement>(".shop-list")!;
    const scroll = list.scrollTop;
    list.innerHTML = this.rows(me).join("") || `<div class="shop-empty">${empty}</div>`;
    list.scrollTop = scroll;
  }
}
