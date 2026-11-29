// Dono: B — Leo (gameplay: monstros, acampamentos e chefes)
// RPG de ação: o mapa tem ACAMPAMENTOS de monstros espalhados por zonas (quanto mais longe do centro, mais perigoso).
// Os monstros ficam parados/passeando, perseguem quem chega perto, AVISAM antes de atacar (dá para desviar)
// e voltam para casa se você fugir. Limpando todos, o chefe da sala aparece (phases.ts).
//
// Para criar um monstro novo: adicione em ENEMY_TYPES (com o ataque) e em ZONE_MONSTERS; avise C — Fuzy
// (o modelo 3D vem de client/src/render/gltfModels.ts pelo `type`).
import { PLAYER_RADIUS, WORLD, bossIndex } from "../../../shared/src/protocol";
import { alivePlayers } from "./world";
import { damagePlayer } from "./players";
import { phaseDifficulty } from "./phases";
import type { Camp, Enemy, Player, World } from "./types";

// ---------- ataques ----------
// melee: para, avisa com um círculo na frente e golpeia. charge: avisa com uma linha e investe.
// slam: avisa com um círculo em volta e bate no chão. shoot: mantém distância e atira.
type Attack =
  | { kind: "melee"; range: number; windup: number; damage: number; cooldown: number }
  | { kind: "charge"; length: number; windup: number; damage: number; cooldown: number }
  | { kind: "slam"; radius: number; windup: number; damage: number; cooldown: number }
  | { kind: "shoot"; shot: "esporo" | "pedra"; speed: number; damage: number; cooldown: number };

type EnemyDef = { hp: number; speed: number; xpValue: number; radius: number; attack: Attack };

const melee = (range: number, windup: number, damage: number, cooldown: number): Attack => ({ kind: "melee", range, windup, damage, cooldown });
const charge = (damage: number, length = 260): Attack => ({ kind: "charge", length, windup: 0.75, damage, cooldown: 3.2 });
const slam = (radius: number, damage: number, windup = 0.95): Attack => ({ kind: "slam", radius, windup, damage, cooldown: 3 });
const shoot = (shot: "esporo" | "pedra", damage: number, cooldown: number): Attack => ({ kind: "shoot", shot, speed: 250, damage, cooldown });

export const ENEMY_TYPES = {
  // zona 1 (perto do acampamento)
  slime: { hp: 18, speed: 60, xpValue: 1, radius: 14, attack: melee(35, 0.5, 9, 1.5) },
  gosma: { hp: 22, speed: 55, xpValue: 1, radius: 15, attack: melee(35, 0.5, 10, 1.5) },
  cogumelinho: { hp: 16, speed: 70, xpValue: 1, radius: 13, attack: melee(32, 0.45, 8, 1.3) },
  rato: { hp: 12, speed: 120, xpValue: 1, radius: 11, attack: melee(30, 0.35, 7, 1.0) },
  vespa: { hp: 10, speed: 140, xpValue: 1, radius: 10, attack: melee(30, 0.3, 6, 0.9) },
  // zona 2
  goblin: { hp: 30, speed: 140, xpValue: 2, radius: 13, attack: charge(14) },
  aranha: { hp: 30, speed: 125, xpValue: 2, radius: 14, attack: melee(42, 0.4, 12, 1.2) },
  cogumelo: { hp: 28, speed: 55, xpValue: 2, radius: 14, attack: shoot("esporo", 9, 2.4) },
  cobra: { hp: 32, speed: 95, xpValue: 2, radius: 13, attack: melee(48, 0.5, 14, 1.6) },
  esqueleto: { hp: 40, speed: 80, xpValue: 2, radius: 14, attack: melee(46, 0.55, 14, 1.5) },
  slime_grande: { hp: 80, speed: 45, xpValue: 4, radius: 24, attack: slam(90, 18) }, // divide em 2 gosmas
  fantasma: { hp: 32, speed: 105, xpValue: 2, radius: 14, attack: charge(12, 220) },
  // zona 3 (longe, perigoso)
  esqueleto_guerreiro: { hp: 90, speed: 75, xpValue: 4, radius: 16, attack: melee(56, 0.6, 22, 1.6) },
  esqueleto_ladino: { hp: 60, speed: 135, xpValue: 3, radius: 14, attack: charge(18) },
  esqueleto_mago: { hp: 55, speed: 60, xpValue: 4, radius: 14, attack: shoot("esporo", 14, 2.2) },
  caveira: { hp: 45, speed: 160, xpValue: 3, radius: 13, attack: charge(16, 300) },
  diabrete: { hp: 70, speed: 145, xpValue: 4, radius: 15, attack: melee(46, 0.4, 16, 1.2) },
  orc: { hp: 140, speed: 62, xpValue: 5, radius: 20, attack: slam(100, 26) },
  golem: { hp: 180, speed: 38, xpValue: 6, radius: 26, attack: slam(115, 30, 1.05) },
  yeti: { hp: 200, speed: 55, xpValue: 7, radius: 24, attack: melee(64, 0.7, 28, 2.0) },
  dragaozinho: { hp: 120, speed: 70, xpValue: 6, radius: 18, attack: shoot("pedra", 16, 2.8) },
  // chefões (cada um mora num covil num canto do mapa)
  rei_cogumelo: { hp: 1400, speed: 55, xpValue: 40, radius: 60, attack: slam(170, 30, 1.0) },
  golem_ancestral: { hp: 2000, speed: 42, xpValue: 50, radius: 58, attack: slam(170, 35, 1.0) },
  dragao_anciao: { hp: 2600, speed: 50, xpValue: 60, radius: 62, attack: slam(170, 38, 1.0) },
  lorde_demonio: { hp: 3200, speed: 58, xpValue: 70, radius: 60, attack: slam(170, 42, 1.0) },
} satisfies Record<string, EnemyDef>;

