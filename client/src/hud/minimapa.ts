// Dono: C — Fuzy (HUD / mapa)
// Minimapa no canto da tela + mapa grande (tecla M ou toque no minimapa).
// Tudo em canvas 2D, redesenhado ~12x por segundo com o que chega no snapshot (não renderiza o 3D de novo).
// O mapa fica sempre com o NORTE PARA CIMA (a câmera gira livre na 3ª pessoa; um mapa girando confundiria).
// A seta é para onde você anda e o leque claro é para onde a câmera olha.
import "./minimapa.css";
import { WORLD, roomIndex, type ChestState, type EnemyState, type PlayerState, type Snapshot } from "../../../shared/src/protocol";
import { mapFeatures, mapFeaturesVersion } from "./mapFeatures";

// ---------- coisas fixas do mapa (o snapshot não traz; mesmas regras do servidor) ----------

const CX = WORLD.width / 2;
const CY = WORLD.height / 2;
const SAFE_RADIUS = 520; // acampamento dos jogadores (server/src/game/enemies.ts)
const ZONE_RINGS = [900, 1300]; // zona 1 < 900 px < zona 2 < 1300 px < zona 3
const LAIR_MARGIN = 380; // covis dos chefes a 380 px dos cantos
const LAIRS = [
  { name: "Rei Cogumelo", x: LAIR_MARGIN, y: LAIR_MARGIN },
  { name: "Golem Ancestral", x: WORLD.width - LAIR_MARGIN, y: LAIR_MARGIN },
  { name: "Dragão Ancião", x: LAIR_MARGIN, y: WORLD.height - LAIR_MARGIN },
  { name: "Lorde Demônio", x: WORLD.width - LAIR_MARGIN, y: WORLD.height - LAIR_MARGIN },
];

const REDRAW_MS = 80; // ~12 quadros por segundo
const ZOOMS = [260, 380, 550, 800, 1150]; // metade da largura que o minimapa mostra (px do mundo)
const BASE_SIZE = 900; // resolução do fundo pré-desenhado (o mapa inteiro)
const EDGE_SECTORS = 16; // direções em que os monstros distantes são agrupados na borda

const COLORS = {
  grass: ["#5d8f3e", "#55833a", "#4b7535", "#3f6430"], // zona 0..3 (mais escuro = mais perigoso)
  trail: "rgba(196, 160, 105, 0.85)",
  water: "#3fa9d6",
  waterEdge: "#2a7fa6",
  ruin: "#b9b0a3",
  grove: "rgba(30, 70, 30, 0.55)",
  enemy: "#ff5a4f",
  elite: "#ffab40",
  boss: "#d05cff",
  camp: "#e53935",
  campCleared: "#8d8d8d",
  lair: "#9c27b0",
};
const CHEST_COLORS: Record<ChestState["tier"], string> = { 1: "#a8743f", 2: "#9fb6c8", 3: "#ffd54f" };

const hex = (c: number) => "#" + c.toString(16).padStart(6, "0");
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

// ---------- acampamentos de monstros (deduzidos) ----------
// O snapshot não diz onde ficam os acampamentos. Mas monstro sem ninguém por perto fica passeando perto de
// casa, então grupos de monstros longe dos jogadores = acampamento. O mapa lembra os que já viu.
interface KnownCamp {
  x: number;
  y: number;
  alive: number; // monstros vistos no último check
  elite: boolean;
}
const CAMP_JOIN = 110; // monstro a menos disso de QUALQUER um do grupo = mesmo grupo
const CAMP_MATCH = 240; // o servidor deixa os acampamentos a 300+ px uns dos outros: mais perto que isso = é o mesmo
const AWAY_FROM_PLAYERS = 380; // monstro com jogador mais perto que isso pode estar perseguindo (não conta)

class CampTracker {
  camps: KnownCamp[] = [];
  private lastCheck = 0;

