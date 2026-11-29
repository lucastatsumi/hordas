// Dono: C — Fuzy (HUD) — medidor de ping discreto embaixo do minimapa
import "./ping.css";
import type { LatencyMeter } from "../net";

const REFRESH_MS = 500; // texto atualiza 2x por segundo, nada por quadro
const GOOD_MS = 80; // abaixo disso: verde
const OK_MS = 150; // abaixo disso: amarelo; acima: vermelho

export class PingDisplay {
  private el: HTMLDivElement;
  private timer: ReturnType<typeof setInterval>;
  private shown = "";

  constructor(
    container: HTMLElement,
    private meter: LatencyMeter,
  ) {
    const host = container.querySelector<HTMLElement>("#hud") ?? container;
    this.el = document.createElement("div");
    this.el.className = "ping";
    this.el.title = "Ping: tempo de ida e volta até o servidor (média)";
    host.appendChild(this.el);
    this.refresh();
    this.timer = setInterval(() => this.refresh(), REFRESH_MS);
  }

  private refresh() {
    const ms = this.meter.avg;
    const level = ms === null ? "none" : ms < GOOD_MS ? "good" : ms < OK_MS ? "ok" : "bad";
    const text = ms === null ? "📶 —" : `📶 ${Math.round(ms)} ms`;
    const key = `${level}|${text}`;
    if (key === this.shown) return;
    this.shown = key;
    this.el.textContent = text;
    this.el.dataset.level = level;
  }

  dispose() {
    clearInterval(this.timer);
    this.el.remove();
  }
}
