// Dono: C — Fuzy (visual)
// Vitrine de efeitos SÓ PARA DESENVOLVIMENTO: abra o jogo com `?fxdemo` (no `npm run dev`).
// Coloca bonecos de treino na frente do seu herói e injeta no snapshot os mesmos eventos de efeito (fx) e
// projéteis que o servidor mandaria, em ciclo, para ver/printar os efeitos sem precisar achar monstros.
// Não muda nada no servidor nem no jogo de verdade (no build de produção isto nem liga).
import { heroClass, type FxEvent, type ProjectileState, type Snapshot } from "../../../shared/src/protocol";

interface Shot {
  id: number;
  kind: ProjectileState["kind"];
  x: number;
  y: number;
  vx: number;
  vy: number;
  start: number;
  until: number;
  boom?: number; // raio da explosão no fim (bola de fogo)
}

const DUMMIES = 6;
const DUMMY_HP = 1000;

export class FxDemo {
  private t0 = performance.now() / 1000;
  private step = -1;
  private shots: Shot[] = [];
  private nextShot = -1;
  private hp = DUMMY_HP;
  private pending: FxEvent[] = [];

  static enabled() {
    return import.meta.env.DEV && new URLSearchParams(location.search).has("fxdemo");
  }

  inject(s: Snapshot, myId: string): Snapshot {
    const me = s.players.find((p) => p.id === myId);
    if (!me) return s;
    const now = performance.now() / 1000 - this.t0;
    const cls = heroClass(me.hero);
    const fx: FxEvent[] = [...s.fx, ...this.pending];
    this.pending = [];
    const cx = me.x + 150;
    const cy = me.y;

    // um golpe/magia por segundo, em ciclo
    const step = Math.floor(now / 1.1);
    // window.__fxPause = true no console: para o ciclo (para disparar efeitos à mão e printar)
    const paused = !!(window as unknown as { __fxPause?: boolean }).__fxPause;
    if (step !== this.step && !paused) {
      this.step = step;
      const angle = 0; // mira para a direita (onde estão os bonecos)
      const at = (kind: FxEvent["kind"], anim: FxEvent["anim"], extra: Partial<FxEvent> = {}) =>
        fx.push({ kind, x: me.x, y: me.y, owner: me.id, angle, anim, ...extra });
      const seq = cls === "mago" ? 6 : cls === "guerreiro" ? 4 : 3;
      const k = step % seq;
      if (cls === "guerreiro") {
        if (k === 0 || k === 1) at("golpe", "basic", { radius: 80 });
        else if (k === 2) at("investida", "q");
        else at("giro", "e", { radius: 130 });
        this.hp -= k === 3 ? 28 : 16;
      } else if (cls === "mago") {
        if (k === 0 || k === 1) {
          at("lancar", "basic");
          this.shoot("arcano", me.x, me.y, cx, cy, 560);
        } else if (k === 2) {
          at("lancar", "q");
          this.shoot("fogo", me.x, me.y, cx, cy, 430, 95);
        } else if (k === 3) {
          at("nova", "e", { radius: 170 });
          this.hp -= 14;
        } else if (k === 4) {
          fx.push({ kind: "raio", x: cx, y: cy - 30 });
          this.hp -= 20;
        } else {
          at("lancar", "basic");
          this.shoot("arcano", me.x, me.y, cx, cy + 40, 560);
        }
      } else {
        at("lancar", "basic");
        this.shoot("adaga", me.x, me.y, cx, cy, 720);
      }
      if (this.hp < 200) this.hp = DUMMY_HP;
    }

    // projéteis falsos andando; ao chegar, somem (e a bola de fogo explode)
    const projectiles = [...s.projectiles];
    this.shots = this.shots.filter((sh) => {
      const left = sh.until - now;
      if (left <= 0) {
        this.hp -= sh.boom ? 32 : 11;
        if (sh.boom) this.pending.push({ kind: "explosao", x: Math.round(sh.x + sh.vx * left), y: Math.round(sh.y + sh.vy * left), radius: sh.boom });
        return false;
      }
      const t = now - sh.start;
      projectiles.push({ id: sh.id, kind: sh.kind, x: Math.round(sh.x + sh.vx * t), y: Math.round(sh.y + sh.vy * t) });
      return true;
    });

    // bonecos de treino (tipo de monstro comum), parados em leque na frente do herói
    const enemies = [...s.enemies];
    for (let i = 0; i < DUMMIES; i++) {
      const a = ((i - (DUMMIES - 1) / 2) / DUMMIES) * 1.6;
      enemies.push({
        id: -100 - i,
        type: "slime",
        x: Math.round(me.x + Math.cos(a) * (120 + (i % 2) * 40)),
        y: Math.round(me.y + Math.sin(a) * (120 + (i % 2) * 40)),
        hp: this.hp,
        radius: 18,
        slowed: false,
        elite: false,
        boss: false,
      });
    }
    return { ...s, fx, projectiles, enemies };
  }

  private shoot(kind: Shot["kind"], x: number, y: number, tx: number, ty: number, speed: number, boom?: number) {
    const d = Math.hypot(tx - x, ty - y) || 1;
    const time = d / speed;
    const now = performance.now() / 1000 - this.t0;
    const id = this.nextShot--;
    this.shots.push({ id, kind, x, y, vx: ((tx - x) / d) * speed, vy: ((ty - y) / d) * speed, start: now, until: now + time, boom });
  }
}
