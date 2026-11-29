// Dono: B — Leo (gameplay: kits dos heróis)
// Cada classe tem: ataque básico AUTOMÁTICO + Q e E que o jogador aciona (mira = input.aim) + super no R.
// O guerreiro só fere de perto; mago e arqueiro atacam de longe; o ladino arremessa adagas (alcance médio).
// Para mexer no balanceamento, altere as tabelas abaixo.
import { ULT_MAX, WORLD, heroClass, type AbilityKey, type HeroClass } from "../../../shared/src/protocol";
import { startDash } from "./players";
import { hasPassive } from "./mythics";
import { dealDamage, enemiesInRange, nearestEnemies } from "./spells";
import type { Enemy, Player, Projectile, World } from "./types";

type Kit = Record<AbilityKey, { cooldown: number }>;

const KITS: Record<HeroClass, Kit> = {
  guerreiro: { basic: { cooldown: 0.8 }, q: { cooldown: 6 }, e: { cooldown: 8 } },
  mago: { basic: { cooldown: 0.75 }, q: { cooldown: 3.5 }, e: { cooldown: 9 } },
  ladino: { basic: { cooldown: 0.45 }, q: { cooldown: 4 }, e: { cooldown: 7 } },
  arqueiro: { basic: { cooldown: 0.55 }, q: { cooldown: 5 }, e: { cooldown: 7 } },
};

// números de cada golpe (px e dano base, antes de Poder/crítico)
const ADAGA_ALCANCE = 340; // alcance do ataque básico do ladino
const GOLPE = { range: 80, arc: Math.PI * 0.75, damage: 16, push: 55 };
const INVESTIDA = { distance: 240, width: 45, damage: 22 };
const REDEMOINHO = { radius: 130, damage: 28, push: 95 };
const ORBE = { range: 480, speed: 560, damage: 11 };
const BOLA_DE_FOGO = { speed: 430, life: 1.0, damage: 32, aoe: 95 };
const NOVA = { cast: 280, reach: 450, radius: 140, damage: 18, slow: 2.5 };
const ADAGA = { range: ADAGA_ALCANCE, speed: 720, damage: 8 };
const ROLAMENTO = { smoke: 95, slow: 2 };
const LEQUE_ADAGAS = { count: 12, damage: 12, life: 0.5 };
const FLECHA = { range: 520, speed: 760, damage: 10 };
const PERFURANTE = { speed: 900, life: 0.75, damage: 28 };
const LEQUE = { count: 5, spread: 0.7, speed: 760, life: 0.65, damage: 14 };

// números das supers (R); a duração e o ritmo de cada uma ficam em ULTS, mais abaixo
const TERREMOTO = { damage: 65, push: 60 };
const GIRATORIO = { damage: 22, push: 20 };
const COLOSSAL = { damage: 75, arc: Math.PI * 0.8, push: 40 };
const FURIA = { damage: 18, heal: 1.5, maxHeal: 6 };
const GUILHOTINA = { damage: 130, push: 50 };
const ESTOCADA = { damage: 28, width: 40 };
const CHUVA_ADAGAS = { count: 8, damage: 14, turn: 0.31 };
const METEORO = { damage: 40, radius: 90 };
const RAIO = { damage: 34 };
const CEIFA = { damage: 60, heal: 4, maxHeal: 20 };
const CHUVA = { damage: 26, radius: 60 };
const VIROTE = { damage: 22, speed: 950, life: 0.65 };

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const angleDiff = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

// direção da mira: a do mouse; se não tiver, a última direção que andou
function aimOf(p: Player) {
  const a = p.input.aim;
  return Number.isFinite(a) ? (a as number) : Math.atan2(p.dirY, p.dirX);
}

// ponto onde cai um ataque lançado à distância: no inimigo mais perto na direção da mira, ou `cast` px à frente
function aimPoint(world: World, p: Player, cast: number, reach: number) {
  const a = aimOf(p);
  const target = nearestEnemies(world, p.x, p.y, reach, 99).find((e) => angleDiff(Math.atan2(e.y - p.y, e.x - p.x), a) < 0.45);
  if (target) return { x: target.x, y: target.y };
  return { x: clamp(p.x + Math.cos(a) * cast, 0, WORLD.width), y: clamp(p.y + Math.sin(a) * cast, 0, WORLD.height) };
}

