// Dono: A — Herculano (rede)
// Envio do snapshot para cada cliente: delta + "perto do jogador primeiro".
//
// - Cada lista com id (monstros, tiros, gemas, ...) vai em delta: só o que é novo ou mudou desde o
//   último envio PARA AQUELE cliente, mais os ids que sumiram.
// - O que se mexe (monstros, tiros, orbes) e está longe do jogador é atualizado com menos frequência
//   (nível de detalhe por distância). O que some sai sempre na hora.
// - Os outros jogadores vão sem mochila/equipamento (só o HUD do próprio jogador usa isso).
// - A mensagem é montada como texto JSON uma vez por item por tick e reaproveitada entre os clientes.
import type { Notice, PlayerState, Snapshot } from "../../shared/src/protocol";
import { DELTA_LISTS, type DeltaKey } from "../../shared/src/wire";

const NEAR = 1100; // px: até aqui atualiza todo tick (20x/s)
const MID = 2200; // px: até aqui a cada 3 ticks; mais longe, a cada 10
const MID_EVERY = 3;
const FAR_EVERY = 10;
// listas em que o item se mexe (vale o nível de detalhe por distância)
const MOVING: ReadonlySet<DeltaKey> = new Set<DeltaKey>(["e", "s", "pr", "o"]);
const KEYS = Object.keys(DELTA_LISTS) as DeltaKey[];

type Item = { id: number | string; x: number; y: number };
// json = item inteiro; rest = item sem a posição (se só a posição mudou, manda [id, x, y] e pronto)
type Prepared = { item: Item; json: string; rest: string; stagger: number }[];
type Known = { rest: string; x: number; y: number };

/** Estado do que um cliente já recebeu (um por socket). */
export class ClientView {
  known: Record<DeltaKey, Map<number | string, Known>> = {
    e: new Map(),
    s: new Map(),
    pr: new Map(),
    g: new Map(),
    o: new Map(),
    d: new Map(),
    c: new Map(),
  };
  sentFull = false;
  lastX = 1500;
  lastY = 1500;
}

const hash = (id: number | string) => {
  if (typeof id === "number") return id;
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return h >>> 0;
};

/** Prepara o tick (uma vez): texto JSON de cada item e dos jogadores. */
export class TickPayload {
  lists = {} as Record<DeltaKey, Prepared>;
  playersFull = new Map<string, string>();
  playersLite = new Map<string, string>();
  head: string; // elapsed + chefe + fx (igual para todos)

  constructor(
    public snap: Snapshot,
    public tick: number,
  ) {
    for (const k of KEYS) {
      const arr = snap[DELTA_LISTS[k]] as Item[];
      this.lists[k] = arr.map((item) => ({
        item,
        json: JSON.stringify(item),
        rest: JSON.stringify({ ...item, x: 0, y: 0 }),
        stagger: hash(item.id),
      }));
    }
    for (const p of snap.players) {
      this.playersFull.set(p.id, JSON.stringify(p));
      const lite: PlayerState = { ...p, equipment: {}, bag: [] };
      this.playersLite.set(p.id, JSON.stringify(lite));
    }
    this.head = `"t":${JSON.stringify(snap.elapsed)},"ph":${snap.phase},"ml":${snap.mobsLeft},"nr":${snap.nextRoomIn},"b":${JSON.stringify(snap.boss)},"fx":${JSON.stringify(snap.fx)}`;
  }

  /** Monta a mensagem para um cliente e atualiza o que ele já sabe. */
  encodeFor(viewerId: string, view: ClientView): string {
    const me = this.snap.players.find((p) => p.id === viewerId);
    if (me) {
      view.lastX = me.x;
      view.lastY = me.y;
    }
    const vx = view.lastX;
    const vy = view.lastY;
    const full = !view.sentFull;
    view.sentFull = true;

    const players = this.snap.players
      .map((p) => (p.id === viewerId ? this.playersFull.get(p.id) : this.playersLite.get(p.id)))
      .join(",");
    const notices = this.snap.notices.filter((n: Notice) => n.playerId === viewerId || n.playerId === "*" || n.rarity === "lendario" || n.rarity === "mitico");

    const parts: string[] = [];
    for (const k of KEYS) {
      const known = view.known[k];
      const moving = MOVING.has(k);
      const ups: string[] = [];
      const moves: (number | string)[] = [];
      const seen = new Set<number | string>();
      for (const { item, json, rest, stagger } of this.lists[k]) {
        seen.add(item.id);
        const prev = known.get(item.id);
        if (prev && prev.rest === rest && prev.x === item.x && prev.y === item.y) continue; // nada mudou
        if (moving && prev) {
          const d = Math.hypot(item.x - vx, item.y - vy);
          const every = d <= NEAR ? 1 : d <= MID ? MID_EVERY : FAR_EVERY;
          if (every > 1 && (this.tick + stagger) % every !== 0) continue; // fica para outro tick
        }
        if (prev && prev.rest === rest) {
          moves.push(item.id, item.x, item.y); // só andou
          prev.x = item.x;
          prev.y = item.y;
        } else {
          known.set(item.id, { rest, x: item.x, y: item.y });
          ups.push(json);
        }
      }
      const removed: (number | string)[] = [];
      for (const id of known.keys()) {
        if (!seen.has(id)) {
          removed.push(id);
          known.delete(id);
        }
      }
      if (!ups.length && !removed.length && !moves.length) continue;
      const fields: string[] = [];
      if (ups.length) fields.push(`"u":[${ups.join(",")}]`);
      if (moves.length) fields.push(`"m":${JSON.stringify(moves)}`);
      if (removed.length) fields.push(`"r":${JSON.stringify(removed)}`);
      parts.push(`"${k}":{${fields.join(",")}}`);
    }

    return `{${full ? `"full":1,` : ""}"st":${Date.now()},${this.head},"p":[${players}],"n":${JSON.stringify(notices)},"L":{${parts.join(",")}}}`;
  }
}
