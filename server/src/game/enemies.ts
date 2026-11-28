// Dono: B — Leo (gameplay: inimigos, ondas e chefões)
import { PLAYER_RADIUS, WORLD } from "../../../shared/src/protocol";
import { alivePlayers } from "./world";
import { damagePlayer } from "./players";
import type { Enemy, Player, World } from "./types";

// Para criar um inimigo novo: adicione aqui e em SPAWN_TABLE, e avise C — Fuzy
// (o modelo 3D vem de client/src/render/gltfModels.ts pelo `type`).
// shooter: atira de longe e foge se você chegar perto. summon: chefe que invoca lacaios.
type EnemyDef = {
  hp: number;
  speed: number;
  damage: number;
  xpValue: number;
  radius: number;
  shooter?: { kind: "esporo" | "pedra"; speed: number; damage: number; every: number };
};

export const ENEMY_TYPES = {
  // começo
  slime: { hp: 10, speed: 60, damage: 10, xpValue: 1, radius: 14 },
  gosma: { hp: 14, speed: 52, damage: 10, xpValue: 1, radius: 15 },
  cogumelinho: { hp: 12, speed: 70, damage: 8, xpValue: 1, radius: 13 },
  rato: { hp: 6, speed: 125, damage: 6, xpValue: 1, radius: 11 },
  vespa: { hp: 5, speed: 145, damage: 5, xpValue: 1, radius: 10 },
  // meio
  goblin: { hp: 14, speed: 150, damage: 9, xpValue: 2, radius: 13 },
  aranha: { hp: 16, speed: 130, damage: 9, xpValue: 2, radius: 14 },
  cogumelo: { hp: 16, speed: 55, damage: 6, xpValue: 2, radius: 14, shooter: { kind: "esporo", speed: 230, damage: 8, every: 2.4 } },
  cobra: { hp: 18, speed: 100, damage: 10, xpValue: 2, radius: 13 },
  esqueleto: { hp: 22, speed: 80, damage: 12, xpValue: 2, radius: 14 },
  slime_grande: { hp: 45, speed: 45, damage: 16, xpValue: 4, radius: 24 }, // divide em 2 gosmas ao morrer
  fantasma: { hp: 18, speed: 110, damage: 10, xpValue: 2, radius: 14 },
  // final
  esqueleto_guerreiro: { hp: 45, speed: 75, damage: 16, xpValue: 4, radius: 16 },
  esqueleto_ladino: { hp: 30, speed: 140, damage: 12, xpValue: 3, radius: 14 },
  esqueleto_mago: { hp: 28, speed: 60, damage: 8, xpValue: 4, radius: 14, shooter: { kind: "esporo", speed: 260, damage: 12, every: 2.2 } },
  caveira: { hp: 20, speed: 170, damage: 12, xpValue: 3, radius: 13 },
  diabrete: { hp: 35, speed: 150, damage: 14, xpValue: 4, radius: 15 },
  orc: { hp: 70, speed: 60, damage: 20, xpValue: 5, radius: 20 },
  golem: { hp: 90, speed: 35, damage: 22, xpValue: 6, radius: 26 },
  yeti: { hp: 110, speed: 55, damage: 24, xpValue: 7, radius: 24 },
  dragaozinho: { hp: 60, speed: 70, damage: 14, xpValue: 6, radius: 18, shooter: { kind: "pedra", speed: 240, damage: 14, every: 3 } },
  // chefões
  rei_cogumelo: { hp: 1400, speed: 55, damage: 30, xpValue: 0, radius: 60 },
  golem_ancestral: { hp: 2000, speed: 42, damage: 35, xpValue: 0, radius: 58 },
  dragao_anciao: { hp: 2600, speed: 50, damage: 38, xpValue: 0, radius: 62 },
  lorde_demonio: { hp: 3200, speed: 58, damage: 42, xpValue: 0, radius: 60 },
} satisfies Record<string, EnemyDef>;

export type EnemyType = keyof typeof ENEMY_TYPES;
const def = (t: EnemyType): EnemyDef => ENEMY_TYPES[t];