function push(e: Enemy, fromX: number, fromY: number, amount: number) {
  if (e.boss) amount *= 0.15;
  const d = Math.hypot(e.x - fromX, e.y - fromY) || 1;
  e.x = clamp(e.x + ((e.x - fromX) / d) * amount, 0, WORLD.width);
  e.y = clamp(e.y + ((e.y - fromY) / d) * amount, 0, WORLD.height);
}

function fx(world: World, p: Player, kind: "golpe" | "giro" | "investida" | "rolamento" | "lancar", anim: AbilityKey, angle: number, radius?: number) {
  world.fx.push({ kind, x: Math.round(p.x), y: Math.round(p.y), owner: p.id, angle, anim, radius });
}

function projectile(world: World, p: Player, kind: Projectile["kind"], angle: number, speed: number, damage: number, life: number, aoe = 0, pierce?: number[]) {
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
    pierce,
  });
}

// corte à frente (guerreiro): ataca o inimigo mais perto que estiver colado
function slashAttack(world: World, p: Player, g: { range: number; arc: number; damage: number; push: number }) {
  const [t] = nearestEnemies(world, p.x, p.y, g.range + 30, 1);
  if (!t) return false;
  const angle = Math.atan2(t.y - p.y, t.x - p.x);
  for (const e of enemiesInRange(world, p.x, p.y, g.range + 70)) {
    if ((e.x - p.x) ** 2 + (e.y - p.y) ** 2 > (g.range + e.radius) ** 2) continue;
    if (angleDiff(Math.atan2(e.y - p.y, e.x - p.x), angle) > g.arc / 2) continue;
    dealDamage(p, e, g.damage);
    push(e, p.x, p.y, g.push);
  }
  fx(world, p, "golpe", "basic", angle, g.range);
  return true;
}

// fere quem estiver perto do caminho de uma investida
function hitPath(world: World, p: Player, angle: number, distance: number, width: number, damage: number, shove: number) {
  const ex = p.x + Math.cos(angle) * distance;
  const ey = p.y + Math.sin(angle) * distance;
  for (const e of enemiesInRange(world, p.x, p.y, distance + 60)) {
    const t = clamp(((e.x - p.x) * (ex - p.x) + (e.y - p.y) * (ey - p.y)) / distance ** 2, 0, 1);
    const cx = p.x + (ex - p.x) * t;
    const cy = p.y + (ey - p.y) * t;
    if (Math.hypot(e.x - cx, e.y - cy) > width + e.radius) continue;
    dealDamage(p, e, damage);
    if (shove) push(e, cx, cy, shove);
  }
}

// ---------- habilidades (retornam true se usaram; false = não tinha alvo, tenta de novo logo) ----------

