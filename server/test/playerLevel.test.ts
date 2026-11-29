import assert from "node:assert/strict";
import { test } from "node:test";
import type { WireSnapshot } from "../../shared/src/wire";
import { createPlayer } from "../src/game/players";
import { grantXp } from "../src/game/progression";
import { createWorld, toSnapshot } from "../src/game/world";
import { ClientView, TickPayload } from "../src/sync";

test("o nível próprio e o remoto chegam no snapshot inicial e após ganhar XP", () => {
  const world = createWorld();
  const lia = createPlayer("socket-lia", "Lia");
  const davi = createPlayer("socket-davi", "Davi");
  for (const player of [lia, davi]) world.players.set(player.id, player);
  grantXp(world, davi, davi.xpToNext);

  const clients = [lia, davi].map((player) => ({ id: player.id, view: new ClientView() }));
  const initial = new TickPayload(toSnapshot(world), 0);
  for (const { id, view } of clients) {
    const snapshot: WireSnapshot = JSON.parse(initial.encodeFor(id, view));
    assert.equal(snapshot.full, 1);
    assert.deepEqual(snapshot.p.map(({ id, level }) => [id, level]), [[lia.id, 1], [davi.id, 2]]);
  }

  grantXp(world, lia, lia.xpToNext);
  const update = new TickPayload(toSnapshot(world), 1);
  for (const { id, view } of clients) {
    const snapshot: WireSnapshot = JSON.parse(update.encodeFor(id, view));
    assert.equal(snapshot.full, undefined);
    assert.deepEqual(snapshot.p.map(({ id, level }) => [id, level]), [[lia.id, 2], [davi.id, 2]]);
  }
});
