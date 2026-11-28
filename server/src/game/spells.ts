// Dono: Amigo B (gameplay: magias)
// Para uma magia nova: adicione o id em SpellId/SPELL_INFO (shared/protocol.ts — contrato!),
// um cooldown em BASE_COOLDOWN e uma função em CAST.
import { ULT_MAX, type SpellId } from "../../../shared/src/protocol";
import { removeDeadEnemies } from "./enemies";
import { onEnemyKilled } from "./progression";
import type { Enemy, Player, World } from "./types";
import { updateHeroes } from "./heroes";

const BASE_COOLDOWN: Record<SpellId, number> = {
  arcano: 0.5,
  fogo: 2.4,
  raio: 1.8,
  orbes: 0, // contínuo
  gelo: 4,
};

const ORB_RADIUS = 85;
const ORB_HIT_RADIUS = 14;

// ---------- utilidades ----------

export function dealDamage(p: Player | undefined, e: Enemy, base: number) {
  const power = p ? p.stats.power / 100 : 1;
  const crit = p ? Math.random() * 100 < p.stats.crit : false;
  e.hp -= base * power * (crit ? 2 : 1);
}

export function enemiesInRange(world: World, x: number, y: number, range: number) {
  return world.enemies.filter((e) => e.hp > 0 && (e.x - x) ** 2 + (e.y - y) ** 2 < range ** 2);
}

export function nearestEnemies(world: World, x: number, y: number, range: number, n: number) {
  return enemiesInRange(world, x, y, range)
    .sort((a, b) => (a.x - x) ** 2 + (a.y - y) ** 2 - ((b.x - x) ** 2 + (b.y - y) ** 2))
    .slice(0, n);
}

function pickRandom<T>(list: T[], n: number) {
  const copy = [...list];
  const out: T[] = [];
  while (out.length < n && copy.length) out.push(copy.splice(Math.floor(Math.random() * copy.length), 1)[0]);
  return out;
}

function shoot(world: World, p: Player, target: Enemy, kind: "arcano" | "fogo", speed: number, damage: number, aoe: number) {
  const dist = Math.hypot(target.x - p.x, target.y - p.y) || 1;
  world.projectiles.push({
    id: world.nextId(),
    ownerId: p.id,
    kind,
    x: p.x,
    y: p.y,
    vx: ((target.x - p.x) / dist) * speed,
    vy: ((target.y - p.y) / dist) * speed,
    damage,
    life: 1.4,
    aoe,
  });
}

// ---------- magias (retornam true se lançaram) ----------

const CAST: Record<SpellId, (world: World, p: Player, lv: number) => boolean> = {
  arcano(world, p, lv) {
    const count = 1 + Math.floor((lv - 1) / 2);
    const targets = nearestEnemies(world, p.x, p.y, 520, count);
    for (const t of targets) shoot(world, p, t, "arcano", 560, 9 + 3 * (lv - 1), 0);
    return targets.length > 0;
  },

  fogo(world, p, lv) {
    const [t] = pickRandom(enemiesInRange(world, p.x, p.y, 450), 1);
    if (!t) return false;
    shoot(world, p, t, "fogo", 360, 12 + 6 * (lv - 1), 60 + 10 * lv);
    return true;
  },

  raio(world, p, lv) {
    const targets = pickRandom(enemiesInRange(world, p.x, p.y, 420), lv);
    for (const t of targets) {
      dealDamage(p, t, 10 + 5 * (lv - 1));
      world.fx.push({ kind: "raio", x: Math.round(t.x), y: Math.round(t.y) });
    }
    return targets.length > 0;
  },

  gelo(world, p, lv) {
    const radius = 130 + 15 * lv;
    const targets = enemiesInRange(world, p.x, p.y, radius);
    if (targets.length === 0) return false;
    for (const t of targets) {
      dealDamage(p, t, 5 + 3 * (lv - 1));
      t.slowTimer = 2;
    }
    world.fx.push({ kind: "nova", x: Math.round(p.x), y: Math.round(p.y), radius });
    return true;
  },

  orbes: () => false, // tratado em updateOrbs
};

// ---------- atualização ----------

export function orbPositions(p: Player) {
  const lv = p.spells.orbes ?? 0;
  if (lv === 0) return [];
  const count = Math.min(6, 1 + lv);
  return Array.from({ length: count }, (_, i) => {
    const a = p.orbAngle + (i / count) * Math.PI * 2;
    return { x: p.x + Math.cos(a) * ORB_RADIUS, y: p.y + Math.sin(a) * ORB_RADIUS };
  });
}