export type EnemyType = keyof typeof ENEMY_TYPES;
const def = (t: string): EnemyDef => ENEMY_TYPES[t as EnemyType] ?? ENEMY_TYPES.slime;

// quem mora em cada zona (sorteado por acampamento: 1 tipo principal + às vezes um ajudante)
const ZONE_MONSTERS: EnemyType[][] = [
  [],
  ["slime", "gosma", "cogumelinho", "rato", "vespa"],
  ["goblin", "aranha", "cogumelo", "cobra", "esqueleto", "slime_grande", "fantasma"],
  ["esqueleto_guerreiro", "esqueleto_ladino", "esqueleto_mago", "caveira", "diabrete", "orc", "golem", "yeti", "dragaozinho"],
];
const ZONE_HP = [1, 1, 1.4, 2]; // monstros mais fortes nas zonas longe
const ZONE_CAMPS = [0, 14, 14, 12]; // quantos acampamentos por zona

// chefes nos 4 cantos. summon = invoca lacaios; senão solta um anel de pedras
const BOSSES: { type: EnemyType; name: string; summon?: EnemyType; x: number; y: number }[] = [
  { type: "rei_cogumelo", name: "Rei Cogumelo", summon: "cogumelinho", x: 380, y: 380 },
  { type: "golem_ancestral", name: "Golem Ancestral", x: WORLD.width - 380, y: 380 },
  { type: "dragao_anciao", name: "Dragão Ancião", x: 380, y: WORLD.height - 380 },
  { type: "lorde_demonio", name: "Lorde Demônio", summon: "diabrete", x: WORLD.width - 380, y: WORLD.height - 380 },
];

const AGGRO = 290; // px: distância em que o monstro te nota
const BOSS_AGGRO = 480;
const LEASH = 650; // px longe de casa: desiste e volta
const BOSS_LEASH = 900;
const SAFE_RADIUS = 520; // área do acampamento dos jogadores (sem monstros)
const CHARGE_SPEED = 620;
const ROCK_RING_EVERY = 4.5;
// esperteza
const CALL_HELP = 330; // quem nota você chama os do mesmo acampamento até essa distância
const TARGET_SLACK = 150; // entre jogadores quase tão perto quanto o primeiro, ataca o mais machucado
const FLANK = { from: 90, radius: 75, spread: 0.65 }; // cercam por lados diferentes em vez de fazer fila
const MAX_LEAD_SPEED = 320; // px/s: a mira adiantada não tenta prever dash
const DODGE = { sight: 130, time: 0.22, cooldown: 2.5, speed: 2.4, chance: 0.55 };
const ENRAGE = { below: 0.35, speed: 1.3, cooldown: 0.7 }; // elite e chefe quase caindo

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const dist = (ax: number, ay: number, bx: number, by: number) => Math.hypot(ax - bx, ay - by);
const CX = WORLD.width / 2;
const CY = WORLD.height / 2;

