// Dono: A — Herculano (jogador, movimento, pulo e dash)
import { DEFAULT_HERO, ULT_MAX, WORLD, type HeroId, type Stats } from "../../../shared/src/protocol";
import { isPlayerPositionClear, movePlayer } from "../../../shared/src/playerMovement";
import { hasPassive } from "./mythics";
import type { Player, World } from "./types";

export const BASE_STATS: Stats = {
  maxHp: 100,
  power: 100,
  haste: 0,
  moveSpeed: 200,
  armor: 0,
  crit: 5,
  regen: 0,
  pickup: 120,
};

const JUMP_TIME = 0.6;
const JUMP_HEIGHT = 60; // px
const JUMP_COOLDOWN = 0.35;
const AIRBORNE_HEIGHT = 15; // acima disso, inimigos não encostam

const DASH_TIME = 0.18;
const DASH_SPEED = 1250; // px/s -> ~225 px de distância
const DASH_COOLDOWN = 2.2; // reduzido pela Recarga

const ULT_PASSIVE_PER_SECOND = 0.8;
const RESPAWN_TIME = 6; // RPG: quem cai renasce no acampamento (não perde nada)
// passivas das armaduras míticas
const DODGE_CHANCE = 0.25;
const WARD_COOLDOWN = 12;
const TITAN = { wait: 4, perSecond: 0.03 };
const RUSH = { share: 0.3, time: 3 };

export function spawnPosition() {
  const x = WORLD.width / 2;
  const y = WORLD.height / 2;
  for (let i = 0; i < 8; i++) {
    const position = { x: x + (Math.random() - 0.5) * 120, y: y + (Math.random() - 0.5) * 120 };
    if (isPlayerPositionClear(position)) return position;
  }
  return { x, y };
}

export function createPlayer(id: string, name: string, hero: HeroId = DEFAULT_HERO): Player {
  return {
    id,
    name,
    hero,
    ...spawnPosition(),
    z: 0,
    dirX: 0,
    dirY: 1,
    jumpT: 0,
    jumpCd: 0,
    jumpHeld: false,
    dashT: 0,
    dashCd: 0,
    dashCdMax: DASH_COOLDOWN,
    dashHeld: false,
    dashDirX: 0,
    dashDirY: 1,
    basicCd: 0.5,
    qCd: 0,
    qMax: 1,
    qHeld: false,
    qPress: false,
    interactPress: false,
    respawnT: 0,
    ePress: false,
    eCd: 0,
    eMax: 1,
    eHeld: false,
    invulnT: 0,
    ult: 0,
    ultT: 0,
    ultTick: 0,
    ultHeld: false,
    hp: BASE_STATS.maxHp,
    level: 1,
    xp: 0,
    xpToNext: 3,
    alive: true,
    input: { up: false, down: false, left: false, right: false, jump: false, dash: false, ult: false, yaw: 0 },
    stats: { ...BASE_STATS },
    spells: {}, // o ataque principal agora vem do kit do herói (heroes.ts); magias extras chegam ao subir de nível
    cooldowns: {},
    equipment: {},
    bag: [],
    gold: 0,
    orbAngle: 0,
  };
}

export function isAirborne(p: Player) {
  return p.z > AIRBORNE_HEIGHT;
}

// pulando, dando dash ou invulnerável = não toma dano
export function canBeHit(p: Player) {
  return p.alive && !isAirborne(p) && p.dashT <= 0 && p.invulnT <= 0;
}

// dano já reduzido pela armadura
export function damagePlayer(p: Player, amount: number) {
  if (!canBeHit(p)) return;
  // míticos que evitam o golpe: um instante de invulnerabilidade para o mesmo golpe não sortear de novo
  if (hasPassive(p, "esquiva") && Math.random() < DODGE_CHANCE) {
    p.invulnT = 0.25;
    return;
  }
  if ((p.wardCd ?? 0) <= 0 && hasPassive(p, "escudo")) {
    p.wardCd = WARD_COOLDOWN;
    p.invulnT = 0.5;
    return;
  }
  p.sinceHit = 0;
  const reduction = p.stats.armor / (p.stats.armor + 50);
  // Último Bastião (mítico): quase caindo, toma metade do dano
  const bastion = p.hp < p.stats.maxHp * 0.35 && hasPassive(p, "bastiao") ? 0.5 : 1;
  p.hp -= amount * (1 - reduction) * bastion;
  if (p.hp <= 0) {
    p.hp = 0;
    p.alive = false;
    p.respawnT = RESPAWN_TIME;
  }
}

