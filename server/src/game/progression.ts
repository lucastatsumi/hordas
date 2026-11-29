// Dono: Amigo B (gameplay: XP, níveis, drops)
import { CLASS_SPELLS, MAX_SPELL_LEVEL, RARITY_INFO, formatBonuses, heroClass, spellInfo, type Rarity } from "../../../shared/src/protocol";
import { alivePlayers } from "./world";
import { pickupItem, rollItem } from "./items";
import { makeMythic } from "./mythics";
import { spawnEnemy } from "./enemies";
import { addUltCharge } from "./players";
import { completePhase, phaseMultipliers } from "./phases";
import type { Enemy, Player, World } from "./types";

const ULT_PER_KILL = 1.3;

const PICKUP_RANGE = 26;
const PULL_SPEED = 420;
const ITEM_DROP_CHANCE = 0.035;
const POTION_DROP_CHANCE = 0.03;
const POTION_HEAL = 30;
const MAX_DROPS = 80;
const MYTHIC_CHANCE = 0.25; // por chefe derrotado

// ouro por monstro: cada tipo vale o seu `xpValue` (ENEMY_TYPES em enemies.ts), então os mais fortes pagam mais.
// Elite já vem com xpValue x4; os multiplicadores abaixo são por cima disso
const GOLD_ELITE_MULT = 2;
const GOLD_BOSS_MULT = 3;
const GOLD_RANGE = 700; // px: só ganha quem está perto da luta (parado no acampamento não ganha)

// cada jogador vivo e perto recebe o valor inteiro (é coop: não precisa disputar)
function rewardGold(world: World, e: Enemy) {
  const mult = e.boss ? GOLD_BOSS_MULT : e.elite ? GOLD_ELITE_MULT : 1;
  const amount = Math.round(e.xpValue * mult * phaseMultipliers(world.phase).gold);
  for (const p of alivePlayers(world)) {
    if (Math.hypot(p.x - e.x, p.y - e.y) > GOLD_RANGE) continue;
    p.gold += amount;
    world.fx.push({ kind: "ouro", x: Math.round(e.x), y: Math.round(e.y), owner: p.id, amount });
    if (e.boss) world.notices.push({ playerId: p.id, text: `🪙 +${amount} de ouro pelo chefe!` });
  }
}

export function dropGem(world: World, x: number, y: number, value: number) {
  world.gems.push({ id: world.nextId(), x, y, value });
}

const spread = (v: number, amount: number) => v + (Math.random() - 0.5) * amount;

export function dropItem(world: World, x: number, y: number, minRarity: Rarity = "comum", level = 1) {
  world.drops.push({ id: world.nextId(), kind: "item", x, y, item: rollItem(world, minRarity, level) });
}

export function onEnemyKilled(world: World, e: Enemy) {
  // todos os jogadores carregam a super magia (é coop!)
  for (const p of world.players.values()) if (p.alive) addUltCharge(p, e.boss ? 60 : e.elite ? 6 : ULT_PER_KILL);
  rewardGold(world, e);
  // materiais dos itens: pelo maior nível de quem está na luta
  const near = alivePlayers(world).filter((p) => Math.hypot(p.x - e.x, p.y - e.y) <= GOLD_RANGE);
  const level = Math.max(1, ...near.map((p) => p.level));

  if (e.boss) {
    for (let i = 0; i < 12; i++) dropGem(world, spread(e.x, 160), spread(e.y, 160), 6);
    dropItem(world, spread(e.x, 80), spread(e.y, 80), "lendario", level);
    dropItem(world, spread(e.x, 80), spread(e.y, 80), "epico", level);
    dropItem(world, spread(e.x, 80), spread(e.y, 80), "epico", level);
    // mítico: chance de cair um, da classe de alguém que ajudou a matar
    if (near.length && Math.random() < MYTHIC_CHANCE) {
      const lucky = near[Math.floor(Math.random() * near.length)];
      const item = makeMythic(heroClass(lucky.hero));
      world.drops.push({ id: world.nextId(), kind: "item", x: spread(e.x, 60), y: spread(e.y, 60), item });
      world.notices.push({ playerId: "*", rarity: "mitico", text: `🌟 O chefe deixou cair um item MÍTICO: ${item.name}!` });
    }
    world.drops.push({ id: world.nextId(), kind: "pocao", x: spread(e.x, 80), y: spread(e.y, 80) });
    completePhase(world); // começa a contagem para a próxima sala
    return;
  }

  dropGem(world, e.x, e.y, e.xpValue);
  if (e.type === "slime_grande") {
    spawnEnemy(world, "gosma", e.x - 15, e.y);
    spawnEnemy(world, "gosma", e.x + 15, e.y);
  }
  if (world.drops.length >= MAX_DROPS) return;

  const ox = spread(e.x, 20);
  const oy = spread(e.y, 20);
  if (e.elite) {
    dropItem(world, ox, oy, "raro", level);
    return;
  }
  const roll = Math.random();
  if (roll < POTION_DROP_CHANCE) {
    world.drops.push({ id: world.nextId(), kind: "pocao", x: ox, y: oy });
  } else if (roll < POTION_DROP_CHANCE + ITEM_DROP_CHANCE) {
    dropItem(world, ox, oy, "comum", level);
  }
}

