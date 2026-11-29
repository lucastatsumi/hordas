// Dono: C — Fuzy (HUD / mapa)
// Minimapa redondo no canto da tela + mapa grande (tecla M ou toque no minimapa).
// Tudo em canvas 2D, redesenhado ~12x por segundo com o que chega no snapshot (não renderiza o 3D de novo).
// O mapa fica sempre com o NORTE PARA CIMA (a câmera gira livre na 3ª pessoa; um mapa girando confundiria).
// A seta é para onde você anda e o leque claro é para onde a câmera olha.
// Quem está fora do minimapa aparece na borda: monstros agrupados por direção (com a quantidade), chefe e jogadores.
import "./minimapa.css";
import {
  BLACKSMITH,
  MERCHANT,
  WORLD,
  bossIndex,
  roomIndex,
  type ChestState,
  type EnemyState,
  type PlayerState,
  type Snapshot,
} from "../../../shared/src/protocol";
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
const ZOOMS = [320, 460, 650, 900, 1250]; // raio do que o minimapa mostra (px do mundo)
const BASE_SIZE = 900; // resolução do fundo pré-desenhado (o mapa inteiro)
const EDGE_SECTORS = 8; // direções em que os monstros distantes são agrupados na borda
const DESIGN_SIZE = 230; // tamanho (px na tela) para o qual os ícones foram desenhados

// chão de cada sala (mesma ordem de ROOMS): do acampamento à zona mais perigosa. Escuro para os ícones saltarem
const GROUND: string[][] = [
  ["#47663a", "#3b5732", "#30482a", "#253a22"], // Floresta
  ["#8a7145", "#755e39", "#5f4b2e", "#4a3a24"], // Deserto
  ["#6d8296", "#5a6e83", "#485a6e", "#374659"], // Neve
  ["#5a3344", "#4a2938", "#3b212e", "#2c1822"], // Terras Sombrias
  ["#44573a", "#384930", "#2d3b27", "#222d1e"], // Pântano
  ["#6b3626", "#582b1f", "#452118", "#321811"], // Vulcão
  ["#3d6072", "#324f61", "#283f50", "#1f303e"], // Cavernas de Cristal
  ["#47505f", "#3a424f", "#2e3540", "#232831"], // Cemitério
];

const COLORS = {
  trail: "rgba(232, 205, 150, 0.5)",
  water: "#3d94c4",
  waterEdge: "rgba(190, 235, 255, 0.5)",
  ruin: "#c9c1b3",
  grove: "rgba(0, 0, 0, 0.22)",
  enemy: "#ff4438",
  elite: "#ffa21f",
  boss: "#c24dff",
  camp: "#e53935",
  campCleared: "#8d8d8d",
  ink: "#0d0f1c",
};
const CHEST_COLORS: Record<ChestState["tier"], string> = { 1: "#c98a4b", 2: "#b9d4e8", 3: "#ffd54f" };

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
    // acampamento conhecido sem monstro nenhum por perto = limpo (o mapa mostra cinza)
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
  ctx.moveTo(size * 1.15, 0);
  ctx.lineTo(-size * 0.8, size * 0.8);
  ctx.lineTo(-size * 0.35, 0);
  ctx.lineTo(-size * 0.8, -size * 0.8);
  ctx.closePath();
  ctx.lineJoin = "round";
  ctx.lineWidth = Math.max(3, size * 0.55);
  ctx.strokeStyle = COLORS.ink;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = Math.max(1, size * 0.16);
  ctx.strokeStyle = "#fff";
  ctx.stroke();
  ctx.restore();
}