// zona pela distância do centro
export function zoneAt(x: number, y: number) {
  const d = dist(x, y, CX, CY);
  return d < SAFE_RADIUS ? 0 : d < 900 ? 1 : d < 1300 ? 2 : 3;
}

// ---------- criação ----------

export function spawnEnemy(
  world: World,
  type: EnemyType,
  x: number,
  y: number,
  opts: { elite?: boolean; boss?: string; hpMult?: number; campId?: number } = {},
) {
  const t = def(type);
  let hp = t.hp * (opts.hpMult ?? 1);
  let radius = t.radius;
  let xpValue = t.xpValue;
  if (opts.elite) {
    hp *= 3;
    radius *= 1.35;
    xpValue *= 4;
  }
  const phase = phaseDifficulty(world.phase);
  hp *= phase.hp * (opts.boss ? phase.bossHp : 1);
  const e: Enemy = {
    id: world.nextId(),
    type,
    x: clamp(x, 0, WORLD.width),
    y: clamp(y, 0, WORLD.height),
    hp,
    maxHp: hp,
    speed: t.speed * (opts.boss ? 1 : phase.speed),
    damage: t.attack.damage * (opts.elite ? 1.4 : 1) * phase.damage,
    xpValue,
    radius,
    slowTimer: 0,
    hitCooldown: 0,
    elite: !!opts.elite,
    boss: opts.boss ?? null,
    attackTimer: 1 + Math.random(),
    slamTimer: 4,
    slamPending: -1,
    campId: opts.campId ?? -1,
    homeX: x,
    homeY: y,
    state: "idle",
    stateT: Math.random() * 3,
    targetId: null,
    aimX: 0,
    aimY: 0,
    hitDone: false,
  };
  world.enemies.push(e);
  return e;
}

// `elites` diz quem é líder elite (mapa salvo); sem ele, vale o líder do acampamento
export function spawnCamp(world: World, camp: Camp, elites?: boolean[]) {
  camp.members.forEach((type, i) => {
    const a = (i / camp.members.length) * Math.PI * 2 + Math.random();
    const r = 30 + Math.random() * 50;
    spawnEnemy(world, type as EnemyType, camp.x + Math.cos(a) * r, camp.y + Math.sin(a) * r, {
      campId: camp.id,
      hpMult: ZONE_HP[camp.zone],
      elite: elites ? elites[i] : camp.elite && i === 0,
    });
  });
}

// o chefe da sala (um por fase, em rodízio) nasce no covil dele. Devolve o nome
export function spawnPhaseBoss(world: World) {
  const b = BOSSES[bossIndex(world.phase)];
  const camp: Camp = { id: world.nextId(), x: b.x, y: b.y, zone: 3, members: [], elite: false, boss: b.type };
  world.camps.push(camp);
  spawnEnemy(world, b.type, b.x, b.y, { boss: b.name, campId: camp.id });
  return b.name;
}

