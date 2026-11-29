// Dono: Amigo A (rede)
// O servidor é AUTORITATIVO: toda a simulação roda aqui, o cliente só manda input e desenha.
import type { Server } from "socket.io";
import { monitorEventLoopDelay } from "node:perf_hooks";
import { SLOT_INFO, TICK_RATE, type ClientToServer, type EquipSlot, type HeroId, type InputState, type ServerToClient } from "../../shared/src/protocol";
import { createWorld, toSnapshot } from "./game/world";
import { createPlayer, updatePlayers } from "./game/players";
import { updateEnemies, updateEnemyShots } from "./game/enemies";
import { updatePhase } from "./game/phases";
import { updateProjectiles, updateSpells } from "./game/spells";
import { updatePickups } from "./game/progression";
import { updateChests } from "./game/chests";
import { discardItem, equipItem, unequipItem } from "./game/items";
import { buyItem, sellItem } from "./game/shop";
import type { World } from "./game/types";
import { ClientView, TickPayload } from "./sync";

// números do servidor para diagnóstico (GET /stats e log a cada 30 s)
interface NetStats {
  ticks: number;
  simMs: number; // soma do tempo de simulação
  sendMs: number; // soma do tempo para montar/enviar os snapshots
  maxTickMs: number;
  lateTicks: number; // ticks que chegaram com mais de 1,5x o intervalo (event loop travado)
  skipped: number; // snapshots não enviados porque o cliente ainda não tinha recebido os anteriores
  maxQueue: number; // maior fila de pacotes esperando para sair num socket
  bytes: number; // bytes de snapshot enviados (texto, antes da compressão)
  msgs: number;
}
const emptyStats = (): NetStats => ({ ticks: 0, simMs: 0, sendMs: 0, maxTickMs: 0, lateTicks: 0, skipped: 0, maxQueue: 0, bytes: 0, msgs: 0 });
// cliente com mais que isso de pacotes na fila (rede dele/do servidor não está dando conta): pula o snapshot
// deste tick em vez de acumular atraso (o próximo delta leva tudo que mudou)
const MAX_QUEUE = 3;


export class Room {
  private world: World = createWorld();
  private lastTick = performance.now();
  private tickCount = 0;
  private views = new Map<string, ClientView>(); // o que cada cliente já recebeu (delta)
  private stats = emptyStats();
  private statsSince = performance.now();
  lastStats: Record<string, number> = {};
  private loopDelay = monitorEventLoopDelay({ resolution: 10 });

  constructor(private io: Server<ClientToServer, ServerToClient>) {
    this.schedule();
    setInterval(() => this.rollStats(), 30_000);
    this.loopDelay.enable();
  }

  // tick no ritmo certo: mira no horário ideal de cada tick (setInterval atrasa e acumula; no Windows ~62 ms em vez de 50)
  private schedule() {
    const period = 1000 / TICK_RATE;
    let next = performance.now() + period;
    const loop = () => {
      this.tick();
      const now = performance.now();
      next += period;
      if (now - next > period * 4) next = now + period; // travou muito: não tenta recuperar tudo de uma vez
      setTimeout(loop, Math.max(0, next - now));
    };
    setTimeout(loop, period);
  }

  addPlayer(id: string, name: string, hero?: HeroId) {
    this.world.players.set(id, createPlayer(id, name, hero));
    this.views.set(id, new ClientView()); // (re)começa com snapshot completo
  }

  removePlayer(id: string) {
    this.world.players.delete(id);
    this.views.delete(id);
    if (this.world.players.size === 0) this.world = createWorld();
  }

  setInput(id: string, input: InputState) {
    const player = this.world.players.get(id);
    if (!player) return;
    // guarda o toque de Q/E: se apertar e soltar entre dois ticks, ainda conta
    if (input?.q) player.qPress = true;
    if (input?.e) player.ePress = true;
    if (input?.interact) player.interactPress = true;
    player.input = {
      up: !!input?.up,
      down: !!input?.down,
      left: !!input?.left,
      right: !!input?.right,
      jump: !!input?.jump,
      dash: !!input?.dash,
      ult: !!input?.ult,
      yaw: Number.isFinite(input?.yaw) ? Number(input.yaw) : 0,
      q: !!input?.q,
      e: !!input?.e,
      aim: Number.isFinite(input?.aim) ? Number(input.aim) : undefined,
      interact: !!input?.interact,
    };
  }

  // ---------- inventário (mensagens vêm do cliente: valida tudo) ----------

  equip(id: string, itemId: unknown, slot: unknown) {
    const p = this.world.players.get(id);
    if (!p || typeof itemId !== "number") return;
    if (!equipItem(p, itemId, isSlot(slot) ? slot : undefined)) this.world.notices.push({ playerId: id, text: "🔒 Sua classe não usa esse item!" });
  }

