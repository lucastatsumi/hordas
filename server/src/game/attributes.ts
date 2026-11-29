// Dono: B — Leo (gameplay: upgrade de status)
// Cada nível dá pontos (POINTS_PER_LEVEL em protocol.ts) para subir um atributo à escolha. Dá para zerar e
// redistribuir. Os valores são conferidos aqui.
import { ATTRIBUTES, STAT_INFO, freePoints, type AttrKey, type Attributes } from "../../../shared/src/protocol";
import type { Player } from "./types";

const round1 = (n: number) => Math.round(n * 10) / 10;

const isAttr = (key: unknown): key is AttrKey => typeof key === "string" && Object.hasOwn(ATTRIBUTES, key);

function add(p: Player, key: AttrKey, points: number) {
  p.stats[key] = round1(p.stats[key] + round1(ATTRIBUTES[key].step * points));
}

// gasta um ponto. Devolve o aviso quando não dá (null = deu certo)
export function spendPoint(p: Player, key: unknown): string | null {
  if (!isAttr(key)) return "⭐ Atributo inválido.";
  const attributes = p.attributes ?? {};
  const spent = attributes[key] ?? 0;
  if (freePoints(p.level, attributes) < 1) return "⭐ Sem pontos. Suba de nível para ganhar mais.";
  if (spent >= ATTRIBUTES[key].max) return `⭐ ${STAT_INFO[key].label} já está no máximo.`;
  // tira o que já tinha e põe o total: assim zerar devolve exatamente o mesmo valor
  add(p, key, -spent);
  add(p, key, spent + 1);
  p.attributes = { ...attributes, [key]: spent + 1 };
  if (key === "maxHp") p.hp = Math.min(p.stats.maxHp, p.hp + ATTRIBUTES.maxHp.step);
  return null;
}

export function resetPoints(p: Player) {
  for (const [key, points] of Object.entries(p.attributes ?? {}) as [AttrKey, number][]) add(p, key, -points);
  p.attributes = {};
  p.hp = Math.min(p.hp, p.stats.maxHp);
}

// recoloca os pontos salvos num herói recém-criado (ignora o que não valer mais)
export function restorePoints(p: Player, saved: Attributes = {}) {
  p.attributes = {};
  for (const [key, points] of Object.entries(saved)) {
    if (!isAttr(key) || !Number.isInteger(points)) continue;
    const valid = Math.max(0, Math.min(points as number, ATTRIBUTES[key].max, freePoints(p.level, p.attributes)));
    if (!valid) continue;
    add(p, key, valid);
    p.attributes[key] = valid;
  }
}
