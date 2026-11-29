// Dono: Amigo C (cliente / UI) — HUD em HTML por cima do 3D
import "./hud.css";
import {
  BAG_SIZE,
  CLASS_INFO,
  HERO_KITS,
  heroClass,
  canEquip,
  sellPrice,
  ROOMS,
  roomIndex,
  EQUIP_SLOTS,
  MAX_SPELL_LEVEL,
  SLOT_INFO,
  RARITY_INFO,
  spellInfo,
  equipLock,
  itemTitle,
  ATTRIBUTES,
  MATERIAL_COLORS,
  MATERIAL_TIERS,
  materialSets,
  setName,
  freePoints,
  spentPoints,
  type AttrKey,
  PASSIVES,
  STAT_INFO,
  ultInfo,
  WEAPON_ULTS,
  ULT_MAX,
  formatBonuses,
  type EquipSlot,
  type ItemState,
  type PlayerState,
  type Rarity,
  type Snapshot,
  type SpellId,
  type StatKey,
} from "../../../shared/src/protocol";
import type { VirtualButton } from "../input";
import { itemIcon } from "../render/icons";

// ações do inventário que o HUD pede (o Game manda para o servidor)
export type InventoryAction =
  | { kind: "equip"; itemId: number; slot?: EquipSlot }
  | { kind: "unequip"; slot: EquipSlot }
  | { kind: "discard"; itemId: number }
  | { kind: "sell"; itemId: number }
  | { kind: "sellMany" } // abre a janela de venda em quantidade
  | { kind: "attribute"; key: AttrKey } // gasta um ponto de status
  | { kind: "attributeReset" };

// slot do corpo onde um item da mochila entraria (para comparar)
function targetSlot(me: PlayerState, item: ItemState): EquipSlot {
  if (item.slot !== "anel") return item.slot;
  if (!me.equipment.anel1) return "anel1";
  if (!me.equipment.anel2) return "anel2";
  return "anel1";
}

const slotOf = (it: ItemState) => SLOT_INFO[it.slot === "anel" ? "anel1" : it.slot];

// imagem 3D do item (se tiver modelo) ou o emoji do lugar
export function iconHtml(it: ItemState) {
  const url = itemIcon(it.model, it.material);
  // sem modelo 3D, o próprio desenho vira uma silhueta na cor do material
  const icon = url ? `<img class="ico-img" src="${url}" alt="">` : it.material ? `<span class="mat-emoji">${slotOf(it).icon}</span>` : slotOf(it).icon;
  const color = it.material ? MATERIAL_COLORS[it.material] : undefined;
  return color === undefined ? icon : `<span class="mat-ico" style="--m:#${color.toString(16).padStart(6, "0")}">${icon}</span>`;
}

// conjuntos de material do que está equipado, com o que vale agora e quanto falta
function setsHtml(me: PlayerState) {
  const sets = materialSets(me.equipment).filter((s) => s.count >= 2);
  if (!sets.length) return `<div class="set empty">Equipe 3 peças do mesmo degrau de material para ganhar bônus de conjunto.</div>`;
  return sets
    .map((s) => {
      const active = Object.keys(s.bonuses).length;
      const next = s.next ? `Próximo bônus com ${s.next} peças` : "Conjunto completo!";
      return `<div class="set${active ? " on" : ""}"><b>✨ Conjunto nível ${MATERIAL_TIERS[s.tier].level} · ${s.count} peças</b><small>${esc(setName(s.tier))}</small>${active ? `<small class="bonus">${formatBonuses(s.bonuses)}</small>` : ""}<small>${next}</small></div>`;
    })
    .join("");
}

// o que o item tem de especial: a super (R) das armas e a passiva dos míticos
export const passiveHtml = (it: ItemState) => {
  const ult = it.slot === "arma" && it.model ? WEAPON_ULTS[it.model] : undefined;
  const r = ult ? `<small class="weapon-ult">${ult.icon} R: ${ult.name}</small>` : "";
  return r + (it.passive ? `<small class="passive">✨ ${PASSIVES[it.passive].name}: ${PASSIVES[it.passive].desc}</small>` : "");
};

// brilho do ícone: quanto mais melhorado no ferreiro, mais forte
export const glowStyle = (it: ItemState) => {
  const up = it.upgrade ?? 0;
  if (!up) return "";
  const color = it.rarity === "comum" ? "#ffe9b0" : RARITY_INFO[it.rarity].css;
  return ` style="box-shadow:0 0 ${3 + up * 1.8}px ${(up * 0.45).toFixed(1)}px ${color}, inset 0 0 ${2 + up * 1.6}px ${color};border-radius:8px"`;
};