// monta os acampamentos no começo da partida (o mapa é sorteado, mas com as mesmas regras)
export function createCamps(world: World) {
  const taken: [number, number][] = BOSSES.map((b) => [b.x, b.y]);
  for (let zone = 1; zone <= 3; zone++) {
    let made = 0;
    let tries = 0;
    while (made < ZONE_CAMPS[zone] && tries++ < 4000) {
      const x = 150 + Math.random() * (WORLD.width - 300);
      const y = 150 + Math.random() * (WORLD.height - 300);
      if (zoneAt(x, y) !== zone) continue;
      if (dist(x, y, CX, CY) < SAFE_RADIUS + 120) continue; // monstros não podem nascer dentro do acampamento
      if (taken.some(([tx, ty]) => dist(x, y, tx, ty) < 300)) continue;
      taken.push([x, y]);
      // fases avançadas trazem monstros da zona seguinte e acampamentos maiores
      const phase = phaseDifficulty(world.phase);
      const pick = () => {
        const pool = ZONE_MONSTERS[Math.random() < phase.harderTypes ? Math.min(3, zone + 1) : zone];
        return pool[Math.floor(Math.random() * pool.length)];
      };
      const main = pick();
      const helper = pick();
      const big = def(main).radius >= 20;
      const count = big ? 1 + Math.floor(Math.random() * 2) : 3 + Math.floor(Math.random() * 3) + phase.extraMobs;
      const members: EnemyType[] = Array.from({ length: count }, (_, i) => (i === count - 1 && Math.random() < 0.5 ? helper : main));
      const elite = Math.random() < 0.25 + zone * 0.1 + phase.eliteChance;
      const camp: Camp = { id: world.nextId(), x, y, zone, members, elite, boss: null };
      world.camps.push(camp);
      spawnCamp(world, camp);
      made++;
    }
  }
  return taken;
}

// ---------- IA ----------

function shootAt(world: World, e: Enemy, tx: number, ty: number, kind: "esporo" | "pedra", speed: number, damage: number) {
  const d = Math.hypot(tx - e.x, ty - e.y) || 1;
  world.enemyShots.push({
    id: world.nextId(),
    kind,
    x: e.x,
    y: e.y,
    vx: ((tx - e.x) / d) * speed,
    vy: ((ty - e.y) / d) * speed,
    damage,
    life: 3,
    radius: kind === "pedra" ? 14 : 9,
  });
}

// onde o jogador deve estar daqui a `seconds`, conforme a esperteza da fase
function predict(world: World, p: Player, seconds: number) {
  const speed = Math.hypot(p.vx ?? 0, p.vy ?? 0);
  const k = (speed > MAX_LEAD_SPEED ? MAX_LEAD_SPEED / speed : 1) * seconds * phaseDifficulty(world.phase).cunning;
  return { x: p.x + (p.vx ?? 0) * k, y: p.y + (p.vy ?? 0) * k };
}

const enraged = (e: Enemy) => (e.elite || !!e.boss) && e.hp < e.maxHp * ENRAGE.below;
const cooldownOf = (world: World, e: Enemy, base: number) =>
  base * phaseDifficulty(world.phase).cooldown * (enraged(e) ? ENRAGE.cooldown : 1);

// começa a preparar o ataque: para, avisa no chão (o cliente desenha e anima o monstro)
function startWindup(world: World, e: Enemy, target: Player, a: Attack) {
  const windup = "windup" in a ? a.windup * phaseDifficulty(world.phase).windup : 0.3;
  // mira onde você vai estar quando o golpe sair
  const at = predict(world, target, windup);
  const d = dist(at.x, at.y, e.x, e.y) || 1;
  e.aimX = (at.x - e.x) / d;
  e.aimY = (at.y - e.y) / d;
  e.state = "windup";
  e.stateT = windup;
  e.hitDone = false;
  const base = { owner: undefined, enemyId: e.id };
  if (a.kind === "melee") {
    const r = a.range * 0.75 + 10;
    const cx = e.x + e.aimX * (e.radius + a.range * 0.5);
    const cy = e.y + e.aimY * (e.radius + a.range * 0.5);
    world.fx.push({ kind: "aviso", x: Math.round(cx), y: Math.round(cy), radius: r, delay: windup, ...base });
  } else if (a.kind === "slam") {
    world.fx.push({ kind: "aviso", x: Math.round(e.x), y: Math.round(e.y), radius: a.radius + e.radius * 0.5, delay: windup, ...base });
  } else if (a.kind === "charge") {
    world.fx.push({
      kind: "linha",
      x: Math.round(e.x),
      y: Math.round(e.y),
      angle: Math.atan2(e.aimY, e.aimX),
      length: a.length,
      radius: e.radius + 8,
      delay: windup,
      ...base,
    });
  }
}