  update(enemies: EnemyState[], players: PlayerState[], now: number) {
    if (now - this.lastCheck < 700) return;
    this.lastCheck = now;
    const nearLair = (e: EnemyState) => LAIRS.some((l) => Math.hypot(l.x - e.x, l.y - e.y) < 260);
    const home = enemies.filter(
      (e) => !e.boss && !nearLair(e) && players.every((p) => Math.hypot(p.x - e.x, p.y - e.y) > AWAY_FROM_PLAYERS),
    );
    // agrupa por vizinhança (monstros passeiam espalhados em volta de casa)
    const groupOf = home.map((_, i) => i);
    const find = (i: number): number => (groupOf[i] === i ? i : (groupOf[i] = find(groupOf[i])));
    for (let i = 0; i < home.length; i++)
      for (let j = i + 1; j < home.length; j++)
        if (Math.hypot(home[i].x - home[j].x, home[i].y - home[j].y) < CAMP_JOIN) groupOf[find(i)] = find(j);
    const byRoot = new Map<number, { x: number; y: number; n: number; elite: boolean }>();
    home.forEach((e, i) => {
      const r = find(i);
      const g = byRoot.get(r) ?? byRoot.set(r, { x: 0, y: 0, n: 0, elite: false }).get(r)!;
      g.x += e.x;
      g.y += e.y;
      g.n++;
      g.elite ||= e.elite;
    });
    const groups = [...byRoot.values()];
    const seen = new Set<KnownCamp>();
    for (const g of groups) {
      const x = g.x / g.n;
      const y = g.y / g.n;
      let best: KnownCamp | null = null;
      let bestD = CAMP_MATCH;
      for (const c of this.camps) {
        const d = Math.hypot(c.x - x, c.y - y);
        if (d < bestD) (best = c), (bestD = d);
      }
      if (best) {
        // anda devagar para o centro do grupo (monstros passeiam em volta de casa)
        best.x += (x - best.x) * 0.15;
        best.y += (y - best.y) * 0.15;
        best.alive = seen.has(best) ? best.alive + g.n : g.n;
        best.elite = g.elite || (seen.has(best) && best.elite);
        seen.add(best);
      } else {
        const c = { x, y, alive: g.n, elite: g.elite };
        this.camps.push(c);
        seen.add(c);
      }
    }
    // acampamento conhecido sem monstro nenhum por perto = limpo (renasce depois; o mapa mostra cinza)
    for (const c of this.camps) {
      if (seen.has(c)) continue;
      const anyNear = enemies.some((e) => Math.hypot(e.x - c.x, e.y - c.y) < CAMP_MATCH);
      if (!anyNear) c.alive = 0;
    }
    // dois "acampamentos" colados são o mesmo (um grupo que se dividiu): fica o que tem monstros
    this.camps.sort((a, b) => b.alive - a.alive);
    this.camps = this.camps.filter((c, i) => !this.camps.slice(0, i).some((o) => Math.hypot(o.x - c.x, o.y - c.y) < CAMP_MATCH));
  }
}

// ---------- desenho dos ícones (usado no mapa e na legenda) ----------

type Ctx = CanvasRenderingContext2D;

function drawArrow(ctx: Ctx, x: number, y: number, angle: number, size: number, color: string) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(size, 0);
  ctx.lineTo(-size * 0.75, size * 0.7);
  ctx.lineTo(-size * 0.35, 0);
  ctx.lineTo(-size * 0.75, -size * 0.7);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = Math.max(1.5, size * 0.22);
  ctx.strokeStyle = "#10142a";
  ctx.stroke();
  ctx.restore();
}