// Coleta gemas e drops: puxa quando está no alcance de Coleta, pega quando encosta
export function updatePickups(world: World, dt: number) {
  const alive = alivePlayers(world);

  const pull = <T extends { x: number; y: number }>(list: T[], onPick: (p: Player, it: T) => void) =>
    list.filter((it) => {
      for (const p of alive) {
        const dist = Math.hypot(p.x - it.x, p.y - it.y);
        if (dist < PICKUP_RANGE) {
          onPick(p, it);
          return false;
        }
        if (dist < p.stats.pickup) {
          it.x += ((p.x - it.x) / dist) * PULL_SPEED * dt;
          it.y += ((p.y - it.y) / dist) * PULL_SPEED * dt;
          break;
        }
      }
      return true;
    });

  world.gems = pull(world.gems, (p, g) => grantXp(world, p, g.value));
  world.drops = pull(world.drops, (p, d) => {
    if (d.kind === "pocao") {
      p.hp = Math.min(p.stats.maxHp, p.hp + POTION_HEAL);
      world.notices.push({ playerId: p.id, text: `🧪 Poção de vida +${POTION_HEAL}` });
    } else if (d.item) {
      const result = pickupItem(p, d.item);
      const label = RARITY_INFO[d.item.rarity].label;
      const where = result === "equipado" ? "equipado" : result === "mochila" ? "na mochila [I]" : "mochila cheia, item perdido!";
      world.notices.push({
        playerId: p.id,
        rarity: d.item.rarity,
        text: `${label}: ${d.item.name} (${formatBonuses(d.item.bonuses)}) — ${where}`,
      });
    }
  });
}

export function grantXp(world: World, p: Player, amount: number) {
  p.xp += amount;
  while (p.xp >= p.xpToNext) {
    p.xp -= p.xpToNext;
    p.level += 1;
    p.xpToNext = Math.floor(p.xpToNext * 1.3) + 1;
    p.hp = Math.min(p.stats.maxHp, p.hp + 10);
    learnRandomSpell(world, p);
  }
}

// TODO (TASKS.md): trocar por escolha entre 3 opções
function learnRandomSpell(world: World, p: Player) {
  const cls = heroClass(p.hero);
  const options = CLASS_SPELLS[cls].filter((id) => (p.spells[id] ?? 0) < MAX_SPELL_LEVEL);
  if (options.length === 0) {
    p.stats.power += 5;
    return;
  }
  const id = options[Math.floor(Math.random() * options.length)];
  const lv = (p.spells[id] ?? 0) + 1;
  p.spells[id] = lv;
  const info = spellInfo(cls, id);
  world.notices.push({
    playerId: p.id,
    text: lv === 1 ? `${info.icon} Nova magia: ${info.name}!` : `${info.icon} ${info.name} nível ${lv}`,
  });
}
