// Dono: B — Leo (gameplay: kits dos heróis)
// Cada classe tem: ataque básico AUTOMÁTICO + Q e E que o jogador aciona (mira = input.aim).
// Para mexer no balanceamento, altere só a tabela KITS.
import { WORLD, heroClass, type AbilityKey, type HeroClass } from "../../../shared/src/protocol";
import { startDash } from "./players";
import { dealDamage, enemiesInRange, nearestEnemies } from "./spells";
import type { Enemy, Player, World } from "./types";

type Kit = Record<AbilityKey, { cooldown: number }>;

const KITS: Record<HeroClass, Kit> = {
  guerreiro: { basic: { cooldown: 0.8 }, q: { cooldown: 6 }, e: { cooldown: 8 } },
  mago: { basic: { cooldown: 0.75 }, q: { cooldown: 3.5 }, e: { cooldown: 9 } },
  ladino: { basic: { cooldown: 0.45 }, q: { cooldown: 4 }, e: { cooldown: 7 } },
};

// números de cada golpe (px e dano base, antes de Poder/crítico)
const GOLPE = { range: 80, arc: Math.PI * 0.75, damage: 16, push: 55 };
const INVESTIDA = { distance: 240, width: 45, damage: 22 };
const REDEMOINHO = { radius: 130, damage: 28, push: 95 };
const ORBE = { range: 480, speed: 560, damage: 11 };
const BOLA_DE_FOGO = { speed: 430, life: 1.0, damage: 32, aoe: 95 };
const NOVA = { radius: 170, damage: 14, slow: 2.5 };
const ADAGA = { range: 340, speed: 720, damage: 8 };
const ROLAMENTO = { smoke: 95, slow: 2 };
const LEQUE = { count: 12, damage: 12 };

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const angleDiff = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

// direção da mira: a do mouse; se não tiver, a última direção que andou
function aimOf(p: Player) {
  const a = p.input.aim;
  return Number.isFinite(a) ? (a as number) : Math.atan2(p.dirY, p.dirX);
}

function push(e: Enemy, fromX: number, fromY: number, amount: number) {
  if (e.boss) amount *= 0.15;
  const d = Math.hypot(e.x - fromX, e.y - fromY) || 1;
  e.x = clamp(e.x + ((e.x - fromX) / d) * amount, 0, WORLD.width);
  e.y = clamp(e.y + ((e.y - fromY) / d) * amount, 0, WORLD.height);
}

function fx(world: World, p: Player, kind: "golpe" | "giro" | "investida" | "rolamento" | "lancar" | "nova", anim: AbilityKey, angle: number, radius?: number) {
  world.fx.push({ kind, x: Math.round(p.x), y: Math.round(p.y), owner: p.id, angle, anim, radius });
}

function projectile(world: World, p: Player, kind: "arcano" | "fogo" | "adaga", angle: number, speed: number, damage: number, life: number, aoe = 0) {
  world.projectiles.push({
    id: world.nextId(),
    ownerId: p.id,
    kind,
    x: p.x,
    y: p.y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    damage,
    life,
    aoe,
  });
}

// ---------- habilidades (retornam true se usaram; false = não tinha alvo, tenta de novo logo) ----------

