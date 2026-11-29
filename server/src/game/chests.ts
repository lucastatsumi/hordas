// Dono: B — Leo (gameplay: baús)
// Baús espalhados pelo mapa. Chegue perto e aperte F para abrir. Quanto mais longe do centro (zona perigosa),
// melhor o baú. Baú aberto fecha de novo (com loot novo) depois de um tempo.
import { WORLD, type Rarity } from "../../../shared/src/protocol";
import { zoneAt } from "./enemies";
import { dropGem, dropItem } from "./progression";
import { phaseDifficulty } from "./phases";
import type { Chest, World } from "./types";

const OPEN_RANGE = 75; // px
const RESPAWN = 300; // s
const COUNT_BY_ZONE = [0, 7, 7, 6];

// tier = zona: 1 madeira, 2 reforçado, 3 dourado
// items = média de itens por baú (0.35 = 35% de chance de vir um)
const LOOT: Record<1 | 2 | 3, { items: number; min: Rarity; gems: number; potion: number; gold: number }> = {
  1: { items: 0.35, min: "comum", gems: 4, potion: 0.6, gold: 15 },
  2: { items: 0.6, min: "incomum", gems: 6, potion: 0.5, gold: 35 },
  3: { items: 1, min: "raro", gems: 8, potion: 0.4, gold: 80 },
};

export function createChests(world: World, avoid: [number, number][]) {
  const taken = [...avoid];
  for (let zone = 1; zone <= 3; zone++) {
    let made = 0;
    let tries = 0;
    while (made < COUNT_BY_ZONE[zone] && tries++ < 3000) {
      const x = 120 + Math.random() * (WORLD.width - 240);
      const y = 120 + Math.random() * (WORLD.height - 240);
      if (zoneAt(x, y) !== zone) continue;
      // longe dos outros baús, mas pode ficar perto de acampamentos (é a graça: tem guarda)
      if (taken.some(([tx, ty]) => Math.hypot(tx - x, ty - y) < 220)) continue;
      taken.push([x, y]);
      world.chests.push({ id: world.nextId(), x, y, tier: zone as 1 | 2 | 3, open: false, respawnAt: 0 });
      made++;
    }
  }
}

const spread = (v: number, amount: number) => v + (Math.random() - 0.5) * amount;

function openChest(world: World, c: Chest, who: string) {
  c.open = true;
  c.respawnAt = world.elapsed + RESPAWN;
  const loot = LOOT[c.tier];
  const level = world.players.get(who)?.level ?? 1;
  const count = Math.floor(loot.items) + (Math.random() < loot.items % 1 ? 1 : 0);
  for (let i = 0; i < count; i++) dropItem(world, spread(c.x, 90), spread(c.y, 90), loot.min, level);
  for (let i = 0; i < loot.gems; i++) dropGem(world, spread(c.x, 110), spread(c.y, 110), c.tier * 2);
  if (Math.random() < loot.potion) world.drops.push({ id: world.nextId(), kind: "pocao", x: spread(c.x, 80), y: spread(c.y, 80) });
  world.fx.push({ kind: "bau", x: Math.round(c.x), y: Math.round(c.y), radius: 60 + c.tier * 20 });
  const name = c.tier === 3 ? "um baú dourado" : c.tier === 2 ? "um baú reforçado" : "um baú";
  const opener = world.players.get(who);
  const gold = Math.round(loot.gold * phaseDifficulty(world.phase).gold); // fases altas pagam mais
  if (opener) opener.gold += gold; // o ouro vai direto para quem abriu
  world.notices.push({ playerId: who, text: `🗝️ Você abriu ${name}! 🪙 +${gold}` });
}

export function updateChests(world: World) {
  for (const c of world.chests) {
    if (c.open && world.elapsed >= c.respawnAt) c.open = false;
  }
  for (const p of world.players.values()) {
    if (!p.alive || !p.interactPress) continue;
    p.interactPress = false;
    let best: Chest | null = null;
    let bestD = OPEN_RANGE;
    for (const c of world.chests) {
      if (c.open) continue;
      const d = Math.hypot(c.x - p.x, c.y - p.y);
      if (d < bestD) {
        bestD = d;
        best = c;
      }
    }
    if (best) openChest(world, best, p.id);
  }
}
