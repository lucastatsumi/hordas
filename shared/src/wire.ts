// =====================================================================
// Formato do snapshot NA REDE (contrato servidor ↔ cliente, junto com protocol.ts).
// O jogo continua usando o tipo `Snapshot` de protocol.ts: o servidor (server/src/sync.ts)
// codifica e o cliente (client/src/net.ts) decodifica de volta para `Snapshot`.
//
// Por que: mandar o mundo inteiro 20x/s para cada jogador custava ~18–20 KB por snapshot
// (~3 Mbit/s por jogador) e entupia o upload do servidor → ping alto. Agora cada cliente recebe
// só o que MUDOU desde o último envio para ele (delta), e coisas longe dele chegam com menos frequência.
// =====================================================================
import type { BossState, FxEvent, Notice, PlayerState } from "./protocol";

// listas com "id" que vão em delta (chave curta na rede -> campo do Snapshot)
export const DELTA_LISTS = {
  e: "enemies",
  s: "enemyShots",
  pr: "projectiles",
  g: "gems",
  o: "orbs",
  d: "drops",
  c: "chests",
} as const;
export type DeltaKey = keyof typeof DELTA_LISTS;

export interface WireDelta {
  u?: unknown[]; // itens novos ou que mudaram (objeto inteiro)
  m?: (number | string)[]; // só andaram: [id, x, y, id, x, y, ...]
  r?: (number | string)[]; // ids que sumiram
}

// o que vai dentro do evento "snapshot" (como texto JSON já pronto)
export interface WireSnapshot {
  full?: 1; // 1 = recomece do zero (primeiro envio): esqueça o que tinha
  t: number; // elapsed
  ph?: number; // fase da partida (sem o campo = 1)
  ml?: number; // monstros que faltam
  nr?: number; // s até a próxima sala
  st: number; // relógio do servidor (Date.now()) na hora do envio: o cliente mede a idade do snapshot
  p: PlayerState[]; // jogadores (os outros vêm sem mochila/equipamento — só o seu vem completo)
  b: BossState | null;
  fx: FxEvent[];
  n: Notice[];
  L: Partial<Record<DeltaKey, WireDelta>>;
}
