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

// quanto cada fase soma em relação à fase 1 (0.3 = +30% por fase)
const HP_PER_PHASE = 0.3;
const DAMAGE_PER_PHASE = 0.15;
const GOLD_PER_PHASE = 0.25;
export const NEXT_ROOM_DELAY = 20; // s depois do chefe, para pegar o loot

export function phaseMultipliers(phase: number) {
  const steps = phase - 1;
  return {
    hp: 1 + HP_PER_PHASE * steps,
    damage: 1 + DAMAGE_PER_PHASE * steps,
    gold: 1 + GOLD_PER_PHASE * steps,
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