// o golpe sai: dano em quem ainda estiver na área avisada
function resolveAttack(world: World, e: Enemy, alive: Player[], a: Attack) {
  if (a.kind === "melee") {
    const cx = e.x + e.aimX * (e.radius + a.range * 0.5);
    const cy = e.y + e.aimY * (e.radius + a.range * 0.5);
    const r = a.range * 0.75 + 10;
    for (const p of alive) if (dist(p.x, p.y, cx, cy) < r + PLAYER_RADIUS) damagePlayer(p, e.damage);
    e.state = "recover";
    e.stateT = 0.35;
  } else if (a.kind === "slam") {
    const r = a.radius + e.radius * 0.5;
    for (const p of alive) if (dist(p.x, p.y, e.x, e.y) < r + PLAYER_RADIUS) damagePlayer(p, e.damage);
    world.fx.push({ kind: "impacto", x: Math.round(e.x), y: Math.round(e.y), radius: r });
    e.state = "recover";
    e.stateT = 0.6;
  } else if (a.kind === "charge") {
    e.state = "charge";
    e.stateT = a.length / CHARGE_SPEED;
  }
  e.attackTimer = cooldownOf(world, e, a.cooldown);
}

function bossExtras(world: World, e: Enemy, dt: number) {
  e.slamTimer -= dt;
  if (e.slamTimer > 0) return;
  e.slamTimer = cooldownOf(world, e, ROCK_RING_EVERY);
  const steps = world.phase - 1;
  const summon = BOSSES.find((b) => b.type === e.type)?.summon;
  if (summon) {
    const count = 4 + Math.min(3, Math.floor(steps / 2));
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2;
      spawnEnemy(world, summon, e.x + Math.cos(a) * (e.radius + 30), e.y + Math.sin(a) * (e.radius + 30), { campId: -1 });
    }
  } else {
    const count = 10 + Math.min(10, steps * 2);
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + Math.random() * 0.3;
      shootAt(world, e, e.x + Math.cos(a), e.y + Math.sin(a), "pedra", 270, 14 * phaseDifficulty(world.phase).damage);
    }
  }
}

// ---------- esperteza ----------

// entra na perseguição e chama os companheiros de acampamento que estão por perto
function alertCamp(world: World, e: Enemy) {
  e.state = "chase";
  if (e.campId < 0) return;
  for (const other of world.enemies) {
    if (other.campId !== e.campId || other.state !== "idle") continue;
    if (dist(other.x, other.y, e.x, e.y) <= CALL_HELP) other.state = "chase";
  }
}

// o mais perto; se outro estiver quase tão perto e mais machucado, vai nele
function chooseTarget(e: Enemy, alive: Player[]) {
  let nearest = Infinity;
  for (const p of alive) nearest = Math.min(nearest, dist(p.x, p.y, e.x, e.y));
  let target: Player | null = null;
  let weakest = Infinity;
  for (const p of alive) {
    if (dist(p.x, p.y, e.x, e.y) > nearest + TARGET_SLACK) continue;
    const health = p.hp / p.stats.maxHp;
    if (health < weakest) {
      weakest = health;
      target = p;
    }
  }
  return target;
}

// vê um projétil vindo e dá um passo para o lado (nem sempre: depende da fase)
function tryDodge(world: World, e: Enemy) {
  for (const pr of world.projectiles) {
    const rx = e.x - pr.x;
    const ry = e.y - pr.y;
    const d = Math.hypot(rx, ry);
    if (d > DODGE.sight || d < 1) continue;
    const speed = Math.hypot(pr.vx, pr.vy) || 1;
    if ((rx * pr.vx + ry * pr.vy) / (d * speed) < 0.9) continue; // não está vindo na minha direção
    // viu: decide uma vez (desviando ou não, só pensa nisso de novo depois da recarga)
    e.dodgeCd = DODGE.cooldown;
    if (Math.random() >= DODGE.chance * phaseDifficulty(world.phase).cunning) return;
    const side = rx * pr.vy - ry * pr.vx > 0 ? -1 : 1; // sai para o lado em que já está
    e.dodgeT = DODGE.time;
    e.dodgeX = (-pr.vy / speed) * side;
    e.dodgeY = (pr.vx / speed) * side;
    return;
  }
}

