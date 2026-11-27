// Dono: Amigo B (gameplay: inimigos e ondas)
import { PLAYER_RADIUS, WORLD } from "../../../shared/src/protocol";
import { alivePlayers } from "./world";
import type { Enemy, World } from "./types";

// Para criar um inimigo novo: adicione aqui e avise o Amigo C (ele desenha pelo `type`)
export const ENEMY_TYPES = {
  slime: { hp: 10, speed: 60, damage: 10, xpValue: 1, radius: 14 },
  morcego: { hp: 6, speed: 115, damage: 6, xpValue: 1, radius: 10 },
} as const;

export type EnemyType = keyof typeof ENEMY_TYPES;

const MAX_ENEMIES = 300;
const SPAWN_DISTANCE = 650;

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function spawnEnemy(world: World, type: EnemyType, x: number, y: number) {
  const t = ENEMY_TYPES[type];
  world.enemies.push({ id: world.nextId(), type, x, y, ...t });
}

export function updateSpawns(world: World, dt: number) {
  const alive = alivePlayers(world);
  if (alive.length === 0) return;

  world.spawnTimer -= dt;
  // fica mais difícil com o tempo
  const interval = Math.max(0.12, 1 - world.elapsed / 120) / Math.max(1, alive.length * 0.7);

  while (world.spawnTimer <= 0) {
    world.spawnTimer += interval;
    if (world.enemies.length >= MAX_ENEMIES) continue;

    const target = alive[Math.floor(Math.random() * alive.length)];
    const angle = Math.random() * Math.PI * 2;
    const x = clamp(target.x + Math.cos(angle) * SPAWN_DISTANCE, 0, WORLD.width);
    const y = clamp(target.y + Math.sin(angle) * SPAWN_DISTANCE, 0, WORLD.height);
    const type: EnemyType = world.elapsed > 30 && Math.random() < 0.3 ? "morcego" : "slime";
    spawnEnemy(world, type, x, y);
  }
}

export function updateEnemies(world: World, dt: number) {
  const alive = alivePlayers(world);
  if (alive.length === 0) return;

  for (const e of world.enemies) {
    // persegue o jogador vivo mais perto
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
    e.x += ((target.x - e.x) / dist) * e.speed * dt;
    e.y += ((target.y - e.y) / dist) * e.speed * dt;

    // dano de contato
    if (dist < e.radius + PLAYER_RADIUS) {
      target.hp -= e.damage * dt;
      if (target.hp <= 0) {
        target.hp = 0;
        target.alive = false;
      }
    }
  }
}

export function removeDeadEnemies(world: World, onDeath: (e: Enemy) => void) {
  world.enemies = world.enemies.filter((e) => {
    if (e.hp > 0) return true;
    onDeath(e);
    return false;
  });
}
