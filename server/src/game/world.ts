// Dono: Amigo A (rede)
import type { Snapshot } from "../../../shared/src/protocol";
import type { Player, World } from "./types";

export function createWorld(): World {
  let id = 1;
  return {
    players: new Map(),
    enemies: [],
    projectiles: [],
    gems: [],
    elapsed: 0,
    spawnTimer: 1,
    nextId: () => id++,
  };
}

export function alivePlayers(world: World): Player[] {
  return [...world.players.values()].filter((p) => p.alive);
}

const r = (n: number) => Math.round(n);

// Converte o mundo interno no formato enviado pela rede (só o que o cliente precisa)
export function toSnapshot(world: World): Snapshot {
  return {
    elapsed: world.elapsed,
    players: [...world.players.values()].map((p) => ({
      id: p.id,
      name: p.name,
      x: r(p.x),
      y: r(p.y),
      hp: p.hp,
      maxHp: p.maxHp,
      level: p.level,
      xp: p.xp,
      xpToNext: p.xpToNext,
      alive: p.alive,
    })),
    enemies: world.enemies.map((e) => ({ id: e.id, type: e.type, x: r(e.x), y: r(e.y), hp: e.hp, radius: e.radius })),
    projectiles: world.projectiles.map((pr) => ({ id: pr.id, x: r(pr.x), y: r(pr.y) })),
    gems: world.gems.map((g) => ({ id: g.id, x: r(g.x), y: r(g.y), value: g.value })),
  };
}