// quem persegue não fica um em cima do outro
function separate(enemies: Enemy[]) {
  const moving = enemies.filter((e) => e.state === "chase" && !e.boss);
  for (let i = 0; i < moving.length; i++) {
    const a = moving[i];
    for (let j = i + 1; j < moving.length; j++) {
      const b = moving[j];
      const min = (a.radius + b.radius) * 0.85;
      const dx = b.x - a.x;
      if (dx >= min || dx <= -min) continue;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      if (d >= min) continue;
      const ux = d > 0.01 ? dx / d : 1;
      const uy = d > 0.01 ? dy / d : 0;
      const half = (min - d) / 2;
      a.x = clamp(a.x - ux * half, 0, WORLD.width);
      a.y = clamp(a.y - uy * half, 0, WORLD.height);
      b.x = clamp(b.x + ux * half, 0, WORLD.width);
      b.y = clamp(b.y + uy * half, 0, WORLD.height);
    }
  }
}

function moveTo(e: Enemy, tx: number, ty: number, speed: number, dt: number) {
  const d = dist(tx, ty, e.x, e.y);
  if (d < 2) return;
  const step = Math.min(d, speed * dt);
  e.x = clamp(e.x + ((tx - e.x) / d) * step, 0, WORLD.width);
  e.y = clamp(e.y + ((ty - e.y) / d) * step, 0, WORLD.height);
}

