// Dono: A — Herculano (rede)
import { ULT_MAX, type PlayerState, type Snapshot } from "../../../shared/src/protocol";
import { orbPositions } from "./spells";
import { buildRoom, mobsLeft } from "./phases";
import { loadRoom, type SavedMap } from "./savedMap";
import type { Player, World } from "./types";

// segundos até o 1º chefão. Para testar rápido: PRIMEIRO_CHEFE=10 npm run dev
export const FIRST_BOSS_AT = Number(process.env.PRIMEIRO_CHEFE ?? 90);

export function createWorld(saved?: SavedMap): World {
  let id = 1;
  const world: World = {
    players: new Map(),
    enemies: [],
    enemyShots: [],
    projectiles: [],
    gems: [],
    drops: [],
    camps: [],
    chests: [],
    fx: [],
    notices: [],
    elapsed: 0,
    phase: 1,
    bossReleased: false,
    nextRoomAt: 0,
    shop: [],
    shopLevel: 1,
    spawnTimer: 1,
    nextBossAt: FIRST_BOSS_AT,
    bossCount: 0,
    nextId: () => id++,
  };
  // a sala já nasce com acampamentos de monstros e baús (o chefe só aparece com tudo limpo: phases.ts)
  if (saved) {
    world.phase = saved.phase;
    loadRoom(world, saved);
  } else {
    buildRoom(world);
  }
  return world;
}

export function alivePlayers(world: World): Player[] {
  return [...world.players.values()].filter((p) => p.alive);
}

const r = (n: number) => Math.round(n);
const r1 = (n: number) => Math.round(n * 10) / 10; // vida com 1 casa: menos bytes e menos "mudou" à toa na rede

// o que o cliente precisa para desenhar o herói: itens das mãos e se tem algo na cabeça e no peito
function heldItems(p: Player) {
  const held: PlayerState["held"] = {};
  for (const slot of ["arma", "secundaria"] as const) {
    const it = p.equipment[slot];
    if (it?.model) held[slot] = { model: it.model, rarity: it.rarity, upgrade: it.upgrade, material: it.material };
  }
  for (const slot of ["cabeca", "peito", "luvas", "botas"] as const) {
    const material = p.equipment[slot]?.material;
    if (material) (held.parts ??= {})[slot] = material;
  }
  if (p.equipment.cabeca) held.cabeca = true;
  if (p.equipment.peito) held.peito = true;
  return held;
}

// Converte o mundo interno no formato enviado pela rede (só o que o cliente precisa)
export function toSnapshot(world: World): Snapshot {
  const players = [...world.players.values()];
  // barra de chefe só quando um chefe está lutando (eles moram nos covis o tempo todo)
  const boss = world.enemies.find((e) => e.boss && e.state !== "idle" && e.state !== "return");
  return {
    elapsed: world.elapsed,
    phase: world.phase,
    mobsLeft: mobsLeft(world),
    nextRoomIn: world.nextRoomAt > 0 ? Math.max(0, Math.ceil(world.nextRoomAt - world.elapsed)) : 0,
    players: players.map((p) => ({
      id: p.id,
      name: p.name,
      hero: p.hero,
      x: r(p.x),
      y: r(p.y),
      z: r(p.z),
      hp: r1(p.hp),
      maxHp: p.stats.maxHp,
      level: p.level,
      xp: p.xp,
      xpToNext: p.xpToNext,
      alive: p.alive,
      stats: p.stats,
      spells: p.spells,
      equipment: p.equipment,
      bag: p.bag,
      gold: p.gold,
      attributes: p.attributes ?? {},
      held: heldItems(p),
      ult: Math.min(ULT_MAX, Math.floor(p.ult)),
      ultActive: p.ultT > 0,
      dashReady: p.dashCd <= 0 ? 1 : 1 - p.dashCd / p.dashCdMax,
      dashing: p.dashT > 0,
      respawnIn: p.alive ? 0 : Math.max(0, Math.ceil(p.respawnT)),
      abilityQ: p.qCd <= 0 ? 1 : 1 - p.qCd / p.qMax,
      abilityE: p.eCd <= 0 ? 1 : 1 - p.eCd / p.eMax,
    })),
    enemies: world.enemies.map((e) => ({
      id: e.id,
      type: e.type,
      x: r(e.x),
      y: r(e.y),
      hp: r1(e.hp),
      radius: e.radius,
      slowed: e.slowTimer > 0,
      elite: e.elite,
      boss: !!e.boss,
    })),
    enemyShots: world.enemyShots.map((s) => ({ id: s.id, kind: s.kind, x: r(s.x), y: r(s.y) })),
    boss: boss ? { id: boss.id, name: boss.boss!, hp: Math.max(0, boss.hp), maxHp: boss.maxHp } : null,
    projectiles: world.projectiles.map((pr) => ({ id: pr.id, kind: pr.kind, x: r(pr.x), y: r(pr.y) })),
    gems: world.gems.map((g) => ({ id: g.id, x: r(g.x), y: r(g.y), value: g.value })),
    orbs: players.flatMap((p) =>
      p.alive ? orbPositions(p).map((o, i) => ({ id: `${p.id}-${i}`, x: r(o.x), y: r(o.y) })) : [],
    ),
    drops: world.drops.map((d) => ({ id: d.id, kind: d.kind, rarity: d.item?.rarity, model: d.item?.model, material: d.item?.material, x: r(d.x), y: r(d.y) })),
    chests: world.chests.map((c) => ({ id: c.id, x: r(c.x), y: r(c.y), tier: c.tier, open: c.open })),
    fx: world.fx,
    notices: world.notices,
  };
}
