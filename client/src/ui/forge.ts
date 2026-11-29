// Dono: C — Fuzy (cliente)
// Janela do ferreiro (tecla F perto do NPC): melhora armas e mãos secundárias. Quem decide é o servidor.
import "./shop.css";
import {
  EQUIP_SLOTS,
  RARITY_INFO,
  UPGRADE_MAX,
  UPGRADE_STEP,
  canUpgrade,
  formatBonuses,
  itemTitle,
  upgradeCost,
  type ItemState,
  type PlayerState,
  type StatKey,
  type Stats,
} from "../../../shared/src/protocol";
import { esc, glowStyle, iconHtml, materialText } from "./hud";

// atributos depois da próxima melhoria (mesma conta do servidor, forge.ts)
function nextBonuses(it: ItemState) {
  const level = it.upgrade ?? 0;
  const factor = (1 + UPGRADE_STEP * (level + 1)) / (1 + UPGRADE_STEP * level);
  const out: Partial<Stats> = {};
  for (const [key, value] of Object.entries(it.bonuses) as [StatKey, number][]) out[key] = Math.round(value * factor * 10) / 10;
  return out;
}

export class Forge {
  private el = document.createElement("div");
  private me: PlayerState | null = null;
  private last = "";
  open = false;

  constructor(
    parent: HTMLElement,
    upgrade: (itemId: number) => void,
  ) {
    this.el.className = "shop";
    this.el.hidden = true;
    this.el.innerHTML = `
      <div class="shop-head"><b>⚒️ FERREIRO</b><span class="shop-gold"></span><button type="button" data-close>✕</button></div>
      <p class="forge-help">Cada melhoria soma 10% dos atributos. Máximo: +${UPGRADE_MAX}.</p>
      <div class="shop-list"></div>`;
    parent.appendChild(this.el);
    this.el.addEventListener("click", (e) => {
      const t = (e.target as HTMLElement).closest("button");
      if (!t) return;
      t.blur(); // senão Espaço (pular) clicaria de novo no botão
      if (t.hasAttribute("data-close")) this.hide();
      else if (t.dataset.upgrade) upgrade(Number(t.dataset.upgrade));
    });
  }

  show() {
    this.open = true;
    this.el.hidden = false;
    this.last = "";
    if (document.pointerLockElement) document.exitPointerLock();
    this.render();
  }

  hide() {
    this.open = false;
    this.el.hidden = true;
  }

  update(me: PlayerState | null) {
    this.me = me;
    if (this.open) this.render();
  }

  private row(it: ItemState, where: string) {
    const r = RARITY_INFO[it.rarity];
    const max = (it.upgrade ?? 0) >= UPGRADE_MAX;
    const cost = upgradeCost(it);
    const after = max ? "" : `<small class="forge-next">➜ ${formatBonuses(nextBonuses(it))}</small>`;
    const button = max
      ? `<button type="button" disabled>Máximo</button>`
      : `<button type="button" data-upgrade="${it.id}"${this.me!.gold < cost ? " disabled" : ""}>Melhorar 🪙 ${cost}</button>`;
    return `<div class="shop-row" style="--c:${r.css}"><span class="ico"${glowStyle(it)}>${iconHtml(it)}</span><span class="info"><b>${esc(itemTitle(it))}</b><small>${where} · ${r.label} · ${materialText(it)}</small><small>${formatBonuses(it.bonuses)}</small>${after}</span>${button}</div>`;
  }

  private render() {
    const me = this.me;
    if (!me) return;
    const equipped = EQUIP_SLOTS.map((s) => me.equipment[s]).filter((it): it is ItemState => !!it && canUpgrade(it));
    const bag = me.bag.filter(canUpgrade);
    // só refaz o HTML quando algo muda (senão o clique se perde)
    const key = JSON.stringify([me.gold, [...equipped, ...bag].map((it) => [it.id, it.upgrade ?? 0]), equipped.length]);
    if (key === this.last) return;
    this.last = key;
    this.el.querySelector(".shop-gold")!.textContent = `🪙 ${me.gold}`;
    const rows = [...equipped.map((it) => this.row(it, "Equipado")), ...bag.map((it) => this.row(it, "Mochila"))];
    const list = this.el.querySelector<HTMLElement>(".shop-list")!;
    const scroll = list.scrollTop;
    list.innerHTML = rows.join("") || `<div class="shop-empty">Você não tem armas para melhorar.</div>`;
    list.scrollTop = scroll;
  }
}