// bola na borda do minimapa (quadrado) com uma ponta virada para onde está o alvo
function drawEdgeMarker(ctx: Ctx, w: number, h: number, angle: number, u: number, r: number, color: string, letter = "") {
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const half = Math.min(w, h) / 2 - 15 * u;
  const d = half / Math.max(Math.abs(cos), Math.abs(sin));
  let x = w / 2 + cos * d;
  let y = h / 2 + sin * d;
  // desvia do que fica por cima do mapa: botões de zoom, botão M e o "N" do norte
  if (x > w - 48 * u && y > h - 72 * u) x = w - 48 * u;
  if (x < 38 * u && y > h - 36 * u) y = h - 36 * u;
  if (Math.abs(x - w / 2) < 14 * u && y < 28 * u) y = 28 * u;
  // ponta (triângulo) encostada na bola, do lado do alvo
  const tip = r + 7 * u;
  ctx.beginPath();
  ctx.moveTo(x + cos * tip, y + sin * tip);
  ctx.lineTo(x + Math.cos(angle + 0.9) * (r + u), y + Math.sin(angle + 0.9) * (r + u));
  ctx.lineTo(x + Math.cos(angle - 0.9) * (r + u), y + Math.sin(angle - 0.9) * (r + u));
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = u;
  ctx.strokeStyle = "#fff";
  ctx.stroke();
  drawDot(ctx, x, y, r, color, "#fff", 1.2 * u);
  if (!letter) return;
  ctx.font = `bold ${r * 1.4}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#10142a";
  ctx.fillText(letter, x, y + u * 0.5);
}

function drawDot(ctx: Ctx, x: number, y: number, r: number, fill: string, stroke = "rgba(0,0,0,0.75)", lw = 1.2) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (lw > 0) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

// barraca: triângulo com a porta
function drawCamp(ctx: Ctx, x: number, y: number, s: number, cleared: boolean, elite: boolean) {
  ctx.beginPath();
  ctx.moveTo(x, y - s);
  ctx.lineTo(x + s, y + s * 0.75);
  ctx.lineTo(x - s, y + s * 0.75);
  ctx.closePath();
  ctx.fillStyle = cleared ? COLORS.campCleared : COLORS.camp;
  ctx.fill();
  ctx.lineWidth = Math.max(1.2, s * 0.22);
  ctx.strokeStyle = elite && !cleared ? COLORS.elite : "#1b0d0d";
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x, y - s * 0.1);
  ctx.lineTo(x + s * 0.3, y + s * 0.75);
  ctx.lineTo(x - s * 0.3, y + s * 0.75);
  ctx.closePath();
  ctx.fillStyle = "rgba(0,0,0,0.55)";
  ctx.fill();
}

function drawChest(ctx: Ctx, x: number, y: number, s: number, tier: ChestState["tier"]) {
  const w = s * 1.6;
  const h = s * 1.15;
  ctx.fillStyle = CHEST_COLORS[tier];
  ctx.strokeStyle = "#20140a";
  ctx.lineWidth = Math.max(1.2, s * 0.22);
  ctx.beginPath();
  ctx.rect(x - w / 2, y - h / 2, w, h);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y - h * 0.08);
  ctx.lineTo(x + w / 2, y - h * 0.08);
  ctx.stroke();
}

function drawLair(ctx: Ctx, x: number, y: number, s: number, alive: boolean) {
  drawDot(ctx, x, y, s, alive ? COLORS.lair : "#555", alive ? "#ffcc80" : "#222", Math.max(1.5, s * 0.18));
  ctx.font = `${Math.round(s * 1.2)}px system-ui, "Segoe UI Emoji", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.globalAlpha = alive ? 1 : 0.55;
  ctx.fillText("💀", x, y + s * 0.06);
  ctx.globalAlpha = 1;
}