// quando cada monstro começa a aparecer (s), peso no sorteio e quando some (s) — assim a partida muda com o tempo
const SPAWN_TABLE: { type: EnemyType; from: number; until?: number; weight: number }[] = [
  { type: "slime", from: 0, until: 240, weight: 10 },
  { type: "gosma", from: 0, until: 300, weight: 7 },
  { type: "cogumelinho", from: 10, until: 300, weight: 6 },
  { type: "rato", from: 15, until: 360, weight: 5 },
  { type: "vespa", from: 25, until: 360, weight: 4 },
  { type: "goblin", from: 45, weight: 5 },
  { type: "aranha", from: 60, weight: 4 },
  { type: "cogumelo", from: 60, weight: 3 },
  { type: "cobra", from: 75, weight: 4 },
  { type: "esqueleto", from: 90, weight: 5 },
  { type: "slime_grande", from: 90, weight: 2 },
  { type: "fantasma", from: 110, weight: 3 },
  { type: "esqueleto_guerreiro", from: 150, weight: 3 },
  { type: "golem", from: 150, weight: 1.5 },
  { type: "esqueleto_ladino", from: 170, weight: 3 },
  { type: "esqueleto_mago", from: 180, weight: 2 },
  { type: "caveira", from: 200, weight: 3 },
  { type: "orc", from: 220, weight: 2 },
  { type: "diabrete", from: 240, weight: 3 },
  { type: "yeti", from: 260, weight: 1.5 },
  { type: "dragaozinho", from: 300, weight: 1.5 },
];

// summon: invoca lacaios em volta; senão solta um anel de pedras
const BOSSES: { type: EnemyType; name: string; summon?: EnemyType }[] = [
  { type: "rei_cogumelo", name: "Rei Cogumelo", summon: "cogumelinho" },
  { type: "golem_ancestral", name: "Golem Ancestral" },
  { type: "dragao_anciao", name: "Dragão Ancião" },
  { type: "lorde_demonio", name: "Lorde Demônio", summon: "diabrete" },
];
const BOSS_INTERVAL = 180; // segundos entre chefões

const MAX_ENEMIES = 300;
const SPAWN_DISTANCE = 650;
const SLAM_RADIUS = 170;
const SLAM_DAMAGE = 30;
const SLAM_WARNING = 1.0;

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function spawnEnemy(world: World, type: EnemyType, x: number, y: number, opts: { elite?: boolean; boss?: string; hpMult?: number } = {}) {
  const t = def(type);
  const timeScale = opts.boss ? 1 : 1 + world.elapsed / 150; // monstros comuns ficam mais fortes com o tempo
  let hp = t.hp * timeScale * (opts.hpMult ?? 1);
  let radius: number = t.radius;
  let damage: number = t.damage;
  let xpValue: number = t.xpValue;
  if (opts.elite) {
    hp *= 4;
    radius *= 1.35;
    damage *= 1.5;
    xpValue *= 5;
  }
  world.enemies.push({
    id: world.nextId(),
    type,
    x: clamp(x, 0, WORLD.width),
    y: clamp(y, 0, WORLD.height),
    hp,
    maxHp: hp,
    speed: t.speed,
    damage,
    xpValue,
    radius,
    slowTimer: 0,
    hitCooldown: 0,
    elite: !!opts.elite,
    boss: opts.boss ?? null,
    attackTimer: 2 + Math.random() * 2,
    slamTimer: 4,
    slamPending: -1,
  });
}

// quais monstros aparecem conforme o tempo passa (ver SPAWN_TABLE)
function pickType(t: number): EnemyType {
  const options = SPAWN_TABLE.filter((r) => t >= r.from && (r.until === undefined || t < r.until));
  const total = options.reduce((s, r) => s + r.weight, 0);
  let roll = Math.random() * total;
  for (const r of options) {
    roll -= r.weight;
    if (roll <= 0) return r.type;
  }
  return "slime";
}

function spawnBoss(world: World, alive: Player[]) {
  const boss = BOSSES[world.bossCount % BOSSES.length];
  world.bossCount += 1;
  const target = alive[Math.floor(Math.random() * alive.length)];
  const angle = Math.random() * Math.PI * 2;
  spawnEnemy(world, boss.type, target.x + Math.cos(angle) * 500, target.y + Math.sin(angle) * 500, {
    boss: boss.name,
    hpMult: (1 + 0.6 * (alive.length - 1)) * (1 + world.bossCount * 0.3),
  });
  world.notices.push({ playerId: "*", text: `⚠️ ${boss.name} apareceu!`, rarity: "lendario" });
}