export function updateEnemies(world: World, dt: number) {
  const alive = alivePlayers(world);

  for (const e of world.enemies) {
    e.slowTimer -= dt;
    e.hitCooldown -= dt;
    e.attackTimer -= dt;
    e.stateT -= dt;
    const a = def(e.type).attack;
    const slow = e.slowTimer > 0 ? 0.45 : 1;
    const speed = e.speed * slow * (enraged(e) ? ENRAGE.speed : 1);
    const hurt = e.hp < (e.lastHp ?? e.maxHp) - 0.001; // apanhou desde o último tick
    e.lastHp = e.hp;
    e.dodgeCd = (e.dodgeCd ?? 0) - dt;

    const target = chooseTarget(e, alive);
    const best = target ? dist(target.x, target.y, e.x, e.y) : Infinity;
    const aggro = e.boss ? BOSS_AGGRO : AGGRO;
    const leash = e.boss ? BOSS_LEASH : LEASH;
    const fromHome = dist(e.x, e.y, e.homeX, e.homeY);
    const free = e.campId < 0; // lacaio invocado: não tem casa, só persegue

    switch (e.state) {
      case "idle": {
        // nota quem chega perto, ou quem ataca de longe
        if (target && (best < aggro || (hurt && best < aggro * 2.2))) {
          alertCamp(world, e);
          break;
        }
        // passeia devagar perto de casa
        if (e.stateT <= 0) {
          e.stateT = 2 + Math.random() * 3;
          e.aimX = e.homeX + (Math.random() - 0.5) * 140;
          e.aimY = e.homeY + (Math.random() - 0.5) * 140;
        }
        if (!free) moveTo(e, e.aimX, e.aimY, speed * 0.35, dt);
        break;
      }

      case "chase": {
        if (!target || (!free && (fromHome > leash || best > aggro * 2.2))) {
          e.state = "return";
          break;
        }
        if (e.boss) bossExtras(world, e, dt);
        else {
          if (e.dodgeCd <= 0) tryDodge(world, e);
          if ((e.dodgeT ?? 0) > 0) {
            e.dodgeT! -= dt;
            const step = speed * DODGE.speed * dt;
            e.x = clamp(e.x + e.dodgeX! * step, 0, WORLD.width);
            e.y = clamp(e.y + e.dodgeY! * step, 0, WORLD.height);
            break;
          }
        }
        const reach = e.radius + PLAYER_RADIUS;
        if (a.kind === "shoot") {
          // mantém distância, anda de lado enquanto recarrega e atira adiantado
          if (best < 200) moveTo(e, e.x - (target.x - e.x), e.y - (target.y - e.y), speed, dt);
          else if (best > 300) moveTo(e, target.x, target.y, speed, dt);
          else {
            const side = e.id % 2 ? 1 : -1;
            moveTo(e, e.x - (target.y - e.y) * side, e.y + (target.x - e.x) * side, speed * 0.6, dt);
          }
          if (e.attackTimer <= 0 && best < 460) {
            const at = predict(world, target, best / a.speed);
            shootAt(world, e, at.x, at.y, a.shot, a.speed, e.damage);
            world.fx.push({ kind: "lancar", x: Math.round(e.x), y: Math.round(e.y), enemyId: e.id });
            e.attackTimer = cooldownOf(world, e, a.cooldown);
          }
          break;
        }
        const range =
          a.kind === "melee" ? reach + a.range * 0.8 : a.kind === "slam" ? a.radius * 0.7 : a.kind === "charge" ? a.length * 0.8 : reach;
        if (best <= range && e.attackTimer <= 0) startWindup(world, e, target, a);
        else if (best > reach + FLANK.from) {
          // de longe, cada um vem por um lado para cercar
          const angle = Math.atan2(e.y - target.y, e.x - target.x) + ((e.id % 5) - 2) * FLANK.spread;
          moveTo(e, target.x + Math.cos(angle) * FLANK.radius, target.y + Math.sin(angle) * FLANK.radius, speed, dt);
        } else if (best > reach) moveTo(e, target.x, target.y, speed, dt);
        break;
      }

      case "windup":
        // parado se preparando (é a hora de sair de perto!)
        if (e.stateT <= 0) resolveAttack(world, e, alive, a);
        break;

      case "charge": {
        e.x = clamp(e.x + e.aimX * CHARGE_SPEED * dt, 0, WORLD.width);
        e.y = clamp(e.y + e.aimY * CHARGE_SPEED * dt, 0, WORLD.height);
        if (!e.hitDone) {
          for (const p of alive) {
            if (dist(p.x, p.y, e.x, e.y) < e.radius + PLAYER_RADIUS + 4) {
              damagePlayer(p, e.damage);
              e.hitDone = true;
            }
          }
        }
        if (e.stateT <= 0) {
          e.state = "recover";
          e.stateT = 0.6; // fica tonto depois da investida: hora de bater nele
        }
        break;
      }

      case "recover":
        if (e.stateT <= 0) e.state = "chase";
        break;

      case "return":
        if (free) {
          e.state = "chase";
          break;
        }
        // atacado no caminho de volta, perto de casa: revida em vez de só apanhar
        if (hurt && target && fromHome < leash * 0.7 && best < aggro * 2.2) {
          alertCamp(world, e);
          break;
        }
        moveTo(e, e.homeX, e.homeY, speed * 1.4, dt);
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.25 * dt); // volta para casa se curando
        if (fromHome < 20) {
          e.state = "idle";
          e.hp = e.maxHp;
        }
        break;
    }
  }
  separate(world.enemies);
}

export function updateEnemyShots(world: World, dt: number) {
  const alive = alivePlayers(world);
  world.enemyShots = world.enemyShots.filter((s) => {
    s.x += s.vx * dt;
    s.y += s.vy * dt;
    s.life -= dt;
    if (s.life <= 0) return false;
    for (const p of alive) {
      if (Math.hypot(p.x - s.x, p.y - s.y) < s.radius + PLAYER_RADIUS) {
        const before = p.hp;
        damagePlayer(p, s.damage);
        if (p.hp < before) return false; // só some se acertou (pulando passa por cima)
      }
    }
    return true;
  });
}

export function removeDeadEnemies(world: World, onDeath: (e: Enemy) => void) {
  const dead: Enemy[] = [];
  world.enemies = world.enemies.filter((e) => {
    if (e.hp > 0) return true;
    dead.push(e);
    return false;
  });
  for (const e of dead) onDeath(e); // depois do filter: onDeath pode criar inimigos novos
}
