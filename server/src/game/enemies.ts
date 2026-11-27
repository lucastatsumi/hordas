// Dono: B — Leo (gameplay: inimigos, ondas e chefões)
import { PLAYER_RADIUS, WORLD } from "../../../shared/src/protocol";
import { alivePlayers } from "./world";
import { damagePlayer } from "./players";
import type { Enemy, Player, World } from "./types";

// Para criar um inimigo novo: adicione aqui, em pickType, e avise C — Fuzy (ele faz o modelo 3D pelo `type`)
export const ENEMY_TYPES = {
  slime: { hp: 10, speed: 60, damage: 10, xpValue: 1, radius: 14 },
  morcego: { hp: 6, speed: 115, damage: 6, xpValue: 1, radius: 10 },
  lobo: { hp: 14, speed: 150, damage: 9, xpValue: 2, radius: 13 },
  cogumelo: { hp: 16, speed: 55, damage: 6, xpValue: 2, radius: 14 }, // atira esporos de longe
  slime_grande: { hp: 45, speed: 45, damage: 16, xpValue: 4, radius: 24 }, // divide em 2 ao morrer
  golem: { hp: 90, speed: 35, damage: 22, xpValue: 6, radius: 26 },
  // chefões
  rei_slime: { hp: 1400, speed: 55, damage: 30, xpValue: 0, radius: 60 },
  golem_ancestral: { hp: 2000, speed: 42, damage: 35, xpValue: 0, radius: 58 },
} as const;

export type EnemyType = keyof typeof ENEMY_TYPES;

const BOSSES: { type: EnemyType; name: string }[] = [
  { type: "rei_slime", name: "Rei Slime" },
  { type: "golem_ancestral", name: "Golem Ancestral" },
];
const BOSS_INTERVAL = 180; // segundos entre chefões

const MAX_ENEMIES = 300;
const SPAWN_DISTANCE = 650;
const SLAM_RADIUS = 170;
const SLAM_DAMAGE = 30;
const SLAM_WARNING = 1.0;

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function spawnEnemy(world: World, type: EnemyType, x: number, y: number, opts: { elite?: boolean; boss?: string; hpMult?: number } = {}) {
  const t = ENEMY_TYPES[type];
  const timeScale = opts.boss ? 1 : 1 + world.elapsed / 90; // monstros comuns ficam mais fortes com o tempo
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

// quais monstros aparecem conforme o tempo passa
function pickType(t: number): EnemyType {
  const table: [EnemyType, number][] = [
    ["slime", 10],
    ["morcego", t > 20 ? 4 : 0],
    ["lobo", t > 45 ? 4 : 0],
    ["cogumelo", t > 60 ? 3 : 0],
    ["slime_grande", t > 90 ? 2 : 0],
    ["golem", t > 150 ? 1.5 : 0],
  ];
  const total = table.reduce((s, [, w]) => s + w, 0);
  let roll = Math.random() * total;
  for (const [type, w] of table) {
    roll -= w;
    if (roll <= 0) return type;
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
  const interval = Math.max(0.1, 1 - world.elapsed / 120) / Math.max(1, alive.length * 0.7);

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

    // comportamentos especiais
    if (e.type === "cogumelo") {
      if (dist < 200) dir = -1;
      else if (dist < 280) speed = 0;
      if (e.attackTimer <= 0 && dist < 450) {
        shootAt(world, e, target.x, target.y, "esporo", 230, 8);
        e.attackTimer = 2.4;
      }
    }

    if (e.boss) {
      updateSlam(world, e, alive, dt);
      if (e.slamPending >= 0) speed = 0; // parado se preparando
      if (e.attackTimer <= 0) {
        if (e.type === "rei_slime") {
          for (let i = 0; i < 5; i++) {
            const a = (i / 5) * Math.PI * 2;
            spawnEnemy(world, "slime", e.x + Math.cos(a) * (e.radius + 30), e.y + Math.sin(a) * (e.radius + 30));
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
