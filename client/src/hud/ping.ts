// Dono: C — Fuzy (HUD) — medidor de ping discreto embaixo do minimapa
import "./ping.css";
import { getNetStats, type LatencyMeter } from "../net";

const REFRESH_MS = 500; // texto atualiza 2x por segundo, nada por quadro
const GOOD_MS = 80; // abaixo disso: verde
const OK_MS = 150; // abaixo disso: amarelo; acima: vermelho

export class PingDisplay {
  private el: HTMLDivElement;
  private timer: ReturnType<typeof setInterval>;
  private shown = "";
  private detail = false;
  private logTimer: ReturnType<typeof setInterval>;

  constructor(
    container: HTMLElement,
    private meter: LatencyMeter,
  ) {
    const host = container.querySelector<HTMLElement>("#hud") ?? container;
    this.el = document.createElement("div");
    this.el.className = "ping";
    this.el.title = "Ping: tempo de ida e volta até o servidor (média)";
    host.appendChild(this.el);
    // ?rede na URL: mostra também o atraso real do estado e o ritmo dos snapshots
    this.detail = new URLSearchParams(location.search).has("rede");
    this.logTimer = setInterval(() => this.log(), 10_000);
    this.refresh();
    this.timer = setInterval(() => this.refresh(), REFRESH_MS);
  }

  private refresh() {
    const ms = this.meter.avg;
    const level = ms === null ? "none" : ms < GOOD_MS ? "good" : ms < OK_MS ? "ok" : "bad";
    const n = getNetStats();
    let text = ms === null ? "📶 —" : `📶 ${Math.round(ms)} ms`;
    const info = `estado com ${n.snapshotAge === null ? "?" : Math.round(n.snapshotAge)} ms de atraso · snapshot a cada ${Math.round(n.interval)} ms (±${Math.round(n.jitter)})`;
    if (this.detail && ms !== null) text += ` · ${info}`;
    this.el.title = `Ping: tempo de ida e volta até o servidor (média)
${info}`;
    const key = `${level}|${text}`;
    if (key === this.shown) return;
    this.shown = key;
    this.el.textContent = text;
    this.el.dataset.level = level;
  }

  // a cada 10 s no console, para medir sem abrir nada
  private log() {
    const n = getNetStats();
    const ms = this.meter.avg;
    if (ms === null) return;
    console.info(
      `[rede] ping ${Math.round(ms)} ms · atraso do estado ${n.snapshotAge === null ? "?" : Math.round(n.snapshotAge)} ms · snapshot a cada ${Math.round(n.interval)} ms (±${Math.round(n.jitter)})`,
    );
  }

  dispose() {
    clearInterval(this.timer);
    clearInterval(this.logTimer);
    this.el.remove();
  }
}