export function updateSpawns(world: World, dt: number) {
  const alive = alivePlayers(world);
  if (alive.length === 0) return;

  if (world.elapsed >= world.nextBossAt && !world.enemies.some((e) => e.boss)) {
    spawnBoss(world, alive);
    world.nextBossAt = world.elapsed + BOSS_INTERVAL;
  }

  world.spawnTimer -= dt;
  // ritmo: começa calmo (1 monstro a cada 1,3 s) e chega no máximo perto dos 10 min
  const interval = Math.max(0.15, 1.3 - world.elapsed / 500) / Math.max(1, alive.length * 0.7);

  while (world.spawnTimer <= 0) {
    world.spawnTimer += interval;
    if (world.enemies.length >= MAX_ENEMIES) continue;

    const target = alive[Math.floor(Math.random() * alive.length)];
    const angle = Math.random() * Math.PI * 2;
    const x = target.x + Math.cos(angle) * SPAWN_DISTANCE;
    const y = target.y + Math.sin(angle) * SPAWN_DISTANCE;
    const elite = world.elapsed > 40 && Math.random() < 0.04;
    spawnEnemy(world, pickType(world.elapsed), x, y, { elite });
  }
}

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

// pancada no chão dos chefões: aviso vermelho, depois dano em área (pule ou dê dash!)
function updateSlam(world: World, e: Enemy, alive: Player[], dt: number) {
  if (e.slamPending >= 0) {
    e.slamPending -= dt;
    if (e.slamPending < 0) {
      for (const p of alive) {
        if (Math.hypot(p.x - e.x, p.y - e.y) < SLAM_RADIUS + PLAYER_RADIUS) damagePlayer(p, SLAM_DAMAGE);
      }
      world.fx.push({ kind: "impacto", x: Math.round(e.x), y: Math.round(e.y), radius: SLAM_RADIUS });
    }
    return;
  }
  e.slamTimer -= dt;
  if (e.slamTimer <= 0) {
    e.slamPending = SLAM_WARNING;
    e.slamTimer = 6;
    world.fx.push({ kind: "aviso", x: Math.round(e.x), y: Math.round(e.y), radius: SLAM_RADIUS, delay: SLAM_WARNING });
  }
}

export function updateEnemies(world: World, dt: number) {
  const alive = alivePlayers(world);
  if (alive.length === 0) return;

  for (const e of world.enemies) {
    e.slowTimer -= dt;
    e.hitCooldown -= dt;
    e.attackTimer -= dt;

    let target = alive[0];
    let best = Infinity;
    for (const p of alive) {
      const d = (p.x - e.x) ** 2 + (p.y - e.y) ** 2;
      if (d < best) {
        best = d;
        target = p;
      }
    }
    const dist = Math.sqrt(best) || 1;
    let speed = e.speed * (e.slowTimer > 0 ? 0.45 : 1);
    let dir = 1; // 1 = aproxima, -1 = foge

    // comportamentos especiais: atiradores mantêm distância e atiram
    const shooter = def(e.type as EnemyType)?.shooter;
    if (shooter && !e.boss) {
      if (dist < 200) dir = -1;
      else if (dist < 280) speed = 0;
      if (e.attackTimer <= 0 && dist < 450) {
        shootAt(world, e, target.x, target.y, shooter.kind, shooter.speed, shooter.damage * (e.elite ? 1.5 : 1));
        e.attackTimer = shooter.every;
      }
    }

    if (e.boss) {
      updateSlam(world, e, alive, dt);
      if (e.slamPending >= 0) speed = 0; // parado se preparando
      if (e.attackTimer <= 0) {
        const summon = BOSSES.find((b) => b.type === e.type)?.summon;
        if (summon) {
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2;
            spawnEnemy(world, summon, e.x + Math.cos(a) * (e.radius + 30), e.y + Math.sin(a) * (e.radius + 30));
          }
          e.attackTimer = 5;
        } else {
          for (let i = 0; i < 10; i++) {
            const a = (i / 10) * Math.PI * 2 + Math.random() * 0.3;
            shootAt(world, e, e.x + Math.cos(a), e.y + Math.sin(a), "pedra", 270, 14);
          }
          e.attackTimer = 4.5;
        }
      }
    }

    e.x = clamp(e.x + ((target.x - e.x) / dist) * speed * dir * dt, 0, WORLD.width);
    e.y = clamp(e.y + ((target.y - e.y) / dist) * speed * dir * dt, 0, WORLD.height);

    // dano de contato (pulando ou no dash você escapa!)
    if (dist < e.radius + PLAYER_RADIUS) damagePlayer(target, e.damage * dt);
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
