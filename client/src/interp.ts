// Dono: A — Herculano (rede) / feito pela Fuzy (master)
// Suavização do que vem da rede, só visual (o servidor continua mandando em tudo):
// - Interp: desenha os outros (monstros, aliados, tiros) um pouco no passado, entre dois snapshots,
//   em vez de correr atrás do último. Fica liso mesmo com snapshot chegando irregular.
// - Predictor: o próprio herói anda na hora em que você aperta a tecla (mesma conta do servidor em
//   server/src/game/players.ts) e vai sendo corrigido aos poucos pela posição que o servidor manda.
import type { InputState } from "../../shared/src/protocol";
import { movePlayer } from "../../shared/src/playerMovement";

export const INTERP_DELAY_MS = 110; // ~2 snapshots de atraso (20/s)
const GAP_MS = 250; // ficou parado mais que isso = recomeça a interpolar dali (não "escorrega" do ponto antigo)
const MAX_SAMPLES = 6;

interface Sample {
  t: number;
  x: number;
  z: number;
}

export class Interp {
  private s: Sample[] = [];

  push(t: number, x: number, z: number) {
    const last = this.s[this.s.length - 1];
    if (last && last.x === x && last.z === z) return;
    // estava parado: marca que ele ainda estava no ponto antigo agora há pouco
    if (last && t - last.t > GAP_MS) this.s.push({ t: t - 50, x: last.x, z: last.z });
    this.s.push({ t, x, z });
    if (this.s.length > MAX_SAMPLES) this.s.splice(0, this.s.length - MAX_SAMPLES);
  }

  /** Posição no instante `t` (já com o atraso aplicado). Antes/depois das amostras: segura na ponta. */
  sample(t: number, out: { x: number; z: number }) {
    const s = this.s;
    if (!s.length) return false;
    if (t <= s[0].t) {
      out.x = s[0].x;
      out.z = s[0].z;
      return true;
    }
    for (let i = s.length - 1; i > 0; i--) {
      const a = s[i - 1];
      const b = s[i];
      if (t >= a.t) {
        if (t >= b.t) {
          out.x = b.x;
          out.z = b.z;
        } else {
          const k = (t - a.t) / (b.t - a.t);
          out.x = a.x + (b.x - a.x) * k;
          out.z = a.z + (b.z - a.z) * k;
        }
        return true;
      }
    }
    // uma amostra só (parado desde que apareceu): fica nela. Sem isto `out` ficava com o valor anterior
    // (a posição da última entidade desenhada) e o monstro parado aparecia no lugar errado.
    const last = s[s.length - 1];
    out.x = last.x;
    out.z = last.z;
    return true;
  }
}

const SNAP_DIST = 180; // px: erro maior que isso (teleporte, renascer, investida) = pula direto
const CORRECTION = 0.2; // fração do erro corrigida a cada snapshot
const HISTORY_MS = 1500;

/** Predição do movimento do próprio jogador (em px do servidor). */
export class Predictor {
  x = 0;
  y = 0;
  active = false; // false = segue o servidor (morto, dash, sem dados)
  private hist: { t: number; x: number; y: number }[] = [];
  private has = false;

  /** Anda com o input local (mesma conta do servidor; dash/pulo continuam vindo do servidor). */
  step(t: number, dt: number, input: InputState | null, speed: number) {
    if (!this.has || !this.active || !input) return;
    const ix = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    const iy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const yaw = input.yaw ?? 0;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    let dx = ix * cos - iy * sin;
    let dy = ix * sin + iy * cos;
    const len = Math.hypot(dx, dy);
    if (len > 0) {
      dx /= len;
      dy /= len;
      movePlayer(this, dx * speed * dt, dy * speed * dt);
    }
    this.hist.push({ t, x: this.x, y: this.y });
    while (this.hist.length && this.hist[0].t < t - HISTORY_MS) this.hist.shift();
  }

  /**
   * Chegou posição do servidor. Ela mostra onde eu estava ~1 ida e volta atrás: compara com onde a
   * predição estava naquele momento e corrige só a diferença (assim não "puxa para trás" enquanto anda).
   */
  reconcile(t: number, sx: number, sy: number, rttMs: number, active: boolean) {
    const wasActive = this.active;
    this.active = active;
    if (!this.has || !active || !wasActive) {
      this.has = true;
      this.x = sx;
      this.y = sy;
      this.hist.length = 0;
      return;
    }
    const at = t - rttMs - 1000 / 40; // + meio tick do servidor
    let past = this.hist[0];
    for (const h of this.hist) {
      if (h.t > at) break;
      past = h;
    }
    const px = past ? past.x : this.x;
    const py = past ? past.y : this.y;
    const ex = sx - px;
    const ey = sy - py;
    if (Math.hypot(sx - this.x, sy - this.y) > SNAP_DIST + (rttMs / 1000) * 260) {
      this.x = sx;
      this.y = sy;
      this.hist.length = 0;
      return;
    }
    const x = this.x;
    const y = this.y;
    movePlayer(this, ex * CORRECTION, ey * CORRECTION);
    const appliedX = this.x - x;
    const appliedY = this.y - y;
    for (const h of this.hist) {
      h.x += appliedX;
      h.y += appliedY;
    }
  }
}
