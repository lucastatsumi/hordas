// Dono: Amigo B (gameplay: armas)
import { removeDeadEnemies } from "./enemies";
import { dropGem } from "./progression";
import type { World } from "./types";

const PROJECTILE_SPEED = 520;
const PROJECTILE_LIFE = 1.2;
const PROJECTILE_RADIUS = 6;
const AUTO_AIM_RANGE = 520;

// Arma inicial: atira sozinha no inimigo mais perto
export function updateWeapons(world: World, dt: number) {
  for (const p of world.players.values()) {
    if (!p.alive) continue;
    p.weaponCooldown -= dt;
    if (p.weaponCooldown > 0) continue;

    let target = null;
    let best = AUTO_AIM_RANGE ** 2;
    for (const e of world.enemies) {
      const d = (e.x - p.x) ** 2 + (e.y - p.y) ** 2;
      if (d < best) {
        best = d;
        target = e;
      }
    }
    if (!target) continue;

    const dist = Math.sqrt(best) || 1;
    world.projectiles.push({
      id: world.nextId(),
      ownerId: p.id,
      x: p.x,
      y: p.y,
      vx: ((target.x - p.x) / dist) * PROJECTILE_SPEED,
      vy: ((target.y - p.y) / dist) * PROJECTILE_SPEED,
      damage: p.damage,
      life: PROJECTILE_LIFE,
    });
    p.weaponCooldown = p.fireRate;
  }
}

export function updateProjectiles(world: World, dt: number) {
  world.projectiles = world.projectiles.filter((pr) => {
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;
    if (pr.life <= 0) return false;

    for (const e of world.enemies) {
      if (e.hp <= 0) continue;
      const hitDist = e.radius + PROJECTILE_RADIUS;
      if ((e.x - pr.x) ** 2 + (e.y - pr.y) ** 2 < hitDist ** 2) {
        e.hp -= pr.damage;
        return false; // projétil some ao acertar
      }
    }
    return true;
  });

  removeDeadEnemies(world, (e) => dropGem(world, e.x, e.y, e.xpValue));
}