const ABILITIES: Record<HeroClass, Record<AbilityKey, (world: World, p: Player) => boolean>> = {
  guerreiro: {
    basic: (world, p) => slashAttack(world, p, GOLPE),
    q(world, p) {
      const a = aimOf(p);
      hitPath(world, p, a, INVESTIDA.distance, INVESTIDA.width, INVESTIDA.damage, 40);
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
      const at = aimPoint(world, p, NOVA.cast, NOVA.reach);
      for (const e of enemiesInRange(world, at.x, at.y, NOVA.radius)) {
        dealDamage(p, e, NOVA.damage);
        e.slowTimer = NOVA.slow;
      }
      fx(world, p, "lancar", "e", aimOf(p));
      world.fx.push({ kind: "nova", x: Math.round(at.x), y: Math.round(at.y), radius: NOVA.radius });
      return true;
    },
  },

  ladino: {
    basic(world, p) {
      const [t] = nearestEnemies(world, p.x, p.y, ADAGA.range, 1);
      if (!t) return false;
      const a = Math.atan2(t.y - p.y, t.x - p.x);
      // Mão Tripla (mítico): três adagas abertas
      for (const spread of hasPassive(p, "tripla") ? [-0.2, 0, 0.2] : [0]) {
        projectile(world, p, "adaga", a + spread, ADAGA.speed, ADAGA.damage, ADAGA.range / ADAGA.speed + 0.05);
      }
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
      for (let i = 0; i < LEQUE_ADAGAS.count; i++) {
        projectile(world, p, "adaga", (i / LEQUE_ADAGAS.count) * Math.PI * 2, ADAGA.speed, LEQUE_ADAGAS.damage, LEQUE_ADAGAS.life);
      }
      fx(world, p, "lancar", "e", aimOf(p));
      return true;
    },
  },

  arqueiro: {
    basic(world, p) {
      const [t] = nearestEnemies(world, p.x, p.y, FLECHA.range, 1);
      if (!t) return false;
      const a = Math.atan2(t.y - p.y, t.x - p.x);
      // míticos: Quarta Flecha explode; Olho do Caçador atravessa
      p.shots = (p.shots ?? 0) + 1;
      const boom = p.shots % 4 === 0 && hasPassive(p, "explosiva");
      const pierce = !boom && hasPassive(p, "cacador") ? [] : undefined;
      const life = FLECHA.range / FLECHA.speed + 0.05;
      projectile(world, p, boom ? "fogo" : "flecha", a, FLECHA.speed, boom ? FLECHA.damage * 2 : FLECHA.damage, life, boom ? 95 : 0, pierce);
      fx(world, p, "lancar", "basic", a);
      return true;
    },
    q(world, p) {
      const a = aimOf(p);
      // Mira Tripla (mítico): três flechas perfurantes abertas
      for (const spread of hasPassive(p, "mira") ? [-0.22, 0, 0.22] : [0]) {
        projectile(world, p, "flecha", a + spread, PERFURANTE.speed, PERFURANTE.damage, PERFURANTE.life, 0, []);
      }
      fx(world, p, "lancar", "q", a);
      return true;
    },
    e(world, p) {
      const a = aimOf(p);
      for (let i = 0; i < LEQUE.count; i++) {
        projectile(world, p, "flecha", a + (i / (LEQUE.count - 1) - 0.5) * LEQUE.spread, LEQUE.speed, LEQUE.damage, LEQUE.life);
      }
      fx(world, p, "lancar", "e", a);
      return true;
    },
  },
};

// ---------- super (R) ----------

const around = (p: { x: number; y: number }, radius: number) => {
  const a = Math.random() * Math.PI * 2;
  const d = Math.sqrt(Math.random()) * radius;
  return { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d };
};

interface Ult {
  time: number; // duração (s)
  every: number; // bate a cada (s)
  invuln: number; // s sem tomar dano
  radius: number; // área que atinge (e tamanho do efeito ao ativar)
  aim?: { cast: number; reach: number }; // lançada à distância: o centro é escolhido pela mira ao ativar
  hit(world: World, p: Player, ult: Ult): void;
}

// golpe em volta de um ponto. Devolve quantos acertou
function blast(world: World, p: Player, at: { x: number; y: number }, radius: number, damage: number, shove = 0) {
  const list = enemiesInRange(world, at.x, at.y, radius);
  for (const e of list) {
    dealDamage(p, e, damage);
    if (shove) push(e, at.x, at.y, shove);
  }
  return list.length;
}

const heal = (p: Player, amount: number) => (p.hp = Math.min(p.stats.maxHp, p.hp + amount));
const at = (kind: "impacto" | "nova" | "meteoro" | "flechas" | "raio", pos: { x: number; y: number }, radius?: number) => ({
  kind,
  x: Math.round(pos.x),
  y: Math.round(pos.y),
  radius,
});