function drawDot(ctx: Ctx, x: number, y: number, r: number, fill: string, stroke = COLORS.ink, lw = 1.2) {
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

function drawText(ctx: Ctx, text: string, x: number, y: number, size: number, color = "#fff") {
  ctx.font = `bold ${size}px system-ui, "Segoe UI Emoji", sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// disco com borda escura e um símbolo dentro (NPCs, chefe, covil, acampamento seguro)
function drawBadge(ctx: Ctx, x: number, y: number, r: number, fill: string, glyph: string) {
  drawDot(ctx, x, y, r + r * 0.18, COLORS.ink, "", 0);
  drawDot(ctx, x, y, r, fill, "#fff", r * 0.16);
  drawText(ctx, glyph, x, y + r * 0.08, r * 1.15, COLORS.ink);
}

// monstro: bolinha vermelha; elite: losango laranja maior
function drawEnemyIcon(ctx: Ctx, x: number, y: number, u: number, elite: boolean) {
  if (!elite) return drawDot(ctx, x, y, 3.6 * u, COLORS.enemy, COLORS.ink, 1.5 * u);
  const r = 6 * u;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r, y);
  ctx.closePath();
  ctx.fillStyle = COLORS.elite;
  ctx.fill();
  ctx.lineWidth = 1.8 * u;
  ctx.strokeStyle = COLORS.ink;
  ctx.stroke();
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
  ctx.strokeStyle = elite && !cleared ? COLORS.elite : COLORS.ink;
  ctx.stroke();
}

function drawChest(ctx: Ctx, x: number, y: number, s: number, tier: ChestState["tier"]) {
  const w = s * 1.7;
  const h = s * 1.3;
  ctx.fillStyle = CHEST_COLORS[tier];
  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = Math.max(1.5, s * 0.3);
  ctx.beginPath();
  ctx.rect(x - w / 2, y - h / 2, w, h);
  ctx.fill();
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - w / 2, y - h * 0.08);
  ctx.lineTo(x + w / 2, y - h * 0.08);
  ctx.lineWidth = Math.max(1, s * 0.18);
  ctx.stroke();
}

const drawSafeCamp = (ctx: Ctx, x: number, y: number, r: number) => drawBadge(ctx, x, y, r, "#8ee06a", "🔥");
const drawMerchant = (ctx: Ctx, x: number, y: number, r: number) => drawBadge(ctx, x, y, r, "#ffd83d", "$");
const drawSmith = (ctx: Ctx, x: number, y: number, r: number) => drawBadge(ctx, x, y, r, "#ff9a5c", "⚒");
const drawLair = (ctx: Ctx, x: number, y: number, r: number, alive: boolean) =>
  drawBadge(ctx, x, y, r, alive ? COLORS.boss : "#7d8092", "💀");

function drawLabel(ctx: Ctx, text: string, x: number, y: number, size: number, color = "#fff") {
  ctx.font = `${size}px "Lilita One", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "bottom";
  ctx.lineJoin = "round";
  ctx.lineWidth = size * 0.32;
  ctx.strokeStyle = COLORS.ink;
  ctx.strokeText(text, x, y);
  ctx.fillStyle = color;
  ctx.fillText(text, x, y);
}

// marcador na borda: disco com ponta virada para o alvo
function drawEdgeMarker(ctx: Ctx, x: number, y: number, angle: number, r: number, color: string, text: string, textColor = "#fff") {
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(angle) * r * 1.75, y + Math.sin(angle) * r * 1.75);
  ctx.lineTo(x + Math.cos(angle + 0.75) * r * 1.05, y + Math.sin(angle + 0.75) * r * 1.05);
  ctx.lineTo(x + Math.cos(angle - 0.75) * r * 1.05, y + Math.sin(angle - 0.75) * r * 1.05);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.lineWidth = r * 0.18;
  ctx.strokeStyle = "#fff";
  ctx.stroke();
  drawDot(ctx, x, y, r, color, "#fff", r * 0.2);
  drawText(ctx, text, x, y + r * 0.08, r * (text.length > 1 ? 1.05 : 1.25), textColor);
}

// ---------- fundo (terreno, zonas, lagos, ruínas, trilhas): desenhado uma vez por sala ----------

