// Dono: B — Leo (gameplay: progressão do mapa salva)
// Guarda a fase, os monstros que ainda faltam em cada acampamento e os baús. Assim o mapa continua de onde
// parou quando todos saem ou o servidor reinicia. O chefe não é guardado: com a fase limpa, ele reaparece.
import { ENEMY_TYPES, createCamps, spawnCamp } from "./enemies";
import { createChests } from "./chests";
import { makeStock } from "./shop";
import type { World } from "./types";

export interface SavedMap {
  phase: number;
  // sem `camps`: a sala dessa fase começa do zero (o chefe da anterior já caiu)
  camps?: { x: number; y: number; zone: number; members: { type: string; elite: boolean }[] }[];
  chests?: { x: number; y: number; tier: 1 | 2 | 3; open: boolean; wait: number }[];
}

export function captureMap(world: World): SavedMap {
  // chefe derrotado, esperando a troca de sala: o que vale é a próxima fase
  if (world.nextRoomAt > 0) return { phase: world.phase + 1 };
  const camps = world.camps
    .filter((camp) => !camp.boss)
    .map((camp) => ({
      x: Math.round(camp.x),
      y: Math.round(camp.y),
      zone: camp.zone,
      members: world.enemies.filter((e) => e.campId === camp.id && !e.boss).map((e) => ({ type: e.type, elite: e.elite })),
    }))
    .filter((camp) => camp.members.length > 0);
  const chests = world.chests.map((c) => ({
    x: Math.round(c.x),
    y: Math.round(c.y),
    tier: c.tier,
    open: c.open,
    wait: c.open ? Math.max(0, Math.ceil((c.respawnAt - world.elapsed) / 10) * 10) : 0,
  }));
  return { phase: world.phase, camps, chests };
}

// monta o mundo (já com `phase`) a partir do que foi salvo; sem acampamentos salvos, sorteia uma sala nova
export function loadRoom(world: World, saved: SavedMap) {
  world.enemies = [];
  world.camps = [];
  world.chests = [];
  if (!saved.camps) {
    createChests(world, createCamps(world));
  } else {
    for (const data of saved.camps) {
      const members = data.members.filter((m) => Object.hasOwn(ENEMY_TYPES, m.type));
      const camp = {
        id: world.nextId(),
        x: data.x,
        y: data.y,
        zone: data.zone,
        members: members.map((m) => m.type),
        elite: false,
        boss: null,
      };
      world.camps.push(camp);
      spawnCamp(world, camp, members.map((m) => m.elite));
    }
    for (const c of saved.chests ?? []) {
      world.chests.push({ id: world.nextId(), x: c.x, y: c.y, tier: c.tier, open: c.open, respawnAt: world.elapsed + c.wait });
    }
  }
  world.shop = makeStock(world);
}
