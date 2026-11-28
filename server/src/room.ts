// Dono: Amigo A (rede)
// O servidor é AUTORITATIVO: toda a simulação roda aqui, o cliente só manda input e desenha.
import type { Server } from "socket.io";
import { SLOT_INFO, TICK_RATE, type ClientToServer, type EquipSlot, type HeroId, type InputState, type ServerToClient } from "../../shared/src/protocol";
import { createWorld, toSnapshot } from "./game/world";
import { createPlayer, updatePlayers } from "./game/players";
import { updateEnemies, updateEnemyShots, updateSpawns } from "./game/enemies";
import { updateProjectiles, updateSpells } from "./game/spells";
import { updatePickups } from "./game/progression";
import { discardItem, equipItem, unequipItem } from "./game/items";
import type { World } from "./game/types";

const ROUND_RESET_SECONDS = 5;

export class Room {
  private world: World = createWorld();
  private lastTick = performance.now();
  private resetTimer = 0;

  constructor(private io: Server<ClientToServer, ServerToClient>) {
    setInterval(() => this.tick(), 1000 / TICK_RATE);
  }

  addPlayer(id: string, name: string, hero?: HeroId) {
    this.world.players.set(id, createPlayer(id, name, hero));
  }

  removePlayer(id: string) {
    this.world.players.delete(id);
    if (this.world.players.size === 0) this.world = createWorld();
  }

  setInput(id: string, input: InputState) {
    const player = this.world.players.get(id);
    if (!player) return;
    // guarda o toque de Q/E: se apertar e soltar entre dois ticks, ainda conta
    if (input?.q) player.qPress = true;
    if (input?.e) player.ePress = true;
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
    };
  }

  // ---------- inventário (mensagens vêm do cliente: valida tudo) ----------

  equip(id: string, itemId: unknown, slot: unknown) {
    const p = this.world.players.get(id);
    if (!p || typeof itemId !== "number") return;
    equipItem(p, itemId, isSlot(slot) ? slot : undefined);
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

  private tick() {
    const now = performance.now();
    const dt = Math.min(0.1, (now - this.lastTick) / 1000);
    this.lastTick = now;

    const w = this.world;
    if (w.players.size === 0) return;

    w.elapsed += dt;
    updatePlayers(w, dt);
    updateSpawns(w, dt);
    updateEnemies(w, dt);
    updateEnemyShots(w, dt);
    updateSpells(w, dt);
    updateProjectiles(w, dt);
    updatePickups(w, dt);
    this.checkRoundOver(dt);

    this.io.emit("snapshot", toSnapshot(this.world));
    this.world.fx = [];
    this.world.notices = [];
  }

  // Todos morreram -> espera alguns segundos e recomeça a rodada com os mesmos jogadores
  private checkRoundOver(dt: number) {
    const anyAlive = [...this.world.players.values()].some((p) => p.alive);
    if (anyAlive) {
      this.resetTimer = 0;
      return;
    }
    this.resetTimer += dt;
    if (this.resetTimer < ROUND_RESET_SECONDS) return;

    const old = this.world.players;
    this.world = createWorld();
    for (const p of old.values()) this.world.players.set(p.id, createPlayer(p.id, p.name, p.hero));
    this.resetTimer = 0;
  }
}

const isSlot = (s: unknown): s is EquipSlot => typeof s === "string" && Object.hasOwn(SLOT_INFO, s);