// dash numa direção (Shift, Investida do guerreiro, Rolamento do ladino). invuln = segundos sem tomar dano
export function startDash(p: Player, dirX: number, dirY: number, time: number, invuln: number) {
  const len = Math.hypot(dirX, dirY) || 1;
  p.dashDirX = dirX / len;
  p.dashDirY = dirY / len;
  p.dashT = time;
  p.invulnT = Math.max(p.invulnT, invuln);
}

export function addUltCharge(p: Player, amount: number) {
  if (p.ultT > 0) return; // não carrega enquanto está ativa
  p.ult = Math.min(ULT_MAX, p.ult + amount * (hasPassive(p, "arquimago") ? 1.5 : 1));
}

// Passo do Vulto (mítico): corre mais por um tempo. A velocidade somada é guardada para tirar igualzinho
export function startRush(p: Player) {
  if (!p.rushSpeed) {
    p.rushSpeed = Math.round(p.stats.moveSpeed * RUSH.share);
    p.stats.moveSpeed += p.rushSpeed;
  }
  p.rush = RUSH.time;
}

function updateRush(p: Player, dt: number) {
  if (!p.rushSpeed) return;
  p.rush = (p.rush ?? 0) - dt;
  if (p.rush > 0) return;
  p.stats.moveSpeed -= p.rushSpeed;
  p.rushSpeed = undefined;
}

export function updatePlayers(world: World, dt: number) {
  for (const p of world.players.values()) {
    if (!p.alive) {
      p.respawnT -= dt;
      if (p.respawnT <= 0) {
        p.alive = true;
        p.hp = p.stats.maxHp;
        Object.assign(p, spawnPosition());
        p.invulnT = 2;
      }
      continue;
    }
    p.invulnT -= dt;
    updateRush(p, dt);

    // direção (WASD relativo à câmera: gira pelo yaw; yaw 0 = W para cima no mapa)
    const ix = (p.input.right ? 1 : 0) - (p.input.left ? 1 : 0);
    const iy = (p.input.down ? 1 : 0) - (p.input.up ? 1 : 0);
    const yaw = p.input.yaw ?? 0;
    const cos = Math.cos(yaw);
    const sin = Math.sin(yaw);
    let dx = ix * cos - iy * sin;
    let dy = ix * sin + iy * cos;
    const len = Math.hypot(dx, dy);
    if (len > 0) {
      dx /= len;
      dy /= len;
      p.dirX = dx;
      p.dirY = dy;
    }

    // dash (Shift)
    p.dashCd -= dt;
    if (p.input.dash && !p.dashHeld && p.dashCd <= 0 && p.dashT <= 0) {
      startDash(p, p.dirX, p.dirY, DASH_TIME, 0);
      p.dashCdMax = (DASH_COOLDOWN * 100) / (100 + p.stats.haste) / (hasPassive(p, "vento") ? 2 : 1);
      p.dashCd = p.dashCdMax;
      world.fx.push({ kind: "dash", x: Math.round(p.x), y: Math.round(p.y) });
    }
    p.dashHeld = p.input.dash;

    const fromX = p.x;
    const fromY = p.y;
    if (p.dashT > 0) {
      p.dashT -= dt;
      movePlayer(p, p.dashDirX * DASH_SPEED * dt, p.dashDirY * DASH_SPEED * dt);
    } else {
      movePlayer(p, dx * p.stats.moveSpeed * dt, dy * p.stats.moveSpeed * dt);
    }
    p.vx = dt > 0 ? (p.x - fromX) / dt : 0;
    p.vy = dt > 0 ? (p.y - fromY) / dt : 0;

    // pulo (Espaço) — dispara quando aperta, não segurando
    p.jumpCd -= dt;
    if (p.input.jump && !p.jumpHeld && p.jumpT <= 0 && p.jumpCd <= 0) p.jumpT = JUMP_TIME;
    p.jumpHeld = p.input.jump;
    if (p.jumpT > 0) {
      p.jumpT = Math.max(0, p.jumpT - dt);
      p.z = Math.sin((1 - p.jumpT / JUMP_TIME) * Math.PI) * JUMP_HEIGHT;
      if (p.jumpT === 0) p.jumpCd = JUMP_COOLDOWN;
    } else {
      p.z = 0;
    }

    // regeneração e carga passiva da super magia
    p.wardCd = (p.wardCd ?? 0) - dt;
    p.sinceHit = (p.sinceHit ?? 0) + dt;
    const titan = p.sinceHit >= TITAN.wait && hasPassive(p, "titan") ? p.stats.maxHp * TITAN.perSecond : 0;
    p.hp = Math.min(p.stats.maxHp, p.hp + (p.stats.regen + titan) * dt);
    addUltCharge(p, ULT_PASSIVE_PER_SECOND * dt);
  }
}
