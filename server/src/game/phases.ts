// Dono: B — Leo (gameplay: fases)
// Cada fase é uma sala: 1) matar todos os monstros dos acampamentos, 2) o chefe da sala aparece,
// 3) derrotado o chefe, todos vão para a próxima sala (outro cenário no cliente, monstros mais fortes).
// Acampamento limpo NÃO renasce. Sala vazia recomeça o mundo, então a fase volta para 1.
import { ROOMS, roomIndex } from "../../../shared/src/protocol";
import { createCamps, spawnPhaseBoss } from "./enemies";
import { createChests } from "./chests";
import { spawnPosition } from "./players";
import { makeStock } from "./shop";
import type { World } from "./types";

export const NEXT_ROOM_DELAY = 20; // s depois do chefe, para pegar o loot

// ---------- dificuldade: para balancear, mude só aqui ----------
export function phaseDifficulty(phase: number) {
  const steps = phase - 1; // quantas fases já passaram
  return {
    hp: 1.2 + 0.45 * steps, // vida dos monstros
    damage: 1.15 + 0.22 * steps,
    gold: 1 + 0.25 * steps,
    speed: Math.min(1.35, 1.05 + 0.04 * steps),
    cooldown: Math.max(0.6, 1 - 0.06 * steps), // multiplica o intervalo entre ataques (menor = ataca mais)
    windup: Math.max(0.7, 1 - 0.04 * steps), // multiplica o tempo de aviso antes do golpe
    extraMobs: Math.min(2, Math.floor(steps / 2)), // monstros a mais por acampamento
    eliteChance: Math.min(0.4, 0.07 * steps), // chance a mais de o acampamento ter líder elite
    harderTypes: Math.min(0.6, 0.12 * steps), // chance de um monstro vir da zona mais perigosa
    cunning: Math.min(1, 0.35 + 0.13 * steps), // mira adiantada e desvio de projéteis (0 a 1)
  };
}

// monstros que faltam para liberar o chefe (lacaios invocados e filhotes de slime não contam)
export const mobsLeft = (world: World) => world.enemies.filter((e) => e.campId >= 0 && !e.boss).length;

const announce = (world: World, text: string) => world.notices.push({ playerId: "*", rarity: "lendario", text });

// o chefe da sala caiu: começa a contagem para a próxima
export function completePhase(world: World) {
  world.nextRoomAt = world.elapsed + NEXT_ROOM_DELAY;
  announce(world, `🏆 Chefe derrotado! Próxima sala em ${NEXT_ROOM_DELAY} s. Pegue o loot!`);
}

// monta a sala da fase atual (usado no começo e a cada troca)
export function buildRoom(world: World) {
  world.enemies = [];
  world.enemyShots = [];
  world.projectiles = [];
  world.gems = [];
  world.drops = [];
  world.camps = [];
  world.chests = [];
  world.bossReleased = false;
  world.nextRoomAt = 0;
  const taken = createCamps(world);
  createChests(world, taken);
  world.shop = makeStock(world); // mercadoria nova a cada sala
}

function enterNextRoom(world: World) {
  world.phase += 1;
  buildRoom(world);
  // todos chegam juntos no acampamento, de pé e com vida cheia (nível, ouro e itens continuam)
  for (const p of world.players.values()) {
    Object.assign(p, spawnPosition());
    p.alive = true;
    p.hp = p.stats.maxHp;
    p.dashT = 0;
    p.invulnT = 3;
  }
  announce(world, `⚔️ FASE ${world.phase}: ${ROOMS[roomIndex(world.phase)]}! Os monstros ficaram mais fortes.`);
}

export function updatePhase(world: World) {
  if (world.nextRoomAt > 0) {
    if (world.elapsed >= world.nextRoomAt) enterNextRoom(world);
    return;
  }
  if (world.bossReleased || mobsLeft(world) > 0) return;
  world.bossReleased = true;
  const name = spawnPhaseBoss(world);
  announce(world, `👑 Fase limpa! ${name} apareceu no covil. Veja o mapa.`);
}