// uma super por tipo de arma (WEAPON_ULTS em protocol.ts tem os nomes)
const WEAPONS: Record<string, Ult> = {
  // ---------- guerreiro: sempre de perto ----------
  sword_1handed: {
    time: 2, every: 0.2, invuln: 1.5, radius: 125,
    hit(world, p, u) {
      blast(world, p, p, u.radius, GIRATORIO.damage, GIRATORIO.push);
      fx(world, p, "giro", "e", aimOf(p), u.radius);
    },
  },
  sword_2handed: {
    time: 1.5, every: 0.5, invuln: 1.5, radius: 190,
    hit(world, p, u) {
      const a = aimOf(p);
      for (const e of enemiesInRange(world, p.x, p.y, u.radius)) {
        if (angleDiff(Math.atan2(e.y - p.y, e.x - p.x), a) > COLOSSAL.arc / 2) continue;
        dealDamage(p, e, COLOSSAL.damage);
        push(e, p.x, p.y, COLOSSAL.push);
      }
      fx(world, p, "golpe", "basic", a, u.radius);
    },
  },
  axe_1handed: {
    time: 3, every: 0.2, invuln: 1, radius: 105,
    hit(world, p, u) {
      const hits = blast(world, p, p, u.radius, FURIA.damage);
      heal(p, Math.min(FURIA.maxHeal, hits * FURIA.heal));
      fx(world, p, "golpe", "basic", Math.random() * Math.PI * 2, u.radius);
    },
  },
  axe_2handed: {
    time: 1, every: 0.6, invuln: 1.2, radius: 145,
    hit(world, p, u) {
      blast(world, p, p, u.radius, GUILHOTINA.damage, GUILHOTINA.push);
      world.fx.push(at("impacto", p, u.radius));
      fx(world, p, "giro", "e", aimOf(p), u.radius);
    },
  },
  hammer: {
    time: 1.5, every: 0.5, invuln: 1.5, radius: 190,
    hit(world, p, u) {
      blast(world, p, p, u.radius, TERREMOTO.damage, TERREMOTO.push);
      world.fx.push(at("impacto", p, u.radius));
      fx(world, p, "giro", "e", aimOf(p), u.radius);
    },
  },
  spear: {
    time: 2, every: 0.2, invuln: 1.2, radius: 170,
    hit(world, p, u) {
      const a = aimOf(p);
      hitPath(world, p, a, u.radius, ESTOCADA.width, ESTOCADA.damage, 0);
      fx(world, p, "golpe", "basic", a, u.radius);
    },
  },
  // ---------- mago: à distância ----------
  staff: {
    time: 3, every: 0.09, invuln: 1, radius: 450,
    hit(world, p, u) {
      // num inimigo qualquer no alcance; se não tiver, num ponto qualquer
      const list = enemiesInRange(world, p.x, p.y, u.radius);
      const t = list[Math.floor(Math.random() * list.length)];
      const spot = t ? around(t, 15) : around(p, u.radius);
      blast(world, p, spot, METEORO.radius, METEORO.damage);
      world.fx.push(at("meteoro", spot, METEORO.radius));
    },
  },
  wand: {
    time: 3, every: 0.1, invuln: 1, radius: 480,
    hit(world, p, u) {
      const list = enemiesInRange(world, p.x, p.y, u.radius);
      const t = list[Math.floor(Math.random() * list.length)];
      if (!t) return;
      dealDamage(p, t, RAIO.damage);
      world.fx.push(at("raio", t));
    },
  },
  scythe: {
    time: 2.4, every: 0.8, invuln: 1, radius: 175,
    aim: { cast: 300, reach: 480 },
    hit(world, p, u) {
      const center = p.ultAim ?? p;
      const hits = blast(world, p, center, u.radius, CEIFA.damage);
      heal(p, Math.min(CEIFA.maxHeal, hits * CEIFA.heal));
      world.fx.push(at("nova", center, u.radius), at("impacto", center, u.radius));
    },
  },
  // ---------- ladino ----------
  dagger: {
    time: 3, every: 0.25, invuln: 1, radius: ADAGA_ALCANCE,
    hit(world, p, u) {
      // rajadas em todas as direções, girando um pouco a cada vez
      const turn = (p.ultT / u.every) * CHUVA_ADAGAS.turn;
      for (let i = 0; i < CHUVA_ADAGAS.count; i++) {
        const a = turn + (i / CHUVA_ADAGAS.count) * Math.PI * 2;
        projectile(world, p, "adaga", a, ADAGA.speed, CHUVA_ADAGAS.damage, ADAGA.range / ADAGA.speed + 0.05);
      }
      fx(world, p, "lancar", "basic", turn);
    },
  },
  // ---------- arqueiro: à distância ----------
  wooden_bow: {
    time: 3, every: 0.1, invuln: 1, radius: 200,
    aim: { cast: 320, reach: 520 },
    hit(world, p, u) {
      // dentro da área: em cima de um inimigo; se não tiver nenhum, num ponto qualquer
      const center = p.ultAim ?? p;
      const list = enemiesInRange(world, center.x, center.y, u.radius);
      const t = list[Math.floor(Math.random() * list.length)];
      const spot = t ? around(t, 20) : around(center, u.radius);
      blast(world, p, spot, CHUVA.radius, CHUVA.damage);
      world.fx.push(at("flechas", spot, CHUVA.radius));
    },
  },
  crossbow_1handed: {
    time: 2.5, every: 0.12, invuln: 1, radius: 120,
    hit(world, p) {
      const a = aimOf(p) + (Math.random() - 0.5) * 0.12;
      projectile(world, p, "flecha", a, VIROTE.speed, VIROTE.damage, VIROTE.life, 0, []);
      fx(world, p, "lancar", "basic", a);
    },
  },
};

