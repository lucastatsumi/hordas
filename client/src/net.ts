// Dono: Amigo A (rede)
import { io, type Socket } from "socket.io-client";
import type { ClientToServer, ServerToClient } from "../../shared/src/protocol";

export type GameSocket = Socket<ServerToClient, ClientToServer>;

// Em desenvolvimento o servidor fica na porta 3001. Em produção (Render) o próprio servidor entrega o jogo,
// então conecta no mesmo endereço da página. VITE_SERVER_URL força outro servidor, se precisar.
const SERVER_URL: string =
  import.meta.env.VITE_SERVER_URL ?? (import.meta.env.PROD ? location.origin : `http://${location.hostname}:3001`);

export function connect(): GameSocket {
  return io(SERVER_URL);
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
    socket.timeout(LATENCY_TIMEOUT_MS).emit("latency", Date.now(), (err: Error | null) => {
      if (err || mySession !== session) return;
      const rtt = performance.now() - sent;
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