function updateOrbs(world: World, p: Player, dt: number) {
  const lv = p.spells.orbes ?? 0;
  if (lv === 0) return;
  p.orbAngle += dt * 3;
  for (const o of orbPositions(p)) {
    for (const e of world.enemies) {
      if (e.hitCooldown > 0 || e.hp <= 0) continue;
      if ((e.x - o.x) ** 2 + (e.y - o.y) ** 2 < (e.radius + ORB_HIT_RADIUS) ** 2) {
        dealDamage(p, e, 6 + 2 * (lv - 1));
        e.hitCooldown = 0.4;
      }
    }
  }
}

// ---------- super magia: Chuva de Meteoros (tecla R) ----------

const ULT_DURATION = 3;
const ULT_METEOR_EVERY = 0.09;
const ULT_RANGE = 450;
const METEOR_DAMAGE = 40;
const METEOR_RADIUS = 90;

function updateUlt(world: World, p: Player, dt: number) {
  if (p.input.ult && !p.ultHeld && p.ult >= ULT_MAX && p.ultT <= 0) {
    p.ult = 0;
    p.ultT = ULT_DURATION;
    p.ultTick = 0;
    p.invulnT = 1;
    world.fx.push({ kind: "ult", x: Math.round(p.x), y: Math.round(p.y), radius: ULT_RANGE });
  }
  p.ultHeld = p.input.ult;
  if (p.ultT <= 0) return;

  p.ultT -= dt;
  p.ultTick -= dt;
  while (p.ultTick <= 0) {
    p.ultTick += ULT_METEOR_EVERY;
    // mira num inimigo aleatório no alcance; se não tiver, cai num ponto qualquer
    const [t] = pickRandom(enemiesInRange(world, p.x, p.y, ULT_RANGE), 1);
    const a = Math.random() * Math.PI * 2;
    const d = Math.random() * ULT_RANGE;
    const x = t ? t.x + (Math.random() - 0.5) * 30 : p.x + Math.cos(a) * d;
    const y = t ? t.y + (Math.random() - 0.5) * 30 : p.y + Math.sin(a) * d;
    for (const e of enemiesInRange(world, x, y, METEOR_RADIUS)) dealDamage(p, e, METEOR_DAMAGE);
    world.fx.push({ kind: "meteoro", x: Math.round(x), y: Math.round(y), radius: METEOR_RADIUS });
  }
}

export function updateSpells(world: World, dt: number) {
  updateHeroes(world, dt); // kit do herói: básico automático + Q/E
  for (const p of world.players.values()) {
    if (!p.alive) continue;
    updateUlt(world, p, dt);
    for (const id of Object.keys(p.spells) as SpellId[]) {
      if (id === "orbes") continue;
      const cd = (p.cooldowns[id] ?? 0) - dt;
      p.cooldowns[id] = cd;
      if (cd > 0) continue;
      if (CAST[id](world, p, p.spells[id]!)) {
        p.cooldowns[id] = (BASE_COOLDOWN[id] * 100) / (100 + p.stats.haste);
      }
    }
    updateOrbs(world, p, dt);
  }
}

export function updateProjectiles(world: World, dt: number) {
  world.projectiles = world.projectiles.filter((pr) => {
    pr.x += pr.vx * dt;
    pr.y += pr.vy * dt;
    pr.life -= dt;
    const owner = world.players.get(pr.ownerId);
    if (pr.life <= 0) {
      // bola de fogo explode no fim do alcance mesmo sem acertar ninguém
      if (pr.aoe > 0) {
        for (const t of enemiesInRange(world, pr.x, pr.y, pr.aoe)) dealDamage(owner, t, pr.damage);
        world.fx.push({ kind: "explosao", x: Math.round(pr.x), y: Math.round(pr.y), radius: pr.aoe });
      }
      return false;
    }

    for (const e of world.enemies) {
      if (e.hp <= 0) continue;
      const hitDist = e.radius + (pr.kind === "fogo" ? 10 : 6);
      if ((e.x - pr.x) ** 2 + (e.y - pr.y) ** 2 >= hitDist ** 2) continue;

      if (pr.aoe > 0) {
        for (const t of enemiesInRange(world, pr.x, pr.y, pr.aoe)) dealDamage(owner, t, pr.damage);
        world.fx.push({ kind: "explosao", x: Math.round(pr.x), y: Math.round(pr.y), radius: pr.aoe });
      } else {
        dealDamage(owner, e, pr.damage);
      }
      return false;
    }
    return true;
  });

  removeDeadEnemies(world, (e) => onEnemyKilled(world, e));
}