function drawSafeCamp(ctx: Ctx, x: number, y: number, s: number) {
  drawDot(ctx, x, y, s, "#43a047", "#e8f5e9", Math.max(1.5, s * 0.16));
  ctx.font = `${Math.round(s * 1.15)}px system-ui, "Segoe UI Emoji", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("🔥", x, y + s * 0.05);
}

function drawLabel(ctx: Ctx, text: string, x: number, y: number, size: number, color = "#fff") {
  ctx.font = `${size}px "Lilita One", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(0,0,0,0.8)";
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// ---------- fundo (terreno, zonas, lagos, ruínas, trilhas): desenhado uma vez ----------

function buildBase(): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = BASE_SIZE;
  const ctx = c.getContext("2d")!;
  const k = BASE_SIZE / WORLD.width;
  const R = Math.hypot(CX, CY);
  // zonas: anéis do centro para fora (mais escuro = mais perigoso)
  const g = ctx.createRadialGradient(CX * k, CY * k, 0, CX * k, CY * k, R * k);
  const stops: [number, string][] = [
    [0, COLORS.grass[0]],
    [SAFE_RADIUS / R, COLORS.grass[0]],
    [ZONE_RINGS[0] / R, COLORS.grass[1]],
    [ZONE_RINGS[1] / R, COLORS.grass[2]],
    [1, COLORS.grass[3]],
  ];
  for (const [o, col] of stops) g.addColorStop(Math.min(1, o), col);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, BASE_SIZE, BASE_SIZE);
  // limites das zonas (tracejado)
  ctx.setLineDash([6, 6]);
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  for (const r of ZONE_RINGS) {
    ctx.beginPath();
    ctx.arc(CX * k, CY * k, r * k, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  // área segura
  ctx.beginPath();
  ctx.arc(CX * k, CY * k, SAFE_RADIUS * k, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(160, 230, 120, 0.14)";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "rgba(200, 255, 170, 0.45)";
  ctx.stroke();

  const features = mapFeatures();
  // bosques
  ctx.fillStyle = COLORS.grove;
  for (const f of features) {
    if (f.kind !== "bosque") continue;
    ctx.beginPath();
    ctx.arc(f.x * k, f.y * k, f.r * k, 0, Math.PI * 2);
    ctx.fill();
  }
  // trilhas: liga os pontos de cada trilha, saindo do centro
  const trails = new Map<number, { x: number; y: number }[]>();
  for (const f of features) if (f.kind === "trilha") (trails.get(f.trail) ?? trails.set(f.trail, []).get(f.trail)!).push(f);
  ctx.lineCap = ctx.lineJoin = "round";
  ctx.strokeStyle = COLORS.trail;
  ctx.lineWidth = Math.max(2.5, 34 * k);
  for (const pts of trails.values()) {
    pts.sort((a, b) => Math.hypot(a.x - CX, a.y - CY) - Math.hypot(b.x - CX, b.y - CY));
    ctx.beginPath();
    ctx.moveTo(CX * k, CY * k);
    for (const p of pts) ctx.lineTo(p.x * k, p.y * k);
    ctx.stroke();
  }
  // lagos
  for (const f of features) {
    if (f.kind !== "lago") continue;
    ctx.beginPath();
    ctx.ellipse(f.x * k, f.y * k, f.rx * k, f.ry * k, 0, 0, Math.PI * 2);
    ctx.fillStyle = COLORS.water;
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = COLORS.waterEdge;
    ctx.stroke();
  }
  // ruínas: piso quadrado + pilares em roda
  for (const f of features) {
    if (f.kind !== "ruina") continue;
    const r = f.r * k;
    ctx.fillStyle = "rgba(185, 176, 163, 0.45)";
    ctx.fillRect(f.x * k - r * 0.7, f.y * k - r * 0.7, r * 1.4, r * 1.4);
    ctx.fillStyle = COLORS.ruin;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(f.x * k + Math.cos(a) * r * 0.85, f.y * k + Math.sin(a) * r * 0.85, Math.max(1.2, r * 0.16), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // borda do mundo
  ctx.lineWidth = 4;
  ctx.strokeStyle = "rgba(0,0,0,0.45)";
  ctx.strokeRect(0, 0, BASE_SIZE, BASE_SIZE);
  return c;
}

// ---------- o componente ----------

type ColorOf = (playerId: string) => number;

export class Minimap {
  private root: HTMLDivElement;
  private mini: HTMLCanvasElement;
  private miniCtx: Ctx;
  private overlay: HTMLDivElement;
  private big: HTMLCanvasElement;
  private bigCtx: Ctx;
  private base: HTMLCanvasElement | null = null;
  private baseVersion = -1;
  private zoom = 2;
  private open = false;
  private lastDraw = 0;
  private camps = new CampTracker();
  private phase = 1;
  // direção em que eu ando (calculada pelo movimento entre snapshots)
  private heading = -Math.PI / 2;
  private lastPos: { x: number; y: number } | null = null;
  private snapshot: Snapshot | null = null;
  private myId = "";
  private camYaw = 0;

  constructor(
    container: HTMLElement,
    private colorOf: ColorOf,
  ) {
    const host = container.querySelector<HTMLElement>("#hud") ?? container;
    this.root = document.createElement("div");
    this.root.className = "mm";
    this.root.title = "Mapa (M) · rodinha ou +/- = zoom";
    this.root.innerHTML = `
      <canvas class="mm-canvas"></canvas>
      <div class="mm-zoom">
        <button type="button" data-zoom="-1" aria-label="Aproximar">+</button>
        <button type="button" data-zoom="1" aria-label="Afastar">−</button>
      </div>
      <span class="mm-key">M</span>
    `;
    host.appendChild(this.root);
    this.mini = this.root.querySelector("canvas")!;
    this.miniCtx = this.mini.getContext("2d")!;

    this.overlay = document.createElement("div");
    this.overlay.className = "mapa";
    this.overlay.innerHTML = `
      <div class="mapa-box">
        <div class="mapa-head">🗺️ MAPA <span class="key">M</span><button class="mapa-close" type="button" aria-label="Fechar">✕</button></div>
        <div class="mapa-body">
          <canvas class="mapa-canvas"></canvas>
          <div class="mapa-legenda"></div>
        </div>
      </div>
    `;
    host.appendChild(this.overlay);
    this.big = this.overlay.querySelector("canvas")!;
    this.bigCtx = this.big.getContext("2d")!;
    this.buildLegend();

    // zoom: botões, rodinha em cima do minimapa e teclas +/-
    for (const b of this.root.querySelectorAll<HTMLButtonElement>("[data-zoom]")) {
      b.addEventListener("pointerdown", (e) => e.stopPropagation());
      b.addEventListener("click", (e) => {
        e.stopPropagation();
        this.changeZoom(Number(b.dataset.zoom));
      });
    }
    this.root.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.changeZoom(e.deltaY > 0 ? 1 : -1);
    });
    // clique / toque no minimapa abre o mapa grande
    this.root.addEventListener("click", () => this.toggle(true));
    this.overlay.addEventListener("click", (e) => {
      if (e.target === this.overlay) this.toggle(false); // tocou fora da caixa
    });
    this.overlay.querySelector(".mapa-close")!.addEventListener("click", () => this.toggle(false));
    window.addEventListener("keydown", (e) => {
      if (e.repeat || (e.target as HTMLElement)?.closest?.("input, textarea")) return;
      if (e.code === "KeyM") this.toggle();
      else if (e.code === "Escape" && this.open) this.toggle(false);
      else if (e.code === "Equal" || e.code === "NumpadAdd") this.changeZoom(-1);
      else if (e.code === "Minus" || e.code === "NumpadSubtract") this.changeZoom(1);
    });
    window.addEventListener("resize", () => this.draw(true));
  }

  // chamado todo quadro pelo Game; só redesenha ~12x por segundo
  update(snapshot: Snapshot | null, myId: string, camYaw: number) {
    this.snapshot = snapshot;
    this.myId = myId;
    this.camYaw = camYaw;
    const now = performance.now();
    if (now - this.lastDraw < REDRAW_MS) return;
    this.lastDraw = now;
    this.draw();
  }

  private changeZoom(step: number) {
    this.zoom = Math.max(0, Math.min(ZOOMS.length - 1, this.zoom + step));
    this.draw(true);
  }

  private toggle(force?: boolean) {
    this.open = force ?? !this.open;
    this.overlay.classList.toggle("open", this.open);
    // na câmera de costas o mouse fica preso: solta para poder olhar o mapa
    if (this.open && document.pointerLockElement) document.exitPointerLock();
    this.draw(true);
  }

  private fitCanvas(c: HTMLCanvasElement) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(c.clientWidth * dpr));
    const h = Math.max(1, Math.round(c.clientHeight * dpr));
    if (c.width !== w || c.height !== h) (c.width = w), (c.height = h);
    return dpr;
  }

  private draw(force = false) {
    const s = this.snapshot;
    if (force) this.lastDraw = performance.now();
    if (!this.base || this.baseVersion !== mapFeaturesVersion()) {
      this.base = buildBase();
      this.baseVersion = mapFeaturesVersion();
    }
    const me = s?.players.find((p) => p.id === this.myId) ?? null;
    // sala nova: esquece os acampamentos da anterior
    if (s && s.phase !== this.phase) {
      this.phase = s.phase;
      this.camps = new CampTracker();
    }
    if (s) this.camps.update(s.enemies, s.players.filter((p) => p.alive), performance.now());
    if (me) {
      if (this.lastPos) {
        const dx = me.x - this.lastPos.x;
        const dy = me.y - this.lastPos.y;
        if (Math.hypot(dx, dy) > 2) this.heading = Math.atan2(dy, dx);
      }
      this.lastPos = { x: me.x, y: me.y };
    }
    this.drawMini(s, me);
    if (this.open) this.drawBig(s, me);
  }

  // ---------- minimapa (segue o jogador) ----------

  private drawMini(s: Snapshot | null, me: PlayerState | null) {
    const c = this.mini;
    const dpr = this.fitCanvas(c);
    const ctx = this.miniCtx;
    const W = c.width;
    const H = c.height;
    const half = ZOOMS[this.zoom];
    const cx = me?.x ?? CX;
    const cy = me?.y ?? CY;
    const scale = W / (half * 2); // px de tela por px do mundo
    const toX = (x: number) => (x - cx) * scale + W / 2;
    const toY = (y: number) => (y - cy) * scale + H / 2;

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#1d2a1a"; // fora do mundo
    ctx.fillRect(0, 0, W, H);
    // fundo: recorta o pedaço do mapa pré-desenhado
    const k = BASE_SIZE / WORLD.width;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.base!, (cx - half) * k, (cy - half) * k, half * 2 * k, half * 2 * k, 0, 0, W, H);

    const u = dpr; // tamanho base dos ícones
    const inView = (x: number, y: number, m = 20) => {
      const sx = toX(x);
      const sy = toY(y);
      return sx > -m && sx < W + m && sy > -m && sy < H + m;
    };

    // leque da câmera
    if (me) this.drawCone(ctx, toX(me.x), toY(me.y), 46 * u);

    drawSafeCamp(ctx, toX(CX), toY(CY), 8 * u);
    this.drawStatics(ctx, toX, toY, u, s, inView);

    // monstros perto
    if (s) {
      for (const e of s.enemies) {
        if (!inView(e.x, e.y, 6)) continue;
        this.drawEnemy(ctx, toX(e.x), toY(e.y), u, e);
      }
    }
    this.drawPlayers(ctx, toX, toY, u, s, me, false);

    // marcadores de borda: bola apontando a direção de quem está fora do minimapa
    if (s && me) {
      const edge = (x: number, y: number, r: number, color: string, letter?: string) =>
        drawEdgeMarker(ctx, W, H, Math.atan2(y - me.y, x - me.x), u, r * u, color, letter);
      // monstros: uma bola por direção (são mais de 100: um por um viraria um anel sólido)
      const far = new Map<number, { e: EnemyState; count: number }>();
      const bosses: EnemyState[] = [];
      for (const e of s.enemies) {
        if (inView(e.x, e.y, 0)) continue;
        if (e.boss) {
          bosses.push(e);
          continue;
        }
        const sector = Math.round((Math.atan2(e.y - me.y, e.x - me.x) / (Math.PI * 2)) * EDGE_SECTORS + EDGE_SECTORS) % EDGE_SECTORS;
        const group = far.get(sector);
        if (!group) far.set(sector, { e, count: 1 });
        else {
          group.count++;
          // aponta para o mais perto daquela direção
          if (Math.hypot(e.x - me.x, e.y - me.y) < Math.hypot(group.e.x - me.x, group.e.y - me.y)) group.e = e;
        }
      }
      // quanto mais monstros naquela direção, maior a bola
      for (const { e, count } of far.values()) edge(e.x, e.y, 3.4 + Math.min(count, 10) * 0.18, COLORS.enemy);
      for (const e of bosses) edge(e.x, e.y, 6.5, COLORS.boss);
      // jogadores: bola maior, na cor deles, com a inicial do nome
      for (const p of s.players) {
        if (p.id !== me.id && !inView(p.x, p.y, 0)) edge(p.x, p.y, 7.5, hex(this.colorOf(p.id)), p.name.charAt(0).toUpperCase());
      }
    }
    // norte
    drawLabel(ctx, "N", W / 2, 15 * u, 12 * u, "#ffe066");
  }

  // ---------- mapa grande (mundo inteiro) ----------

  private drawBig(s: Snapshot | null, me: PlayerState | null) {
    const c = this.big;
    const dpr = this.fitCanvas(c);
    const ctx = this.bigCtx;
    const W = c.width;
    const scale = W / WORLD.width;
    const toX = (x: number) => x * scale;
    const toY = (y: number) => y * scale;
    const u = dpr * Math.max(0.7, Math.min(1.5, c.clientWidth / 560)); // ícones acompanham o tamanho do mapa

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, W, c.height);
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.base!, 0, 0, W, c.height);

    if (me) this.drawCone(ctx, toX(me.x), toY(me.y), 40 * u);
    drawSafeCamp(ctx, toX(CX), toY(CY), 10 * u);
    drawLabel(ctx, "Acampamento", toX(CX), toY(CY) + 24 * u, 11 * u, "#c8f7b0"); // embaixo (o "Você" fica em cima)
    this.drawStatics(ctx, toX, toY, u, s, () => true, true);
    if (s) for (const e of s.enemies) this.drawEnemy(ctx, toX(e.x), toY(e.y), u * 0.8, e);
    this.drawPlayers(ctx, toX, toY, u, s, me, true);
  }

  // leque claro mostrando para onde a câmera olha (yaw 0 = olhando para o norte)
  private drawCone(ctx: Ctx, x: number, y: number, len: number) {
    const a = Math.atan2(-Math.cos(this.camYaw), Math.sin(this.camYaw));
    const g = ctx.createRadialGradient(x, y, 0, x, y, len);
    g.addColorStop(0, "rgba(255,255,255,0.32)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, len, a - 0.55, a + 0.55);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
  }

  // acampamentos, covis e baús
  private drawStatics(
    ctx: Ctx,
    toX: (x: number) => number,
    toY: (y: number) => number,
    u: number,
    s: Snapshot | null,
    inView: (x: number, y: number) => boolean,
    labels = false,
  ) {
    for (const camp of this.camps.camps) {
      if (!inView(camp.x, camp.y)) continue;
      drawCamp(ctx, toX(camp.x), toY(camp.y), 5.5 * u, camp.alive === 0, camp.elite);
    }
    // só o covil do chefe desta fase (LAIRS está na mesma ordem dos chefes do servidor)
    const l = LAIRS[roomIndex(s?.phase ?? 1)];
    if (inView(l.x, l.y)) {
      // chefe em casa? (ele aparece no snapshot como monstro boss perto do covil)
      const alive = !!s && s.enemies.some((e) => e.boss && Math.hypot(e.x - l.x, e.y - l.y) < 700);
      const status = alive ? "" : s?.mobsLeft ? " (bloqueado)" : " (derrotado)";
      drawLair(ctx, toX(l.x), toY(l.y), 9 * u, alive);
      if (labels) drawLabel(ctx, l.name + status, toX(l.x), toY(l.y) - 11 * u, 11 * u, alive ? "#ffcc80" : "#bbb");
    }
    for (const ch of s?.chests ?? []) {
      if (ch.open || !inView(ch.x, ch.y)) continue;
      drawChest(ctx, toX(ch.x), toY(ch.y), 4 * u + ch.tier * 0.6 * u, ch.tier);
    }
  }

  private drawEnemy(ctx: Ctx, x: number, y: number, u: number, e: EnemyState) {
    if (e.boss) drawDot(ctx, x, y, 5 * u, COLORS.boss, "#fff", 1.4 * u);
    else if (e.elite) drawDot(ctx, x, y, 3.2 * u, COLORS.elite, "#3a1500", 1 * u);
    else drawDot(ctx, x, y, 2.2 * u, COLORS.enemy, "rgba(40,0,0,0.8)", 0.8 * u);
  }

  private drawPlayers(
    ctx: Ctx,
    toX: (x: number) => number,
    toY: (y: number) => number,
    u: number,
    s: Snapshot | null,
    me: PlayerState | null,
    big: boolean,
  ) {
    for (const p of s?.players ?? []) {
      if (p.id === this.myId) continue;
      const col = hex(this.colorOf(p.id));
      const x = toX(p.x);
      const y = toY(p.y);
      ctx.globalAlpha = p.alive ? 1 : 0.45;
      drawDot(ctx, x, y, 4.2 * u, col, "#fff", 1.5 * u);
      drawLabel(ctx, p.alive ? p.name : `${p.name} ☠`, x, y - 6 * u, (big ? 12 : 9.5) * u, col);
      ctx.globalAlpha = 1;
    }
    if (me) {
      ctx.globalAlpha = me.alive ? 1 : 0.5;
      drawArrow(ctx, toX(me.x), toY(me.y), this.heading, (big ? 9 : 7.5) * u, hex(this.colorOf(me.id)));
      ctx.globalAlpha = 1;
      if (big) drawLabel(ctx, "Você", toX(me.x), toY(me.y) - 11 * u, 12 * u, "#fff");
    }
  }

  // legenda do mapa grande: cada ícone desenhado com as mesmas funções do mapa
  private buildLegend() {
    const items: [string, (ctx: Ctx, x: number, y: number) => void][] = [
      ["Você (seta = para onde anda)", (ctx, x, y) => drawArrow(ctx, x, y, -Math.PI / 4, 8, "#4fc3f7")],
      ["Aliado", (ctx, x, y) => drawDot(ctx, x, y, 5, "#ff8a65", "#fff", 1.6)],
      ["Visão da câmera", (ctx, x, y) => {
        this.camYaw = Math.PI / 2;
        this.drawCone(ctx, x - 9, y, 20);
        this.camYaw = 0;
      }],
      ["Acampamento seguro", (ctx, x, y) => drawSafeCamp(ctx, x, y, 8)],
      ["Monstro", (ctx, x, y) => drawDot(ctx, x, y, 3, COLORS.enemy, "rgba(40,0,0,0.8)", 1)],
      ["Monstro elite", (ctx, x, y) => drawDot(ctx, x, y, 4, COLORS.elite, "#3a1500", 1)],
      ["Chefe", (ctx, x, y) => drawDot(ctx, x, y, 6, COLORS.boss, "#fff", 1.5)],
      ["Acampamento de monstros", (ctx, x, y) => drawCamp(ctx, x, y, 7, false, false)],
      ["Acampamento limpo", (ctx, x, y) => drawCamp(ctx, x, y, 7, true, false)],
      ["Covil de chefe", (ctx, x, y) => drawLair(ctx, x, y, 9, true)],
      ["Baú (madeira / reforçado / dourado)", (ctx, x, y) => {
        drawChest(ctx, x - 9, y, 4.5, 1);
        drawChest(ctx, x, y, 4.5, 2);
        drawChest(ctx, x + 9, y, 4.5, 3);
      }],
      ["Lago", (ctx, x, y) => {
        ctx.beginPath();
        ctx.ellipse(x, y, 9, 6, 0, 0, Math.PI * 2);
        ctx.fillStyle = COLORS.water;
        ctx.fill();
      }],
      ["Ruínas", (ctx, x, y) => {
        ctx.fillStyle = COLORS.ruin;
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          ctx.beginPath();
          ctx.arc(x + Math.cos(a) * 6, y + Math.sin(a) * 6, 1.8, 0, Math.PI * 2);
          ctx.fill();
        }
      }],
      ["Trilha", (ctx, x, y) => {
        ctx.strokeStyle = COLORS.trail;
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x - 9, y + 4);
        ctx.lineTo(x + 9, y - 4);
        ctx.stroke();
      }],
      ["Bosque", (ctx, x, y) => drawDot(ctx, x, y, 7, COLORS.grove, "", 0)],
      ["Zonas: mais escuro = mais perigoso", (ctx, x, y) => {
        COLORS.grass.forEach((col, i) => {
          ctx.fillStyle = col;
          ctx.fillRect(x - 10 + i * 5, y - 6, 5, 12);
        });
      }],
    ];
    const box = this.overlay.querySelector(".mapa-legenda")!;
    box.innerHTML = `<div class="mapa-legenda-title">LEGENDA</div>`;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    for (const [label, paint] of items) {
      const row = document.createElement("div");
      row.className = "mapa-leg";
      const cv = document.createElement("canvas");
      cv.width = 28 * dpr;
      cv.height = 20 * dpr;
      const ctx = cv.getContext("2d")!;
      ctx.scale(dpr, dpr);
      paint(ctx, 14, 10);
      row.appendChild(cv);
      row.insertAdjacentHTML("beforeend", `<span>${esc(label)}</span>`);
      box.appendChild(row);
    }
  }
}