  unequip(id: string, slot: unknown) {
    const p = this.world.players.get(id);
    if (!p || !isSlot(slot)) return;
    if (!unequipItem(p, slot)) this.world.notices.push({ playerId: id, text: "🎒 Mochila cheia!" });
  }

  discard(id: string, itemId: unknown) {
    const p = this.world.players.get(id);
    if (!p || typeof itemId !== "number") return;
    discardItem(p, itemId);
  }

  // ---------- mercador ----------

  shop(id: string, ack: unknown) {
    if (this.world.players.has(id) && typeof ack === "function") ack(this.world.shop);
  }

  buy(id: string, itemId: unknown, ack: unknown) {
    const p = this.world.players.get(id);
    if (!p || typeof itemId !== "number") return;
    this.world.notices.push({ playerId: id, text: buyItem(this.world, p, itemId) });
    this.shop(id, ack);
  }

  sell(id: string, itemId: unknown) {
    const p = this.world.players.get(id);
    if (!p || typeof itemId !== "number") return;
    this.world.notices.push({ playerId: id, text: sellItem(p, itemId) });
  }

  private tick() {
    const now = performance.now();
    const gap = now - this.lastTick;
    const dt = Math.min(0.1, gap / 1000);
    this.lastTick = now;

    const w = this.world;
    if (w.players.size === 0) return;
    if (gap > 1500 / TICK_RATE) this.stats.lateTicks++;

    w.elapsed += dt;
    updatePlayers(w, dt);
    updatePhase(w);
    updateEnemies(w, dt);
    updateEnemyShots(w, dt);
    updateSpells(w, dt);
    updateProjectiles(w, dt);
    updatePickups(w, dt);
    updateChests(w);
    const simEnd = performance.now();

    // cada cliente recebe o seu snapshot (delta + perto dele primeiro) — ver sync.ts
    const payload = new TickPayload(toSnapshot(this.world), this.tickCount++);
    for (const [id, view] of this.views) {
      const socket = this.io.sockets.sockets.get(id);
      if (!socket) continue;
      // fila do Engine.io: pacotes que ainda não saíram (cresce quando a conexão não dá conta)
      const queue = (socket.conn as unknown as { writeBuffer?: unknown[] }).writeBuffer?.length ?? 0;
      this.stats.maxQueue = Math.max(this.stats.maxQueue, queue);
      if (queue > MAX_QUEUE) {
        this.stats.skipped++;
        continue;
      }
      const msg = payload.encodeFor(id, view);
      socket.emit("snapshot", msg);
      this.stats.bytes += msg.length;
      this.stats.msgs++;
    }
    this.world.fx = [];
    this.world.notices = [];

    const end = performance.now();
    const st = this.stats;
    st.ticks++;
    st.simMs += simEnd - now;
    st.sendMs += end - simEnd;
    st.maxTickMs = Math.max(st.maxTickMs, end - now);
  }

  private rollStats() {
    const st = this.stats;
    const secs = (performance.now() - this.statsSince) / 1000;
    this.statsSince = performance.now();
    this.stats = emptyStats();
    const mem = process.memoryUsage();
    queueMicrotask(() => this.loopDelay.reset());
    this.lastStats = {
      players: this.world.players.size,
      enemies: this.world.enemies.length,
      ticks: st.ticks,
      avgSimMs: st.ticks ? +(st.simMs / st.ticks).toFixed(2) : 0,
      avgSendMs: st.ticks ? +(st.sendMs / st.ticks).toFixed(2) : 0,
      maxTickMs: +st.maxTickMs.toFixed(1),
      lateTicks: st.lateTicks,
      skipped: st.skipped,
      maxQueue: st.maxQueue,
      loopP99Ms: +(this.loopDelay.percentile(99) / 1e6).toFixed(1),
      loopMaxMs: +(this.loopDelay.max / 1e6).toFixed(1),
      avgMsgBytes: st.msgs ? Math.round(st.bytes / st.msgs) : 0,
      kbPerSecTotal: +(st.bytes / 1024 / secs).toFixed(1),
      rssMb: Math.round(mem.rss / 1048576),
      heapMb: Math.round(mem.heapUsed / 1048576),
    };
    if (st.ticks) console.log("[rede]", JSON.stringify(this.lastStats));
  }

  // RPG: não existe mais "fim de rodada" — quem cai renasce no acampamento (players.ts).
}

const isSlot = (s: unknown): s is EquipSlot => typeof s === "string" && Object.hasOwn(SLOT_INFO, s);
