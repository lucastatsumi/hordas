// Dono: Amigo C (cliente / UI) — HUD em HTML por cima do 3D
import "./hud.css";
import type { Snapshot } from "../../../shared/src/protocol";

export class Hud {
  private el: HTMLDivElement;
  private q<T extends HTMLElement = HTMLElement>(sel: string) {
    return this.el.querySelector(sel) as T;
  }
  private last: Record<string, string> = {};
  private hurtTimer = 0;

  constructor(parent: HTMLElement) {
    this.el = document.createElement("div");
    this.el.id = "hud";
    this.el.innerHTML = `
      <div class="xp"><div class="xp-fill"></div></div>
      <div class="lvl"></div>
      <div class="hp"><div class="hp-fill"></div><div class="hp-text"></div></div>
      <div class="timer"></div>
      <div class="players"></div>
      <div class="center">Conectando...</div>
      <div class="toast"></div>
      <div class="vignette"></div>
      <div class="hint">WASD ou setas para andar · o ataque é automático</div>
    `;
    parent.appendChild(this.el);
    setTimeout(() => this.q(".hint").remove(), 9000);
  }

  // só mexe no DOM quando o valor muda
  private set(sel: string, key: "text" | "width", value: string) {
    const id = sel + key;
    if (this.last[id] === value) return;
    this.last[id] = value;
    const node = this.q(sel);
    if (!node) return;
    if (key === "text") node.textContent = value;
    else node.style.width = value;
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
    this.set(".hp-text", "text", `${Math.ceil(me.hp)} / ${me.maxHp}`);
    this.set(".players", "text", s.players.map((p) => (p.alive ? "" : "💀 ") + p.name).join("\n"));
    this.q(".players").style.whiteSpace = "pre";
    this.set(".center", "text", me.alive ? "" : "Você caiu! A rodada reinicia quando todos caírem...");
  }

  levelUp(level: number) {
    const t = this.q(".toast");
    t.textContent = `NÍVEL ${level}!`;
    t.classList.remove("show");
    void t.offsetWidth; // reinicia a animação
    t.classList.add("show");
  }

  hurt() {
    const v = this.q(".vignette");
    v.classList.add("on");
    clearTimeout(this.hurtTimer);
    this.hurtTimer = window.setTimeout(() => v.classList.remove("on"), 70);
  }
}
