// Dono: B — Leo (gameplay: monstros, acampamentos e chefes)
// RPG de ação: o mapa tem ACAMPAMENTOS de monstros espalhados por zonas (quanto mais longe do centro, mais perigoso).
// Os monstros ficam parados/passeando, perseguem quem chega perto, AVISAM antes de atacar (dá para desviar)
// e voltam para casa se você fugir. Acampamento limpo renasce depois de um tempo.
//
// Para criar um monstro novo: adicione em ENEMY_TYPES (com o ataque) e em ZONE_MONSTERS; avise C — Fuzy
// (o modelo 3D vem de client/src/render/gltfModels.ts pelo `type`).
import { PLAYER_RADIUS, WORLD } from "../../../shared/src/protocol";
import { alivePlayers } from "./world";
import { damagePlayer } from "./players";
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
const CAMP_RESPAWN = 90; // s depois de limpo
const BOSS_RESPAWN = 300;
const SAFE_RADIUS = 520; // área do acampamento dos jogadores (sem monstros)
const CHARGE_SPEED = 620;
const ROCK_RING_EVERY = 4.5;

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
  const e: Enemy = {
    id: world.nextId(),
    type,
    x: clamp(x, 0, WORLD.width),
    y: clamp(y, 0, WORLD.height),
    hp,
    maxHp: hp,
    speed: t.speed,
    damage: t.attack.damage * (opts.elite ? 1.4 : 1),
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

function fillCamp(world: World, camp: Camp) {
  camp.alive = [];
  if (camp.boss) {
    const b = BOSSES.find((x) => x.type === camp.boss)!;
    const e = spawnEnemy(world, b.type, camp.x, camp.y, { boss: b.name, campId: camp.id });
    camp.alive.push(e.id);
    return;
  }
  camp.members.forEach((type, i) => {
    const a = (i / camp.members.length) * Math.PI * 2 + Math.random();
    const r = 30 + Math.random() * 50;
    const e = spawnEnemy(world, type as EnemyType, camp.x + Math.cos(a) * r, camp.y + Math.sin(a) * r, {
      campId: camp.id,
      hpMult: ZONE_HP[camp.zone],
      elite: camp.elite && i === 0, // o líder do acampamento
    });
    camp.alive.push(e.id);
  });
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
      const pool = ZONE_MONSTERS[zone];
      const main = pool[Math.floor(Math.random() * pool.length)];
      const helper = pool[Math.floor(Math.random() * pool.length)];
      const big = def(main).radius >= 20;
      const count = big ? 1 + Math.floor(Math.random() * 2) : 3 + Math.floor(Math.random() * 3);
      const members: EnemyType[] = Array.from({ length: count }, (_, i) => (i === count - 1 && Math.random() < 0.5 ? helper : main));
      const camp: Camp = { id: world.nextId(), x, y, zone, members, elite: Math.random() < 0.25 + zone * 0.1, boss: null, alive: [], respawnAt: 0 };
      world.camps.push(camp);
      fillCamp(world, camp);
      made++;
    }
  }
  for (const b of BOSSES) {
    const camp: Camp = { id: world.nextId(), x: b.x, y: b.y, zone: 3, members: [], elite: false, boss: b.type, alive: [], respawnAt: 0 };
    world.camps.push(camp);
    fillCamp(world, camp);
  }
  return taken;
}