const ABILITIES: Record<HeroClass, Record<AbilityKey, (world: World, p: Player) => boolean>> = {
  guerreiro: {
    basic(world, p) {
      const [t] = nearestEnemies(world, p.x, p.y, GOLPE.range + 30, 1);
      if (!t) return false;
      const angle = Math.atan2(t.y - p.y, t.x - p.x);
      for (const e of enemiesInRange(world, p.x, p.y, GOLPE.range + 30)) {
        const reach = GOLPE.range + e.radius;
        if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 > reach ** 2) continue;
        if (angleDiff(Math.atan2(e.y - p.y, e.x - p.x), angle) > GOLPE.arc / 2) continue;
        dealDamage(p, e, GOLPE.damage);
        push(e, p.x, p.y, GOLPE.push);
      }
      fx(world, p, "golpe", "basic", angle, GOLPE.range);
      return true;
    },
    q(world, p) {
      const a = aimOf(p);
      const ex = p.x + Math.cos(a) * INVESTIDA.distance;
      const ey = p.y + Math.sin(a) * INVESTIDA.distance;
      // acerta quem estiver perto do caminho (segmento p -> fim)
      for (const e of enemiesInRange(world, p.x, p.y, INVESTIDA.distance + 60)) {
        const t = clamp(((e.x - p.x) * (ex - p.x) + (e.y - p.y) * (ey - p.y)) / INVESTIDA.distance ** 2, 0, 1);
        const cx = p.x + (ex - p.x) * t;
        const cy = p.y + (ey - p.y) * t;
        if (Math.hypot(e.x - cx, e.y - cy) > INVESTIDA.width + e.radius) continue;
        dealDamage(p, e, INVESTIDA.damage);
        push(e, cx, cy, 40);
      }
      startDash(p, Math.cos(a), Math.sin(a), INVESTIDA.distance / 1250, 0.35);
      fx(world, p, "investida", "q", a);
      return true;
    },
    e(world, p) {
      for (const e of enemiesInRange(world, p.x, p.y, REDEMOINHO.radius + 20)) {
        dealDamage(p, e, REDEMOINHO.damage);
        push(e, p.x, p.y, REDEMOINHO.push);
      }
      fx(world, p, "giro", "e", aimOf(p), REDEMOINHO.radius);
      return true;
    },
  },

  mago: {
    basic(world, p) {
      const [t] = nearestEnemies(world, p.x, p.y, ORBE.range, 1);
      if (!t) return false;
      const a = Math.atan2(t.y - p.y, t.x - p.x);
      projectile(world, p, "arcano", a, ORBE.speed, ORBE.damage, 1.2);
      fx(world, p, "lancar", "basic", a);
      return true;
    },
    q(world, p) {
      const a = aimOf(p);
      projectile(world, p, "fogo", a, BOLA_DE_FOGO.speed, BOLA_DE_FOGO.damage, BOLA_DE_FOGO.life, BOLA_DE_FOGO.aoe);
      fx(world, p, "lancar", "q", a);
      return true;
    },
    e(world, p) {
      for (const e of enemiesInRange(world, p.x, p.y, NOVA.radius)) {
        dealDamage(p, e, NOVA.damage);
        e.slowTimer = NOVA.slow;
      }
      fx(world, p, "nova", "e", aimOf(p), NOVA.radius);
      return true;
    },
  },

  ladino: {
    basic(world, p) {
      const [t] = nearestEnemies(world, p.x, p.y, ADAGA.range, 1);
      if (!t) return false;
      const a = Math.atan2(t.y - p.y, t.x - p.x);
      projectile(world, p, "adaga", a, ADAGA.speed, ADAGA.damage, ADAGA.range / ADAGA.speed + 0.05);
      fx(world, p, "lancar", "basic", a);
      return true;
    },
    q(world, p) {
      const a = aimOf(p);
      for (const e of enemiesInRange(world, p.x, p.y, ROLAMENTO.smoke)) e.slowTimer = ROLAMENTO.slow;
      startDash(p, Math.cos(a), Math.sin(a), 0.17, 0.45);
      fx(world, p, "rolamento", "q", a, ROLAMENTO.smoke);
      return true;
    },
    e(world, p) {
      for (let i = 0; i < LEQUE.count; i++) {
        projectile(world, p, "adaga", (i / LEQUE.count) * Math.PI * 2, ADAGA.speed, LEQUE.damage, 0.5);
      }
      fx(world, p, "lancar", "e", aimOf(p));
      return true;
    },
  },
};

const haste = (p: Player, base: number) => (base * 100) / (100 + p.stats.haste);

export function updateHeroes(world: World, dt: number) {
  for (const p of world.players.values()) {
    if (!p.alive) continue;
    const cls = heroClass(p.hero);
    const kit = KITS[cls];
    const ab = ABILITIES[cls];

    // ataque básico: automático
    p.basicCd -= dt;
    if (p.basicCd <= 0) p.basicCd = ab.basic(world, p) ? haste(p, kit.basic.cooldown) : 0.1;

    // Q e E: toque (guardado em qPress) ou segurando (usa de novo assim que recarregar)
    p.qCd -= dt;
    p.eCd -= dt;
    if ((p.qPress || p.input.q) && p.qCd <= 0 && ab.q(world, p)) p.qCd = p.qMax = haste(p, kit.q.cooldown);
    if ((p.ePress || p.input.e) && p.eCd <= 0 && ab.e(world, p)) p.eCd = p.eMax = haste(p, kit.e.cooldown);
    p.qPress = p.ePress = false;
    p.qHeld = !!p.input.q;
    p.eHeld = !!p.input.e;
  }
}
