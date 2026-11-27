// Dono: Amigo C (cliente / UI) — HUD em HTML por cima do 3D
import "./hud.css";
import {
  MAX_SPELL_LEVEL,
  RARITY_INFO,
  SPELL_INFO,
  STAT_INFO,
  ULT_INFO,
  ULT_MAX,
  formatBonuses,
  type Rarity,
  type Snapshot,
  type SpellId,
  type StatKey,
} from "../../../shared/src/protocol";
import type { VirtualButton } from "../input";

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

export class Hud {
  private el: HTMLDivElement;
  private last: Record<string, string> = {};
  private hurtTimer = 0;
  private panelOpen = window.innerWidth > 900;

  constructor(parent: HTMLElement, onButton: (button: VirtualButton, down: boolean) => void) {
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
        <div class="panel-title items-title">ITENS</div>
        <div class="items"></div>
      </div>
      <button class="panel-toggle" type="button">📜 Status</button>
      <div class="spells"></div>
      <div class="boss"><div class="boss-name"></div><div class="boss-bar"><div class="boss-fill"></div></div></div>
      <div class="actions">
        <button class="act ult" data-btn="ult" type="button">
          <span class="ult-fill"></span>
          <span class="act-label">${ULT_INFO.icon}<small class="ult-text">R</small></span>
        </button>
        <button class="act dash" data-btn="dash" type="button">
          <span class="dash-fill"></span>
          <span class="act-label">DASH<small>SHIFT</small></span>
        </button>
        <button class="act jump" data-btn="jump" type="button"><span class="act-label">PULAR<small>ESPAÇO</small></span></button>
      </div>
      <div class="feed"></div>
      <div class="center">Conectando...</div>
      <div class="toast"></div>
      <div class="vignette"></div>
      <div class="hint">WASD andar · ESPAÇO pular · SHIFT dash · R super magia (quando a barra encher) · C status</div>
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
    window.addEventListener("keydown", (e) => {
      if (e.code === "KeyC" && !e.repeat) this.togglePanel();
    });
    this.applyPanel();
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
    if (!s || !me) {
      this.set(".center", "text", "Conectando...");
      return;
    }
    const mm = Math.floor(s.elapsed / 60);
    const ss = Math.floor(s.elapsed % 60).toString().padStart(2, "0");
    this.set(".timer", "text", `${mm}:${ss}`);
    this.set(".lvl", "text", `NÍVEL ${me.level}`);
    this.set(".xp-fill", "width", `${(me.xp / me.xpToNext) * 100}%`);
    this.set(".hp-fill", "width", `${(me.hp / me.maxHp) * 100}%`);
    this.set(".hp-text", "text", `${Math.ceil(me.hp)} / ${Math.round(me.maxHp)}`);
    this.set(".players", "text", s.players.map((p) => (p.alive ? "" : "💀 ") + p.name).join("\n"));
    this.set(".center", "text", me.alive ? "" : "Você caiu! A rodada reinicia quando todos caírem...");

    // super magia
    const ultPct = (me.ult / ULT_MAX) * 100;
    const ultReady = me.ult >= ULT_MAX;
    this.set(".ult-fill", "height", `${me.ultActive ? 100 : ultPct}%`);
    this.set(".ult-text", "text", me.ultActive ? "ATIVA!" : ultReady ? "PRONTO! R" : `${Math.floor(ultPct)}%`);
    this.toggle(".ult", "ready", ultReady && !me.ultActive);
    this.toggle(".ult", "active", me.ultActive);

    // dash
    this.set(".dash-fill", "height", `${me.dashReady * 100}%`);
    this.toggle(".dash", "ready", me.dashReady >= 1);

    // chefão
    this.toggle(".boss", "show", !!s.boss);
    if (s.boss) {
      this.set(".boss-name", "text", `👑 ${s.boss.name}`);
      this.set(".boss-fill", "width", `${(s.boss.hp / s.boss.maxHp) * 100}%`);
    }

    // atributos
    this.set(
      ".stats",
      "html",
      (Object.keys(STAT_INFO) as StatKey[])
        .map((k) => `<div class="stat"><span>${STAT_INFO[k].label}</span><b>${STAT_INFO[k].format(me.stats[k])}</b></div>`)
        .join(""),
    );

    // itens (mais recentes primeiro)
    this.set(".items-title", "text", `ITENS (${me.items.length})`);
    this.set(
      ".items",
      "html",
      me.items.length === 0
        ? `<div class="empty">Mate monstros para achar baús</div>`
        : me.items
            .slice()
            .reverse()
            .map((it) => {
              const r = RARITY_INFO[it.rarity];
              return `<div class="item" style="--c:${r.css}"><b>${esc(it.name)}</b><small>${r.label} · ${formatBonuses(it.bonuses)}</small></div>`;
            })
            .join(""),
    );

    // barra de magias
    this.set(
      ".spells",
      "html",
      (Object.keys(me.spells) as SpellId[])
        .map((id) => {
          const lv = me.spells[id] ?? 0;
          const info = SPELL_INFO[id];
          const pips = Array.from({ length: MAX_SPELL_LEVEL }, (_, i) => `<i class="${i < lv ? "on" : ""}"></i>`).join("");
          return `<div class="spell" title="${info.name}: ${info.desc}"><div class="icon">${info.icon}</div><div class="pips">${pips}</div><small>${info.name}</small></div>`;
        })
        .join(""),
    );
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
    div.className = "feed-item" + (rarity === "lendario" ? " legendary" : "");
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
