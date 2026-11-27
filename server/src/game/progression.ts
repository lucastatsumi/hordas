// Dono: Amigo B (gameplay: XP, níveis, upgrades)
import { alivePlayers } from "./world";
import type { Player, World } from "./types";

const MAGNET_RANGE = 120;
const PICKUP_RANGE = 24;
const GEM_PULL_SPEED = 420;

export function dropGem(world: World, x: number, y: number, value: number) {
  world.gems.push({ id: world.nextId(), x, y, value });
}

export function updateGems(world: World, dt: number) {
  const alive = alivePlayers(world);
  world.gems = world.gems.filter((g) => {
    for (const p of alive) {
      const dist = Math.hypot(p.x - g.x, p.y - g.y);
      if (dist < PICKUP_RANGE) {
        grantXp(p, g.value);
        return false;
      }
      if (dist < MAGNET_RANGE) {
        g.x += ((p.x - g.x) / dist) * GEM_PULL_SPEED * dt;
        g.y += ((p.y - g.y) / dist) * GEM_PULL_SPEED * dt;
        break;
      }
    }
    return true;
  });
}

export function grantXp(p: Player, amount: number) {
  p.xp += amount;
  while (p.xp >= p.xpToNext) {
    p.xp -= p.xpToNext;
    p.level += 1;
    p.xpToNext = Math.floor(p.xpToNext * 1.4);
    // TODO (TASKS.md): trocar por escolha de 3 upgrades. Por enquanto, melhora automática:
    p.damage += 2;
    p.fireRate = Math.max(0.15, p.fireRate * 0.93);
    p.hp = Math.min(p.maxHp, p.hp + 10);
  }
}
