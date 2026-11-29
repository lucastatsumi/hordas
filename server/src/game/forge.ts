// Dono: B — Leo (gameplay: ferreiro)
// Melhora armas e mãos secundárias, equipadas ou na mochila. Cada melhoria soma 10% dos atributos originais.
// Sempre dá certo; o preço sobe a cada nível (upgradeCost em protocol.ts).
import {
  BLACKSMITH,
  BLACKSMITH_RANGE,
  UPGRADE_MAX,
  UPGRADE_STEP,
  canUpgrade,
  itemTitle,
  upgradeCost,
  type ItemState,
  type StatKey,
} from "../../../shared/src/protocol";
import { applyBonuses } from "./items";
import type { Player } from "./types";

export const nearBlacksmith = (p: Player) => p.alive && Math.hypot(p.x - BLACKSMITH.x, p.y - BLACKSMITH.y) <= BLACKSMITH_RANGE;

// devolve o aviso para mostrar ao jogador
export function upgradeItem(p: Player, itemId: number): string {
  if (!nearBlacksmith(p)) return "⚒️ Chegue perto do ferreiro.";
  const equipped = Object.values(p.equipment).find((it) => it?.id === itemId);
  const item = equipped ?? p.bag.find((it) => it.id === itemId);
  if (!item) return "⚒️ Não achei esse item.";
  if (!canUpgrade(item)) return "⚒️ Só melhoro armas e mãos secundárias.";
  const level = item.upgrade ?? 0;
  if (level >= UPGRADE_MAX) return "⚒️ Esse item já está no máximo.";
  const cost = upgradeCost(item);
  if (p.gold < cost) return "🪙 Ouro insuficiente.";
  p.gold -= cost;

  if (equipped) {
    // tira os bônus antigos e põe os novos sem mudar a vida atual (só ganha o que a vida máxima subir)
    const { hp } = p;
    const { maxHp } = p.stats;
    applyBonuses(p, item, -1);
    raise(item, level);
    applyBonuses(p, item, 1);
    p.hp = Math.min(p.stats.maxHp, hp + Math.max(0, p.stats.maxHp - maxHp));
  } else {
    raise(item, level);
  }
  return `⚒️ ${itemTitle(item)} por 🪙 ${cost}`;
}

function raise(item: ItemState, level: number) {
  const factor = (1 + UPGRADE_STEP * (level + 1)) / (1 + UPGRADE_STEP * level);
  // cópia: o objeto de bônus pode estar sendo lido em outro lugar
  const bonuses = { ...item.bonuses };
  for (const key of Object.keys(bonuses) as StatKey[]) bonuses[key] = Math.round(bonuses[key]! * factor * 10) / 10;
  item.bonuses = bonuses;
  item.upgrade = level + 1;
}
