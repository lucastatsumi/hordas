// Dono: Amigo B (gameplay: magias)
// Para uma magia nova: adicione o id em SpellId/SPELL_INFO (shared/protocol.ts — contrato!),
// um cooldown em BASE_COOLDOWN e uma função em CAST.
import { heroClass, type SpellId } from "../../../shared/src/protocol";
import { removeDeadEnemies } from "./enemies";
import { onEnemyKilled } from "./progression";
import type { Enemy, Player, World } from "./types";
import { updateHeroes, updateUlt } from "./heroes";
import { hasPassive } from "./mythics";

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

const LIFESTEAL = { share: 0.06, max: 5 }; // Sede de Sangue: parte do dano, com teto por golpe
const FROST_TIME = 1.2; // Inverno Eterno
const POISON = { time: 3, every: 0.5, share: 0.15 }; // Presa Venenosa: dano por pulso, em parte do golpe

export function dealDamage(p: Player | undefined, e: Enemy, base: number) {
  const power = p ? p.stats.power / 100 : 1;
  const crit = p ? Math.random() * 100 < p.stats.crit : false;
  const amount = base * power * (crit ? 2 : 1);
  const dealt = Math.min(amount, Math.max(0, e.hp));
  e.hp -= amount;
  if (!p) return;
  if (hasPassive(p, "sede") && p.alive) p.hp = Math.min(p.stats.maxHp, p.hp + Math.min(LIFESTEAL.max, dealt * LIFESTEAL.share));
  if (hasPassive(p, "inverno")) e.slowTimer = Math.max(e.slowTimer, FROST_TIME);
  if (hasPassive(p, "veneno")) {
    // um veneno por vez: golpe novo renova o tempo e fica o dano mais forte
    e.poison = {
      time: POISON.time,
      next: e.poison?.next ?? POISON.every,
      damage: Math.max(e.poison?.damage ?? 0, amount * POISON.share),
    };
  }
}

function updatePoison(world: World, dt: number) {
  for (const e of world.enemies) {
    const poison = e.poison;
    if (!poison) continue;
    poison.time -= dt;
    poison.next -= dt;
    if (poison.next <= 0) {
      poison.next += POISON.every;
      e.hp -= poison.damage;
    }
    if (poison.time <= 0) e.poison = undefined;
  }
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

function shoot(world: World, p: Player, target: Enemy, kind: "arcano" | "fogo" | "flecha" | "adaga", speed: number, damage: number, aoe: number) {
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
    const cls = heroClass(p.hero);
    const kind = cls === "arqueiro" ? "flecha" : cls === "ladino" ? "adaga" : "arcano";
    for (const t of targets) shoot(world, p, t, kind, 560, 9 + 3 * (lv - 1), 0);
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

export function updateSpells(world: World, dt: number) {
  updatePoison(world, dt);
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

      if (pr.pierce) {
        // atravessa: fere cada um uma vez e segue voando
        if (!pr.pierce.includes(e.id)) {
          pr.pierce.push(e.id);
          dealDamage(owner, e, pr.damage);
        }
        continue;
      }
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