// acampamento limpo renasce depois de um tempo, se não tiver ninguém olhando
export function updateCamps(world: World) {
  const alive = alivePlayers(world);
  const living = new Set(world.enemies.map((e) => e.id));
  for (const camp of world.camps) {
    camp.alive = camp.alive.filter((id) => living.has(id));
    if (camp.alive.length > 0) continue;
    if (camp.respawnAt === 0) {
      camp.respawnAt = world.elapsed + (camp.boss ? BOSS_RESPAWN : CAMP_RESPAWN);
      if (camp.boss) {
        const b = BOSSES.find((x) => x.type === camp.boss)!;
        world.notices.push({ playerId: "*", text: `🏆 ${b.name} foi derrotado! Volta em ${BOSS_RESPAWN / 60} min.`, rarity: "lendario" });
      }
      continue;
    }
    if (world.elapsed < camp.respawnAt) continue;
    if (alive.some((p) => dist(p.x, p.y, camp.x, camp.y) < 600)) continue;
    camp.respawnAt = 0;
    fillCamp(world, camp);
  }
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

// começa a preparar o ataque: para, avisa no chão (o cliente desenha e anima o monstro)
function startWindup(world: World, e: Enemy, target: Player, a: Attack) {
  const d = dist(target.x, target.y, e.x, e.y) || 1;
  e.aimX = (target.x - e.x) / d;
  e.aimY = (target.y - e.y) / d;
  e.state = "windup";
  e.stateT = "windup" in a ? a.windup : 0.3;
  e.hitDone = false;
  const base = { owner: undefined, enemyId: e.id };
  if (a.kind === "melee") {
    const r = a.range * 0.75 + 10;
    const cx = e.x + e.aimX * (e.radius + a.range * 0.5);
    const cy = e.y + e.aimY * (e.radius + a.range * 0.5);
    world.fx.push({ kind: "aviso", x: Math.round(cx), y: Math.round(cy), radius: r, delay: a.windup, ...base });
  } else if (a.kind === "slam") {
    world.fx.push({ kind: "aviso", x: Math.round(e.x), y: Math.round(e.y), radius: a.radius + e.radius * 0.5, delay: a.windup, ...base });
  } else if (a.kind === "charge") {
    world.fx.push({
      kind: "linha",
      x: Math.round(e.x),
      y: Math.round(e.y),
      angle: Math.atan2(e.aimY, e.aimX),
      length: a.length,
      radius: e.radius + 8,
      delay: a.windup,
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
  e.attackTimer = a.cooldown;
}

function bossExtras(world: World, e: Enemy, dt: number) {
  e.slamTimer -= dt;
  if (e.slamTimer > 0) return;
  e.slamTimer = ROCK_RING_EVERY;
  const summon = BOSSES.find((b) => b.type === e.type)?.summon;
  if (summon) {
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      spawnEnemy(world, summon, e.x + Math.cos(a) * (e.radius + 30), e.y + Math.sin(a) * (e.radius + 30), { campId: -1 });
    }
  } else {
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + Math.random() * 0.3;
      shootAt(world, e, e.x + Math.cos(a), e.y + Math.sin(a), "pedra", 270, 14);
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
    const speed = e.speed * slow;

    // alvo: o jogador vivo mais perto
    let target: Player | null = null;
    let best = Infinity;
    for (const p of alive) {
      const d = dist(p.x, p.y, e.x, e.y);
      if (d < best) {
        best = d;
        target = p;
      }
    }
    const aggro = e.boss ? BOSS_AGGRO : AGGRO;
    const leash = e.boss ? BOSS_LEASH : LEASH;
    const fromHome = dist(e.x, e.y, e.homeX, e.homeY);
    const free = e.campId < 0; // lacaio invocado: não tem casa, só persegue

    switch (e.state) {
      case "idle": {
        if (target && best < aggro) {
          e.state = "chase";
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
        const reach = e.radius + PLAYER_RADIUS;
        if (a.kind === "shoot") {
          // mantém distância e atira
          if (best < 200) moveTo(e, e.x - (target.x - e.x), e.y - (target.y - e.y), speed, dt);
          else if (best > 300) moveTo(e, target.x, target.y, speed, dt);
          if (e.attackTimer <= 0 && best < 460) {
            shootAt(world, e, target.x, target.y, a.shot, a.speed, e.damage);
            world.fx.push({ kind: "lancar", x: Math.round(e.x), y: Math.round(e.y), enemyId: e.id });
            e.attackTimer = a.cooldown;
          }
          break;
        }
        const range =
          a.kind === "melee" ? reach + a.range * 0.8 : a.kind === "slam" ? a.radius * 0.7 : a.kind === "charge" ? a.length * 0.8 : reach;
        if (best <= range && e.attackTimer <= 0) startWindup(world, e, target, a);
        else if (best > reach) moveTo(e, target.x, target.y, speed, dt);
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
        moveTo(e, e.homeX, e.homeY, speed * 1.4, dt);
        e.hp = Math.min(e.maxHp, e.hp + e.maxHp * 0.25 * dt); // volta para casa se curando
        if (fromHome < 20) {
          e.state = "idle";
          e.hp = e.maxHp;
        }
        break;
    }
  }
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

// mantida para quem chamava (room.ts): agora o mundo é fixo, então só cuida dos acampamentos
export function updateSpawns(world: World, _dt: number) {
  updateCamps(world);
}
