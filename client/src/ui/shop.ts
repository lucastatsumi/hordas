// Dono: C — Fuzy (cliente)
// Janela do mercador (tecla F perto do NPC): abas Comprar e Vender. Quem decide a compra é o servidor.
import "./shop.css";
import {
  BAG_SIZE,
  CLASS_INFO,
  RARITY_INFO,
  buyPrice,
  canEquip,
  formatBonuses,
  sellPrice,
  type ItemState,
  type PlayerState,
} from "../../../shared/src/protocol";
import { esc, iconHtml } from "./hud";

type Tab = "buy" | "sell";

export class Shop {
  private el = document.createElement("div");
  private stock: ItemState[] = [];
  private tab: Tab = "buy";
  private me: PlayerState | null = null;
  private confirmId: number | null = null; // item valioso esperando o segundo clique para vender
  private last = "";
  open = false;

  constructor(
    parent: HTMLElement,
    private actions: { buy(id: number): void; sell(id: number): void },
  ) {
    this.el.className = "shop";
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="shop-head"><b>🛒 MERCADOR</b><span class="shop-gold"></span><button type="button" data-close>✕</button></div>
      <div class="shop-tabs"><button type="button" data-tab="buy">Comprar</button><button type="button" data-tab="sell">Vender</button></div>
      <div class="shop-list"></div>`;
    parent.appendChild(this.el);
    this.el.addEventListener("click", (e) => {
      const t = (e.target as HTMLElement).closest("button");
      if (!t) return;
      t.blur(); // senão Espaço (pular) clicaria de novo no botão
      if (t.hasAttribute("data-close")) return this.hide();
      if (t.dataset.tab) {
        this.tab = t.dataset.tab as Tab;
        this.confirmId = null;
      } else if (t.dataset.buy) {
        this.actions.buy(Number(t.dataset.buy));
      } else if (t.dataset.sell) {
        const id = Number(t.dataset.sell);
        const rarity = this.me?.bag.find((it) => it.id === id)?.rarity;
        if ((rarity === "epico" || rarity === "lendario") && this.confirmId !== id) this.confirmId = id;
        else this.actions.sell(id);
      }
      this.render();
    });
  }

  show() {
    this.open = true;
    this.tab = "buy";
    this.confirmId = null;
    this.el.hidden = false;
    if (document.pointerLockElement) document.exitPointerLock(); // solta o mouse para clicar
    this.render();
  }

  hide() {
    this.open = false;
    this.el.hidden = true;
  }

  setStock(stock: ItemState[]) {
    this.stock = stock;
    this.render();
  }

  update(me: PlayerState | null) {
    this.me = me;
    if (this.open) this.render();
  }

  private row(it: ItemState, button: string) {
    const r = RARITY_INFO[it.rarity];
    const lock = it.cls && this.me && !canEquip(this.me.hero, it) ? ` · 🔒 Só ${CLASS_INFO[it.cls].name}` : "";
    return `<div class="shop-row" style="--c:${r.css}"><span class="ico">${iconHtml(it)}</span><span class="info"><b>${esc(it.name)}</b><small>${r.label} · ${formatBonuses(it.bonuses)}${lock}</small></span>${button}</div>`;
  }

  private render() {
    const me = this.me;
    if (!me) return;
    const items = this.tab === "buy" ? this.stock : me.bag;
    // só refaz o HTML quando algo muda (senão o clique se perde)
    const key = JSON.stringify([this.tab, me.gold, me.bag.length, this.confirmId, items.map((it) => it.id)]);
    if (key === this.last) return;
    this.last = key;

    const full = me.bag.length >= BAG_SIZE;
    const rows = items.map((it) => {
      if (this.tab === "sell") {
        const label = this.confirmId === it.id ? "Confirmar?" : `Vender 🪙 ${sellPrice(it)}`;
        return this.row(it, `<button type="button" class="sell" data-sell="${it.id}">${label}</button>`);
      }
      const usable = canEquip(me.hero, it);
      const price = buyPrice(it);
      const off = !usable || full || me.gold < price ? " disabled" : "";
      return this.row(it, `<button type="button" data-buy="${it.id}"${off}>${usable ? `Comprar 🪙 ${price}` : "🔒"}</button>`);
    });
    // na aba Comprar, o que a minha classe usa aparece primeiro
    if (this.tab === "buy") {
      const order = items.map((it, i) => [canEquip(me.hero, it) ? 0 : 1, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      rows.splice(0, rows.length, ...order.map(([, i]) => rows[i]));
    }

    this.el.querySelector(".shop-gold")!.textContent = `🪙 ${me.gold} · mochila ${me.bag.length}/${BAG_SIZE}`;
    for (const b of this.el.querySelectorAll<HTMLElement>("[data-tab]")) b.classList.toggle("on", b.dataset.tab === this.tab);
    const list = this.el.querySelector<HTMLElement>(".shop-list")!;
    const scroll = list.scrollTop;
    list.innerHTML = rows.join("") || `<div class="shop-empty">${this.tab === "sell" ? "Sua mochila está vazia." : "Carregando..."}</div>`;
    list.scrollTop = scroll;
  }
}