// sem arma: a super da classe é igual à de uma destas armas (mesmos nomes em ULT_INFO)
const UNARMED: Record<HeroClass, string> = { guerreiro: "hammer", ladino: "dagger", mago: "staff", arqueiro: "wooden_bow" };

export function updateUlt(world: World, p: Player, dt: number) {
  if (p.input.ult && !p.ultHeld && p.ult >= ULT_MAX && p.ultT <= 0) {
    const weapon = p.equipment.arma?.model;
    const kind = weapon && Object.hasOwn(WEAPONS, weapon) ? weapon : UNARMED[heroClass(p.hero)];
    const ult = WEAPONS[kind];
    p.ultKind = kind; // trocar de arma no meio não muda a super em andamento
    p.ult = 0;
    p.ultT = ult.time;
    p.ultTick = 0;
    p.invulnT = ult.invuln;
    p.ultAim = ult.aim ? aimPoint(world, p, ult.aim.cast, ult.aim.reach) : undefined;
    world.fx.push({ ...at("impacto", p.ultAim ?? p, ult.radius), kind: "ult" });
  }
  p.ultHeld = p.input.ult;
  if (p.ultT <= 0 || !p.ultKind) return;

  const ult = WEAPONS[p.ultKind];
  p.ultT -= dt;
  p.ultTick -= dt;
  while (p.ultTick <= 0) {
    p.ultTick += ult.every;
    ult.hit(world, p, ult);
  }
}

const ECHO = { chance: 0.3, cooldown: 0.5 };

const haste = (p: Player, base: number) =>(base * 100) / (100 + p.stats.haste);

export function updateHeroes(world: World, dt: number) {
  for (const p of world.players.values()) {
    if (!p.alive) continue;
    const cls = heroClass(p.hero);
    const kit = KITS[cls];
    const ab = ABILITIES[cls];

    // ataque básico: automático
    p.basicCd -= dt;
    const swift = hasPassive(p, "ligeiros") ? 0.7 : 1; // Dedos Ligeiros (mítico)
    if (p.basicCd <= 0) p.basicCd = ab.basic(world, p) ? haste(p, kit.basic.cooldown) * swift : 0.1;
    // míticos que encurtam recargas: Dobra do Tempo (Q e E) e Avanço Implacável (Q)
    const time = hasPassive(p, "tempo") ? 0.75 : 1;
    const qBase = kit.q.cooldown * time * (hasPassive(p, "grevas") ? 0.6 : 1);
    const eBase = kit.e.cooldown * time;

    // Q e E: toque (guardado em qPress) ou segurando (usa de novo assim que recarregar)
    p.qCd -= dt;
    p.eCd -= dt;
    // Eco Arcano (mítico): às vezes a habilidade fica pronta quase na hora
    const echo = () => hasPassive(p, "eco") && Math.random() < ECHO.chance;
    if ((p.qPress || p.input.q) && p.qCd <= 0 && ab.q(world, p)) {
      p.qMax = haste(p, qBase);
      p.qCd = echo() ? ECHO.cooldown : p.qMax;
    }
    if ((p.ePress || p.input.e) && p.eCd <= 0 && ab.e(world, p)) {
      p.eMax = haste(p, eBase);
      p.eCd = echo() ? ECHO.cooldown : p.eMax;
    }
    p.qPress = p.ePress = false;
    p.qHeld = !!p.input.q;
    p.eHeld = !!p.input.e;
  }
}
