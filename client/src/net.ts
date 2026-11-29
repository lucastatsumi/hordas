// Dono: Amigo A (rede)
import { io, type Socket } from "socket.io-client";
import type { ClientToServer, ServerToClient, Snapshot } from "../../shared/src/protocol";
import { DELTA_LISTS, type DeltaKey, type WireSnapshot } from "../../shared/src/wire";

export type GameSocket = Socket<ServerToClient, ClientToServer>;

// Em desenvolvimento o servidor fica na porta 3001. Em produção (Render) o próprio servidor entrega o jogo,
// então conecta no mesmo endereço da página. VITE_SERVER_URL força outro servidor, se precisar.
const SERVER_URL: string =
  import.meta.env.VITE_SERVER_URL ?? (import.meta.env.PROD ? location.origin : `http://${location.hostname}:3001`);

export function connect(): GameSocket {
  // WebSocket direto (sem começar em long-polling e depois trocar); se a rede bloquear WebSocket, cai para polling
  return io(SERVER_URL, { transports: ["websocket", "polling"], tryAllTransports: true });
}

/**
 * Recebe o snapshot da rede (delta por cliente, ver shared/src/wire.ts) e entrega o `Snapshot` completo de sempre.
 * Guarda as listas (monstros, gemas, baús...) e aplica só o que mudou.
 */
// ---------- números da rede (diagnóstico: medidor no HUD e console) ----------
// diferença relógio do servidor - relógio daqui (medida pelo ack do ping; vale a medida com menor ida e volta)
let clockOffset: number | null = null;
let offsetRtt = Infinity;
const snapStats = { age: 0, interval: 50, jitter: 0, count: 0, lastAt: 0 };

export interface NetStats {
  /** atraso real do estado: agora - hora em que o servidor mandou (ms; null sem relógio ainda) */
  snapshotAge: number | null;
  /** intervalo médio entre snapshots (ms) e quanto ele varia (ms) */
  interval: number;
  jitter: number;
}
export function getNetStats(): NetStats {
  return {
    snapshotAge: clockOffset === null || !snapStats.count ? null : snapStats.age,
    interval: snapStats.interval,
    jitter: snapStats.jitter,
  };
}

export function onSnapshot(socket: GameSocket, cb: (s: Snapshot) => void) {
  const keys = Object.keys(DELTA_LISTS) as DeltaKey[];
  type Item = { id: number | string; x: number; y: number };
  const lists = new Map<DeltaKey, Map<number | string, Item>>(keys.map((k) => [k, new Map()]));
  socket.on("snapshot", (data) => {
    let w: WireSnapshot;
    try {
      w = JSON.parse(data) as WireSnapshot;
    } catch {
      return;
    }
    // idade e ritmo dos snapshots (média móvel)
    const now = performance.now();
    if (clockOffset !== null && typeof w.st === "number") {
      const age = Date.now() + clockOffset - w.st;
      snapStats.age = snapStats.count ? snapStats.age + (age - snapStats.age) * 0.1 : age;
    }
    if (snapStats.lastAt) {
      const gap = now - snapStats.lastAt;
      snapStats.jitter += (Math.abs(gap - snapStats.interval) - snapStats.jitter) * 0.1;
      snapStats.interval += (gap - snapStats.interval) * 0.1;
    }
    snapStats.lastAt = now;
    snapStats.count++;
    if (w.full) for (const m of lists.values()) m.clear();
    for (const k of keys) {
      const d = w.L[k];
      if (!d) continue;
      const m = lists.get(k)!;
      for (const id of d.r ?? []) m.delete(id);
      for (const it of (d.u ?? []) as Item[]) m.set(it.id, it);
      const mv = d.m ?? [];
      for (let i = 0; i + 2 < mv.length; i += 3) {
        const it = m.get(mv[i]);
        if (it) m.set(it.id, { ...it, x: mv[i + 1] as number, y: mv[i + 2] as number }); // objeto novo: o jogo compara com o anterior
      }
    }
    const snap = {
      elapsed: w.t,
      phase: w.ph ?? 1,
      mobsLeft: w.ml ?? 0,
      nextRoomIn: w.nr ?? 0,
      players: w.p,
      boss: w.b,
      fx: w.fx,
      notices: w.n,
    } as Snapshot;
    for (const k of keys) (snap as unknown as Record<string, unknown>)[DELTA_LISTS[k]] = [...lists.get(k)!.values()];
    cb(snap);
  });
}

export function getPlayerName(): string {
  const fromUrl = new URLSearchParams(location.search).get("nome");
  if (fromUrl) return fromUrl;
  try {
    const saved = localStorage.getItem("nome");
    if (saved) return saved;
  } catch {
    // localStorage pode estar bloqueado; segue com nome aleatório
  }
  return `Jogador${Math.floor(Math.random() * 1000)}`;
}

// ---------- medidor de ping (só diagnóstico, nada de jogo) ----------
const LATENCY_INTERVAL_MS = 2000; // um ping a cada 2 s
const LATENCY_TIMEOUT_MS = 5000; // sem resposta nesse tempo = medida perdida
const LATENCY_SMOOTHING = 0.3; // peso da medida nova na média (média móvel exponencial)

export interface LatencyMeter {
  /** última medida em ms (null = sem medida ou desconectado) */
  readonly last: number | null;
  /** média suavizada em ms (null = sem medida ou desconectado) */
  readonly avg: number | null;
  stop(): void;
}

/** Mede o tempo de ida e volta (RTT) até o servidor enquanto o socket estiver conectado. */
export function trackLatency(socket: GameSocket): LatencyMeter {
  let last: number | null = null;
  let avg: number | null = null;
  let timer: ReturnType<typeof setInterval> | undefined;
  let session = 0; // descarta respostas que chegam depois de cair/reconectar

  const stopTimer = () => {
    if (timer !== undefined) clearInterval(timer);
    timer = undefined;
  };
  const probe = () => {
    if (!socket.connected) return;
    const mySession = session;
    const sent = performance.now();
    const sentWall = Date.now();
    socket.timeout(LATENCY_TIMEOUT_MS).emit("latency", sentWall, (err: Error | null, serverTime?: number) => {
      if (err || mySession !== session) return;
      const rtt = performance.now() - sent;
      // relógio do servidor: no meio da ida e volta ele marcava serverTime (fica com a medida mais limpa)
      if (typeof serverTime === "number" && rtt <= offsetRtt * 1.2) {
        offsetRtt = rtt;
        clockOffset = serverTime - (sentWall + rtt / 2);
      }
      last = rtt;
      avg = avg === null ? rtt : avg + (rtt - avg) * LATENCY_SMOOTHING;
    });
  };
  const start = () => {
    stopTimer();
    session++;
    probe();
    timer = setInterval(probe, LATENCY_INTERVAL_MS);
  };
  const onDisconnect = () => {
    stopTimer();
    session++;
    last = null;
    avg = null;
  };

  socket.on("connect", start);
  socket.on("disconnect", onDisconnect);
  if (socket.connected) start();

  return {
    get last() {
      return last;
    },
    get avg() {
      return avg;
    },
    stop() {
      socket.off("connect", start);
      socket.off("disconnect", onDisconnect);
      onDisconnect();
    },
  };
}
