// Dono: Amigo A (jogador e movimento)
import { PLAYER_RADIUS, WORLD } from "../../../shared/src/protocol";
import type { Player, World } from "./types";

export function createPlayer(id: string, name: string): Player {
  return {
    id,
    name,
    x: WORLD.width / 2 + (Math.random() - 0.5) * 120,
    y: WORLD.height / 2 + (Math.random() - 0.5) * 120,
    hp: 100,
    maxHp: 100,
    speed: 200,
    level: 1,
    xp: 0,
    xpToNext: 5,
    alive: true,
    input: { up: false, down: false, left: false, right: false },
    damage: 5,
    fireRate: 0.6,
    weaponCooldown: 0,
  };
}

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export function updatePlayers(world: World, dt: number) {
  for (const p of world.players.values()) {
    if (!p.alive) continue;
    let dx = (p.input.right ? 1 : 0) - (p.input.left ? 1 : 0);
    let dy = (p.input.down ? 1 : 0) - (p.input.up ? 1 : 0);
    const len = Math.hypot(dx, dy);
    if (len > 0) {
      dx /= len;
      dy /= len;
    }
    p.x = clamp(p.x + dx * p.speed * dt, PLAYER_RADIUS, WORLD.width - PLAYER_RADIUS);
    p.y = clamp(p.y + dy * p.speed * dt, PLAYER_RADIUS, WORLD.height - PLAYER_RADIUS);
  }
}
