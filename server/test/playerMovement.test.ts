import assert from "node:assert/strict";
import { test } from "node:test";
import { Predictor } from "../../client/src/interp";
import { isPlayerPositionClear, movePlayer } from "../../shared/src/playerMovement";
import { PLAYER_RADIUS } from "../../shared/src/protocol";
import { ARENA, CAMP_FIRE, SCENE_SCALE } from "../../shared/src/scenery";
import { createPlayer, updatePlayers } from "../src/game/players";
import { createWorld } from "../src/game/world";

const fire = { x: CAMP_FIRE.x / SCENE_SCALE, y: CAMP_FIRE.z / SCENE_SCALE };
const contactX = fire.x - 1.45 / SCENE_SCALE - PLAYER_RADIUS;

test("varre a base de uma pedra e permite deslizar junto ao obstáculo", () => {
  const batch = ARENA.rocks.find(({ items }) => items.length > 0)!;
  const [rock] = batch.items;
  const [bx, bz, radius] = batch.base[0];
  const x = (rock.x + (bx * Math.cos(rock.rot) + bz * Math.sin(rock.rot)) * rock.scale) / SCENE_SCALE;
  const y = (rock.z + (bz * Math.cos(rock.rot) - bx * Math.sin(rock.rot)) * rock.scale) / SCENE_SCALE;
  assert.equal(isPlayerPositionClear({ x, y }), false);
  const start = { x: fire.x - 85, y: fire.y };
  movePlayer(start, 170, 0);
  assert.ok(Math.abs(start.x - contactX) < 1e-6);
  movePlayer(start, 25, -25);
  assert.ok(start.y < fire.y - 24);
  assert.ok(isPlayerPositionClear(start));

  const rockStart = { x: x - 4 * (radius * rock.scale / SCENE_SCALE + PLAYER_RADIUS), y };
  movePlayer(rockStart, 500, 0);
  assert.ok(rockStart.x <= x - radius * rock.scale / SCENE_SCALE - PLAYER_RADIUS + 1e-6);
});

test("servidor bloqueia caminhada, dash e movimento durante o pulo", () => {
  const world = createWorld();
  const player = createPlayer("j1", "Teste");
  world.players.set(player.id, player);
  player.x = contactX - 10;
  player.y = fire.y;
  player.input.right = true;
  player.input.jump = true;
  updatePlayers(world, 0.1);
  assert.ok(player.z > 15);
  assert.ok(Math.abs(player.x - contactX) < 1e-6);

  player.x = contactX - 35;
  player.input.dash = true;
  updatePlayers(world, 0.1);
  assert.ok(player.dashT > 0);
  assert.ok(Math.abs(player.x - contactX) < 1e-6);
});

test("predição e conciliação local respeitam a mesma base do servidor", () => {
  const predictor = new Predictor();
  const player = createPlayer("j1", "Teste");
  player.input.right = true;
  predictor.reconcile(0, contactX - 12, fire.y, 0, true);
  predictor.step(100, 0.1, player.input, player.stats.moveSpeed);
  assert.ok(Math.abs(predictor.x - contactX) < 1e-6);
  predictor.reconcile(101, contactX, fire.y, 0, true);
  assert.ok(Math.abs(predictor.x - contactX) < 1e-6);
});

test("nascimento e renascimento evitam os sólidos e mantêm o centro acessível", (context) => {
  const world = createWorld();
  let calls = 0;
  context.mock.method(Math, "random", () => calls++ % 2 === 0 ? 0.999 : 0);
  const player = createPlayer("j1", "Teste");
  assert.deepEqual({ x: player.x, y: player.y }, { x: 1500, y: 1500 });
  assert.ok(isPlayerPositionClear(player));
  world.players.set(player.id, player);
  Object.assign(player, { x: 100, y: 100, alive: false, respawnT: 0 });
  updatePlayers(world, 0.1);
  assert.ok(player.alive && isPlayerPositionClear(player));
  assert.deepEqual({ x: player.x, y: player.y }, { x: 1500, y: 1500 });
});

test("flores decorativas deixam o movimento livre", () => {
  const flower = ARENA.flowers.flat().find(({ x, z }) =>
    [-5, 0, 5].every((dx) => isPlayerPositionClear({ x: x / SCENE_SCALE + dx, y: z / SCENE_SCALE })),
  )!;
  const position = { x: flower.x / SCENE_SCALE - 5, y: flower.z / SCENE_SCALE };
  const target = position.x + 10;
  movePlayer(position, 10, 0);
  assert.equal(position.x, target);
});