function buildBase(room: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = BASE_SIZE;
  const ctx = c.getContext("2d")!;
  const k = BASE_SIZE / WORLD.width;
  const ground = GROUND[room] ?? GROUND[0];
  // zonas em faixas bem marcadas (mais escuro = mais perigoso)
  ctx.fillStyle = ground[3];
  ctx.fillRect(0, 0, BASE_SIZE, BASE_SIZE);
  [ZONE_RINGS[1], ZONE_RINGS[0], SAFE_RADIUS].forEach((r, i) => {
    ctx.beginPath();
    ctx.arc(CX * k, CY * k, r * k, 0, Math.PI * 2);
    ctx.fillStyle = ground[2 - i];
    ctx.fill();
  });
  // área segura
  ctx.beginPath();
  ctx.arc(CX * k, CY * k, SAFE_RADIUS * k, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(160, 255, 140, 0.75)";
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
  ctx.lineWidth = Math.max(2.5, 30 * k);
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
    ctx.lineWidth = 2;
    ctx.strokeStyle = COLORS.waterEdge;
    ctx.stroke();
  }
  // ruínas: um quadrado discreto
  for (const f of features) {
    if (f.kind !== "ruina") continue;
    const r = f.r * k * 0.55;
    ctx.fillStyle = "rgba(201, 193, 179, 0.22)";
    ctx.fillRect(f.x * k - r, f.y * k - r, r * 2, r * 2);
  }
  // borda do mundo
  ctx.lineWidth = 8;
  ctx.strokeStyle = "rgba(0,0,0,0.6)";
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
  private baseVersion = "";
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
      <div class="mm-face"><canvas class="mm-canvas"></canvas></div>
      <div class="mm-bar">
        <button type="button" data-zoom="1" aria-label="Afastar">−</button>
        <button type="button" class="mm-open" aria-label="Abrir mapa">MAPA <span>M</span></button>
        <button type="button" data-zoom="-1" aria-label="Aproximar">+</button>
      </div>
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
    for (const b of this.root.querySelectorAll<HTMLButtonElement>("button")) {
      b.addEventListener("pointerdown", (e) => e.stopPropagation());
      b.addEventListener("click", () => {
        b.blur(); // senão Espaço (pular) clicaria de novo no botão
        if (b.dataset.zoom) this.changeZoom(Number(b.dataset.zoom));
        else this.toggle(true);
      });
    }
    this.root.addEventListener("wheel", (e) => {
      e.preventDefault();
      this.changeZoom(e.deltaY > 0 ? 1 : -1);
    });
    // clique / toque no minimapa abre o mapa grande
    this.root.querySelector(".mm-face")!.addEventListener("click", () => this.toggle(true));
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
    const room = roomIndex(s?.phase ?? 1);
    const version = `${mapFeaturesVersion()}|${room}`;
    if (!this.base || this.baseVersion !== version) {
      this.base = buildBase(room);
      this.baseVersion = version;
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
    const size = c.width;
    const R = size / 2;
    const half = ZOOMS[this.zoom];
    const cx = me?.x ?? CX;
    const cy = me?.y ?? CY;
    const scale = R / half; // px de tela por px do mundo
    const toX = (x: number) => (x - cx) * scale + R;
    const toY = (y: number) => (y - cy) * scale + R;
    // tamanho dos ícones acompanha o tamanho do minimapa (menor no celular, mas sem sumir)
    const u = dpr * Math.max(0.72, c.clientWidth / DESIGN_SIZE);

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.arc(R, R, R, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = "#12141f"; // fora do mundo
    ctx.fillRect(0, 0, size, size);
    // fundo: recorta o pedaço do mapa pré-desenhado
    const k = BASE_SIZE / WORLD.width;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.base!, (cx - half) * k, (cy - half) * k, half * 2 * k, half * 2 * k, 0, 0, size, size);
    // escurece a beirada: destaca o centro e os marcadores
    const shade = ctx.createRadialGradient(R, R, R * 0.55, R, R, R);
    shade.addColorStop(0, "rgba(0,0,0,0)");
    shade.addColorStop(1, "rgba(0,0,0,0.5)");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, size, size);

    // dentro do minimapa (o resto vira marcador na borda)
    const inside = (x: number, y: number, margin = 6 * u) => Math.hypot(toX(x) - R, toY(y) - R) <= R - margin;

    if (me) this.drawCone(ctx, toX(me.x), toY(me.y), R * 0.55);
    if (inside(CX, CY, 0)) drawSafeCamp(ctx, toX(CX), toY(CY), 8.5 * u);
    if (inside(MERCHANT.x, MERCHANT.y)) drawMerchant(ctx, toX(MERCHANT.x), toY(MERCHANT.y), 8 * u);
    if (inside(BLACKSMITH.x, BLACKSMITH.y)) drawSmith(ctx, toX(BLACKSMITH.x), toY(BLACKSMITH.y), 8 * u);
    for (const ch of s?.chests ?? []) {
      if (!ch.open && inside(ch.x, ch.y)) drawChest(ctx, toX(ch.x), toY(ch.y), 4.6 * u, ch.tier);
    }
    const enemies = s?.enemies ?? [];
    // elites por cima dos comuns, chefe por cima de todos
    for (const elite of [false, true]) {
      for (const e of enemies) if (!e.boss && e.elite === elite && inside(e.x, e.y)) drawEnemyIcon(ctx, toX(e.x), toY(e.y), u, elite);
    }
    for (const e of enemies) if (e.boss && inside(e.x, e.y)) drawBadge(ctx, toX(e.x), toY(e.y), 10 * u, COLORS.boss, "💀");
    this.drawPlayers(ctx, toX, toY, u, s, me, false, inside);

    if (s && me) this.drawEdges(ctx, R, u, s, me, inside);
    ctx.restore();
    // norte
    drawLabel(ctx, "N", R, 15 * u, 13 * u, "#ffe066");
  }

  // marcadores na borda para o que está fora do minimapa
  private drawEdges(ctx: Ctx, R: number, u: number, s: Snapshot, me: PlayerState, inside: (x: number, y: number) => boolean) {
    const placed: { x: number; y: number; r: number }[] = [{ x: R, y: 9 * u, r: 9 * u }]; // o "N" do norte
    const mark = (target: { x: number; y: number }, r: number, color: string, text: string, textColor?: string) => {
      const angle = Math.atan2(target.y - me.y, target.x - me.x);
      let d = R - r * 1.75 - 2 * u;
      // não empilha: se já tem um marcador ali, este entra um pouco para dentro
      for (let i = 0; i < 4; i++) {
        const x = R + Math.cos(angle) * d;
        const y = R + Math.sin(angle) * d;
        if (!placed.some((m) => Math.hypot(m.x - x, m.y - y) < m.r + r)) break;
        d -= r * 1.8;
      }
      const x = R + Math.cos(angle) * d;
      const y = R + Math.sin(angle) * d;
      placed.push({ x, y, r });
      drawEdgeMarker(ctx, x, y, angle, r, color, text, textColor);
    };

    // chefe e jogadores primeiro: ficam encostados na borda
    for (const e of s.enemies) if (e.boss && !inside(e.x, e.y)) mark(e, 11 * u, COLORS.boss, "💀");
    for (const p of s.players) {
      if (p.id !== me.id && !inside(p.x, p.y)) mark(p, 10 * u, hex(this.colorOf(p.id)), p.name.charAt(0).toUpperCase(), COLORS.ink);
    }
    // monstros: um marcador por direção, com a quantidade (são mais de 100: um por um viraria um anel)
    const far = new Map<number, { e: EnemyState; count: number }>();
    for (const e of s.enemies) {
      if (e.boss || inside(e.x, e.y)) continue;
      const turn = Math.atan2(e.y - me.y, e.x - me.x) / (Math.PI * 2);
      const sector = Math.round(turn * EDGE_SECTORS + EDGE_SECTORS) % EDGE_SECTORS;
      const group = far.get(sector);
      if (!group) far.set(sector, { e, count: 1 });
      else {
        group.count++;
        // aponta para o mais perto daquela direção
        if (Math.hypot(e.x - me.x, e.y - me.y) < Math.hypot(group.e.x - me.x, group.e.y - me.y)) group.e = e;
      }
    }
    for (const { e, count } of far.values()) mark(e, 9 * u, COLORS.enemy, count > 99 ? "99" : String(count));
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
    for (const camp of this.camps.camps) drawCamp(ctx, toX(camp.x), toY(camp.y), 6 * u, camp.alive === 0, camp.elite);
    for (const ch of s?.chests ?? []) if (!ch.open) drawChest(ctx, toX(ch.x), toY(ch.y), 4.5 * u + ch.tier * 0.6 * u, ch.tier);
    drawSafeCamp(ctx, toX(CX), toY(CY), 10 * u);
    drawMerchant(ctx, toX(MERCHANT.x), toY(MERCHANT.y), 8 * u);
    drawSmith(ctx, toX(BLACKSMITH.x), toY(BLACKSMITH.y), 8 * u);
    drawLabel(ctx, "Acampamento", toX(CX), toY(CY) + 28 * u, 12 * u, "#c8f7b0"); // embaixo (o "Você" fica em cima)
    // só o covil do chefe desta fase (LAIRS está na mesma ordem dos chefes do servidor)
    const lair = LAIRS[bossIndex(s?.phase ?? 1)];
    const alive = !!s && s.enemies.some((e) => e.boss && Math.hypot(e.x - lair.x, e.y - lair.y) < 700);
    const status = alive ? "" : s?.mobsLeft ? " (bloqueado)" : " (derrotado)";
    drawLair(ctx, toX(lair.x), toY(lair.y), 11 * u, alive);
    // o nome não pode sair pela beirada do mapa
    ctx.font = `${12 * u}px "Lilita One", system-ui, sans-serif`;
    const halfName = ctx.measureText(lair.name + status).width / 2 + 6 * u;
    const nameX = Math.max(halfName, Math.min(W - halfName, toX(lair.x)));
    drawLabel(ctx, lair.name + status, nameX, toY(lair.y) - 14 * u, 12 * u, alive ? "#ffcc80" : "#ddd");
    if (s) {
      for (const e of s.enemies) {
        if (e.boss) drawBadge(ctx, toX(e.x), toY(e.y), 9 * u, COLORS.boss, "💀");
        else drawEnemyIcon(ctx, toX(e.x), toY(e.y), u * 0.8, e.elite);
      }
    }
    this.drawPlayers(ctx, toX, toY, u, s, me, true);
  }

  // leque claro mostrando para onde a câmera olha (yaw 0 = olhando para o norte)
  private drawCone(ctx: Ctx, x: number, y: number, len: number) {
    const a = Math.atan2(-Math.cos(this.camYaw), Math.sin(this.camYaw));
    const g = ctx.createRadialGradient(x, y, 0, x, y, len);
    g.addColorStop(0, "rgba(255,255,255,0.34)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.arc(x, y, len, a - 0.55, a + 0.55);
    ctx.closePath();
    ctx.fillStyle = g;
    ctx.fill();
  }

  private drawPlayers(
    ctx: Ctx,
    toX: (x: number) => number,
    toY: (y: number) => number,
    u: number,
    s: Snapshot | null,
    me: PlayerState | null,
    big: boolean,
    visible: (x: number, y: number) => boolean = () => true,
  ) {
    for (const p of s?.players ?? []) {
      if (p.id === this.myId || !visible(p.x, p.y)) continue;
      const col = hex(this.colorOf(p.id));
      const x = toX(p.x);
      const y = toY(p.y);
      ctx.globalAlpha = p.alive ? 1 : 0.45;
      drawDot(ctx, x, y, 6.5 * u, COLORS.ink, "", 0);
      drawDot(ctx, x, y, 5 * u, col, "#fff", 1.6 * u);
      drawLabel(ctx, p.alive ? p.name : `${p.name} ☠`, x, y - 8 * u, (big ? 13 : 11.5) * u, col);
      ctx.globalAlpha = 1;
    }
    if (me) {
      const x = toX(me.x);
      const y = toY(me.y);
      ctx.globalAlpha = me.alive ? 1 : 0.5;
      drawDot(ctx, x, y, 12 * u, "rgba(255,255,255,0.16)", "rgba(255,255,255,0.7)", 1.2 * u);
      drawArrow(ctx, x, y, this.heading, (big ? 9 : 8) * u, hex(this.colorOf(me.id)));
      ctx.globalAlpha = 1;
      if (big) drawLabel(ctx, "Você", x, y - 14 * u, 13 * u, "#fff");
    }
  }

  // legenda do mapa grande: cada ícone desenhado com as mesmas funções do mapa
  private buildLegend() {
    const items: [string, (ctx: Ctx, x: number, y: number) => void][] = [
      ["Você (seta = para onde anda)", (ctx, x, y) => drawArrow(ctx, x, y, -Math.PI / 4, 7, "#4fc3f7")],
      ["Aliado", (ctx, x, y) => drawDot(ctx, x, y, 6, "#ff8a65", "#fff", 1.8)],
      ["Monstro", (ctx, x, y) => drawEnemyIcon(ctx, x, y, 1.2, false)],
      ["Monstro elite", (ctx, x, y) => drawEnemyIcon(ctx, x, y, 1.2, true)],
      ["Chefe / covil", (ctx, x, y) => drawLair(ctx, x, y, 8, true)],
      ["Borda do minimapa: monstros daquele lado", (ctx, x, y) => drawEdgeMarker(ctx, x - 2, y, 0, 8, COLORS.enemy, "7")],
      ["Mercador", (ctx, x, y) => drawMerchant(ctx, x, y, 8)],
      ["Ferreiro", (ctx, x, y) => drawSmith(ctx, x, y, 8)],
      ["Acampamento seguro", (ctx, x, y) => drawSafeCamp(ctx, x, y, 8)],
      ["Acampamento de monstros", (ctx, x, y) => drawCamp(ctx, x, y, 7, false, false)],
      ["Acampamento limpo", (ctx, x, y) => drawCamp(ctx, x, y, 7, true, false)],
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
        ctx.fillRect(x - 6, y - 6, 12, 12);
      }],
      ["Trilha", (ctx, x, y) => {
        ctx.strokeStyle = "#e8cd96";
        ctx.lineWidth = 4;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(x - 9, y + 4);
        ctx.lineTo(x + 9, y - 4);
        ctx.stroke();
      }],
      ["Zonas: mais escuro = mais perigoso", (ctx, x, y) => {
        GROUND[0].forEach((col, i) => {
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
