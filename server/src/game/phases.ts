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
    hp: 1.7 + 0.65 * steps, // vida dos monstros
    bossHp: 1.6, // chefes têm isso a mais de vida
    damage: 1.5 + 0.32 * steps,
    gold: 1 + 0.5 * steps, // ouro de monstros, chefes e baús
    speed: Math.min(1.45, 1.12 + 0.05 * steps),
    cooldown: Math.max(0.5, 0.88 - 0.07 * steps), // multiplica o intervalo entre ataques (menor = ataca mais)
    windup: Math.max(0.6, 0.9 - 0.05 * steps), // multiplica o tempo de aviso antes do golpe
    extraMobs: Math.min(2, 1 + Math.floor(steps / 2)), // monstros a mais por acampamento
    eliteChance: Math.min(0.5, 0.12 + 0.08 * steps), // chance a mais de o acampamento ter líder elite
    harderTypes: Math.min(0.7, 0.15 + 0.12 * steps), // chance de um monstro vir da zona mais perigosa
    cunning: Math.min(1, 0.55 + 0.15 * steps), // mira adiantada e desvio de projéteis (0 a 1)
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
  const gold = phaseDifficulty(world.phase).gold.toLocaleString("pt-BR");
  announce(world, `⚔️ FASE ${world.phase}: ${ROOMS[roomIndex(world.phase)]}! Monstros mais fortes · 🪙 ouro ×${gold}`);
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
