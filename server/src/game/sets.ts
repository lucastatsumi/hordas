// Dono: B — Leo (gameplay: bônus de conjunto)
// Recalcula o bônus de peças do mesmo degrau de material (materialSets em protocol.ts) sempre que o
// equipamento muda. O que está somado fica em `p.setBonus`, para tirar exatamente o mesmo depois.
import { materialSets, type StatKey, type Stats } from "../../../shared/src/protocol";
import type { Player } from "./types";

const round1 = (n: number) => Math.round(n * 10) / 10;

export function refreshSets(p: Player) {
  const next: Partial<Stats> = {};
  for (const set of materialSets(p.equipment)) {
    for (const [key, value] of Object.entries(set.bonuses) as [StatKey, number][]) next[key] = round1((next[key] ?? 0) + value);
  }
  const old = p.setBonus ?? {};
  for (const key of new Set([...Object.keys(old), ...Object.keys(next)] as StatKey[])) {
    // soma só a diferença: trocar uma peça por outra do mesmo conjunto não mexe na vida
    const change = round1((next[key] ?? 0) - (old[key] ?? 0));
    if (change) p.stats[key] = round1(p.stats[key] + change);
  }
  p.setBonus = next;
  p.hp = Math.min(p.hp, p.stats.maxHp);
}
