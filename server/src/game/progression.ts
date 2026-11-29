// Dono: Amigo B (gameplay: XP, níveis, drops)
import { CLASS_SPELLS, MAX_SPELL_LEVEL, POINTS_PER_LEVEL,RARITY_INFO, formatBonuses, heroClass, spellInfo, type ItemState, type Rarity } from "../../../shared/src/protocol";
import { alivePlayers } from "./world";
import { canCarry, pickupItem, rollItem } from "./items";
import { hasPassive, makeMythic } from "./mythics";
import { spawnEnemy } from "./enemies";
import { addUltCharge, startRush } from "./players";
import { completePhase, phaseDifficulty } from "./phases";
import type { Enemy, Player, World } from "./types";

const ULT_PER_KILL = 1.3;

const PICKUP_RANGE = 26;
const PULL_SPEED = 420;
const ITEM_DROP_CHANCE = 0.012; // monstro comum
const ELITE_ITEM_CHANCE = 0.25; // líder elite: sorteado para cada jogador na luta
const POTION_DROP_CHANCE = 0.03;
const POTION_HEAL = 30;
const MAX_DROPS = 80;
const MYTHIC_CHANCE = 0.1; // por jogador, a cada chefe derrotado
const BOSS_LOOT: Rarity[] = ["lendario", "epico"]; // o que cada um ganha do chefe

// ouro por monstro: cada tipo vale o seu `xpValue` (ENEMY_TYPES em enemies.ts), então os mais fortes pagam mais.
// Elite já vem com xpValue x4; os multiplicadores abaixo são por cima disso
const GOLD_ELITE_MULT = 2;
const GOLD_BOSS_MULT = 3;
const GOLD_RANGE = 700; // px: só ganha quem está perto da luta (parado no acampamento não ganha)

// cada jogador vivo e perto recebe o valor inteiro (é coop: não precisa disputar)
function rewardGold(world: World, e: Enemy) {
  const mult = e.boss ? GOLD_BOSS_MULT : e.elite ? GOLD_ELITE_MULT : 1;
  const value = e.xpValue * mult * phaseDifficulty(world.phase).gold;
  for (const p of alivePlayers(world)) {
    if (Math.hypot(p.x - e.x, p.y - e.y) > GOLD_RANGE) continue;
    const amount = Math.round(value * (hasPassive(p, "ladrao") ? 1.5 : 1)); // Bolsa do Ladrão (mítico)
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

// item sorteado que a classe do jogador usa (ou serve para todos), com material do nível dele
function rollForClass(world: World, p: Player, minRarity: Rarity) {
  const cls = heroClass(p.hero);
  let item = rollItem(world, minRarity, p.level);
  for (let i = 0; i < 100 && item.cls && item.cls !== cls; i++) item = rollItem(world, minRarity, p.level);
  return item;
}

function announcePickup(world: World, p: Player, item: ItemState, prefix = "") {
  const where = pickupItem(p, item) === "equipado" ? "equipado" : "na mochila [I]";
  world.notices.push({
    playerId: p.id,
    rarity: item.rarity,
    text: `${prefix}${RARITY_INFO[item.rarity].label}: ${item.name} (${formatBonuses(item.bonuses)}) — ${where}`,
  });
}

// a parte de um jogador: vai direto para ele; com a mochila cheia, fica no chão guardado só para ele
function giveLoot(world: World, p: Player, item: ItemState, from: "chefe" | "elite") {
  if (canCarry(p, item)) {
    announcePickup(world, p, item, from === "chefe" ? "🎁 Sua parte do chefe — " : "🎁 ");
    return;
  }
  world.drops.push({ id: world.nextId(), kind: "item", x: spread(p.x, 60), y: spread(p.y, 60), item, owner: p.id });
  world.notices.push({ playerId: p.id, rarity: item.rarity, text: `🎒 Mochila cheia! ${item.name} ficou no chão: libere espaço e pegue.` });
}

// passivas míticas de quem deu o último golpe
function onKill(world: World, e: Enemy) {
  const p = e.killer ? world.players.get(e.killer) : undefined;
  if (!p?.alive) return;
  if (hasPassive(p, "campeao")) p.hp = Math.min(p.stats.maxHp, p.hp + p.stats.maxHp * 0.04);
  if (hasPassive(p, "batedor")) p.dashCd = 0;
  if (hasPassive(p, "lobo")) {
    p.qCd -= 1;
    p.eCd -= 1;
  }
  if (hasPassive(p, "vulto")) startRush(p);
}

export function onEnemyKilled(world: World, e: Enemy) {
  onKill(world, e);
  // todos os jogadores carregam a super magia (é coop!)
  for (const p of world.players.values()) if (p.alive) addUltCharge(p, e.boss ? 60 : e.elite ? 6 : ULT_PER_KILL);
  rewardGold(world, e);
  // quem estava na luta (vale para quem caiu durante ela)
  const fighters = [...world.players.values()].filter((p) => Math.hypot(p.x - e.x, p.y - e.y) <= GOLD_RANGE);
  const level = Math.max(1, ...fighters.map((p) => p.level));

  if (e.boss) {
    for (let i = 0; i < 12; i++) dropGem(world, spread(e.x, 160), spread(e.y, 160), 6);
    // loot compartilhado: cada um ganha a própria parte, com itens que a classe dele usa
    for (const p of fighters) {
      for (const rarity of BOSS_LOOT) giveLoot(world, p, rollForClass(world, p, rarity), "chefe");
      if (Math.random() < MYTHIC_CHANCE) {
        const item = makeMythic(heroClass(p.hero), p.level);
        giveLoot(world, p, item, "chefe");
        world.notices.push({ playerId: "*", rarity: "mitico", text: `🌟 ${p.name} ganhou um item MÍTICO: ${item.name}!` });
      }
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
  // líder elite também divide: cada um que estava na luta tem a própria chance
  if (e.elite) {
    for (const p of fighters) if (Math.random() < ELITE_ITEM_CHANCE) giveLoot(world, p, rollForClass(world, p, "raro"), "elite");
    return;
  }
  if (world.drops.length >= MAX_DROPS) return;

  const ox = spread(e.x, 20);
  const oy = spread(e.y, 20);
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

  const pull = <T extends { x: number; y: number }>(list: T[], onPick: (p: Player, it: T) => void, can?: (p: Player, it: T) => boolean) =>
    list.filter((it) => {
      for (const p of alive) {
        if (can && !can(p, it)) continue;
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
      announcePickup(world, p, d.item);
    }
  }, (p, d) => {
    // item guardado para alguém: só ele pega (enquanto estiver na sala). Com a mochila cheia, o item espera no chão
    if (d.owner && d.owner !== p.id && world.players.has(d.owner)) return false;
    return !d.item || canCarry(p, d.item);
  });
}

export function grantXp(world: World, p: Player, amount: number) {
  p.xp += amount;
  while (p.xp >= p.xpToNext) {
    p.xp -= p.xpToNext;
    p.level += 1;
    p.xpToNext = Math.floor(p.xpToNext * 1.3) + 1;
    p.hp = Math.min(p.stats.maxHp, p.hp + 10);
    world.notices.push({ playerId: p.id, text: `⭐ Nível ${p.level}: +${POINTS_PER_LEVEL} pontos de status [C]` });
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