// material e nível, em uma linha
export const materialText = (it: ItemState) => `Material: ${it.material ?? "—"} · Nível ${it.level ?? 1}`;

export const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export class Hud {
  private el: HTMLDivElement;
  private last: Record<string, string> = {};
  private hurtTimer = 0;
  private panelOpen = window.innerWidth > 900;
  private invOpen = false;
  // item selecionado no inventário: um slot do corpo ou um item da mochila
  private selected: { slot: EquipSlot } | { itemId: number } | null = null;
  private confirmSell: number | null = null; // item valioso esperando o segundo clique para vender
  private confirmReset = false; // "Zerar" pontos esperando o segundo clique
  private me: PlayerState | null = null;

  constructor(
    parent: HTMLElement,
    onButton: (button: VirtualButton, down: boolean) => void,
    private onInventory: (action: InventoryAction) => void,
  ) {
    this.el = document.createElement("div");
    this.el.id = "hud";
    this.el.innerHTML = `
      <div class="xp"><div class="xp-fill"></div></div>
      <div class="lvl"></div>
      <div class="hp"><div class="hp-fill"></div><div class="hp-text"></div></div>
      <div class="timer"></div>
      <div class="players"></div>
      <div class="panel">
        <div class="panel-title">STATUS <span class="key">C</span></div>
        <div class="stats"></div>
        <div class="panel-title items-title">EQUIPADOS</div>
        <div class="sets"></div>
        <div class="items"></div>
      </div>
      <div class="inv">
        <div class="panel-title">🎒 INVENTÁRIO <span class="key">I</span><button class="inv-close" type="button">✕</button></div>
        <div class="inv-slots"></div>
        <div class="inv-sets"></div>
        <div class="panel-title inv-bag-title">MOCHILA</div>
        <button class="inv-sellmany" type="button">💰 Vender vários / vender tudo</button>
        <div class="inv-bag"></div>
        <div class="inv-detail"></div>
      </div>
      <div class="toggles">
        <button class="panel-toggle" type="button">📜 Status</button>
        <button class="inv-toggle" type="button">🎒 Inventário</button>
      </div>
      <div class="spells"></div>
      <div class="boss"><div class="boss-name"></div><div class="boss-bar"><div class="boss-fill"></div></div></div>
      <div class="actions">
        <button class="act ult" data-btn="ult" type="button">
          <span class="ult-fill"></span>
          <span class="act-label"><span class="ult-icon"></span><small class="ult-text">R</small></span>
        </button>
        <button class="act ability ab-q" data-btn="q" type="button">
          <span class="ab-fill"></span>
          <span class="act-label"><span class="ab-icon"></span><small>Q</small></span>
        </button>
        <button class="act ability ab-e" data-btn="e" type="button">
          <span class="ab-fill"></span>
          <span class="act-label"><span class="ab-icon"></span><small>E</small></span>
        </button>
        <button class="act dash" data-btn="dash" type="button">
          <span class="dash-fill"></span>
          <span class="act-label">DASH<small>SHIFT</small></span>
        </button>
        <button class="act jump" data-btn="jump" type="button"><span class="act-label">PULAR<small>ESPAÇO</small></span></button>
      </div>
      <div class="feed"></div>
      <div class="center">Conectando...</div>
      <div class="prompt"></div>
      <div class="toast"></div>
      <div class="vignette"></div>
      <div class="hint">WASD andar · mouse mira · Q / clique esquerdo e E / clique direito = habilidades · ESPAÇO pular · SHIFT dash · R super · C status · F baú / mercador / ferreiro · I inventário · V câmera · rodinha apertada + arrastar = girar</div>
    `;
    parent.appendChild(this.el);
    setTimeout(() => this.q(".hint")?.remove(), 10000);

    for (const btn of this.el.querySelectorAll<HTMLElement>("[data-btn]")) {
      const name = btn.dataset.btn as VirtualButton;
      btn.addEventListener("pointerdown", (e) => {
        e.preventDefault();
        onButton(name, true);
      });
      for (const ev of ["pointerup", "pointerleave", "pointercancel"]) btn.addEventListener(ev, () => onButton(name, false));
    }

    this.q(".panel-toggle").addEventListener("click", () => this.togglePanel());
    // botões do upgrade de status
    this.q(".panel").addEventListener("click", (e) => {
      const t = (e.target as HTMLElement).closest("button");
      if (!t) return;
      t.blur(); // senão Espaço (pular) clicaria de novo no botão
      if (t.dataset.attr) {
        this.confirmReset = false;
        this.onInventory({ kind: "attribute", key: t.dataset.attr as AttrKey });
      } else if (t.hasAttribute("data-attr-reset")) {
        // zerar pede um segundo clique
        if (this.confirmReset) this.onInventory({ kind: "attributeReset" });
        this.confirmReset = !this.confirmReset;
      }
    });
    this.q(".inv-toggle").addEventListener("click", () => this.toggleInventory());
    this.q(".inv-close").addEventListener("click", () => this.toggleInventory(false));
    this.q(".inv-sellmany").addEventListener("click", (e) => {
      (e.currentTarget as HTMLElement).blur();
      this.toggleInventory(false);
      this.onInventory({ kind: "sellMany" });
    });
    window.addEventListener("keydown", (e) => {
      if (e.repeat) return;
      if (e.code === "KeyC") this.togglePanel();
      if (e.code === "KeyI") this.toggleInventory();
      if (e.code === "Escape" && this.invOpen) this.toggleInventory(false);
    });

    // cliques no inventário (um listener só, porque o HTML é refeito quando os itens mudam)
    const inv = this.q(".inv");
    inv.addEventListener("click", (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>("[data-slot],[data-item],[data-action]");
      if (!t) return;
      if (t.dataset.action) this.runAction(t.dataset.action);
      else if (t.dataset.slot) this.select({ slot: t.dataset.slot as EquipSlot });
      else if (t.dataset.item) this.select({ itemId: Number(t.dataset.item) });
    });
    // duplo clique: equipa / desequipa direto
    inv.addEventListener("dblclick", (e) => {
      const t = (e.target as HTMLElement).closest<HTMLElement>("[data-slot],[data-item]");
      if (t?.dataset.slot) this.onInventory({ kind: "unequip", slot: t.dataset.slot as EquipSlot });
      else if (t?.dataset.item) this.onInventory({ kind: "equip", itemId: Number(t.dataset.item) });
      else return;
      this.selected = null;
    });
    this.applyPanel();
  }

  private toggleInventory(open = !this.invOpen) {
    this.invOpen = open;
    if (open && document.pointerLockElement) document.exitPointerLock(); // solta o mouse para clicar nos itens
    this.selected = null;
    this.confirmSell = null;
    this.q(".inv").classList.toggle("open", open);
    this.q(".inv-toggle").classList.toggle("on", open);
    if (open && this.me) this.renderInventory(this.me);
  }

  private select(sel: { slot: EquipSlot } | { itemId: number }) {
    const cur = this.selected;
    const same =
      !!cur &&
      (("slot" in sel && "slot" in cur && sel.slot === cur.slot) ||
        ("itemId" in sel && "itemId" in cur && sel.itemId === cur.itemId));
    this.selected = same ? null : sel;
    this.confirmSell = null;
    if (this.me) this.renderInventory(this.me);
  }

  private runAction(action: string) {
    const sel = this.selected;
    if (!sel) return;
    if (action === "unequip" && "slot" in sel) this.onInventory({ kind: "unequip", slot: sel.slot });
    if (action === "equip" && "itemId" in sel) this.onInventory({ kind: "equip", itemId: sel.itemId });
    if (action === "discard" && "itemId" in sel) this.onInventory({ kind: "discard", itemId: sel.itemId });
    if (action === "sell" && "itemId" in sel) {
      // épico e lendário pedem um segundo clique, para não vender sem querer
      const rarity = this.me?.bag.find((it) => it.id === sel.itemId)?.rarity;
      if ((rarity === "epico" || rarity === "lendario" || rarity === "mitico") && this.confirmSell !== sel.itemId) {
        this.confirmSell = sel.itemId;
        if (this.me) this.renderInventory(this.me);
        return;
      }
      this.onInventory({ kind: "sell", itemId: sel.itemId });
    }
    this.confirmSell = null;
    this.selected = null;
  }

  private itemCard(it: ItemState) {
    const r = RARITY_INFO[it.rarity];
    const where = slotOf(it).label.replace(" 1", "");
    const lock = this.me ? equipLock(this.me.hero, this.me.level, it) : null;
    const mine = this.me && it.cls && it.cls === heroClass(this.me.hero);
    const material = `<small>${esc(materialText(it))}</small>`;
    const cls = material + (lock ? `<small class="cls-lock">🔒 ${lock}</small>` : mine ? `<small class="cls-ok">⭐ Da sua classe: +25% nos bônus</small>` : "");
    const img = itemIcon(it.model, it.material);
    return `<div class="item" style="--c:${r.css}">${img ? `<img class="item-img" src="${img}" alt="">` : ""}<b>${esc(itemTitle(it))}</b><small>${r.label} · ${where} · ${formatBonuses(it.bonuses)}</small>${passiveHtml(it)}${cls}</div>`;
  }

  // compara o item da mochila com o que está no lugar dele
  private compare(next: ItemState, current: ItemState | undefined) {
    const keys = new Set([...Object.keys(next.bonuses), ...Object.keys(current?.bonuses ?? {})] as StatKey[]);
    const rows = [...keys].map((k) => {
      const diff = (next.bonuses[k] ?? 0) - (current?.bonuses[k] ?? 0);
      const num = k === "regen" ? diff.toFixed(1) : `${Math.round(diff)}`;
      const cls = diff > 0 ? "up" : diff < 0 ? "down" : "";
      const arrow = diff > 0 ? "▲" : diff < 0 ? "▼" : "=";
      return `<span class="${cls}">${arrow} ${diff > 0 ? "+" : ""}${num} ${STAT_INFO[k].label}</span>`;
    });
    const head = current ? `Comparado com: ${esc(current.name)}` : "Lugar vazio";
    return `<div class="cmp"><small>${head}</small>${rows.join("")}</div>`;
  }

  private renderInventory(me: PlayerState) {
    const cur = this.selected;
    const slots = EQUIP_SLOTS.map((slot) => {
      const it = me.equipment[slot];
      const info = SLOT_INFO[slot];
      const sel = cur && "slot" in cur && cur.slot === slot ? " sel" : "";
      const style = it ? ` style="--c:${RARITY_INFO[it.rarity].css}"` : "";
      return `<button type="button" class="inv-slot${it ? " full" : ""}${sel}" data-slot="${slot}"${style} title="${info.label}"><span class="ico"${it ? glowStyle(it) : ""}>${it ? iconHtml(it) : info.icon}</span><span class="lbl"><small>${info.label}${it ? ` · Nv ${it.level ?? 1} · ${esc(it.material ?? "")}` : ""}</small>${it ? esc(itemTitle(it)) : "—"}</span></button>`;
    }).join("");

    const bag = Array.from({ length: BAG_SIZE }, (_, i) => {
      const it = me.bag[i];
      if (!it) return `<div class="inv-cell"></div>`;
      const sel = cur && "itemId" in cur && cur.itemId === it.id ? " sel" : "";
      const locked = canEquip(me.hero, me.level, it) ? "" : " locked";
      return `<button type="button" class="inv-cell full${sel}${locked}" data-item="${it.id}" style="--c:${RARITY_INFO[it.rarity].css}" title="${esc(`${itemTitle(it)} · ${materialText(it)}`)}"><span class="shine"${glowStyle(it)}></span>${iconHtml(it)}<span class="lv">${it.level ?? 1}</span>${it.upgrade ? `<span class="up">+${it.upgrade}</span>` : ""}</button>`;
    }).join("");

    let detail = `<div class="empty">Clique num item para ver detalhes. Duplo clique equipa / desequipa.</div>`;
    if (cur && "slot" in cur) {
      const it = me.equipment[cur.slot];
      detail = it
        ? `${this.itemCard(it)}<div class="inv-actions"><button type="button" data-action="unequip">Desequipar</button></div>`
        : `<div class="empty">${SLOT_INFO[cur.slot].label}: vazio</div>`;
    } else if (cur && "itemId" in cur) {
      const it = me.bag.find((b) => b.id === cur.itemId);
      if (it) {
        const current = me.equipment[targetSlot(me, it)];
        detail = `${this.itemCard(it)}${this.compare(it, current)}<div class="inv-actions"><button type="button" data-action="equip"${canEquip(me.hero, me.level, it) ? "" : " disabled"}>${!canEquip(me.hero, me.level, it) ? "🔒 Bloqueado" : current ? "Trocar" : "Equipar"}</button><button type="button" class="sell" data-action="sell">${this.confirmSell === it.id ? "Confirmar?" : `Vender 🪙 ${sellPrice(it)}`}</button><button type="button" class="danger" data-action="discard">Descartar</button></div>`;
      } else {
        this.selected = null;
      }
    }

    this.set(".inv-slots", "html", slots);
    this.set(".inv-sets", "html", setsHtml(me));
    this.set(".inv-bag-title", "text", `MOCHILA (${me.bag.length}/${BAG_SIZE})`);
    this.set(".inv-bag", "html", bag);
    this.set(".inv-detail", "html", detail);
  }

  private q(sel: string) {
    return this.el.querySelector(sel) as HTMLElement;
  }

  private togglePanel() {
    this.panelOpen = !this.panelOpen;
    this.applyPanel();
  }

  private applyPanel() {
    this.q(".panel").classList.toggle("open", this.panelOpen);
  }

  // só mexe no DOM quando o valor muda
  private set(sel: string, key: "text" | "width" | "height" | "html", value: string) {
    const id = sel + key;
    if (this.last[id] === value) return;
    this.last[id] = value;
    const node = this.q(sel);
    if (!node) return;
    if (key === "text") node.textContent = value;
    else if (key === "html") node.innerHTML = value;
    else if (key === "width") node.style.width = value;
    else node.style.height = value;
  }

  private toggle(sel: string, cls: string, on: boolean) {
    const id = sel + "." + cls;
    const v = on ? "1" : "0";
    if (this.last[id] === v) return;
    this.last[id] = v;
    this.q(sel)?.classList.toggle(cls, on);
  }

  update(s: Snapshot | null, myId: string) {
    const me = s?.players.find((p) => p.id === myId);
    this.me = me ?? null;
    if (!s || !me) {
      this.set(".center", "text", "Conectando...");
      return;
    }
    const mm = Math.floor(s.elapsed / 60);
    const ss = Math.floor(s.elapsed % 60).toString().padStart(2, "0");
    const goal = s.nextRoomIn ? `🚪 Próxima sala em ${s.nextRoomIn} s` : s.mobsLeft ? `👹 Faltam ${s.mobsLeft}` : "👑 Chefe liberado!";
    this.set(".timer", "text", `FASE ${s.phase} · ${ROOMS[roomIndex(s.phase)]} · ${goal} · ${mm}:${ss}`);
    this.set(".lvl", "text", `🪙 ${me.gold ?? 0} · NÍVEL ${me.level}`);
    this.set(".xp-fill", "width", `${(me.xp / me.xpToNext) * 100}%`);
    this.set(".hp-fill", "width", `${(me.hp / me.maxHp) * 100}%`);
    this.set(".hp-text", "text", `${Math.ceil(me.hp)} / ${Math.round(me.maxHp)}`);
    this.set(".players", "text", s.players.map((p) => (p.alive ? "" : "💀 ") + p.name).join("\n"));
    this.set(".center", "text", me.alive ? "" : `Você caiu! Voltando ao acampamento em ${me.respawnIn} s...`);

    // super magia
    const ultPct = (me.ult / ULT_MAX) * 100;
    const ultReady = me.ult >= ULT_MAX;
    this.set(".ult-fill", "height", `${me.ultActive ? 100 : ultPct}%`);
    this.set(".ult-text", "text", me.ultActive ? "ATIVA!" : ultReady ? "PRONTO! R" : `${Math.floor(ultPct)}%`);
    this.toggle(".ult", "ready", ultReady && !me.ultActive);
    this.toggle(".ult", "active", me.ultActive);

    // habilidades Q/E do kit do herói
    const kit = HERO_KITS[heroClass(me.hero)];
    const ult = ultInfo(heroClass(me.hero), me.held.arma?.model); // a super muda com a arma
    this.set(".ult-icon", "text", ult.icon);
    this.q(".ult").title = `${ult.name}: ${ult.desc}`;
    this.set(".ab-q .ab-icon", "text", kit.q.icon);
    this.set(".ab-e .ab-icon", "text", kit.e.icon);
    this.q(".ab-q").title = `${kit.q.name}: ${kit.q.desc}`;
    this.q(".ab-e").title = `${kit.e.name}: ${kit.e.desc}`;
    this.set(".ab-q .ab-fill", "height", `${me.abilityQ * 100}%`);
    this.set(".ab-e .ab-fill", "height", `${me.abilityE * 100}%`);
    this.toggle(".ab-q", "ready", me.abilityQ >= 1);
    this.toggle(".ab-e", "ready", me.abilityE >= 1);

    // dash
    this.set(".dash-fill", "height", `${me.dashReady * 100}%`);
    this.toggle(".dash", "ready", me.dashReady >= 1);

    // chefão
    this.toggle(".boss", "show", !!s.boss);
    if (s.boss) {
      this.set(".boss-name", "text", `👑 ${s.boss.name}`);
      this.set(".boss-fill", "width", `${(s.boss.hp / s.boss.maxHp) * 100}%`);
    }

    // atributos, com o upgrade de status (pontos ganhos por nível)
    const points = freePoints(me.level, me.attributes);
    const spent = spentPoints(me.attributes);
    const header = `<div class="points${points ? " has" : ""}"><span>⭐ Pontos: <b>${points}</b></span>${
      spent ? `<button type="button" data-attr-reset>${this.confirmReset ? "Confirmar?" : "Zerar"}</button>` : ""
    }</div>`;
    const rows = (Object.keys(STAT_INFO) as StatKey[]).map((k) => {
      const attr = k === "pickup" ? undefined : ATTRIBUTES[k];
      const used = k === "pickup" ? 0 : (me.attributes[k] ?? 0);
      const full = !!attr && used >= attr.max;
      const button = attr
        ? `<button type="button" data-attr="${k}"${!points || full ? " disabled" : ""} title="+${attr.step} ${STAT_INFO[k].label} por ponto (${used}/${attr.max})">${full ? "✔" : "+"}</button>`
        : "<i></i>";
      return `<div class="stat"><span>${STAT_INFO[k].label}${used ? ` <small>${used}</small>` : ""}</span><b>${STAT_INFO[k].format(me.stats[k])}</b>${button}</div>`;
    });
    this.set(".stats", "html", header + rows.join(""));
    this.set(".panel-toggle", "text", points ? `📜 Status (+${points})` : "📜 Status");
    this.toggle(".panel-toggle", "has", points > 0);

    // equipados (resumo no painel de status)
    const equipped = EQUIP_SLOTS.map((slot) => me.equipment[slot]).filter((it): it is ItemState => !!it);
    this.set(".items-title", "text", `EQUIPADOS (${equipped.length}/${EQUIP_SLOTS.length})`);
    this.set(".sets", "html", equipped.length ? setsHtml(me) : "");
    this.set(
      ".items",
      "html",
      equipped.length === 0
        ? `<div class="empty">Mate monstros para achar itens · I abre o inventário</div>`
        : equipped.map((it) => this.itemCard(it)).join(""),
    );
    this.set(".inv-toggle", "text", me.bag.length ? `🎒 Inventário (${me.bag.length})` : "🎒 Inventário");
    if (this.invOpen) this.renderInventory(me);

    // barra de magias
    this.set(
      ".spells",
      "html",
      (Object.keys(me.spells) as SpellId[])
        .map((id) => {
          const lv = me.spells[id] ?? 0;
          const info = spellInfo(heroClass(me.hero), id);
          const pips = Array.from({ length: MAX_SPELL_LEVEL }, (_, i) => `<i class="${i < lv ? "on" : ""}"></i>`).join("");
          return `<div class="spell" title="${info.name}: ${info.desc}"><div class="icon">${info.icon}</div><div class="pips">${pips}</div><small>${info.name}</small></div>`;
        })
        .join(""),
    );
  }

  // aviso de interação no meio da tela ("F · abrir baú")
  prompt(text: string | null) {
    this.set(".prompt", "text", text ?? "");
    this.toggle(".prompt", "show", !!text);
  }

  levelUp(level: number) {
    const t = this.q(".toast");
    t.textContent = `NÍVEL ${level}!`;
    t.classList.remove("show");
    void t.offsetWidth; // reinicia a animação
    t.classList.add("show");
  }

  notice(text: string, rarity?: Rarity) {
    const feed = this.q(".feed");
    const div = document.createElement("div");
    div.className = "feed-item" + (rarity === "lendario" || rarity === "mitico" ? " legendary" : "");
    div.textContent = text;
    div.style.color = rarity ? RARITY_INFO[rarity].css : "#ffffff";
    feed.prepend(div);
    while (feed.children.length > 6) feed.lastElementChild?.remove();
    setTimeout(() => div.classList.add("out"), 4000);
    setTimeout(() => div.remove(), 4600);
  }

  hurt() {
    const v = this.q(".vignette");
    v.classList.add("on");
    clearTimeout(this.hurtTimer);
    this.hurtTimer = window.setTimeout(() => v.classList.remove("on"), 70);
  }
}
